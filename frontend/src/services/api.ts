/**
 * Pharmora API Service Layer
 * Connects frontend React components to Python FastAPI backend.
 */

const DEFAULT_PROD_API_URL = 'https://pharmora-ist0.onrender.com/api/v1';
const DEFAULT_LOCAL_API_URL = 'http://localhost:8000/api/v1';

const isLocalhost =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL?.trim() ||
  (import.meta.env.PROD || !isLocalhost ? DEFAULT_PROD_API_URL : DEFAULT_LOCAL_API_URL)
).replace(/\/+$/, '');

export interface Ingredient {
  id: string;
  generic_name: string;
  description?: string;
  standard_code?: string;
}

export interface MedicineIngredient {
  id: string;
  strength?: string;
  ingredient: Ingredient;
}

export interface Medicine {
  id: string;
  brand_name: string;
  generic_name?: string;
  manufacturer?: string;
  dosage_form?: string;
  strength?: string;
  category?: string;
  description?: string;
  common_uses?: string;
  side_effects?: string;
  precautions?: string;
  warnings?: string;
  average_price?: number;
  price_inr?: number;
  source_reference?: string;
  created_at: string;
  ingredients: MedicineIngredient[];
}

export interface DetectedInteraction {
  medicine_a_name: string;
  medicine_b_name: string;
  ingredient_a: string;
  ingredient_b: string;
  severity: 'minor' | 'moderate' | 'major' | 'severe';
  description: string;
  clinical_guidance?: string;
  evidence_source?: string;
}

export interface SameIngredientConflict {
  shared_ingredient: string;
  medicines_involved: string[];
  warning_text: string;
}

export interface InteractionCheckResult {
  medicines_checked: string[];
  has_interactions: boolean;
  highest_severity?: string;
  interactions: DetectedInteraction[];
  same_ingredient_conflicts: SameIngredientConflict[];
  clinical_disclaimer: string;
}

export interface CabinetItem {
  id: string;
  user_id: string;
  medicine_id?: string;
  custom_name: string;
  quantity: number;
  expiry_date: string;
  purchase_date?: string;
  batch_number?: string;
  storage_notes?: string;
  is_archived: boolean;
  created_at: string;
  days_until_expiry: number;
  expiry_status: 'expired' | 'expiring_soon' | 'safe';
  is_low_stock: boolean;
}

export interface ReminderItem {
  id: string;
  user_id: string;
  medicine_id?: string;
  medicine_name: string;
  dosage: string;
  reminder_time: string;
  frequency: string;
  start_date?: string;
  end_date?: string;
  is_active: boolean;
  created_at: string;
  today_status: 'taken' | 'skipped' | 'pending';
}

export interface MedicalTerm {
  id: string;
  term_en: string;
  phonetic?: string;
  category?: string;
  definition_en: string;
  definition_hi: string;
  definition_hinglish: string;
  simple_analogy?: string;
}

export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
  role: string;
  created_at: string;
}

export interface AuthTokenResponse {
  access_token: string;
  token_type: string;
  user: AuthUser;
}

const TOKEN_STORAGE_KEY = 'pharmora_access_token';
const USER_STORAGE_KEY = 'pharmora_auth_user';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function getStoredUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setStoredSession(token: string, user: AuthUser): void {
  try {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  } catch {
    // ignore storage quota issues
  }
}

export function clearStoredSession(): void {
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
  } catch {
    // ignore
  }
}

const BACKEND_ROOT_URL = API_BASE_URL.replace(/\/api\/v1$/, '');
const TRANSIENT_STATUS_CODES = new Set([502, 503, 504]);

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Helper fetch wrapper with cold-start retry for sleeping cloud instances
async function apiRequest<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;
  const token = getStoredToken();
  const maxAttempts = 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let response: Response;
    try {
      response = await fetch(url, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...options.headers,
        },
      });
    } catch (err) {
      if (attempt < maxAttempts) {
        await sleep(attempt * 2000);
        continue;
      }
      throw new Error(
        'Cannot reach the Pharmora server right now (it may still be waking up). Please wait a few seconds and try again.'
      );
    }

    if (TRANSIENT_STATUS_CODES.has(response.status) && attempt < maxAttempts) {
      await sleep(attempt * 2000);
      continue;
    }

    if (!response.ok) {
      const errorBody = await response.json().catch(() => ({}));
      throw new Error(errorBody.detail || `HTTP Error ${response.status}`);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return response.json();
  }

  throw new Error('Request failed after retries. Please try again.');
}

