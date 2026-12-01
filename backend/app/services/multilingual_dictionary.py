"""
Multilingual Clinical Dictionary for Pharmora
Provides pure Hindi and pure English translations for medical conditions,
categories, side effects, precautions, and instructions.
"""

# Common clinical terms translation to pure Hindi
CLINICAL_HINDI_MAP = {
    "Analgesic & Antipyretic": "दर्द निवारक और बुखार कम करने वाली दवा",
    "Analgesic": "दर्द निवारक दवा",
    "Antipyretic": "बुखार कम करने वाली दवा",
    "Antibiotic": "एंटीबायोटिक (संक्रमण रोधी दवा)",
    "NSAID": "सूजन और दर्द निवारक दवा",
    "Anticoagulant": "रक्त पतला करने वाली दवा",
    "Antacid / PPI": "गैस और एसिडिटी कम करने वाली दवा",
    "Antacid": "एसिडिटी की दवा",
    "Cardiovascular / Statin": "कोलेस्ट्रॉल और हृदय सुरक्षा की दवा",
    "Antihistamine": "एलर्जी और जुकाम रोधी दवा",

    # Common uses
    "Viral fever, osteoarthritis pain, post-immunization fever, severe headache.": "वायरल बुखार, जोड़ों के दर्द, टीकाकरण के बाद के बुखार और तेज सिरदर्द",
    "Fever, body pain, headache, post-vaccine fever, toothache.": "बुखार, बदन दर्द, सिरदर्द और दांत दर्द",
    "Respiratory tract infections, tonsillitis, sinusitis, skin and soft tissue infections.": "श्वसन तंत्र के संक्रमण, टॉन्सिल, साइनस और त्वचा के संक्रमण",
    "Sprains, joint swelling, arthritis, dental pain, migraine.": "मोच, जोड़ों की सूजन, गठिया, दांत दर्द और माइग्रेन",
    "Prevention of thromboembolism, stroke prevention in atrial fibrillation, DVT.": "खून के थक्कों की रोकथाम और स्ट्रोक से बचाव",
    "GERD, gastric acidity, peptic ulcer healing, heartburn, gastritis.": "एसिडिटी, पेट के अल्सर, सीने में जलन और गैस की समस्या",
    "Reduction of LDL cholesterol and prevention of coronary artery disease.": "खराब कोलेस्ट्रॉल को कम करने और दिल की बीमारियों से बचाव",
    "Allergic rhinitis, seasonal allergies, urticaria, itching, sneezing.": "एलर्जी, छींक आना, खुजली और बहती नाक",

    # Common side effects
    "Mild gastric discomfort, rare allergic skin reactions.": "पेट में हल्की खराबी या त्वचा पर हल्की खुजली",
    "Mild nausea, epigastric distress, rash, elevated transaminases.": "हल्का जी मिचलाना, पेट में बेचैनी या हल्की एलर्जी",
    "Diarrhea, nausea, vomiting, abdominal cramps, candidiasis.": "दस्त, जी मिचलाना, उल्टी या पेट में मरोड़",
    "Gastric irritation, nausea, heartburn, risk of GI bleeding with chronic use.": "पेट में जलन, जी मिचलाना और गैस की समस्या",
    "Bleeding risk, bruising, epistaxis, hematuria.": "चोट लगने पर खून बहने का खतरा",
    "Headache, constipation, diarrhea, flatulence, abdominal pain.": "सिरदर्द, कब्ज, पेट फूलना या पेट दर्द",
    "Myalgia, headache, nausea, mild elevation of liver enzymes.": "मांसपेशियों में दर्द, सिरदर्द या थकान",
    "Sedation, drowsiness, fatigue, dry mouth.": "हल्की सुस्ती, थकान या मुंह सूखना",

    # Precautions
    "Space doses by at least 6 hours. Not recommended without food.": "दो खुराकों के बीच कम से कम 6 घंटे का अंतर रखें और खाली पेट न लें।",
    "Complete full antibiotic course even if feeling better. Take with food.": "डॉक्टर द्वारा बताया गया पूरा कोर्स पूरा करें और भोजन के साथ लें।",
    "Always take with meals or milk. Avoid alcohol.": "हमेशा भोजन या दूध के साथ लें और शराब से बचें।",
    "Take 30 to 60 minutes before morning breakfast.": "सुबह के नाश्ते से 30 से 60 मिनट पहले खाली पेट लें।",
    "Take once daily at bedtime. Avoid grapefruit juice.": "रात को सोने से पहले दिन में एक बार लें।",
    "Avoid driving or heavy machinery if feeling drowsy.": "यदि सुस्ती महसूस हो तो वाहन न चलाएं।",
}

def translate_clinical_text(text: str, target_lang: str) -> str:
    if not text:
        return ""
    if target_lang != "hi-IN":
        return text

    # Direct match
    cleaned = text.strip()
    if cleaned in CLINICAL_HINDI_MAP:
        return CLINICAL_HINDI_MAP[cleaned]

    # Substring replacements
    result = cleaned
    for en, hi in CLINICAL_HINDI_MAP.items():
        if en.lower() in result.lower():
            result = result.replace(en, hi)

    return result
