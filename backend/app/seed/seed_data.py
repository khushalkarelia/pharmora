"""
Seed script to populate verified pharmaceutical data, canonical drug interactions,
and multilingual medical terminology dictionary.
"""
from app.core.database import SessionLocal, engine, Base
import app.models  # noqa: F401 - register all ORM models before create_all
from app.models.medicine import Medicine, Ingredient, MedicineIngredient
from app.models.interaction import DrugInteraction
from app.models.dictionary import MedicalTerm

def seed_database():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    try:
        # Check if already seeded
        if db.query(Ingredient).first():
            print("Database already contains seed data. Skipping.")
            return

        print("Seeding canonical ingredients...")
        ingredients_data = {
            "Paracetamol": Ingredient(
                generic_name="Paracetamol",
                description="Common analgesic (pain reliever) and antipyretic (fever reducer). Acts primarily in the CNS.",
                standard_code="RxNorm:7052"
            ),
            "Ibuprofen": Ingredient(
                generic_name="Ibuprofen",
                description="Non-steroidal anti-inflammatory drug (NSAID) that inhibits COX-1 and COX-2 enzymes.",
                standard_code="RxNorm:5640"
            ),
            "Aspirin": Ingredient(
                generic_name="Aspirin (Acetylsalicylic Acid)",
                description="Antiplatelet and NSAID used for cardiovascular prophylaxis and pain management.",
                standard_code="RxNorm:1191"
            ),
            "Amoxicillin": Ingredient(
                generic_name="Amoxicillin",
                description="Broad-spectrum beta-lactam penicillin class antibiotic that inhibits bacterial cell wall synthesis.",
                standard_code="RxNorm:723"
            ),
            "Cetirizine": Ingredient(
                generic_name="Cetirizine",
                description="Second-generation selective H1-receptor antihistamine for allergic rhinitis and urticaria.",
                standard_code="RxNorm:20610"
            ),
            "Metformin": Ingredient(
                generic_name="Metformin",
                description="Biguanide antidiabetic agent that decreases hepatic glucose production and improves insulin sensitivity.",
                standard_code="RxNorm:6809"
            ),
            "Atorvastatin": Ingredient(
                generic_name="Atorvastatin",
                description="HMG-CoA reductase inhibitor (statin) used to lower LDL cholesterol and triglyceride levels.",
                standard_code="RxNorm:83367"
            ),
            "Omeprazole": Ingredient(
                generic_name="Omeprazole",
                description="Proton pump inhibitor (PPI) that suppresses gastric acid secretion by blocking H+/K+ ATPase.",
                standard_code="RxNorm:7646"
            ),
            "Azithromycin": Ingredient(
                generic_name="Azithromycin",
                description="Macrolide antibiotic that binds to the 50S ribosomal subunit preventing bacterial protein synthesis.",
                standard_code="RxNorm:18631"
            ),
            "Warfarin": Ingredient(
                generic_name="Warfarin",
                description="Vitamin K antagonist oral anticoagulant used to prevent thromboembolic events and blood clots.",
                standard_code="RxNorm:11289"
            ),
            "Ciprofloxacin": Ingredient(
                generic_name="Ciprofloxacin",
                description="Second-generation fluoroquinolone broad-spectrum antibacterial agent that inhibits bacterial DNA gyrase.",
                standard_code="RxNorm:2551"
            )
        }

        for ing in ingredients_data.values():
            db.add(ing)
        db.commit()

        print("Seeding branded medicines...")
        medicines_list = [
            {
                "brand_name": "Crocin 500mg",
                "manufacturer": "GlaxoSmithKline Pharmaceuticals",
                "dosage_form": "Tablet",
                "strength": "500 mg",
                "category": "Analgesic & Antipyretic",
                "description": "Mild to moderate pain reliever and fever reducer.",
                "common_uses": "Headache, dental pain, body ache, common cold and viral fever.",
                "side_effects": "Rare when taken as directed. Nausea, skin rash, elevated liver enzymes in overdose.",
                "precautions": "Maximum 4,000 mg in 24 hours. Do not consume alcohol concurrently.",
                "warnings": "Severe liver damage hazard with excessive dosing or concurrent alcohol consumption.",
                "average_price": 20.50,
                "ingredient": "Paracetamol"
            },
            {
                "brand_name": "Dolo-650",
                "manufacturer": "Micro Labs Ltd",
                "dosage_form": "Tablet",
                "strength": "650 mg",
                "category": "Analgesic & Antipyretic",
                "description": "High-strength antipyretic for high fever and muscular pain.",
                "common_uses": "Viral fever, osteoarthritis pain, post-immunization fever, severe headache.",
                "side_effects": "Mild gastric discomfort, rare allergic skin reactions.",
                "precautions": "Space doses by at least 6 hours. Not recommended without food.",
                "warnings": "Avoid combining with other paracetamol-containing cough or cold syrups.",
                "average_price": 32.00,
                "ingredient": "Paracetamol"
            },
            {
                "brand_name": "Brufen 400",
                "manufacturer": "Abbott India Ltd",
                "dosage_form": "Tablet",
                "strength": "400 mg",
                "category": "NSAID",
                "description": "Anti-inflammatory pain reliever for muscular and joint pain.",
                "common_uses": "Sprains, joint swelling, arthritis, dental pain, migraine.",
                "side_effects": "Heartburn, indigestion, abdominal pain, nausea.",
                "precautions": "Always take after food. Caution in patients with peptic ulcers or asthma.",
                "warnings": "Prolonged use increases risks of gastrointestinal ulceration and kidney stress.",
                "average_price": 18.00,
                "ingredient": "Ibuprofen"
            },
            {
                "brand_name": "Disprin 350mg",
                "manufacturer": "Reckitt Benckiser",
                "dosage_form": "Effervescent Tablet",
                "strength": "350 mg",
                "category": "Analgesic / Antiplatelet",
                "description": "Fast-dissolving aspirin formulation for acute pain and cardiovascular emergencies.",
                "common_uses": "Tension headache, acute chest discomfort under medical emergency guidance, toothache.",
                "side_effects": "Gastric irritation, increased bleeding tendency, acid reflux.",
                "precautions": "Dissolve in half glass of water before drinking. Do not take on empty stomach.",
                "warnings": "Never administer to children or adolescents with viral fever due to Reye's syndrome risk.",
                "average_price": 12.00,
                "ingredient": "Aspirin"
            },
            {
                "brand_name": "Augmentin 625 Duo",
                "manufacturer": "GlaxoSmithKline",
                "dosage_form": "Tablet",
                "strength": "500 mg + 125 mg",
                "category": "Antibiotic",
                "description": "Broad spectrum antibacterial covering beta-lactamase producing strains.",
                "common_uses": "Respiratory tract infections, tonsillitis, sinusitis, skin and soft tissue infections.",
                "side_effects": "Diarrhea, loose stools, nausea, mild candidiasis.",
                "precautions": "Complete the full prescribed course even if symptoms resolve early.",
                "warnings": "Contraindicated in penicillin allergy.",
                "average_price": 204.00,
                "ingredient": "Amoxicillin"
            },
            {
                "brand_name": "Zyrtec 10mg",
                "manufacturer": "Dr. Reddy's Laboratories",
                "dosage_form": "Tablet",
                "strength": "10 mg",
                "category": "Antihistamine",
                "description": "Non-drowsy anti-allergy tablet.",
                "common_uses": "Sneezing, runny nose, allergic conjunctivitis, hives and skin itching.",
                "side_effects": "Mild drowsiness in sensitive individuals, dry mouth, headache.",
                "precautions": "Avoid driving or operating machinery until individual tolerance is established.",
                "warnings": "Avoid concurrent consumption of central nervous system depressants or alcohol.",
                "average_price": 45.00,
                "ingredient": "Cetirizine"
            },
            {
                "brand_name": "Glycomet 500",
                "manufacturer": "USV Pvt Ltd",
                "dosage_form": "Tablet",
                "strength": "500 mg",
                "category": "Antidiabetic",
                "description": "First-line oral antidiabetic therapy for Type 2 Diabetes Mellitus.",
                "common_uses": "Blood sugar regulation in type 2 diabetes and polycystic ovary syndrome (PCOS).",
                "side_effects": "Metallic taste, mild bloating, abdominal cramps, diarrhea.",
                "precautions": "Take with or immediately after meals to reduce gastrointestinal side effects.",
                "warnings": "Risk of lactic acidosis in severe renal or cardiac impairment.",
                "average_price": 24.50,
                "ingredient": "Metformin"
            },
            {
                "brand_name": "Atorva 10mg",
                "manufacturer": "Zydus Lifesciences",
                "dosage_form": "Tablet",
                "strength": "10 mg",
                "category": "Cardiovascular / Statin",
                "description": "Lipid-lowering agent for hypercholesterolemia.",
                "common_uses": "Reduction of LDL cholesterol and prevention of coronary artery disease.",
                "side_effects": "Muscle ache, elevated liver enzymes, mild digestive disturbance.",
                "precautions": "Avoid large quantities of grapefruit juice which interferes with metabolism.",
                "warnings": "Report unexplained muscle pain or brown urine immediately (rhabdomyolysis warning).",
                "average_price": 75.00,
                "ingredient": "Atorvastatin"
            },
            {
                "brand_name": "Omez 20mg",
                "manufacturer": "Dr. Reddy's Laboratories",
                "dosage_form": "Capsule",
                "strength": "20 mg",
                "category": "Antacid / PPI",
                "description": "Proton pump inhibitor for gastroesophageal reflux and acid peptic disorders.",
                "common_uses": "GERD, heartburn, peptic ulcer healing, NSAID-induced gastritis prevention.",
                "side_effects": "Headache, flatulence, constipation, abdominal discomfort.",
                "precautions": "Best swallowed whole 30 to 60 minutes before morning breakfast.",
                "warnings": "Long-term unmonitored use may reduce calcium and vitamin B12 absorption.",
                "average_price": 62.00,
                "ingredient": "Omeprazole"
            },
            {
                "brand_name": "Coumadin 5mg",
                "manufacturer": "Bristol Myers Squibb",
                "dosage_form": "Tablet",
                "strength": "5 mg",
                "category": "Anticoagulant",
                "description": "Blood thinner requiring strict INR monitoring.",
                "common_uses": "Atrial fibrillation, deep vein thrombosis, pulmonary embolism.",
                "side_effects": "Bruising, prolonged bleeding from cuts, nosebleeds.",
                "precautions": "Maintain consistent dietary vitamin K intake (green leafy vegetables).",
                "warnings": "High risk of life-threatening hemorrhage when interacting with NSAIDs or Aspirin.",
                "average_price": 140.00,
                "ingredient": "Warfarin"
            },
            {
                "brand_name": "Calpol 500mg",
                "manufacturer": "GlaxoSmithKline",
                "dosage_form": "Tablet",
                "strength": "500 mg",
                "category": "Analgesic & Antipyretic",
                "description": "Standard paracetamol preparation for fever and headache.",
                "common_uses": "Fever, headache, general discomfort.",
                "side_effects": "Mild nausea, rash.",
                "precautions": "Do not exceed 4g/day.",
                "warnings": "Liver toxicity hazard in overdose.",
                "average_price": 16.50,
                "ingredient": "Paracetamol"
            },
            {
                "brand_name": "Generic Paracetamol 500mg (Jan Aushadhi)",
                "manufacturer": "Bureau of Pharma PSUs of India (Jan Aushadhi)",
                "dosage_form": "Tablet",
                "strength": "500 mg",
                "category": "Analgesic & Antipyretic",
                "description": "Affordable generic quality-assured paracetamol.",
                "common_uses": "Fever, mild-to-moderate aches.",
                "side_effects": "Rare when taken as directed.",
                "precautions": "Take with water after food.",
                "warnings": "Do not exceed daily limit.",
                "average_price": 5.50,
                "ingredient": "Paracetamol"
            },
            {
                "brand_name": "Lipitor 10mg",
                "manufacturer": "Pfizer Ltd",
                "dosage_form": "Tablet",
                "strength": "10 mg",
                "category": "Cardiovascular / Statin",
                "description": "Innovator brand statin for LDL cholesterol reduction.",
                "common_uses": "Dyslipidemia, prevention of atherosclerotic disease.",
                "side_effects": "Myalgia, dyspepsia.",
                "precautions": "Monitor LFT periodically.",
                "warnings": "Report severe muscle weakness.",
                "average_price": 185.00,
                "ingredient": "Atorvastatin"
            },
            {
                "brand_name": "Generic Atorvastatin 10mg (Jan Aushadhi)",
                "manufacturer": "Bureau of Pharma PSUs of India (Jan Aushadhi)",
                "dosage_form": "Tablet",
                "strength": "10 mg",
                "category": "Cardiovascular / Statin",
                "description": "Affordable generic statin for long-term lipid management.",
                "common_uses": "Cholesterol control in cardiac patients.",
                "side_effects": "Mild joint or muscle ache.",
                "precautions": "Take once daily at evening.",
                "warnings": "Avoid grapefruit consumption.",
                "average_price": 18.00,
                "ingredient": "Atorvastatin"
            },
            {
                "brand_name": "Prilosec 20mg",
                "manufacturer": "AstraZeneca",
                "dosage_form": "Capsule",
                "strength": "20 mg",
                "category": "Antacid / PPI",
                "description": "Innovator proton pump inhibitor for severe acid reflux.",
                "common_uses": "Gastroesophageal reflux, erosive esophagitis.",
                "side_effects": "Headache, mild abdominal cramps.",
                "precautions": "Take before morning meal.",
                "warnings": "Avoid prolonged unmonitored therapy.",
                "average_price": 145.00,
                "ingredient": "Omeprazole"
            },
            {
                "brand_name": "Generic Omeprazole 20mg (Jan Aushadhi)",
                "manufacturer": "Bureau of Pharma PSUs of India (Jan Aushadhi)",
                "dosage_form": "Capsule",
                "strength": "20 mg",
                "category": "Antacid / PPI",
                "description": "Low-cost high-potency generic PPI for hyperacidity.",
                "common_uses": "Acid reflux, gastritis prevention.",
                "side_effects": "Occasional flatulence.",
                "precautions": "Swallow whole with plain water.",
                "warnings": "Do not chew or crush capsule pellets.",
                "average_price": 12.00,
                "ingredient": "Omeprazole"
            }
        ]

        for m_data in medicines_list:
            ing_name = m_data.pop("ingredient")
            med = Medicine(**m_data)
            db.add(med)
            db.flush()

            ing = ingredients_data[ing_name]
            bridge = MedicineIngredient(
                medicine_id=med.id,
                ingredient_id=ing.id,
                strength=med.strength
            )
            db.add(bridge)

        db.commit()

        print("Seeding canonical drug interactions...")
        interactions_data = [
            {
                "ing_a": "Aspirin",
                "ing_b": "Ibuprofen",
                "severity_level": "major",
                "description": "Concurrent use significantly increases the risk of severe gastrointestinal ulceration, gastric hemorrhage, and reduces aspirin's cardioprotective antiplatelet effect.",
                "clinical_guidance": "Avoid co-administration. If both are necessary, space ibuprofen intake by at least 8 hours after immediate-release aspirin.",
                "evidence_source": "FDA Safety Alerts & British National Formulary"
            },
            {
                "ing_a": "Aspirin",
                "ing_b": "Warfarin",
                "severity_level": "severe",
                "description": "Synergistic anticoagulant and antiplatelet effects markedly amplify hemorrhagic risk, predisposing patient to major gastrointestinal or intracranial bleeding.",
                "clinical_guidance": "Contraindicated unless specifically monitored by a cardiologist with regular INR titration.",
                "evidence_source": "American Heart Association / CHEST Guidelines"
            },
            {
                "ing_a": "Ibuprofen",
                "ing_b": "Warfarin",
                "severity_level": "severe",
                "description": "NSAIDs damage gastric mucosa, inhibit platelet aggregation, and displace warfarin from plasma proteins, causing dangerous elevations in prothrombin time.",
                "clinical_guidance": "Do not co-prescribe. Use paracetamol for analgesia in anticoagulated patients under supervision.",
                "evidence_source": "Cochrane Clinical Reviews & DailyMed"
            },
            {
                "ing_a": "Atorvastatin",
                "ing_b": "Azithromycin",
                "severity_level": "moderate",
                "description": "Azithromycin can inhibit CYP3A4 hepatic clearance of atorvastatin, increasing systemic statin exposure and elevating the risk of myopathy or rhabdomyolysis.",
                "clinical_guidance": "Temporarily withhold atorvastatin during short antibiotic therapy or monitor closely for unexplained muscle pain.",
                "evidence_source": "Clinical Pharmacokinetics & RxNorm"
            },
            {
                "ing_a": "Metformin",
                "ing_b": "Ciprofloxacin",
                "severity_level": "moderate",
                "description": "Fluoroquinolones can alter blood glucose homeostasis, causing either severe hypoglycemia or hyperglycemia in patients on oral hypoglycemic agents.",
                "clinical_guidance": "Advise patient to monitor blood sugar levels more frequently during antibiotic course.",
                "evidence_source": "FDA Drug Safety Communication"
            }
        ]

        for item in interactions_data:
            ing_a = ingredients_data[item["ing_a"]]
            ing_b = ingredients_data[item["ing_b"]]

            inter = DrugInteraction(
                ingredient_a_id=ing_a.id,
                ingredient_b_id=ing_b.id,
                severity_level=item["severity_level"],
                description=item["description"],
                clinical_guidance=item["clinical_guidance"],
                evidence_source=item["evidence_source"]
            )
            db.add(inter)

        db.commit()

        print("Seeding multilingual medical terms dictionary...")
        dictionary_data = [
            {
                "term_en": "Hypertension",
                "phonetic": "/ˌhaɪ.pərˈten.ʃən/",
                "category": "Cardiovascular",
                "definition_en": "High blood pressure; a chronic medical condition where the blood pressure in the systemic arteries is persistently elevated (typically ≥ 130/80 mmHg).",
                "definition_hi": "उच्च रक्तचाप (हाई ब्लड प्रेशर); एक चिकित्सीय स्थिति जिसमें रक्त वाहिकाओं (धमनियों) में खून का दबाव सामान्य से अधिक हो जाता है।",
                "definition_hinglish": "High blood pressure; jab arteries mein blood ka pressure normal se zyada ho jata hai, jisse heart aur blood vessels par extra stress padta hai.",
                "simple_analogy": "Like a garden hose with too much water pressure running through it, putting stress on the rubber pipe walls."
            },
            {
                "term_en": "Analgesic",
                "phonetic": "/ˌæn.əlˈdʒiː.zɪk/",
                "category": "Pharmacology",
                "definition_en": "A class of medicines designed specifically to relieve pain without causing loss of consciousness (e.g., Paracetamol, Ibuprofen).",
                "definition_hi": "दर्द निवारक दवा (पेन किलर); ऐसी दवाएं जो बिना बेहोश किए शरीर के दर्द को कम या समाप्त करती हैं।",
                "definition_hinglish": "Dard kam karne wali medicine (painkiller); jo body pain, sir dard ya jodon ke dard ko aram deti hai.",
                "simple_analogy": "A mute button for pain signals travelling from injured tissues to your brain."
            },
            {
                "term_en": "Antipyretic",
                "phonetic": "/ˌæn.ti.paɪˈret.ɪk/",
                "category": "Pharmacology",
                "definition_en": "A substance or medicine that reduces fever by resetting the hypothalamus's temperature control center.",
                "definition_hi": "बुखार कम करने वाली दवा; जो शरीर के बढ़े हुए तापमान को नियंत्रित करके सामान्य स्तर पर लाती है।",
                "definition_hinglish": "Bukhar (fever) utarne wali dawa; jo body ke temperature ko normal level par wapas lati hai.",
                "simple_analogy": "Resetting the thermostat in your house when the temperature has climbed too high."
            },
            {
                "term_en": "Antibiotic",
                "phonetic": "/ˌæn.ti.baɪˈɒt.ɪk/",
                "category": "Microbiology",
                "definition_en": "A medicine used to treat bacterial infections by killing bacteria or stopping their growth. Ineffective against viral infections like common cold or flu.",
                "definition_hi": "जीवाणुरोधी दवा; जो बैक्टीरिया से होने वाले संक्रमण को खत्म करती है। यह सर्दी-जुकाम जैसे वायरल संक्रमण पर काम नहीं करती।",
                "definition_hinglish": "Bacteria se hone wale infection ko khatam karne wali dawa. Yeh viral infections (jaise cold ya flu) par bilkul kaam nahi karti.",
                "simple_analogy": "Targeted pest control that only works on weeds (bacteria), but cannot stop rain or weather (viruses)."
            },
            {
                "term_en": "Antihistamine",
                "phonetic": "/ˌæn.tiˈhɪs.tə.miːn/",
                "category": "Allergy & Immunology",
                "definition_en": "A pharmaceutical agent that blocks histamine receptors, relieving allergy symptoms such as sneezing, itching, runny nose, and hives.",
                "definition_hi": "एलर्जी रोधी दवा; जो शरीर में हिस्टामाइन रसायन को रोककर छींक, खुजली और बहती नाक जैसी एलर्जी से राहत दिलाती है।",
                "definition_hinglish": "Allergy rokne wali medicine; jo body mein histamine ko block karti hai taaki sneezing, itching aur runny nose kam ho sake.",
                "simple_analogy": "Shielding your senses from false alarm signals triggered by harmless dust or pollen."
            },
            {
                "term_en": "Contraindication",
                "phonetic": "/ˌkɒn.trəˌɪn.dɪˈkeɪ.ʃən/",
                "category": "Clinical Safety",
                "definition_en": "A specific clinical condition or factor that renders a particular treatment or medicine inadvisable or potentially harmful to the patient.",
                "definition_hi": "निषेध या वर्जित स्थिति; कोई ऐसी शारीरिक स्थिति जिसमें किसी विशेष दवा या उपचार को लेना मरीज के लिए खतरनाक हो सकता है।",
                "definition_hinglish": "Aisi condition jisme koi specific dawa lena mana ya dangerous hota hai (jaise pregnancy mein kuch medicines lena contraindicated hota hai).",
                "simple_analogy": "A red warning stop sign indicating a bridge cannot hold a heavy vehicle."
            },
            {
                "term_en": "Bioavailability",
                "phonetic": "/ˌbaɪ.oʊ.əˌveɪ.ləˈbɪl.ə.ti/",
                "category": "Pharmacokinetics",
                "definition_en": "The proportion and rate of an administered drug that enters the systemic circulation unchanged to produce an active therapeutic effect.",
                "definition_hi": "जैव उपलब्धता; दवा का वह प्रतिशत जो शरीर द्वारा अवशोषित होकर खून में सक्रिय रूप से पहुंचता है।",
                "definition_hinglish": "Dawa ka wo percentage jo khane ke baad sach me blood stream mein pahunch kar kaam karta hai.",
                "simple_analogy": "If you pour 100ml of juice and only 70ml gets absorbed through the filter, the bioavailability is 70%."
            },
            {
                "term_en": "Hepatotoxicity",
                "phonetic": "/ˌhɛp.ə.toʊ.tɒkˈsɪs.ɪ.ti/",
                "category": "Toxicology",
                "definition_en": "Chemical-driven liver damage caused by excessive dosage or adverse reactions to medicines, chemicals, or toxins.",
                "definition_hi": "यकृत विषाक्तता (लिवर की क्षति); अत्यधिक दवा या जहरीले तत्वों के कारण लिवर को पहुंचने वाला नुकसान।",
                "definition_hinglish": "Liver ko dawa ya chemicals se hone wala damage, jaise paracetamol ki heavy overdose lene se liver damage ho sakta hai.",
                "simple_analogy": "Overloading an engine oil filter with thick sludge until it clogs and fails to clean."
            }
        ]

        for t_data in dictionary_data:
            term = MedicalTerm(**t_data)
            db.add(term)

        db.commit()
        print("Database seeded successfully with all clinical entities.")

    finally:
        db.close()

if __name__ == "__main__":
    seed_database()