export const pharmoraApi = {
  // Pre-warm backend server (helpful when Render free instance is sleeping)
  warmUp: async (): Promise<void> => {
    try {
      await fetch(`${BACKEND_ROOT_URL}/health`, { method: 'GET' });
    } catch {
      // Ignore warm-up errors; interactive requests handle retries & error messaging
    }
  },

  // Authentication
  login: async (email: string, password: string): Promise<AuthTokenResponse> => {
    const res = await apiRequest<AuthTokenResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setStoredSession(res.access_token, res.user);
    return res;
  },

  signup: async (full_name: string, email: string, password: string): Promise<AuthTokenResponse> => {
    const res = await apiRequest<AuthTokenResponse>('/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ full_name, email, password }),
    });
    setStoredSession(res.access_token, res.user);
    return res;
  },

  getMe: () => apiRequest<AuthUser>('/auth/me'),

  logout: () => {
    clearStoredSession();
  },

  // Medicines
  getMedicines: (query?: string, category?: string) => {
    const params = new URLSearchParams();
    if (query) params.append('q', query);
    if (category && category !== 'All') params.append('category', category);
    return apiRequest<{ items: Medicine[]; total: number }>(`/medicines?${params.toString()}`);
  },

  getCategories: () => apiRequest<string[]>('/medicines/categories'),

  getMedicineById: (id: string) => apiRequest<Medicine>(`/medicines/${id}`),

  // Interactions
  checkInteractions: (medicineIds: string[]) =>
    apiRequest<InteractionCheckResult>('/interactions/check', {
      method: 'POST',
      body: JSON.stringify({ medicine_ids: medicineIds }),
    }),

  // Cabinet
  getCabinet: () => apiRequest<CabinetItem[]>('/cabinet'),

  addToCabinet: (item: {
    custom_name: string;
    medicine_id?: string;
    quantity: number;
    expiry_date: string;
    storage_notes?: string;
  }) =>
    apiRequest<CabinetItem>('/cabinet', {
      method: 'POST',
      body: JSON.stringify(item),
    }),

  updateCabinetItem: (id: string, updates: Partial<CabinetItem>) =>
    apiRequest<CabinetItem>(`/cabinet/${id}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    }),

  deleteCabinetItem: (id: string) =>
    apiRequest<void>(`/cabinet/${id}`, {
      method: 'DELETE',
    }),

  // Reminders
  getReminders: () => apiRequest<ReminderItem[]>('/reminders'),

  createReminder: (reminder: {
    medicine_name: string;
    dosage: string;
    reminder_time: string;
    frequency?: string;
  }) =>
    apiRequest<ReminderItem>('/reminders', {
      method: 'POST',
      body: JSON.stringify(reminder),
    }),

  logReminderStatus: (id: string, status: 'taken' | 'skipped') =>
    apiRequest<ReminderItem>(`/reminders/${id}/log`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    }),

  deleteReminder: (id: string) =>
    apiRequest<void>(`/reminders/${id}`, {
      method: 'DELETE',
    }),

  // Dictionary
  searchDictionary: (query?: string, category?: string) => {
    const params = new URLSearchParams();
    if (query) params.append('q', query);
    if (category) params.append('category', category);
    return apiRequest<MedicalTerm[]>(`/dictionary?${params.toString()}`);
  },

  // OCR Scanner
  parseStripOcr: (rawText: string) =>
    apiRequest<any>('/scanner/parse-strip', {
      method: 'POST',
      body: JSON.stringify({ raw_text: rawText }),
    }),

  parsePrescriptionOcr: (rawText: string) =>
    apiRequest<any>('/scanner/parse-prescription', {
      method: 'POST',
      body: JSON.stringify({ raw_text: rawText }),
    }),

  // Side-Effect Diary & Emergency Safety
  getSideEffects: () => apiRequest<any[]>('/side-effects'),

  logSideEffect: (data: { medicine_name: string; symptom: string; severity?: string; notes?: string }) =>
    apiRequest<any>('/side-effects', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  deleteSideEffect: (id: string) =>
    apiRequest<void>(`/side-effects/${id}`, {
      method: 'DELETE',
    }),

  exportClinicalSummary: () => apiRequest<any>('/side-effects/export-summary'),

  // Pricing Comparison
  comparePrices: (param: { medicineId?: string; ingredientName?: string }) => {
    const q = new URLSearchParams();
    if (param.medicineId) q.append('medicine_id', param.medicineId);
    if (param.ingredientName) q.append('ingredient_name', param.ingredientName);
    return apiRequest<any>(`/pricing/compare?${q.toString()}`);
  },

  // Voice AI Assistant
  askVoiceAssistant: (
    query: string,
    preferredLang: string = 'auto',
    contextMedicine: string | null = null,
    userId: string = 'demo-user-id'
  ) =>
    apiRequest<{
      transcript: string;
      spoken_reply: string;
      detected_lang: string;
      action_type: string;
      current_medicine_context?: string;
      navigation_tab?: string;
      reminder_created?: ReminderItem;
      matched_medicine?: any;
      related_medicines?: string[];
      disclaimer: string;
    }>('/voice-assistant/ask', {
      method: 'POST',
      body: JSON.stringify({
        query,
        user_id: userId,
        preferred_lang: preferredLang,
        conversation_context_medicine: contextMedicine,
      }),
    }),
};
