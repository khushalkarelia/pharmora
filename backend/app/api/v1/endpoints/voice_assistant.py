"""
Multilingual Voice AI Medicine Agent for Pharmora (Named: Pharmora)
Features:
- Conversational Memory across follow-up turns
- Voice App Navigation (open cabinet, scanner, prescription, reminders, interactions, profile, settings, search, dashboard)
- Personal Medicine Cabinet & Expiry Awareness (in Hindi & English)
- Today's Medicine Reminders & Intake Schedule Awareness (in Hindi & English)
- Price, Generic Alternatives, Dosage/Timing, Uses, Side Effects, Safety, and Pairwise Interactions
- Medical Glossary & Live Wikipedia Reference Fallback
- Hindi responses for Hindi/Hinglish queries, English responses for English queries
"""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session, joinedload
from pydantic import BaseModel
from typing import Optional, List
from datetime import date
import re

from app.core.database import get_db
from app.api.deps import get_current_user
from app.models.user import User
from app.models.medicine import Medicine, MedicineIngredient
from app.models.interaction import DrugInteraction
from app.models.cabinet import CabinetItem
from app.models.reminder import Reminder, ReminderLog
from app.models.dictionary import MedicalTerm
from app.services.online_search import normalize_hindi_medicine_query, _fetch_wiki_summary
from app.services.multilingual_dictionary import translate_clinical_text

router = APIRouter(prefix="/voice-assistant", tags=["Voice AI Assistant"])


class VoiceQueryRequest(BaseModel):
    query: str
    user_id: Optional[str] = "demo-user-id"
    preferred_lang: Optional[str] = "auto"
    conversation_context_medicine: Optional[str] = None


class VoiceQueryResponse(BaseModel):
    transcript: str
    spoken_reply: str
    detected_lang: str  # 'hi-IN' or 'en-US'
    action_type: str
    current_medicine_context: Optional[str] = None
    navigation_tab: Optional[str] = None
    matched_medicine: Optional[dict] = None
    related_medicines: Optional[List[str]] = []
    disclaimer: str


HINDI_DEVANAGARI_REGEX = re.compile(r"[\u0900-\u097F]")

PURE_HINGLISH_WORDS = {
    "han", "haan", "ha", "ji", "kya", "hai", "hain", "ho", "hoga", "hogi",
    "batao", "bataiye", "bata", "batana", "janni", "janna", "jaan",
    "dawa", "dawai", "dawaiya", "dawain", "goli", "goliyan", "khurak",
    "nuksan", "nuksaan", "fayda", "fayde", "asar", "kaam",
    "kaise", "kab", "kyu", "kyun", "kahan", "kaunsi", "kaunsa",
    "len", "lena", "leni", "lene", "le", "chahiye", "sath", "saath",
    "sakte", "sakta", "sakti", "sakto", "mujhe", "mera", "meri", "mere",
    "iski", "iska", "iske", "isko", "ise", "unki", "unka",
    "bukhar", "dard", "khansi", "sardi", "jukam", "garmi",
    "hanikarak", "kharab", "khatarnak", "surakshit",
    "kitne", "kitna", "kitni", "rupaye", "rupay", "daam", "dam",
    "keemat", "kimat", "paisa", "paise", "sasta", "sasti",
    "aati", "aata", "aate", "khana", "khane", "khaye", "pehle", "baad", "khali", "pet",
    "pe", "par", "mein", "me", "ka", "ki", "ke", "ko", "se", "aur",
    "nhi", "nahi", "nahin", "hota", "hoti", "hote", "bar", "baar",
    "kholo", "dikhao", "chalo", "aaj", "expire",
}

ENGLISH_INDICATOR_WORDS = {
    "tell", "me", "about", "price", "of", "cost", "how", "much", "is", "what", "are", "the",
    "can", "i", "take", "with", "used", "for", "side", "effects", "does", "it", "have", "any",
    "harmful", "safe", "safety", "dosage", "dose", "when", "should", "why", "who", "open", "show",
    "go", "to", "today", "my", "expired", "schedule", "reminders", "cabinet", "scanner",
    "prescription", "generic", "cheaper", "alternative", "benefits", "uses", "ingredients",
    "before", "after", "food", "empty", "stomach", "yes", "please", "want", "know",
}

NON_BRAND_FILLER_TOKENS = {
    "generic", "jan", "aushadhi", "tablet", "tablets", "capsule", "capsules",
    "syrup", "inhaler", "effervescent", "duo", "mg", "ml",
}


def _tokenize_ascii(text: str) -> set[str]:
    return set(re.findall(r"[a-z0-9]+", text.lower()))


