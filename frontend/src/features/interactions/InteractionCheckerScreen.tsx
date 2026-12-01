import React, { useState, useEffect } from 'react';
import { AlertTriangle, ShieldCheck, ShieldAlert, CheckCircle2, X, Plus, Info } from 'lucide-react';
import { pharmoraApi, Medicine, InteractionCheckResult } from '../../services/api';
import { detectAllergyConflict } from '../../utils/userProfile';

interface InteractionCheckerScreenProps {
  preselectedMed?: Medicine | null;
  preselectedNames?: string[] | null;
}

export const InteractionCheckerScreen: React.FC<InteractionCheckerScreenProps> = ({
  preselectedMed,
  preselectedNames,
}) => {
  const [allMedicines, setAllMedicines] = useState<Medicine[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<InteractionCheckResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    pharmoraApi
      .getMedicines()
      .then((res) => {
        setAllMedicines(res.items);

        const initialIds: string[] = [];
        if (preselectedMed) {
          initialIds.push(preselectedMed.id);
        }
        if (preselectedNames && preselectedNames.length > 0) {
          for (const rawName of preselectedNames) {
            const firstWord = rawName.toLowerCase().split(/[\s\-\(]+/)[0];
            if (!firstWord || firstWord.length < 3) continue;
            const match = res.items.find(
              (m) =>
                m.brand_name.toLowerCase().includes(firstWord) ||
                firstWord.includes(m.brand_name.toLowerCase().split(/[\s\-]+/)[0])
            );
            if (match && !initialIds.includes(match.id)) {
              initialIds.push(match.id);
            }
          }
        }

        if (initialIds.length > 0) {
          setSelectedIds(initialIds);
          if (initialIds.length >= 2) {
            setLoading(true);
            pharmoraApi
              .checkInteractions(initialIds)
              .then(setResult)
              .catch((err) => setErrorMsg(err.message || 'Error evaluating interactions.'))
              .finally(() => setLoading(false));
          }
        }
      })
      .catch(console.error);
  }, [preselectedMed, preselectedNames]);

  const toggleSelectMedicine = (medId: string) => {
    setResult(null);
    setErrorMsg(null);
    setSelectedIds((prev) =>
      prev.includes(medId) ? prev.filter((id) => id !== medId) : [...prev, medId]
    );
  };

  const handleRunCheck = async () => {
    if (selectedIds.length < 2) {
      setErrorMsg('Please select at least 2 medicines to evaluate drug-drug interactions.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await pharmoraApi.checkInteractions(selectedIds);
      setResult(res);
    } catch (err: any) {
      setErrorMsg(err.message || 'Error evaluating interactions.');
    } finally {
      setLoading(false);
    }
  };

  const getSeverityBadge = (sev: string) => {
    switch (sev.toLowerCase()) {
      case 'severe':
        return {
          bg: 'bg-red-600 text-white',
          border: 'border-red-500',
          label: 'Severe Danger',
          icon: ShieldAlert,
        };
      case 'major':
        return {
          bg: 'bg-orange-500 text-white',
          border: 'border-orange-400',
          label: 'Major Hazard',
          icon: AlertTriangle,
        };
      case 'moderate':
        return {
          bg: 'bg-amber-500 text-white',
          border: 'border-amber-400',
          label: 'Moderate Caution',
          icon: AlertTriangle,
        };
      default:
        return {
          bg: 'bg-blue-500 text-white',
          border: 'border-blue-400',
          label: 'Minor Interaction',
          icon: Info,
        };
    }
  };

  return (
    <div className="space-y-6">
      {/* Selector & Action Card */}
      <div className="rounded-[24px] bg-white/92 backdrop-blur-md p-6 shadow-xl border border-white/60">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-[20px] font-bold text-[#1E293B] tracking-tight">Drug Interaction Checker</h2>
            <p className="text-[13px] text-[#64748B]">
              Select multiple medicines to check pairwise compatibility and active ingredient double-dosing hazards.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRunCheck}
            disabled={selectedIds.length < 2 || loading}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#3E62D8] to-[#2B4FC2] text-white text-[13px] font-bold shadow-md hover:shadow-lg disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer flex items-center gap-2"
          >
            {loading ? (
              <span>Analyzing Pharmacology...</span>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4" />
                <span>Check ({selectedIds.length} Selected)</span>
              </>
            )}
          </button>
        </div>

        {errorMsg && (
          <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[12.5px] font-medium flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Selected Medicines Chips */}
        <div className="mt-5 pt-4 border-t border-gray-100">
          <span className="text-[11.5px] font-bold uppercase tracking-wider text-gray-400 block mb-2">
            Selected Medicines ({selectedIds.length})
          </span>
          {selectedIds.length === 0 ? (
            <p className="text-[13px] text-gray-400 italic">No medicines selected yet. Click any medicine below to add.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {selectedIds.map((id) => {
                const med = allMedicines.find((m) => m.id === id);
                if (!med) return null;
                return (
                  <span
                    key={id}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EEF2FF] border border-[#C7D2FE] text-[#312E81] text-[12.5px] font-bold shadow-xs"
                  >
                    <span>{med.brand_name}</span>
                    <button
                      type="button"
                      onClick={() => toggleSelectMedicine(id)}
                      className="p-0.5 rounded-full hover:bg-[#C7D2FE]/60 text-gray-500 hover:text-gray-800"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                );
              })}
            </div>
          )}
        </div>

        {/* Profile Allergy Guard on Selected Medicines */}
        {(() => {
          const selectedMeds = selectedIds
            .map((id) => allMedicines.find((m) => m.id === id))
            .filter(Boolean) as Medicine[];
          const hits = selectedMeds
            .map((m) => ({
              brand: m.brand_name,
              allergies: detectAllergyConflict([
                m.brand_name,
                m.category,
                ...(m.ingredients || []).map((i) => i.ingredient?.generic_name),
              ]),
            }))
            .filter((h) => h.allergies.length > 0);
          if (hits.length === 0) return null;
          return (
            <div className="mt-4 p-3.5 rounded-2xl bg-red-50 border border-red-300 text-red-900 text-[12.5px] flex items-start gap-2.5">
              <ShieldAlert className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <div>
                <strong className="text-red-800 block">Profile Allergy Conflict Detected</strong>
                {hits.map((h, i) => (
                  <div key={i}>
                    <strong>{h.brand}</strong> matches your listed allergy to{' '}
                    <strong>{h.allergies.join(', ')}</strong>.
                  </div>
                ))}
              </div>
            </div>
          );
        })()}

        {/* Quick Add Grid */}
        <div className="mt-5 pt-4 border-t border-gray-100">
          <span className="text-[11.5px] font-bold uppercase tracking-wider text-gray-400 block mb-2.5">
            Select from Verified Database:
          </span>
          <div className="flex flex-wrap gap-2">
            {allMedicines.map((med) => {
              const isSelected = selectedIds.includes(med.id);
              return (
                <button
                  key={med.id}
                  type="button"
                  onClick={() => toggleSelectMedicine(med.id)}
                  className={`px-3 py-1.5 rounded-xl text-[12px] font-semibold border transition-all cursor-pointer flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-[#3E62D8] text-white border-[#3E62D8] shadow-xs'
                      : 'bg-white text-gray-700 border-gray-200 hover:border-blue-400 hover:bg-blue-50/50'
                  }`}
                >
                  {isSelected ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5 text-gray-400" />}
                  <span>{med.brand_name}</span>
                  <span className="text-[10.5px] opacity-75">({med.strength})</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Analysis Results Display */}
      {result && (
        <div className="space-y-4 animate-fade-in">
          {/* Highest Severity Banner */}
          {result.has_interactions ? (
            <div
              className={`rounded-[24px] p-6 shadow-xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${
                result.highest_severity === 'severe'
                  ? 'bg-red-500 text-white border-red-600'
                  : result.highest_severity === 'major'
                  ? 'bg-orange-500 text-white border-orange-600'
                  : 'bg-amber-500 text-white border-amber-600'
              }`}
            >
              <div className="flex items-center gap-3">
                <ShieldAlert className="w-8 h-8 shrink-0" />
                <div>
                  <h3 className="text-[18px] font-bold tracking-tight">
                    {result.highest_severity?.toUpperCase()} RISK DETECTED
                  </h3>
                  <p className="text-[13px] opacity-90">
                    Found {result.interactions.length} clinical drug interaction(s) and {result.same_ingredient_conflicts.length} duplicate ingredient warning(s).
                  </p>
                </div>
              </div>
              <span className="px-3.5 py-1.5 rounded-full bg-white/20 backdrop-blur-xs text-[12px] font-bold uppercase tracking-wider">
                Action Required
              </span>
            </div>
          ) : (
            <div className="rounded-[24px] bg-[#10B981] text-white p-6 shadow-xl border border-emerald-600 flex items-center gap-3">
              <CheckCircle2 className="w-8 h-8 shrink-0" />
              <div>
                <h3 className="text-[18px] font-bold">No Known Interactions Found in Database</h3>
                <p className="text-[13px] opacity-90">
                  No verified pharmacologic conflicts were identified between the selected medications in current clinical tables.
                </p>
              </div>
            </div>
          )}

          {/* Double-Dosing Shield Warnings (Innovative Feature) */}
          {result.same_ingredient_conflicts.length > 0 && (
            <div className="rounded-[22px] bg-amber-50 border-2 border-amber-300 p-5 shadow-md">
              <div className="flex items-center gap-2 text-amber-800 font-bold text-[14px] mb-2">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
                <span>Double-Dosing Shield Alert (Active Ingredient Duplication)</span>
              </div>
              <div className="space-y-2">
                {result.same_ingredient_conflicts.map((conflict, i) => (
                  <div key={i} className="p-3.5 rounded-xl bg-white border border-amber-200 text-[12.5px] text-amber-900 leading-relaxed">
                    <p className="font-semibold text-amber-950 mb-1">
                      ⚠️ Shared Ingredient: {conflict.shared_ingredient}
                    </p>
                    <p>{conflict.warning_text}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Pairwise Interaction Cards */}
          {result.interactions.map((inter, idx) => {
            const badge = getSeverityBadge(inter.severity);
            const Icon = badge.icon;
            return (
              <div
                key={idx}
                className="rounded-[22px] bg-white/95 backdrop-blur-md p-6 shadow-lg border border-gray-100 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-gray-100">
                  <div className="flex items-center gap-2">
                    <span className="text-[15px] font-bold text-[#1E293B]">
                      {inter.medicine_a_name} <span className="text-gray-400 font-normal">↔</span> {inter.medicine_b_name}
                    </span>
                    <span className="text-[12px] text-gray-500 font-medium">
                      ({inter.ingredient_a} + {inter.ingredient_b})
                    </span>
                  </div>
                  <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider self-start sm:self-auto ${badge.bg}`}>
                    <Icon className="w-3.5 h-3.5" />
                    <span>{badge.label}</span>
                  </span>
                </div>

                <div className="text-[13px] text-[#334155] space-y-2 leading-relaxed">
                  <p><strong>Clinical Mechanism:</strong> {inter.description}</p>
                  {inter.clinical_guidance && (
                    <div className="p-3 rounded-xl bg-[#F8FAFC] border border-gray-200 text-[#1E293B] text-[12.5px]">
                      <strong>Medical Guidance:</strong> {inter.clinical_guidance}
                    </div>
                  )}
                  {inter.evidence_source && (
                    <p className="text-[11px] text-gray-400 pt-1">
                      Source: {inter.evidence_source}
                    </p>
                  )}
                </div>
              </div>
            );
          })}

          {/* Legal Medical Safety Disclaimer */}
          <div className="rounded-[20px] bg-white/90 backdrop-blur-md p-4 text-[12px] text-[#475569] border border-gray-200 flex items-start gap-2.5 shadow-sm">
            <Info className="w-4 h-4 text-[#3E62D8] shrink-0 mt-0.5" />
            <p className="leading-snug">{result.clinical_disclaimer}</p>
          </div>
        </div>
      )}
    </div>
  );
};
