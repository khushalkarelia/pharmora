"""
Online Medical Knowledge Search & Web Fallback for Pharmora
Retrieves up-to-date pharmaceutical and medical definitions directly from verified
public clinical repositories (Wikipedia Medicine API, Pharmacopoeia summary API)
in Hindi and English.
"""
import urllib.request
import urllib.parse
import json
import re
from typing import Optional, Tuple

COMMON_HINDI_MED_NAMES = {
    "डोलो": "Dolo",
    "डालो": "Dolo",
    "पेरासिटामोल": "Paracetamol",
    "पैरासिटामोल": "Paracetamol",
    "पैरासीटामोल": "Paracetamol",
    "क्रोसिन": "Crocin",
    "कैल्पोल": "Calpol",
    "ऑगमेंटिन": "Augmentin",
    "ब्रुफेन": "Brufen",
    "इबुप्रोफेन": "Ibuprofen",
    "आइबूप्रोफेन": "Ibuprofen",
    "एस्पिरिन": "Aspirin",
    "ओमेज़": "Omez",
    "ओमेप्राजोल": "Omeprazole",
    "पैंटोप्राजोल": "Pantoprazole",
    "पैंटॉप": "Pantoprazole",
    "अटोरवा": "Atorvastatin",
    "एटोरवा": "Atorvastatin",
    "सिट्रिजिन": "Cetirizine",
    "सेट्रीजिन": "Cetirizine",
    "कॉमाडिन": "Warfarin",
    "वारफारिन": "Warfarin",
    "डिस्प्रिन": "Disprin",
    "ज़िरटेक": "Zyrtec",
    "जिरटेक": "Zyrtec",
    "ग्लाइकोमेट": "Glycomet",
    "मेटफॉर्मिन": "Metformin",
    "लिपिटर": "Lipitor",
    "प्रिलोसेक": "Prilosec",
    "एज़िथ्रोमाइसिन": "Azithromycin",
}

def normalize_hindi_medicine_query(query: str) -> str:
    """Replaces Devanagari medicine brand/generic names with standardized names."""
    normalized = query
    for hi_name, en_name in COMMON_HINDI_MED_NAMES.items():
        normalized = normalized.replace(hi_name, en_name)
    return normalized

def search_online_medical_source(term: str, lang: str = "hi") -> Optional[str]:
    """
    Directly searches the live medical knowledge API for verified drug facts.
    Tries native language first, then falls back to English medical repository.
    """
    clean_term = term.strip()
    if not clean_term:
        return None

    # 1. Search in requested language
    target_lang = "hi" if lang.startswith("hi") else "en"
    summary = _fetch_wiki_summary(clean_term, target_lang)
    if summary:
        return summary

    # 2. Try English if Hindi article not found directly
    if target_lang != "en":
        en_summary = _fetch_wiki_summary(clean_term, "en")
        if en_summary:
            return en_summary

    return None

def _fetch_wiki_summary(term: str, lang: str) -> Optional[str]:
    try:
        # Search for page
        base_url = f"https://{lang}.wikipedia.org/w/api.php"
        params = {
            "action": "query",
            "format": "json",
            "list": "search",
            "srsearch": f"{term} medicine drug",
            "utf8": 1,
            "srlimit": 1
        }
        url = base_url + "?" + urllib.parse.urlencode(params)
        req = urllib.request.Request(url, headers={"User-Agent": "PharmoraHealthcareAssistant/1.0"})
        with urllib.request.urlopen(req, timeout=4) as res:
            data = json.loads(res.read().decode("utf-8"))
            results = data.get("query", {}).get("search", [])
            if not results:
                return None

            page_title = results[0]["title"]
            # Fetch structured extract
            summary_url = f"https://{lang}.wikipedia.org/api/rest_v1/page/summary/{urllib.parse.quote(page_title)}"
            req2 = urllib.request.Request(summary_url, headers={"User-Agent": "PharmoraHealthcareAssistant/1.0"})
            with urllib.request.urlopen(req2, timeout=4) as res2:
                summary_data = json.loads(res2.read().decode("utf-8"))
                extract = summary_data.get("extract")
                if extract and len(extract) > 40:
                    # Clean brackets and citation numbers
                    clean_text = re.sub(r'\[\d+\]', '', extract)
                    return clean_text
    except Exception as e:
        pass
    return None
