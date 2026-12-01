export interface PatientProfile {
  name: string;
  email: string;
  bloodGroup: string;
  allergies: string;
  chronicConditions: string;
  emergencyContact: string;
}

const STORAGE_KEY = 'pharmora_patient_profile';

export const DEFAULT_PROFILE: PatientProfile = {
  name: 'Alisha Nicholls',
  email: 'alisha.nicholls@pharmora.health',
  bloodGroup: 'O+ (Positive)',
  allergies: 'Penicillin, Sulfonamides',
  chronicConditions: 'Mild Hypertension',
  emergencyContact: '+1 (555) 234-8901 (Spouse)',
};

export function loadPatientProfile(): PatientProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    return { ...DEFAULT_PROFILE, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PROFILE;
  }
}

export function savePatientProfile(profile: PatientProfile): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    window.dispatchEvent(new CustomEvent('pharmora-profile-updated', { detail: profile }));
  } catch (e) {
    console.error('Failed to save profile:', e);
  }
}

// Deterministic pharmacological cross-reactivity mapping (non-AI rule-based)
const ALLERGY_CLASS_SYNONYMS: Record<string, string[]> = {
  penicillin: ['penicillin', 'amoxicillin', 'ampicillin', 'augmentin', 'clavulanate', 'piperacillin'],
  sulfa: ['sulfa', 'sulfonamide', 'sulfonamides', 'sulfamethoxazole', 'bactrim', 'septran', 'cotrimoxazole'],
  sulfonamides: ['sulfa', 'sulfonamide', 'sulfonamides', 'sulfamethoxazole', 'bactrim', 'septran'],
  nsaid: ['nsaid', 'ibuprofen', 'brufen', 'aspirin', 'ecosprin', 'diclofenac', 'naproxen', 'aceclofenac'],
  aspirin: ['aspirin', 'ecosprin', 'salicylate', 'acetylsalicylic'],
  ibuprofen: ['ibuprofen', 'brufen', 'nsaid'],
  paracetamol: ['paracetamol', 'acetaminophen', 'dolo', 'crocin', 'calpol'],
  statin: ['statin', 'atorvastatin', 'atorva', 'lipitor', 'rosuvastatin'],
};

/**
 * Checks whether a medicine name, generic salt, or description matches
 * any known drug allergy saved in the user's profile.
 */
export function detectAllergyConflict(
  medicineTerms: (string | undefined | null)[],
  profileAllergies?: string
): string[] {
  const allergiesStr = profileAllergies ?? loadPatientProfile().allergies;
  if (!allergiesStr || !allergiesStr.trim()) return [];

  const userAllergies = allergiesStr
    .split(/[,;\n]+/)
    .map((a) => a.trim().toLowerCase())
    .filter((a) => a.length >= 2);

  const haystack = medicineTerms
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  if (!haystack) return [];

  const matchedAllergies: string[] = [];

  for (const allergy of userAllergies) {
    const relatedTerms = ALLERGY_CLASS_SYNONYMS[allergy] || [allergy];
    if (relatedTerms.some((term) => haystack.includes(term)) || haystack.includes(allergy)) {
      matchedAllergies.push(allergy.charAt(0).toUpperCase() + allergy.slice(1));
    }
  }

  return Array.from(new Set(matchedAllergies));
}
