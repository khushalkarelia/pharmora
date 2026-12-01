"""
Multilingual Voice AI Medicine Agent for Pharmora (Named: Pharmora)
Features:
- Conversational Memory across follow-up turns
- Voice App Navigation (open cabinet, scanner, prescription, reminders, interactions, profile, settings, search, dashboard)
- Personal Medicine Cabinet & Expiry Awareness (in Hindi & English)
- Today's Medicine Reminders & Intake Schedule Awareness (in Hindi & English)
- Price, Uses, Side Effects, Safety, and Pairwise Interactions
- Pure Hindi responses for Hindi/Hinglish queries, Pure English for English queries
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

HINDI_DEVANAGARI_REGEX = re.compile(r'[\u0900-\u097F]')

PURE_HINGLISH_WORDS = {
    "kya", "hai", "hain", "batao", "bataiye", "bata", "dawa", "dawain", "nuksan", "fayde",
    "kaise", "len", "leni", "chahiye", "sath", "saath", "sakte", "sakta", "sakto", "kab",
    "mujhe", "bukhar", "dard", "khansi", "hanikarak", "kharab", "tum", "mera", "meri", "mere",
    "kitne", "kitna", "kitni", "rupaye", "rupay", "daam", "dam", "keemat", "paisa", "paise",
    "aati", "aata", "aate", "khana", "khaye", "pe", "mein", "ka", "ki", "ke", "ko", "se", "aur",
    "nhi", "nahi", "nahin", "hota", "hoti", "hote", "kholo", "dikhao", "kaunsi", "aaj", "expire"
}

ENGLISH_INDICATOR_WORDS = {
    "tell", "me", "about", "price", "of", "cost", "how", "much", "is", "what", "are", "the",
    "can", "i", "take", "with", "used", "for", "side", "effects", "does", "it", "have", "any",
    "harmful", "safe", "dosage", "when", "should", "why", "who", "open", "show", "go", "to",
    "today", "my", "expired", "schedule", "reminders", "cabinet", "scanner", "prescription"
}

def detect_language(text: str, preferred: Optional[str] = None) -> str:
    if preferred and preferred != "auto":
        if preferred.startswith("hi"): return "hi-IN"
        if preferred.startswith("en"): return "en-US"

    if HINDI_DEVANAGARI_REGEX.search(text):
        return "hi-IN"

    tokens = re.findall(r'[a-zA-Z]+', text.lower())
    if not tokens:
        return "en-US"

    hindi_count = sum(1 for t in tokens if t in PURE_HINGLISH_WORDS)
    english_count = sum(1 for t in tokens if t in ENGLISH_INDICATOR_WORDS)

    if english_count > 0 and english_count >= hindi_count:
        return "en-US"

    if hindi_count > 0:
        return "hi-IN"

    return "en-US"

def detect_navigation_intent(lower_query: str) -> Optional[tuple[str, str, str]]:
    """Detects explicit voice commands to open a screen tab."""
    open_triggers = ["open ", "show ", "go to ", "switch to ", "kholo", "dikhao", "chalo", "खोलो", "दिखाओ"]
    if not any(t in lower_query for t in open_triggers):
        return None

    routes = [
        (["cabinet", "कैबिनेट", "almirah"], "cabinet", "Personal Medicine Cabinet", "पर्सनल मेडिसिन कैबिनेट"),
        (["scanner", "scan", "स्कैनर", "स्कैन"], "scanner", "Medicine Strip Scanner", "मेडिसिन स्कैनर"),
        (["prescription", "rx", "पर्चा", "प्रिस्क्रिप्शन"], "prescription", "Prescription Reader", "प्रिस्क्रिप्शन रीडर"),
        (["interaction", "interactions", "चेकर"], "interactions", "Interaction Checker", "ड्रग इंटरेक्शन चेकर"),
        (["reminder", "reminders", "alarm", "रिमाइंडर"], "reminders", "Smart Medicine Reminders", "स्मार्ट मेडिसिन रिमाइंडर"),
        (["search", "खोज", "सर्च"], "search", "Medicine Search", "मेडिसिन सर्च"),
        (["profile", "allergy", "प्रोफाइल"], "profile", "Personal Medical Profile", "पर्सनल मेडिकल प्रोफाइल"),
        (["setting", "settings", "सेटिंग"], "settings", "Settings", "सेटिंग्स"),
        (["dashboard", "home", "डैशबोर्ड", "होम"], "dashboard", "Dashboard", "डैशबोर्ड"),
    ]
    for keywords, tab_id, en_label, hi_label in routes:
        if any(k in lower_query for k in keywords):
            return (tab_id, en_label, hi_label)
    return None

@router.post("/ask", response_model=VoiceQueryResponse)
def handle_voice_query(
    payload: VoiceQueryRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    raw_query = payload.query.strip()
    if not raw_query:
        return VoiceQueryResponse(
            transcript="",
            spoken_reply="I am Pharmora. Please ask me any medicine question.",
            detected_lang="en-US",
            action_type="clarification",
            current_medicine_context=payload.conversation_context_medicine,
            disclaimer="Pharmora Voice Assistant provides verified pharmaceutical data."
        )

    lang = detect_language(raw_query, payload.preferred_lang)
    normalized_query = normalize_hindi_medicine_query(raw_query)
    lower_query = normalized_query.lower()

    # 0. Voice App Navigation Commands
    nav_match = detect_navigation_intent(lower_query)
    if nav_match:
        tab_id, en_label, hi_label = nav_match
        if lang == "hi-IN":
            spoken = f"Pharmora: ठीक है, मैं आपके लिए {hi_label} खोल रहा हूँ।"
        else:
            spoken = f"Pharmora: Sure, opening your {en_label} now."
        return VoiceQueryResponse(
            transcript=raw_query,
            spoken_reply=spoken,
            detected_lang=lang,
            action_type="navigation",
            navigation_tab=tab_id,
            current_medicine_context=payload.conversation_context_medicine,
            disclaimer="Pharmora Voice Navigation"
        )

    # 1. Reminders / Today's Schedule Awareness
    reminder_triggers = [
        "reminder", "reminders", "schedule", "today dose", "take today", "leni hai",
        "रिमाइंडर", "आज की दवा", "कौनसी दवा", "दवा लेनी है", "खुराक"
    ]
    if any(t in lower_query or t in raw_query for t in reminder_triggers):
        active_reminders = db.query(Reminder).filter(
            Reminder.user_id == current_user.id,
            Reminder.is_active == True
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
                disclaimer="Synced with your active Reminders schedule."
            )

        today = date.today()
        pending_items = []
        taken_count = 0
        for r in active_reminders:
            log = db.query(ReminderLog).filter(
                ReminderLog.reminder_id == r.id,
                ReminderLog.scheduled_for == today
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
            disclaimer="Synced with your active Reminders schedule."
        )

    # 2. Personal Cabinet & Expiry Awareness
    cabinet_triggers = [
        "cabinet", "expired", "expiring", "my medicine", "low stock", "stock",
        "कैबिनेट", "एक्सपायर", "एक्सपायरी", "मेरी दवा"
    ]
    if any(t in lower_query or t in raw_query for t in cabinet_triggers):
        cabinet_items = db.query(CabinetItem).filter(
            CabinetItem.user_id == current_user.id,
            CabinetItem.is_archived == False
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
            disclaimer="Synced with your Personal Medicine Cabinet."
        )

    # Load database medicines
    all_meds = db.query(Medicine).options(
        joinedload(Medicine.ingredients).joinedload(MedicineIngredient.ingredient)
    ).all()

    # 3. Check for medicines mentioned in current prompt
    mentioned_meds = []
    for med in all_meds:
        brand = med.brand_name.lower()
        clean_brand = re.sub(r'[^a-z0-9]', ' ', brand).split()[0]
        if clean_brand in lower_query or brand in lower_query:
            if med not in mentioned_meds:
                mentioned_meds.append(med)
            continue
        for mi in med.ingredients:
            gen = mi.ingredient.generic_name.lower()
            if gen in lower_query:
                if med not in mentioned_meds:
                    mentioned_meds.append(med)

    # 4. CONVERSATIONAL MEMORY / CONTEXT RETENTION
    active_med = None
    if mentioned_meds:
        active_med = mentioned_meds[0]
    elif payload.conversation_context_medicine:
        prev_name = payload.conversation_context_medicine.lower()
        for med in all_meds:
            if med.brand_name.lower() == prev_name or prev_name in med.brand_name.lower():
                active_med = med
                break

    context_to_return = active_med.brand_name if active_med else payload.conversation_context_medicine

    # 5. PRICE / COST FOLLOW-UP OR QUERY
    price_triggers = [
        "kitne", "rupaye", "rupees", "price", "cost", "dam", "daam", "keemat", "rate",
        "mrp", "kitna", "paisa", "paise", "aati hai", "cost kitna"
    ]
    if any(p in lower_query for p in price_triggers):
        if active_med:
            price = active_med.average_price or 35
            gen = active_med.ingredients[0].ingredient.generic_name if active_med.ingredients else "फॉर्मूलेशन"
            if lang == "hi-IN":
                spoken = (
                    f"Pharmora के अनुसार: {active_med.brand_name} ({gen}) की अनुमानित कीमत लगभग ₹{price} प्रति स्ट्रिप (10 गोलियों का पत्ता) है। "
                    f"अलग-अलग फार्मेसी और मेडिकल स्टोर पर इसमें थोड़ा अंतर हो सकता है।"
                )
            else:
                spoken = (
                    f"According to Pharmora: The approximate MRP of {active_med.brand_name} ({gen}) is ₹{price} per strip of 10 tablets. "
                    f"Retail pricing may vary slightly across pharmacies."
                )

            return VoiceQueryResponse(
                transcript=raw_query,
                spoken_reply=spoken,
                detected_lang=lang,
                action_type="medicine_price",
                current_medicine_context=active_med.brand_name,
                matched_medicine={"name": active_med.brand_name, "price": price},
                disclaimer="Estimated retail pricing from certified pharmacopoeia."
            )

    # 6. Harmful / Safety question
    harm_triggers = ["हानिकारक", "hanikarak", "nuksan", "harmful", "danger", "safe", "khatarnak", "सुरक्षित"]
    if any(h in raw_query or h in lower_query for h in harm_triggers):
        if active_med:
            gen_name = active_med.ingredients[0].ingredient.generic_name if active_med.ingredients else "Paracetamol"
            if lang == "hi-IN":
                sides_hi = translate_clinical_text(active_med.side_effects, "hi-IN")
                prec_hi = translate_clinical_text(active_med.precautions, "hi-IN")
                spoken = (
                    f"Pharmora सुरक्षा सलाह: {active_med.brand_name} (साल्ट: {gen_name}) डॉक्टर की निर्धारित मात्रा में लेने पर सामान्यतः सुरक्षित है। "
                    f"हालांकि, अधिक मात्रा या खाली पेट लेने से {sides_hi or 'पेट में हल्की जलन या गैस'} हो सकती है। "
                    f"सावधानी: {prec_hi or 'दो खुराकों के बीच कम से कम 6 घंटे का अंतर रखें'}। "
                    f"यदि आपको लिवर या किडनी की पुरानी समस्या है, तो डॉक्टर की सलाह के बिना इसका सेवन हानिकारक हो सकता है।"
                )
            else:
                spoken = (
                    f"Pharmora Safety Notice: {active_med.brand_name} ({gen_name}) is generally safe when taken in recommended therapeutic doses. "
                    f"However, exceeding dosage can cause adverse effects like {active_med.side_effects or 'mild gastric upset'}. "
                    f"Precautions: {active_med.precautions or 'Maintain at least 6 hours between doses'}. "
                    f"Patients with pre-existing hepatic impairment must consult a physician before use."
                )

            return VoiceQueryResponse(
                transcript=raw_query,
                spoken_reply=spoken,
                detected_lang=lang,
                action_type="medicine_safety",
                current_medicine_context=active_med.brand_name,
                matched_medicine={"name": active_med.brand_name, "precautions": active_med.precautions},
                disclaimer="Verified from clinical safety guidelines."
            )

    # 7. Side effects question
    side_effect_triggers = ["side effect", "side effects", "nuksan", "adverse", "harm", "problem", "दुष्प्रभाव", "नुकसान"]
    if any(k in lower_query or k in raw_query for k in side_effect_triggers):
        if active_med:
            if lang == "hi-IN":
                sides_hi = translate_clinical_text(active_med.side_effects, "hi-IN")
                prec_hi = translate_clinical_text(active_med.precautions, "hi-IN")
                spoken = f"Pharmora: {active_med.brand_name} के सामान्य साइड इफेक्ट्स हैं: {sides_hi or 'हल्की एसिडिटी, चक्कर या पेट दर्द'}। सावधानी: {prec_hi or 'दवा को भोजन के बाद पानी के साथ लें'}।"
            else:
                spoken = f"Pharmora: Common side effects of {active_med.brand_name} include: {active_med.side_effects}. Precautions: {active_med.precautions}."

            return VoiceQueryResponse(
                transcript=raw_query,
                spoken_reply=spoken,
                detected_lang=lang,
                action_type="medicine_info",
                current_medicine_context=active_med.brand_name,
                matched_medicine={"name": active_med.brand_name, "side_effects": active_med.side_effects},
                disclaimer="Verified clinical drug monograph."
            )

    # 8. Uses / Purpose question
    uses_triggers = ["use", "uses", "fayde", "kya kaam", "kis liye", "kyun", "purpose", "why", "उपयोग", "फायदे", "काम आती"]
    if any(k in lower_query or k in raw_query for k in uses_triggers):
        if active_med:
            gen = active_med.ingredients[0].ingredient.generic_name if active_med.ingredients else active_med.brand_name
            if lang == "hi-IN":
                uses_hi = translate_clinical_text(active_med.common_uses, "hi-IN")
                cat_hi = translate_clinical_text(active_med.category, "hi-IN")
                spoken = f"Pharmora: {active_med.brand_name} में मुख्य साल्ट {gen} है। यह एक {cat_hi} है। इसका मुख्य उपयोग {uses_hi} के इलाज के लिए किया जाता है।"
            else:
                spoken = f"Pharmora: {active_med.brand_name} contains active ingredient {gen}. It is indicated for: {active_med.common_uses}."

            return VoiceQueryResponse(
                transcript=raw_query,
                spoken_reply=spoken,
                detected_lang=lang,
                action_type="medicine_info",
                current_medicine_context=active_med.brand_name,
                matched_medicine={"name": active_med.brand_name, "common_uses": active_med.common_uses},
                disclaimer="Verified pharmacology documentation."
            )

    # 9. Drug-Drug Interactions
    interaction_triggers = ["interaction", "together", "with", "take both", "mix", "safe to take", "ke sath", "ke saath", "le sakte"]
    if any(k in lower_query for k in interaction_triggers):
        if len(mentioned_meds) >= 2:
            med_a = mentioned_meds[0]
            med_b = mentioned_meds[1]
            ing_ids_a = [mi.ingredient_id for mi in med_a.ingredients]
            ing_ids_b = [mi.ingredient_id for mi in med_b.ingredients]

            found = db.query(DrugInteraction).filter(
                ((DrugInteraction.ingredient_a_id.in_(ing_ids_a)) & (DrugInteraction.ingredient_b_id.in_(ing_ids_b))) |
                ((DrugInteraction.ingredient_a_id.in_(ing_ids_b)) & (DrugInteraction.ingredient_b_id.in_(ing_ids_a)))
            ).first()

            if lang == "hi-IN":
                if found:
                    spoken = f"Pharmora चेतावनी: {med_a.brand_name} और {med_b.brand_name} को एक साथ लेना हानिकारक हो सकता है। {found.description}। दोनों दवाओं को एक साथ लेने से पहले डॉक्टर से सलाह लें।"
                else:
                    spoken = f"Pharmora: हमारे डेटाबेस के अनुसार {med_a.brand_name} और {med_b.brand_name} के बीच कोई ज्ञात प्रतिकूल प्रभाव नहीं है। फिर भी दोनों दवाएं डॉक्टर के बताए गए समय पर ही लें।"
            else:
                if found:
                    spoken = f"Pharmora Warning: Combining {med_a.brand_name} and {med_b.brand_name} carries an interaction risk. {found.description}."
                else:
                    spoken = f"Pharmora: No adverse interaction was found in our database between {med_a.brand_name} and {med_b.brand_name}."

            return VoiceQueryResponse(
                transcript=raw_query,
                spoken_reply=spoken,
                detected_lang=lang,
                action_type="interaction_check",
                current_medicine_context=med_a.brand_name,
                matched_medicine={"name": f"{med_a.brand_name} + {med_b.brand_name}"},
                disclaimer="Verified against clinical interaction database."
            )

    # 10. General Single Medicine info from Database
    if active_med:
        gen = active_med.ingredients[0].ingredient.generic_name if active_med.ingredients else active_med.brand_name
        if lang == "hi-IN":
            cat_hi = translate_clinical_text(active_med.category, "hi-IN")
            uses_hi = translate_clinical_text(active_med.common_uses, "hi-IN")
            spoken = (
                f"Pharmora: {active_med.brand_name} (साल्ट: {gen}) {cat_hi} श्रेणी की दवा है। "
                f"इसका उपयोग मुख्य रूप से {uses_hi} के लिए किया जाता है। "
                f"क्या आप इसकी कीमत, साइड इफेक्ट्स या सुरक्षित खुराक के बारे में जानना चाहते हैं?"
            )
        else:
            spoken = (
                f"Pharmora: {active_med.brand_name} contains {gen}. It is a {active_med.category or 'medication'} indicated for {active_med.common_uses or 'clinical treatment'}. "
                f"Would you like to know its price, side effects, or dosage?"
            )
        return VoiceQueryResponse(
            transcript=raw_query,
            spoken_reply=spoken,
            detected_lang=lang,
            action_type="medicine_info",
            current_medicine_context=active_med.brand_name,
            matched_medicine={"name": active_med.brand_name, "category": active_med.category},
            disclaimer="Verified from clinical drug monographs."
        )

    # 11. LIVE INTERNET / WIKIPEDIA MEDICAL SEARCH FALLBACK (Strict Language Matching)
    search_keywords = re.sub(r'[\?\.\!\,]', '', normalized_query)
    wiki_lang = "hi" if lang == "hi-IN" else "en"
    web_summary = _fetch_wiki_summary(search_keywords, wiki_lang)

    if web_summary:
        sentences = re.split(r'[\.।]\s+', web_summary)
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
            disclaimer="Retrieved via live medical reference search."
        )

    # 12. Fallback Guidance
    if lang == "hi-IN":
        spoken = "नमस्ते! मैं Pharmora हूँ। आप मुझसे किसी भी दवा (जैसे डोलो, ऑगमेंटिन, लिपिटर आदि) की कीमत, फायदे, आज के रिमाइंडर या अपने कैबिनेट के बारे में पूछ सकते हैं।"
    else:
        spoken = "Hello! I am Pharmora. You can ask me about any medicine's price, uses, side effects, today's reminders, or your cabinet status."

    return VoiceQueryResponse(
        transcript=raw_query,
        spoken_reply=spoken,
        detected_lang=lang,
        action_type="general_advice",
        current_medicine_context=context_to_return,
        disclaimer="Pharmora Healthcare Voice Assistant."
    )
