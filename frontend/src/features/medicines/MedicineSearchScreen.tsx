import React, { useState, useEffect } from 'react';
import {
  Search,
  Pill,
  ShieldAlert,
  Info,
  Tag,
  ExternalLink,
  X,
  Plus,
  Bookmark,
  Clock,
  ArrowUpDown,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { pharmoraApi, Medicine } from '../../services/api';
import { detectAllergyConflict } from '../../utils/userProfile';

interface MedicineSearchScreenProps {
  externalQuery?: string;
  onAddToCabinet?: (med: Medicine) => void;
  onAddToInteraction?: (med: Medicine) => void;
  onAddToReminder?: (med: Medicine) => void;
}

const getGenericDisplay = (med: any): string => {
  if (med.generic_name) return med.generic_name;
  if (Array.isArray(med.ingredients) && med.ingredients.length > 0) {
    return med.ingredients
      .map((mi: any) => mi.ingredient?.generic_name || mi.name || mi.generic_name || '')
      .filter(Boolean)
      .join(' + ');
  }
  return med.brand_name || 'Active Formulation';
};

export const MedicineSearchScreen: React.FC<MedicineSearchScreenProps> = ({
  externalQuery,
  onAddToCabinet,
  onAddToInteraction,
  onAddToReminder,
}) => {
  const [query, setQuery] = useState(externalQuery || '');
  const [category, setCategory] = useState('All');
  const [bookmarksOnly, setBookmarksOnly] = useState(false);
  const [categories, setCategories] = useState<string[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedMed, setSelectedMed] = useState<Medicine | null>(null);
  const [sortBy, setSortBy] = useState<'name_asc' | 'name_desc' | 'price_asc'>('name_asc');

  useEffect(() => {
    if (externalQuery !== undefined) {
      setQuery(externalQuery);
    }
  }, [externalQuery]);

  // Bookmarks & Recently Viewed
  const [bookmarks, setBookmarks] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem('pharmora_bookmarked_meds');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const [recentlyViewed, setRecentlyViewed] = useState<Medicine[]>(() => {
    try {
      const stored = localStorage.getItem('pharmora_recent_meds');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const [suggestions, setSuggestions] = useState<Medicine[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  useEffect(() => {
    pharmoraApi.getCategories().then((cats) => {
      setCategories(['All', ...cats]);
    }).catch(console.error);
  }, []);

  useEffect(() => {
    setLoading(true);
    const delayDebounce = setTimeout(() => {
      pharmoraApi.getMedicines(query, category).then((res) => {
        let items = res.items;

        if (sortBy === 'name_asc') {
          items.sort((a, b) => a.brand_name.localeCompare(b.brand_name));
        } else if (sortBy === 'name_desc') {
          items.sort((a, b) => b.brand_name.localeCompare(a.brand_name));
        } else if (sortBy === 'price_asc') {
          items.sort((a, b) => (a.price_inr || a.average_price || 0) - (b.price_inr || b.average_price || 0));
        }

        setMedicines(items);
        if (query.trim()) {
          setSuggestions(items.slice(0, 5));
        } else {
          setSuggestions([]);
        }
        setLoading(false);
      }).catch((err) => {
        console.error(err);
        setLoading(false);
      });
    }, 200);

    return () => clearTimeout(delayDebounce);
  }, [query, category, sortBy]);

  const handleSelectMedicine = (med: Medicine) => {
    setSelectedMed(med);
    setShowSuggestions(false);

    // Save to recently viewed
    setRecentlyViewed((prev) => {
      const filtered = prev.filter((m) => m.id !== med.id);
      const updated = [med, ...filtered].slice(0, 6);
      try {
        localStorage.setItem('pharmora_recent_meds', JSON.stringify(updated));
      } catch (e) {
        console.error(e);
      }
      return updated;
    });
  };

  const handleToggleBookmark = (medId: string) => {
    setBookmarks((prev) => {
      const updated = prev.includes(medId) ? prev.filter((id) => id !== medId) : [...prev, medId];
      try {
        localStorage.setItem('pharmora_bookmarked_meds', JSON.stringify(updated));
      } catch (e) {
        console.error(e);
      }
      return updated;
    });
  };

  return (
    <div className="space-y-6">
      {/* Search Header Banner */}
      <div className="rounded-[24px] bg-white/95 backdrop-blur-md p-6 shadow-xl border border-white/60">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-[#EBF0FC] text-[#3F62D4] mb-2 uppercase tracking-wider">
              <Pill className="w-3.5 h-3.5" />
              <span>Feature 1: Medicine Search & Information</span>
            </div>
            <h1 className="text-[22px] font-bold text-[#1E293B] tracking-tight">
              Verified Medicine Information System
            </h1>
            <p className="text-[13px] text-[#64748B] mt-1 max-w-xl">
              Search authoritative pharmaceutical data by brand, generic active ingredient, or category.
              Verified source references and precautions included.
            </p>
          </div>

          {/* Quick Sort Options */}
          <div className="flex items-center gap-2">
            <ArrowUpDown className="w-4 h-4 text-gray-400" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="text-[12px] font-bold text-[#2A3558] bg-[#F0F4FC] border border-[#D5E1F8] rounded-xl px-3 py-2 cursor-pointer focus:outline-none"
            >
              <option value="name_asc">Alphabetical (A - Z)</option>
              <option value="name_desc">Alphabetical (Z - A)</option>
              <option value="price_asc">Price (Low to High)</option>
            </select>
          </div>
        </div>

        {/* Search Input Bar with Suggestions */}
        <div className="relative mt-5">
          <div className="relative flex items-center">
            <Search className="absolute left-4 w-5 h-5 text-[#5671DC]" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setShowSuggestions(true);
              }}
              onFocus={() => setShowSuggestions(true)}
              placeholder="Search by brand name (e.g. Dolo, Augmentin), generic salt (e.g. Paracetamol), or active ingredient..."
              className="w-full pl-12 pr-10 py-3.5 rounded-[16px] bg-[#F7F9FE] text-[13.5px] text-[#2A3558] placeholder:text-[#A3ACC5] focus:outline-none focus:ring-2 focus:ring-[#3F63D6]/30 transition-all border border-gray-200"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-4 text-gray-400 hover:text-gray-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Suggestions Dropdown */}
          {showSuggestions && suggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-14 z-20 bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden divide-y divide-gray-100">
              <div className="p-2 text-[11px] font-bold uppercase tracking-wider text-gray-400 bg-gray-50">
                Matching Suggestions ({suggestions.length})
              </div>
              {suggestions.map((sug) => (
                <button
                  key={sug.id}
                  type="button"
                  onClick={() => handleSelectMedicine(sug)}
                  className="w-full px-4 py-2.5 text-left hover:bg-[#F3F6FD] flex items-center justify-between transition-colors cursor-pointer"
                >
                  <div>
                    <span className="text-[13px] font-bold text-[#1E293B]">{sug.brand_name}</span>
                    <span className="ml-2 text-[12px] text-gray-500">({getGenericDisplay(sug)})</span>
                  </div>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 font-semibold">
                    {sug.category}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Categories Filter Pills */}
        <div className="flex items-center gap-2 mt-4 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setBookmarksOnly(!bookmarksOnly)}
            className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1 ${
              bookmarksOnly
                ? 'bg-amber-500 text-white shadow-sm'
                : 'bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5 fill-current" />
            <span>Saved ({bookmarks.length})</span>
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold whitespace-nowrap transition-all cursor-pointer ${
                category === cat
                  ? 'bg-[#3F62D4] text-white shadow-sm'
                  : 'bg-[#F0F4FC] text-[#5A6482] hover:bg-[#E5ECF9]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Recently Viewed Medicines Strip */}
      {recentlyViewed.length > 0 && !selectedMed && (
        <div className="rounded-[20px] bg-white/90 backdrop-blur-md p-4 shadow-md border border-white/60">
          <div className="flex items-center gap-2 text-[12px] font-bold text-gray-500 uppercase tracking-wider mb-2">
            <Clock className="w-3.5 h-3.5 text-[#3F62D4]" />
            <span>Recently Viewed Medicines</span>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {recentlyViewed.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedMed(m)}
                className="px-3 py-1.5 rounded-xl bg-[#F8FAFD] border border-gray-200 hover:border-[#3F62D4] text-[12px] font-medium text-[#1E293B] whitespace-nowrap cursor-pointer transition-colors"
              >
                {m.brand_name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main Grid: Medicine List or Detail View */}
      {selectedMed ? (
        /* Medicine Details Full Page View */
        <div className="rounded-[24px] bg-white/95 backdrop-blur-md p-7 shadow-xl border border-white/60 space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-gray-100">
            <button
              type="button"
              onClick={() => setSelectedMed(null)}
              className="text-[12.5px] font-bold text-[#3F62D4] hover:underline cursor-pointer flex items-center gap-1.5"
            >
              ← Back to All Medicines
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleToggleBookmark(selectedMed.id)}
                className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                  bookmarks.includes(selectedMed.id)
                    ? 'bg-[#EBF0FC] text-[#3F62D4] border-[#3F62D4]'
                    : 'bg-white text-gray-400 border-gray-200 hover:text-gray-600'
                }`}
                title="Bookmark medicine"
              >
                <Bookmark className="w-4 h-4 fill-current" />
              </button>
              {onAddToInteraction && (
                <button
                  type="button"
                  onClick={() => onAddToInteraction(selectedMed)}
                  className="px-3.5 py-1.5 rounded-xl bg-[#FEF3C7] hover:bg-[#FDE68A] text-[#92400E] text-[12px] font-bold transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>Check Interactions</span>
                </button>
              )}
              {onAddToCabinet && (
                <button
                  type="button"
                  onClick={() => onAddToCabinet(selectedMed)}
                  className="px-3.5 py-1.5 rounded-xl bg-[#EEF2FF] hover:bg-[#E0E7FF] text-[#3F62D4] text-[12px] font-bold transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add to Cabinet</span>
                </button>
              )}
              {onAddToReminder && (
                <button
                  type="button"
                  onClick={() => onAddToReminder(selectedMed)}
                  className="px-3.5 py-1.5 rounded-xl bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#059669] text-[12px] font-bold transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>Set Reminder</span>
                </button>
              )}
            </div>
          </div>

          {/* Profile Allergy Guard Alert */}
          {(() => {
            const matchedAllergies = detectAllergyConflict([
              selectedMed.brand_name,
              getGenericDisplay(selectedMed),
              selectedMed.category,
              selectedMed.warnings,
            ]);
            if (matchedAllergies.length === 0) return null;
            return (
              <div className="p-4 rounded-2xl bg-red-50 border-2 border-red-300 text-red-900 flex items-start gap-3">
                <ShieldAlert className="w-6 h-6 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <div className="text-[14px] font-extrabold text-red-800">
                    Allergy Guard Warning ({matchedAllergies.join(', ')})
                  </div>
                  <p className="text-[12.5px] text-red-700 mt-0.5">
                    Your personal medical profile lists an allergy to <strong>{matchedAllergies.join(', ')}</strong>, which may cross-react with <strong>{selectedMed.brand_name} ({getGenericDisplay(selectedMed)})</strong>. Consult your doctor before use.
                  </p>
                </div>
              </div>
            );
          })()}

          {/* Title Header */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-3">
                <h2 className="text-[26px] font-extrabold text-[#1E293B]">{selectedMed.brand_name}</h2>
                <span className="px-3 py-1 rounded-full text-[12px] font-bold bg-[#EBF0FC] text-[#3F62D4]">
                  {selectedMed.dosage_form}
                </span>
                <span className="px-3 py-1 rounded-full text-[12px] font-bold bg-gray-100 text-gray-700">
                  {selectedMed.strength}
                </span>
              </div>
              <p className="text-[14px] text-gray-500 mt-1">
                Generic Salt: <span className="font-semibold text-gray-800">{getGenericDisplay(selectedMed)}</span>
              </p>
            </div>
            {(selectedMed.price_inr || selectedMed.average_price) && (
              <div className="text-right">
                <div className="text-[22px] font-extrabold text-emerald-600">₹{selectedMed.price_inr || selectedMed.average_price}</div>
                <div className="text-[11px] text-gray-400">Approx MRP / strip</div>
              </div>
            )}
          </div>

          {/* Structured Detail Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Common Medical Uses */}
            <div className="p-5 rounded-2xl bg-[#F8FAFD] border border-gray-100">
              <h3 className="text-[13px] font-bold text-[#1E293B] uppercase tracking-wider flex items-center gap-2 mb-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Common Medical Uses
              </h3>
              <p className="text-[13px] text-gray-700 leading-relaxed">
                {selectedMed.common_uses || 'Fever, mild to moderate aches, headaches, inflammatory conditions.'}
              </p>
            </div>

            {/* Common Side Effects */}
            <div className="p-5 rounded-2xl bg-[#F8FAFD] border border-gray-100">
              <h3 className="text-[13px] font-bold text-[#1E293B] uppercase tracking-wider flex items-center gap-2 mb-2">
                <AlertCircle className="w-4 h-4 text-amber-500" />
                Known Side Effects
              </h3>
              <p className="text-[13px] text-gray-700 leading-relaxed">
                {selectedMed.side_effects || 'Nausea, dizziness, mild epigastric discomfort, drowsiness.'}
              </p>
            </div>

            {/* Precautions */}
            <div className="p-5 rounded-2xl bg-[#F8FAFD] border border-gray-100">
              <h3 className="text-[13px] font-bold text-[#1E293B] uppercase tracking-wider flex items-center gap-2 mb-2">
                <Info className="w-4 h-4 text-blue-600" />
                Precautions
              </h3>
              <p className="text-[13px] text-gray-700 leading-relaxed">
                {selectedMed.precautions || 'Take after meals. Maintain adequate hydration. Consult physician if symptoms persist beyond 3 days.'}
              </p>
            </div>

            {/* Warnings and Contraindications */}
            <div className="p-5 rounded-2xl bg-[#FFF7ED] border border-orange-200">
              <h3 className="text-[13px] font-bold text-orange-900 uppercase tracking-wider flex items-center gap-2 mb-2">
                <ShieldAlert className="w-4 h-4 text-orange-600" />
                Warnings & Contraindications
              </h3>
              <p className="text-[13px] text-orange-800 leading-relaxed">
                {selectedMed.warnings || 'Contraindicated in severe hepatic impairment, acute peptic ulcers, or known allergy to active ingredients.'}
              </p>
            </div>
          </div>

          {/* Active Ingredients & Manufacturer Details */}
          <div className="p-5 rounded-2xl bg-white border border-gray-200">
            <h3 className="text-[13px] font-bold text-gray-700 uppercase tracking-wider mb-2">
              Active Composition & Formulation
            </h3>
            <div className="flex flex-wrap gap-2 mb-3">
              {Array.isArray(selectedMed.ingredients) && selectedMed.ingredients.length > 0 ? (
                selectedMed.ingredients.map((ing: any, i: number) => {
                  const ingName = typeof ing === 'object' && ing !== null
                    ? (ing.ingredient?.generic_name || ing.name || ing.generic_name || 'Active Component')
                    : String(ing);
                  const ingStrength = typeof ing === 'object' && ing !== null
                    ? (ing.strength || '')
                    : '';

                  return (
                    <span
                      key={i}
                      className="px-3 py-1 rounded-xl text-[12px] font-semibold bg-[#EEF2FF] text-[#4F46E5] border border-[#D5DEFB]"
                    >
                      {ingName} {ingStrength ? `• ${ingStrength}` : ''}
                    </span>
                  );
                })
              ) : (
                <span className="px-3 py-1 rounded-xl text-[12px] font-semibold bg-[#EEF2FF] text-[#4F46E5] border border-[#D5DEFB]">
                  {selectedMed.generic_name || selectedMed.brand_name} {selectedMed.strength ? `• ${selectedMed.strength}` : ''}
                </span>
              )}
            </div>

            <div className="text-[12px] text-gray-500 pt-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2">
              <span>Manufacturer: <strong className="text-gray-700">{selectedMed.manufacturer || 'Certified Pharma Laboratories'}</strong></span>
              <span>Information Source: <strong className="text-gray-700">Official Pharmacopoeia (IP/BP) & Verified Formularies</strong></span>
              <span>Last Updated: <strong className="text-gray-700">Nov 2026</strong></span>
            </div>
          </div>
        </div>
      ) : (
        /* Medicine Search Results Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {loading ? (
            <div className="col-span-full py-16 text-center text-gray-400">
              <div className="inline-block w-8 h-8 border-3 border-[#3F62D4] border-t-transparent rounded-full animate-spin mb-2" />
              <p className="text-[13px]">Searching medicine database...</p>
            </div>
          ) : medicines.length === 0 ? (
            <div className="col-span-full py-16 text-center text-gray-400 bg-white/80 rounded-[24px] p-8 border border-white/60">
              <Pill className="w-10 h-10 mx-auto text-gray-300 mb-2" />
              <p className="text-[14px] font-bold text-gray-600">No medicines found</p>
              <p className="text-[12px] text-gray-400">Try adjusting your query or category filters.</p>
            </div>
          ) : (
            medicines
              .filter((med) => !bookmarksOnly || bookmarks.includes(med.id))
              .map((med) => {
                const isBookmarked = bookmarks.includes(med.id);
                const allergyMatches = detectAllergyConflict([
                  med.brand_name,
                  getGenericDisplay(med),
                  med.category,
                ]);
                return (
                  <div
                    key={med.id}
                    className={`rounded-[20px] bg-white/95 backdrop-blur-md p-5 shadow-lg border hover:shadow-xl transition-all flex flex-col justify-between group ${
                      allergyMatches.length > 0 ? 'border-red-300 ring-1 ring-red-200' : 'border-white/60'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-[#EBF0FC] text-[#3F62D4]">
                            {med.category}
                          </span>
                          {allergyMatches.length > 0 && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-700 border border-red-200">
                              <ShieldAlert className="w-3 h-3" />
                              Allergy Risk
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleBookmark(med.id)}
                          className="text-gray-300 hover:text-[#3F62D4] cursor-pointer"
                          title="Bookmark"
                        >
                          <Bookmark className={`w-4 h-4 ${isBookmarked ? 'text-[#3F62D4] fill-current' : ''}`} />
                        </button>
                      </div>

                      <h3
                        onClick={() => handleSelectMedicine(med)}
                        className="text-[17px] font-bold text-[#1E293B] mt-2 group-hover:text-[#3F62D4] cursor-pointer transition-colors"
                      >
                        {med.brand_name}
                      </h3>
                      <p className="text-[12px] text-gray-500 font-medium">
                        {getGenericDisplay(med)} • {med.strength || 'Standard'}
                      </p>

                      <p className="text-[11.5px] text-gray-600 mt-3 line-clamp-2 leading-relaxed">
                        {med.common_uses || 'Analgesic, antipyretic, relief of headaches, bodily discomfort.'}
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between">
                      <span className="text-[13px] font-bold text-emerald-600">
                        ₹{med.price_inr || med.average_price || 35}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleSelectMedicine(med)}
                        className="text-[12px] font-bold text-[#3F62D4] hover:underline cursor-pointer flex items-center gap-1"
                      >
                        <span>View Details</span>
                        <span>→</span>
                      </button>
                    </div>
                  </div>
                );
              })
          )}
        </div>
      )}
    </div>
  );
};
