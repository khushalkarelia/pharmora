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
    "Headache, dental pain, body ache, common cold and viral fever.": "सिरदर्द, दांत दर्द, बदन दर्द, सामान्य जुकाम और वायरल बुखार",
    "Fever, body pain, headache, post-vaccine fever, toothache.": "बुखार, बदन दर्द, सिरदर्द और दांत दर्द",
    "Fever, headache, general discomfort.": "बुखार, सिरदर्द और सामान्य शरीर दर्द",
    "Fever, mild-to-moderate aches.": "बुखार और हल्के से मध्यम शरीर दर्द",
    "Respiratory tract infections, tonsillitis, sinusitis, skin and soft tissue infections.": "श्वसन तंत्र के संक्रमण, टॉन्सिल, साइनस और त्वचा के संक्रमण",
    "Sprains, joint swelling, arthritis, dental pain, migraine.": "मोच, जोड़ों की सूजन, गठिया, दांत दर्द और माइग्रेन",
    "Tension headache, acute chest discomfort under medical emergency guidance, toothache.": "तनाव से सिरदर्द, दांत दर्द और डॉक्टर की देखरेख में हृदय सुरक्षा",
    "Sneezing, runny nose, allergic conjunctivitis, hives and skin itching.": "छींक आना, बहती नाक, आंखों की एलर्जी और त्वचा की खुजली",
    "Blood sugar regulation in type 2 diabetes and polycystic ovary syndrome (PCOS).": "टाइप 2 डायबिटीज में ब्लड शुगर नियंत्रण और पीसीओएस (PCOS)",
    "Prevention of thromboembolism, stroke prevention in atrial fibrillation, DVT.": "खून के थक्कों की रोकथाम और स्ट्रोक से बचाव",
    "Atrial fibrillation, deep vein thrombosis, pulmonary embolism.": "खून के थक्कों और स्ट्रोक से बचाव",
    "GERD, gastric acidity, peptic ulcer healing, heartburn, gastritis.": "एसिडिटी, पेट के अल्सर, सीने में जलन और गैस की समस्या",
    "GERD, heartburn, peptic ulcer healing, NSAID-induced gastritis prevention.": "एसिडिटी, सीने में जलन, पेट के अल्सर और गैस की रोकथाम",
    "Gastroesophageal reflux, erosive esophagitis.": "तेज एसिड रिफ्लक्स और सीने में जलन",
    "Acid reflux, gastritis prevention.": "एसिड रिफ्लक्स और गैस की समस्या की रोकथाम",
    "Reduction of LDL cholesterol and prevention of coronary artery disease.": "खराब कोलेस्ट्रॉल को कम करने और दिल की बीमारियों से बचाव",
    "Dyslipidemia, prevention of atherosclerotic disease.": "बढ़े हुए कोलेस्ट्रॉल को कम करने और हृदय रोग से बचाव",
    "Cholesterol control in cardiac patients.": "हृदय रोगियों में कोलेस्ट्रॉल नियंत्रण",
    "Allergic rhinitis, seasonal allergies, urticaria, itching, sneezing.": "एलर्जी, छींक आना, खुजली और बहती नाक",

    # Common side effects
    "Mild gastric discomfort, rare allergic skin reactions.": "पेट में हल्की खराबी या त्वचा पर हल्की खुजली",
    "Rare when taken as directed. Nausea, skin rash, elevated liver enzymes in overdose.": "सही मात्रा में लेने पर कम ही होते हैं; अधिक मात्रा में जी मिचलाना, दाने या लिवर पर असर हो सकता है",
    "Rare when taken as directed.": "सही मात्रा में लेने पर साइड इफेक्ट्स बहुत कम होते हैं",
    "Mild nausea, rash.": "हल्का जी मिचलाना या त्वचा पर दाने",
    "Mild nausea, epigastric distress, rash, elevated transaminases.": "हल्का जी मिचलाना, पेट में बेचैनी या हल्की एलर्जी",
    "Diarrhea, loose stools, nausea, mild candidiasis.": "दस्त, पेट खराब होना या हल्का जी मिचलाना",
    "Diarrhea, nausea, vomiting, abdominal cramps, candidiasis.": "दस्त, जी मिचलाना, उल्टी या पेट में मरोड़",
    "Heartburn, indigestion, abdominal pain, nausea.": "सीने में जलन, अपच, पेट दर्द और जी मिचलाना",
    "Gastric irritation, increased bleeding tendency, acid reflux.": "पेट में जलन, एसिडिटी और खून बहने की प्रवृत्ति बढ़ना",
    "Gastric irritation, nausea, heartburn, risk of GI bleeding with chronic use.": "पेट में जलन, जी मिचलाना और गैस की समस्या",
    "Mild drowsiness in sensitive individuals, dry mouth, headache.": "कुछ लोगों में हल्की सुस्ती, मुंह सूखना या सिरदर्द",
    "Metallic taste, mild bloating, abdominal cramps, diarrhea.": "मुंह में धातु जैसा स्वाद, पेट फूलना, मरोड़ या दस्त",
    "Muscle ache, elevated liver enzymes, mild digestive disturbance.": "मांसपेशियों में दर्द, लिवर एंजाइम बढ़ना या हल्की पाचन समस्या",
    "Myalgia, dyspepsia.": "मांसपेशियों में दर्द और अपच",
    "Mild joint or muscle ache.": "जोड़ों या मांसपेशियों में हल्का दर्द",
    "Headache, flatulence, constipation, abdominal discomfort.": "सिरदर्द, गैस, कब्ज या पेट में बेचैनी",
    "Headache, mild abdominal cramps.": "सिरदर्द और पेट में हल्की मरोड़",
    "Occasional flatulence.": "कभी-कभी पेट में गैस",
    "Bruising, prolonged bleeding from cuts, nosebleeds.": "नील पड़ना, कटने पर देर तक खून बहना या नाक से खून आना",
    "Bleeding risk, bruising, epistaxis, hematuria.": "चोट लगने पर खून बहने का खतरा",
    "Headache, constipation, diarrhea, flatulence, abdominal pain.": "सिरदर्द, कब्ज, पेट फूलना या पेट दर्द",
    "Myalgia, headache, nausea, mild elevation of liver enzymes.": "मांसपेशियों में दर्द, सिरदर्द या थकान",
    "Sedation, drowsiness, fatigue, dry mouth.": "हल्की सुस्ती, थकान या मुंह सूखना",

    # Precautions
    "Space doses by at least 6 hours. Not recommended without food.": "दो खुराकों के बीच कम से कम 6 घंटे का अंतर रखें और खाली पेट न लें।",
    "Maximum 4,000 mg in 24 hours. Do not consume alcohol concurrently.": "24 घंटे में अधिकतम 4,000 mg से अधिक न लें और इसके साथ शराब का सेवन न करें।",
    "Do not exceed 4g/day.": "एक दिन में 4 ग्राम से अधिक न लें।",
    "Take with water after food.": "भोजन के बाद पानी के साथ लें।",
    "Always take after food. Caution in patients with peptic ulcers or asthma.": "हमेशा भोजन के बाद लें; पेट के अल्सर या अस्थमा के मरीज सावधानी बरतें।",
    "Dissolve in half glass of water before drinking. Do not take on empty stomach.": "पीने से पहले आधे गिलास पानी में घोलें और खाली पेट न लें।",
    "Complete the full prescribed course even if symptoms resolve early.": "लक्षण जल्दी ठीक होने पर भी डॉक्टर द्वारा बताया गया पूरा कोर्स पूरा करें।",
    "Complete full antibiotic course even if feeling better. Take with food.": "डॉक्टर द्वारा बताया गया पूरा कोर्स पूरा करें और भोजन के साथ लें।",
    "Avoid driving or operating machinery until individual tolerance is established.": "जब तक यह पता न चले कि आपको सुस्ती आती है या नहीं, वाहन या भारी मशीनरी न चलाएं।",
    "Take with or immediately after meals to reduce gastrointestinal side effects.": "पेट की तकलीफ से बचने के लिए भोजन के साथ या तुरंत बाद लें।",
    "Avoid large quantities of grapefruit juice which interferes with metabolism.": "ग्रेपफ्रूट जूस अधिक मात्रा में न लें, यह दवा के असर को प्रभावित कर सकता है।",
    "Monitor LFT periodically.": "समय-समय पर लिवर फंक्शन टेस्ट (LFT) कराते रहें।",
    "Take once daily at evening.": "दिन में एक बार शाम को लें।",
    "Best swallowed whole 30 to 60 minutes before morning breakfast.": "सुबह के नाश्ते से 30 से 60 मिनट पहले बिना चबाए पानी से निगलें।",
    "Take before morning meal.": "सुबह के नाश्ते से पहले लें।",
    "Swallow whole with plain water.": "सादे पानी के साथ पूरा कैप्सूल निगलें।",
    "Maintain consistent dietary vitamin K intake (green leafy vegetables).": "आहार में विटामिन K (हरी पत्तेदार सब्जियां) की मात्रा संतुलित और नियमित रखें।",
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