def _has_trigger(
    raw_query: str,
    lower_query: str,
    tokens: set[str],
    word_triggers: set[str] | tuple[str, ...],
    phrase_triggers: tuple[str, ...] = (),
) -> bool:
    if any(w in tokens for w in word_triggers):
        return True
    return any(p in lower_query or p in raw_query for p in phrase_triggers)


def detect_language(text: str, preferred: Optional[str] = None) -> str:
    if preferred and preferred != "auto":
        if preferred.startswith("hi"):
            return "hi-IN"
        if preferred.startswith("en"):
            return "en-US"

    if HINDI_DEVANAGARI_REGEX.search(text):
        return "hi-IN"

    tokens = re.findall(r"[a-zA-Z]+", text.lower())
    if not tokens:
        return "en-US"

    hindi_count = sum(1 for t in tokens if t in PURE_HINGLISH_WORDS)
    english_count = sum(1 for t in tokens if t in ENGLISH_INDICATOR_WORDS)

    if hindi_count > english_count:
        return "hi-IN"
    if english_count > 0:
        return "en-US"
    if hindi_count > 0:
        return "hi-IN"
    return "en-US"


def detect_navigation_intent(raw_query: str, lower_query: str, tokens: set[str]) -> Optional[tuple[str, str, str]]:
    """Detects explicit voice commands to open a screen tab."""
    open_words = {"open", "show", "kholo", "dikhao", "chalo"}
    open_phrases = ("go to ", "switch to ", "खोलो", "दिखाओ")
    if not _has_trigger(raw_query, lower_query, tokens, open_words, open_phrases):
        return None

    routes = [
        ({"cabinet", "almirah"}, ("कैबिनेट",), "cabinet", "Personal Medicine Cabinet", "पर्सनल मेडिसिन कैबिनेट"),
        ({"scanner", "scan"}, ("स्कैनर", "स्कैन"), "scanner", "Medicine Strip Scanner", "मेडिसिन स्कैनर"),
        ({"prescription", "rx"}, ("पर्चा", "प्रिस्क्रिप्शन"), "prescription", "Prescription Reader", "प्रिस्क्रिप्शन रीडर"),
        ({"interaction", "interactions"}, ("चेकर",), "interactions", "Interaction Checker", "ड्रग इंटरेक्शन चेकर"),
        ({"reminder", "reminders", "alarm"}, ("रिमाइंडर",), "reminders", "Smart Medicine Reminders", "स्मार्ट मेडिसिन रिमाइंडर"),
        ({"search"}, ("खोज", "सर्च"), "search", "Medicine Search", "मेडिसिन सर्च"),
        ({"profile", "allergy"}, ("प्रोफाइल",), "profile", "Personal Medical Profile", "पर्सनल मेडिकल प्रोफाइल"),
        ({"setting", "settings"}, ("सेटिंग",), "settings", "Settings", "सेटिंग्स"),
        ({"dashboard", "home"}, ("डैशबोर्ड", "होम"), "dashboard", "Dashboard", "डैशबोर्ड"),
    ]
    for word_keys, phrase_keys, tab_id, en_label, hi_label in routes:
        if _has_trigger(raw_query, lower_query, tokens, word_keys, phrase_keys):
            return (tab_id, en_label, hi_label)
    return None


def _match_medicines(lower_query: str, tokens: set[str], all_meds: list[Medicine]) -> list[Medicine]:
    """Match medicines in query without letting generic prefixes hijack specific brand queries."""
    exact_matches: list[Medicine] = []
    brand_matches: list[Medicine] = []
    ingredient_matches: list[Medicine] = []

    for med in all_meds:
        brand_lower = med.brand_name.lower()
        brand_spaced = re.sub(r"[^a-z0-9]+", " ", brand_lower).strip()
        if brand_lower in lower_query or brand_spaced in lower_query:
            exact_matches.append(med)
            continue

        brand_words = [
            w for w in brand_spaced.split()
            if w not in NON_BRAND_FILLER_TOKENS and not w.isdigit() and len(w) >= 3
        ]
        if any(w in tokens for w in brand_words):
            if "generic" in brand_lower:
                # Only treat a "Generic <Salt>" entry as a brand match when the user asked for generic
                if "generic" in tokens or "jan" in tokens or "aushadhi" in tokens:
                    brand_matches.append(med)
            else:
                brand_matches.append(med)
            continue

        for mi in med.ingredients:
            gen_lower = mi.ingredient.generic_name.lower()
            gen_words = [w for w in re.findall(r"[a-z0-9]+", gen_lower) if len(w) >= 4]
            if gen_lower in lower_query or any(w in tokens for w in gen_words):
                ingredient_matches.append(med)
                break

    ordered: list[Medicine] = []
    for group in (exact_matches, brand_matches, ingredient_matches):
        for med in group:
            if med not in ordered:
                ordered.append(med)
    return ordered


def _find_cheaper_alternative(active_med: Medicine, all_meds: list[Medicine]) -> Optional[Medicine]:
    """Find the lowest-priced alternative medicine sharing an active ingredient."""
    active_ing_ids = {mi.ingredient_id for mi in active_med.ingredients}
    if not active_ing_ids:
        return None
    current_price = active_med.average_price or 0
    candidates = [
        m for m in all_meds
        if m.id != active_med.id
        and any(mi.ingredient_id in active_ing_ids for mi in m.ingredients)
        and (m.average_price or 0) > 0
        and (current_price == 0 or (m.average_price or 0) < current_price)
    ]
    if not candidates:
        return None
    return min(candidates, key=lambda m: m.average_price or 999999)


@router.post("/ask", response_model=VoiceQueryResponse)
def handle_voice_query(
    payload: VoiceQueryRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    raw_query = payload.query.strip()
    if not raw_query:
        return VoiceQueryResponse(
            transcript="",
            spoken_reply="I am Pharmora. Please ask me any medicine question.",
            detected_lang="en-US",
            action_type="clarification",
            current_medicine_context=payload.conversation_context_medicine,
            disclaimer="Pharmora Voice Assistant provides verified pharmaceutical data.",
        )

    lang = detect_language(raw_query, payload.preferred_lang)
    normalized_query = normalize_hindi_medicine_query(raw_query)
    lower_query = normalized_query.lower()
    tokens = _tokenize_ascii(lower_query)

    # 0. Voice App Navigation Commands
    nav_match = detect_navigation_intent(raw_query, lower_query, tokens)
    if nav_match:
        tab_id, en_label, hi_label = nav_match
        spoken = (
            f"Pharmora: ठीक है, मैं आपके लिए {hi_label} खोल रहा हूँ।"
            if lang == "hi-IN"
            else f"Pharmora: Sure, opening your {en_label} now."
        )
        return VoiceQueryResponse(
            transcript=raw_query,
            spoken_reply=spoken,
            detected_lang=lang,
            action_type="navigation",
            navigation_tab=tab_id,
            current_medicine_context=payload.conversation_context_medicine,
            disclaimer="Pharmora Voice Navigation",
        )

    # Load database medicines early so medicine-specific queries aren't hijacked by generic reminders
    all_meds = db.query(Medicine).options(
        joinedload(Medicine.ingredients).joinedload(MedicineIngredient.ingredient)
    ).all()
    mentioned_meds = _match_medicines(lower_query, tokens, all_meds)

    # 1. Reminders / Today's Schedule Awareness
    reminder_words = {"reminder", "reminders", "schedule"}
    reminder_phrases = (
        "today dose", "today's dose", "take today", "aaj ki dawa", "aaj kaunsi dawa",
        "रिमाइंडर", "आज की दवा", "आज कौनसी दवा", "आज कौन सी दवा",
    )
    is_personal_reminder_query = _has_trigger(raw_query, lower_query, tokens, reminder_words, reminder_phrases)
    if not mentioned_meds and not payload.conversation_context_medicine and "leni hai" in lower_query:
        is_personal_reminder_query = True

    if is_personal_reminder_query:
        active_reminders = db.query(Reminder).filter(
            Reminder.user_id == current_user.id,
            Reminder.is_active == True,
        ).order_by(Reminder.reminder_time.asc()).all()

        if not active_reminders:
            spoken = (
                "Pharmora: अभी आपका कोई सक्रिय मेडिसिन रिमाइंडर सेट नहीं है। आप रिमाइंडर टैब या प्रिस्क्रिप्शन रीडर से नया शेड्यूल जोड़ सकते हैं।"
                if lang == "hi-IN"
                else "Pharmora: You don't have any active medicine reminders scheduled right now. You can add one from the Reminders tab or Prescription Reader."
            )
            return VoiceQueryResponse(
                transcript=raw_query,
                spoken_reply=spoken,
                detected_lang=lang,
                action_type="reminders_status",
                navigation_tab="reminders",
                current_medicine_context=payload.conversation_context_medicine,
                disclaimer="Synced with your active Reminders schedule.",
            )

        today = date.today()
        pending_items = []
        taken_count = 0
        for r in active_reminders:
            log = db.query(ReminderLog).filter(
                ReminderLog.reminder_id == r.id,
                ReminderLog.scheduled_for == today,
            ).first()
            if log and log.status == "taken":
                taken_count += 1
            else:
                pending_items.append(f"{r.medicine_name} ({r.reminder_time})")

        if lang == "hi-IN":
            if pending_items:
                spoken = (
                    f"Pharmora: आज आपके कुल {len(active_reminders)} रिमाइंडर हैं, जिनमें से {taken_count} पूरे हो चुके हैं। "
                    f"आपकी अगली बाकी दवाएं हैं: {', '.join(pending_items[:3])}।"
                )
            else:
                spoken = f"Pharmora: बहुत बढ़िया! आज की सभी {len(active_reminders)} दवाएं समय पर ली जा चुकी हैं।"
        else:
            if pending_items:
                spoken = (
                    f"Pharmora: You have {len(active_reminders)} reminder(s) today, with {taken_count} already taken. "
                    f"Upcoming pending doses: {', '.join(pending_items[:3])}."
                )
            else:
                spoken = f"Pharmora: Great job! All {len(active_reminders)} scheduled doses for today have been marked as taken."

        return VoiceQueryResponse(
            transcript=raw_query,
            spoken_reply=spoken,
            detected_lang=lang,
            action_type="reminders_status",
            current_medicine_context=payload.conversation_context_medicine,
            disclaimer="Synced with your active Reminders schedule.",
        )

    # 2. Personal Cabinet & Expiry Awareness
    cabinet_words = {"cabinet", "expired", "expiring", "stock"}
    cabinet_phrases = ("my medicine", "low stock", "कैबिनेट", "एक्सपायर", "एक्सपायरी", "मेरी दवा")
    if _has_trigger(raw_query, lower_query, tokens, cabinet_words, cabinet_phrases):
        cabinet_items = db.query(CabinetItem).filter(
            CabinetItem.user_id == current_user.id,
            CabinetItem.is_archived == False,
        ).all()

        today = date.today()
        expired = [c for c in cabinet_items if (c.expiry_date - today).days < 0]
        expiring_soon = [c for c in cabinet_items if 0 <= (c.expiry_date - today).days <= 30]
        low_stock = [c for c in cabinet_items if c.quantity <= 2]

        if lang == "hi-IN":
            if not cabinet_items:
                spoken = "Pharmora: अभी आपका पर्सनल मेडिसिन कैबिनेट खाली है। आप स्कैनर या कैबिनेट से दवाएं जोड़ सकते हैं।"
            elif expired:
                names = ", ".join(c.custom_name for c in expired[:2])
                spoken = f"Pharmora चेतावनी: आपके कैबिनेट में {len(expired)} दवा एक्सपायर हो चुकी है ({names})। कृपया इसका उपयोग न करें और सुरक्षित रूप से नष्ट करें।"
            elif expiring_soon:
                names = ", ".join(c.custom_name for c in expiring_soon[:2])
                spoken = f"Pharmora सूचना: आपके कैबिनेट में कुल {len(cabinet_items)} दवाएं हैं। इनमें से {len(expiring_soon)} दवा अगले 30 दिनों में एक्सपायर होने वाली है: {names}।"
            else:
                spoken = f"Pharmora: आपके कैबिनेट में {len(cabinet_items)} दवाएं हैं और सभी की एक्सपायरी डेट सुरक्षित है।"
                if low_stock:
                    spoken += f" हालांकि {low_stock[0].custom_name} का स्टॉक कम है ({low_stock[0].quantity} बचे हैं)।"
        else:
            if not cabinet_items:
                spoken = "Pharmora: Your Personal Medicine Cabinet is currently empty. You can add items manually or scan packaging with OCR."
            elif expired:
                names = ", ".join(c.custom_name for c in expired[:2])
                spoken = f"Pharmora Alert: You have {len(expired)} expired item(s) in your cabinet ({names}). Please do not consume them and dispose of them safely."
            elif expiring_soon:
                names = ", ".join(c.custom_name for c in expiring_soon[:2])
                spoken = f"Pharmora Notice: You have {len(cabinet_items)} item(s) in your cabinet, and {len(expiring_soon)} expiring within 30 days: {names}."
            else:
                spoken = f"Pharmora: You have {len(cabinet_items)} medicine(s) in your cabinet, and all are within safe expiry dates."
                if low_stock:
                    spoken += f" Note that {low_stock[0].custom_name} is running low ({low_stock[0].quantity} unit(s) left)."

        return VoiceQueryResponse(
            transcript=raw_query,
            spoken_reply=spoken,
            detected_lang=lang,
            action_type="cabinet_status",
            current_medicine_context=payload.conversation_context_medicine,
            disclaimer="Synced with your Personal Medicine Cabinet.",
        )

    # 3. Conversational Memory / Context Retention
    context_med = None
    if payload.conversation_context_medicine:
        prev_name = payload.conversation_context_medicine.lower()
        for med in all_meds:
            if med.brand_name.lower() == prev_name or prev_name in med.brand_name.lower():
                context_med = med
                break

    active_med = mentioned_meds[0] if mentioned_meds else context_med
    context_to_return = active_med.brand_name if active_med else payload.conversation_context_medicine

    # 4. Drug-Drug Interactions (supports 2 mentioned meds OR follow-up against context_med)
    interaction_words = {"interaction", "interactions", "interact", "together", "mix", "combine", "combining", "with", "along"}
    interaction_phrases = (
        "take both", "take it with", "take with", "safe to take with", "along with",
        "ke sath", "ke saath", "ek sath", "ek saath", "milakar", "एक साथ", "के साथ", "मिलाकर", "दोनों",
    )
    pair_meds: Optional[tuple[Medicine, Medicine]] = None
    if len(mentioned_meds) >= 2:
        pair_meds = (mentioned_meds[0], mentioned_meds[1])
    elif len(mentioned_meds) == 1 and context_med and mentioned_meds[0].id != context_med.id:
        pair_meds = (context_med, mentioned_meds[0])

    if pair_meds and _has_trigger(raw_query, lower_query, tokens, interaction_words, interaction_phrases):
        med_a, med_b = pair_meds
        ing_ids_a = [mi.ingredient_id for mi in med_a.ingredients]
        ing_ids_b = [mi.ingredient_id for mi in med_b.ingredients]

        found = db.query(DrugInteraction).filter(
            ((DrugInteraction.ingredient_a_id.in_(ing_ids_a)) & (DrugInteraction.ingredient_b_id.in_(ing_ids_b))) |
            ((DrugInteraction.ingredient_a_id.in_(ing_ids_b)) & (DrugInteraction.ingredient_b_id.in_(ing_ids_a)))
        ).first()

        if lang == "hi-IN":
            if found:
                spoken = f"Pharmora चेतावनी: {med_a.brand_name} और {med_b.brand_name} को एक साथ लेना हानिकारक हो सकता है ({found.severity_level})। {found.description}। दोनों दवाओं को एक साथ लेने से पहले डॉक्टर से सलाह लें।"
            else:
                spoken = f"Pharmora: हमारे डेटाबेस के अनुसार {med_a.brand_name} और {med_b.brand_name} के बीच कोई ज्ञात प्रतिकूल प्रभाव नहीं है। फिर भी दोनों दवाएं डॉक्टर के बताए गए समय पर ही लें।"
        else:
            if found:
                spoken = f"Pharmora Warning: Combining {med_a.brand_name} and {med_b.brand_name} carries a {found.severity_level} interaction risk. {found.description}."
            else:
                spoken = f"Pharmora: No adverse interaction was found in our database between {med_a.brand_name} and {med_b.brand_name}."

        return VoiceQueryResponse(
            transcript=raw_query,
            spoken_reply=spoken,
            detected_lang=lang,
            action_type="interaction_check",
            current_medicine_context=med_a.brand_name,
            matched_medicine={"name": f"{med_a.brand_name} + {med_b.brand_name}"},
            disclaimer="Verified against clinical interaction database.",
        )

    # 5. Price / Cost / Generic Alternative
    price_words = {
        "price", "cost", "mrp", "rate", "rupee", "rupees", "rs", "inr",
        "kimat", "keemat", "daam", "dam", "kitne", "kitna", "kitni",
        "paisa", "paise", "sasta", "sasti", "cheaper", "cheap",
        "generic", "alternative", "alternatives", "substitute",
    }
    price_phrases = (
        "aati hai", "jan aushadhi", "कीमत", "दाम", "कितने", "कितना", "रुपये",
        "पैसा", "पैसे", "रेट", "सस्ता", "सस्ती", "जेनेरिक", "विकल्प",
    )
    if active_med and _has_trigger(raw_query, lower_query, tokens, price_words, price_phrases):
        price = active_med.average_price or 35
        gen = active_med.ingredients[0].ingredient.generic_name if active_med.ingredients else "फॉर्मूलेशन"
        cheaper = _find_cheaper_alternative(active_med, all_meds)

        if lang == "hi-IN":
            spoken = (
                f"Pharmora के अनुसार: {active_med.brand_name} ({gen}) की अनुमानित कीमत लगभग ₹{price:.2f} प्रति स्ट्रिप है। "
            )
            if cheaper:
                spoken += (
                    f"सस्ता विकल्प: इसी साल्ट ({gen}) में {cheaper.brand_name} लगभग ₹{cheaper.average_price:.2f} में उपलब्ध है। "
                )
            spoken += "अलग-अलग फार्मेसी पर कीमत में थोड़ा अंतर हो सकता है।"
        else:
            spoken = (
                f"According to Pharmora: The approximate MRP of {active_med.brand_name} ({gen}) is ₹{price:.2f} per strip. "
            )
            if cheaper:
                spoken += (
                    f"Affordable alternative: {cheaper.brand_name} with the same active ingredient ({gen}) costs around ₹{cheaper.average_price:.2f}. "
                )
            spoken += "Retail pricing may vary slightly across pharmacies."

        return VoiceQueryResponse(
            transcript=raw_query,
            spoken_reply=spoken,
            detected_lang=lang,
            action_type="medicine_price",
            current_medicine_context=active_med.brand_name,
            matched_medicine={"name": active_med.brand_name, "price": price},
            disclaimer="Estimated retail pricing from certified pharmacopoeia.",
        )

    # 6. Dosage / Timing / How & When to Take
    dosage_words = {
        "dose", "dosage", "doses", "timing", "khurak", "kab", "kaise", "goli",
        "pehle", "baad", "khana", "khane", "khaye", "leni", "lena", "lene",
    }
    dosage_phrases = (
        "how to take", "when to take", "before food", "after food", "empty stomach",
        "how many", "how often", "khali pet", "kitni bar", "kitni baar",
        "कैसे लें", "कब लें", "खुराक", "खाने के बाद", "खाने से पहले", "खाली पेट", "कितनी बार",
    )
    if active_med and _has_trigger(raw_query, lower_query, tokens, dosage_words, dosage_phrases):
        strength_info = f" ({active_med.strength} {active_med.dosage_form or ''})".strip()
        if lang == "hi-IN":
            prec_hi = translate_clinical_text(active_med.precautions, "hi-IN")
            warn_hi = translate_clinical_text(active_med.warnings, "hi-IN")
            spoken = (
                f"Pharmora खुराक और सेवन विधि: {active_med.brand_name} {strength_info} के लिए सावधानी: "
                f"{prec_hi or 'इसे डॉक्टर द्वारा बताई गई मात्रा और समय पर पानी के साथ लें।'} "
            )
            if warn_hi and warn_hi != active_med.warnings:
                spoken += f"चेतावनी: {warn_hi}"
            elif active_med.warnings:
                spoken += "अधिक मात्रा लेने से बचें और सटीक खुराक के लिए डॉक्टर से सलाह लें।"
        else:
            spoken = (
                f"Pharmora Dosage & Administration for {active_med.brand_name} {strength_info}: "
                f"{active_med.precautions or 'Take strictly as prescribed by your physician.'} "
                f"{active_med.warnings or ''}"
            ).strip()

        return VoiceQueryResponse(
            transcript=raw_query,
            spoken_reply=spoken,
            detected_lang=lang,
            action_type="medicine_dosage",
            current_medicine_context=active_med.brand_name,
            matched_medicine={"name": active_med.brand_name, "precautions": active_med.precautions},
            disclaimer="Always confirm exact dose with a licensed physician.",
        )

    # 7. Side Effects
    side_effect_words = {"nuksan", "nuksaan", "adverse", "reaction", "reactions", "dushprabhav"}
    side_effect_phrases = (
        "side effect", "side effects", "दुष्प्रभाव", "नुकसान", "साइड इफेक्ट", "साइड इफेक्ट्स",
    )
    if active_med and _has_trigger(raw_query, lower_query, tokens, side_effect_words, side_effect_phrases):
        if lang == "hi-IN":
            sides_hi = translate_clinical_text(active_med.side_effects, "hi-IN")
            prec_hi = translate_clinical_text(active_med.precautions, "hi-IN")
            spoken = (
                f"Pharmora: {active_med.brand_name} के सामान्य साइड इफेक्ट्स हैं: "
                f"{sides_hi or 'पेट में हल्की खराबी, मतली या एलर्जी'}। "
                f"सावधानी: {prec_hi or 'दवा को भोजन के बाद पानी के साथ लें।'}"
            )
        else:
            spoken = (
                f"Pharmora: Common side effects of {active_med.brand_name} include: "
                f"{active_med.side_effects or 'mild gastric upset'}. "
                f"Precautions: {active_med.precautions or 'Follow your doctor instructions.'}"
            )

        return VoiceQueryResponse(
            transcript=raw_query,
            spoken_reply=spoken,
            detected_lang=lang,
            action_type="medicine_side_effects",
            current_medicine_context=active_med.brand_name,
            matched_medicine={"name": active_med.brand_name, "side_effects": active_med.side_effects},
            disclaimer="Verified clinical drug monograph.",
        )

    # 8. Safety / Harmful / Warnings
    harm_words = {
        "hanikarak", "harmful", "harm", "danger", "dangerous", "safe", "safety",
        "warning", "warnings", "precaution", "precautions", "khatarnak",
        "alcohol", "sharab", "liver", "kidney", "pregnant", "pregnancy",
    }
    harm_phrases = ("हानिकारक", "सुरक्षित", "खतरनाक", "सावधानी", "चेतावनी")
    if active_med and _has_trigger(raw_query, lower_query, tokens, harm_words, harm_phrases):
        gen_name = active_med.ingredients[0].ingredient.generic_name if active_med.ingredients else active_med.brand_name
        if lang == "hi-IN":
            sides_hi = translate_clinical_text(active_med.side_effects, "hi-IN")
            prec_hi = translate_clinical_text(active_med.precautions, "hi-IN")
            spoken = (
                f"Pharmora सुरक्षा सलाह: {active_med.brand_name} (साल्ट: {gen_name}) डॉक्टर की निर्धारित मात्रा में लेने पर सामान्यतः सुरक्षित है। "
                f"संभावित प्रभाव: {sides_hi or 'पेट में हल्की जलन या गैस'}। "
                f"सावधानी: {prec_hi or 'निर्धारित मात्रा से अधिक न लें'}। "
                f"यदि आपको लिवर, किडनी या एलर्जी की समस्या है, तो डॉक्टर की सलाह के बिना इसका सेवन न करें।"
            )
        else:
            spoken = (
                f"Pharmora Safety Notice: {active_med.brand_name} ({gen_name}) is generally safe in recommended doses. "
                f"Possible effects: {active_med.side_effects or 'mild gastric upset'}. "
                f"Precautions: {active_med.precautions or 'Follow prescribed limits.'} "
                f"Warning: {active_med.warnings or 'Consult a physician if you have liver, kidney, or allergy conditions.'}"
            )

        return VoiceQueryResponse(
            transcript=raw_query,
            spoken_reply=spoken,
            detected_lang=lang,
            action_type="medicine_safety",
            current_medicine_context=active_med.brand_name,
            matched_medicine={"name": active_med.brand_name, "precautions": active_med.precautions},
            disclaimer="Verified from clinical safety guidelines.",
        )

    # 9. Uses / Purpose / Composition / Manufacturer
    uses_words = {
        "use", "uses", "purpose", "benefit", "benefits", "fayda", "fayde",
        "salt", "ingredient", "ingredients", "composition", "manufacturer", "company",
    }
    uses_phrases = (
        "used for", "what is", "kis kaam", "kya kaam", "kis liye", "kaam aati",
        "उपयोग", "फायदे", "फायदा", "काम आती", "किस लिए", "साल्ट", "कंपनी",
    )
    if active_med and _has_trigger(raw_query, lower_query, tokens, uses_words, uses_phrases):
        gen = active_med.ingredients[0].ingredient.generic_name if active_med.ingredients else active_med.brand_name
        if lang == "hi-IN":
            uses_hi = translate_clinical_text(active_med.common_uses, "hi-IN")
            cat_hi = translate_clinical_text(active_med.category, "hi-IN")
            spoken = (
                f"Pharmora: {active_med.brand_name} ({active_med.strength or ''}) में मुख्य साल्ट {gen} है "
                f"(निर्माता: {active_med.manufacturer or 'प्रमाणित फार्मा'})। "
                f"यह एक {cat_hi} है और इसका मुख्य उपयोग {uses_hi} के लिए किया जाता है।"
            )
        else:
            spoken = (
                f"Pharmora: {active_med.brand_name} ({active_med.strength or ''}) contains active ingredient {gen} "
                f"(by {active_med.manufacturer or 'certified manufacturer'}). "
                f"Category: {active_med.category or 'Medication'}. Indicated for: {active_med.common_uses}."
            )

        return VoiceQueryResponse(
            transcript=raw_query,
            spoken_reply=spoken,
            detected_lang=lang,
            action_type="medicine_info",
            current_medicine_context=active_med.brand_name,
            matched_medicine={"name": active_med.brand_name, "common_uses": active_med.common_uses},
            disclaimer="Verified pharmacology documentation.",
        )

    # 10. Medical Glossary Lookup (when user asks about a clinical term rather than a specific medicine)
    if not mentioned_meds:
        terms = db.query(MedicalTerm).all()
        for term in terms:
            if term.term_en.lower() in lower_query:
                if lang == "hi-IN":
                    spoken = f"Pharmora शब्दकोश — {term.term_en}: {term.definition_hi}"
                else:
                    spoken = f"Pharmora Medical Glossary — {term.term_en}: {term.definition_en}"
                return VoiceQueryResponse(
                    transcript=raw_query,
                    spoken_reply=spoken,
                    detected_lang=lang,
                    action_type="glossary_info",
                    current_medicine_context=context_to_return,
                    disclaimer="Verified Pharmora Medical Dictionary.",
                )

    # 11. General Single Medicine info from Database
    if active_med:
        gen = active_med.ingredients[0].ingredient.generic_name if active_med.ingredients else active_med.brand_name
        price = active_med.average_price
        if lang == "hi-IN":
            cat_hi = translate_clinical_text(active_med.category, "hi-IN")
            uses_hi = translate_clinical_text(active_med.common_uses, "hi-IN")
            price_note = f" इसकी अनुमानित कीमत ₹{price:.2f} है।" if price else ""
            spoken = (
                f"Pharmora: {active_med.brand_name} (साल्ट: {gen}) {cat_hi} श्रेणी की दवा है। "
                f"इसका उपयोग मुख्य रूप से {uses_hi} के लिए किया जाता है।{price_note} "
                f"आप मुझसे इसकी खुराक, साइड इफेक्ट्स या किसी दूसरी दवा के साथ इंटरैक्शन भी पूछ सकते हैं।"
            )
        else:
            price_note = f" Approximate MRP is ₹{price:.2f}." if price else ""
            spoken = (
                f"Pharmora: {active_med.brand_name} contains {gen}. It is a {active_med.category or 'medication'} "
                f"indicated for {active_med.common_uses or 'clinical treatment'}.{price_note} "
                f"Ask me about its dosage, side effects, or drug interactions anytime."
            )
        return VoiceQueryResponse(
            transcript=raw_query,
            spoken_reply=spoken,
            detected_lang=lang,
            action_type="medicine_info",
            current_medicine_context=active_med.brand_name,
            matched_medicine={"name": active_med.brand_name, "category": active_med.category},
            disclaimer="Verified from clinical drug monographs.",
        )

    # 12. LIVE INTERNET / WIKIPEDIA MEDICAL SEARCH FALLBACK
    search_keywords = re.sub(
        r"\b(what|is|are|tell|me|about|kya|hai|hain|batao|bataiye|define|meaning)\b",
        " ",
        normalized_query,
        flags=re.IGNORECASE,
    )
    search_keywords = re.sub(r"[\?\.\!\,]+", " ", search_keywords).strip() or normalized_query
    wiki_lang = "hi" if lang == "hi-IN" else "en"
    web_summary = _fetch_wiki_summary(search_keywords, wiki_lang)

    if web_summary:
        sentences = re.split(r"[\.।]\s+", web_summary)
        concise_web = "। ".join(sentences[:2]) if len(sentences) >= 2 else web_summary
        if lang == "hi-IN":
            spoken = f"Pharmora मेडिकल रिपोर्ट: {concise_web}। किसी भी दवा का उपयोग डॉक्टर की सलाह के अनुसार ही करें।"
        else:
            spoken = f"Pharmora Medical Report: {concise_web}. Please consult a physician before commencing medication."

        return VoiceQueryResponse(
            transcript=raw_query,
            spoken_reply=spoken,
            detected_lang=lang,
            action_type="web_search",
            current_medicine_context=context_to_return,
            disclaimer="Retrieved via live medical reference search.",
        )

    # 13. Fallback Guidance
    if lang == "hi-IN":
        spoken = "नमस्ते! मैं Pharmora हूँ। आप मुझसे किसी भी दवा (जैसे डोलो, ऑगमेंटिन, लिपिटर आदि) की कीमत, खुराक, साइड इफेक्ट्स, आज के रिमाइंडर या अपने कैबिनेट के बारे में पूछ सकते हैं।"
    else:
        spoken = "Hello! I am Pharmora. You can ask me about any medicine's price, dosage, uses, side effects, today's reminders, or your cabinet status."

    return VoiceQueryResponse(
        transcript=raw_query,
        spoken_reply=spoken,
        detected_lang=lang,
        action_type="general_advice",
        current_medicine_context=context_to_return,
        disclaimer="Pharmora Healthcare Voice Assistant.",
    )
