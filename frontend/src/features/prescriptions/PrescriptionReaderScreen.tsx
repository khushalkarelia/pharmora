import React, { useState } from 'react';
import {
  FileText,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Save,
  Clock,
  Pill,
  ShieldCheck,
  ShieldAlert,
  RefreshCw,
  Video,
  Bell,
  Plus
} from 'lucide-react';
import Tesseract from 'tesseract.js';
import { pharmoraApi } from '../../services/api';
import { CameraCaptureModal } from '../../components/common/CameraCaptureModal';
import { detectAllergyConflict } from '../../utils/userProfile';

interface PrescribedDrug {
  id: string;
  name: string;
  dosage: string;
  directions: string;
  duration: string;
  isAmbiguous: boolean;
}

interface PrescriptionReaderScreenProps {
  onCheckInteractions?: (medicineNames: string[]) => void;
  onNavigateReminders?: () => void;
}

function inferReminderTime(directions: string): string {
  const low = directions.toLowerCase();
  if (low.includes('bedtime') || low.includes('night') || low.includes('0-0-1')) return '10:00 PM';
  if (low.includes('evening') || low.includes('lunch') || low.includes('afternoon')) return '01:00 PM';
  return '08:00 AM';
}

function inferFrequency(directions: string): string {
  const low = directions.toLowerCase();
  if (low.includes('twice') || low.includes('1-0-1') || low.includes('bid')) return 'Twice Daily';
  if (low.includes('thrice') || low.includes('1-1-1') || low.includes('tid')) return 'Daily';
  if (low.includes('when') || low.includes('sos') || low.includes('fever')) return 'As Needed';
  return 'Daily';
}

export const PrescriptionReaderScreen: React.FC<PrescriptionReaderScreenProps> = ({
  onCheckInteractions,
  onNavigateReminders,
}) => {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [showCameraModal, setShowCameraModal] = useState(false);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [ocrProgress, setOcrProgress] = useState<number>(0);
  const [ocrStatus, setOcrStatus] = useState<string>('');
  const [prescriptionData, setPrescriptionData] = useState<any | null>(null);
  const [editableDrugs, setEditableDrugs] = useState<PrescribedDrug[]>([]);
  const [unclearLines, setUnclearLines] = useState<string[]>([]);
  const [doctorNotes, setDoctorNotes] = useState<string>('');
  const [savedHistory, setSavedHistory] = useState<any[]>(() => {
    try {
      const stored = localStorage.getItem('pharmora_prescription_history');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const SAMPLE_PRESCRIPTIONS = [
    {
      title: 'General Physician Rx Slip',
      text: `METRO HEALTHCARE CLINIC
Dr. A. Verma, MBBS, MD (Reg No: 48921)
Patient: John Doe | Date: 12-Nov-2026
Diagnosis: Acute Upper Respiratory Tract Infection

Rx:
1. Tab Augmentin 625 Duo - 1 tablet twice daily after meals for 5 days
2. Tab Dolo-650 - 1 tablet thrice daily when fever for 3 days
3. Cap Omez 20mg - 1 capsule once daily before breakfast for 7 days

Advice: Warm saline gargles, plenty of oral fluids. Review after 5 days.
Handwritten Note: ~~~ check temp q6h ~~~`
    },
    {
      title: 'Cardiology Follow-Up Slip',
      text: `HEART & VASCULAR INSTITUTE
Dr. Priya Nair, MD, DM (Cardiology)
Date: 28-Nov-2026

Rx:
1. Tab Ecosprin 75mg - 1 tab after lunch daily for 30 days
2. Tab Atorva 10mg - 1 tab at bedtime daily for 30 days
3. Tab Brufen 400 - 1 tab when joint ache for 5 days

Note: Check lipid profile after 14 days.`
    }
  ];

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      setSelectedImage(dataUrl);
      processPrescriptionImage(dataUrl);
    };
    reader.readAsDataURL(file);
  };

  const handleCameraCaptured = (dataUrl: string) => {
    setShowCameraModal(false);
    setSelectedImage(dataUrl);
    processPrescriptionImage(dataUrl);
  };

  const processPrescriptionImage = async (imageSrc: string) => {
    setIsProcessing(true);
    setOcrProgress(10);
    setOcrStatus('Scanning prescription document...');
    setActionMsg(null);

    try {
      const result = await Tesseract.recognize(imageSrc, 'eng', {
        logger: (m) => {
          if (m.status === 'recognizing text') {
            setOcrStatus('Reading prescription text...');
            setOcrProgress(Math.round(m.progress * 100));
          }
        },
      });

      const extractedText = result.data.text;
      await parsePrescriptionWithBackend(extractedText);
    } catch (err: any) {
      console.error(err);
      setOcrStatus('OCR processing issue. Try uploading a well-lit picture.');
      setIsProcessing(false);
    }
  };

  const parsePrescriptionWithBackend = async (rawText: string) => {
    setIsProcessing(true);
    setOcrStatus('Structuring medicines, directions and ambiguous lines...');
    setActionMsg(null);
    try {
      const parsed = await pharmoraApi.parsePrescriptionOcr(rawText);
      setPrescriptionData(parsed);

      const rawList = parsed.medicines || parsed.prescribed_medicines || [];
      const drugs: PrescribedDrug[] = rawList.map((m: any, idx: number) => ({
        id: `drug-${Date.now()}-${idx}`,
        name: m.medicine_name || m.name || m.brand_name || '',
        dosage: m.dosage || m.strength || '1 Tablet',
        directions: m.frequency || m.directions || m.instructions || 'As directed',
        duration: m.duration || '5 days',
        isAmbiguous: Boolean(m.is_ambiguous) || !m.medicine_name,
      }));

      setEditableDrugs(drugs);
      setUnclearLines(parsed.unclear_segments || []);
      setDoctorNotes(parsed.raw_extracted_text?.slice(0, 350) || rawText.slice(0, 350));
    } catch (err) {
      console.error(err);
      setUnclearLines([rawText.slice(0, 200)]);
      setDoctorNotes(rawText.slice(0, 350));
      setEditableDrugs([]);
    } finally {
      setIsProcessing(false);
      setOcrProgress(100);
    }
  };

  const handleSimulatePreset = async (preset: typeof SAMPLE_PRESCRIPTIONS[0]) => {
    setSelectedImage(null);
    setActionMsg(null);
    await parsePrescriptionWithBackend(preset.text);
  };

  const handleUpdateDrug = (id: string, field: keyof PrescribedDrug, val: string) => {
    setEditableDrugs((prev) =>
      prev.map((d) => (d.id === id ? { ...d, [field]: val } : d))
    );
  };

  const handleAddManualDrug = () => {
    setEditableDrugs((prev) => [
      ...prev,
      {
        id: `drug-${Date.now()}`,
        name: '',
        dosage: '1 Tablet',
        directions: 'Twice daily after food',
        duration: '5 days',
        isAmbiguous: true,
      },
    ]);
  };

  const handleRemoveDrug = (id: string) => {
    setEditableDrugs((prev) => prev.filter((d) => d.id !== id));
  };

  const handleSaveToHistory = () => {
    const record = {
      id: `rx-${Date.now()}`,
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      doctorNotes,
      drugs: editableDrugs,
    };

    const updated = [record, ...savedHistory];
    setSavedHistory(updated);
    try {
      localStorage.setItem('pharmora_prescription_history', JSON.stringify(updated));
    } catch (e) {
      console.error(e);
    }
    setActionMsg('Prescription verified and saved to your archive!');
    setTimeout(() => setActionMsg(null), 3500);
  };

  const handleCreateRemindersFromRx = async () => {
    const validDrugs = editableDrugs.filter((d) => d.name.trim());
    if (validDrugs.length === 0) return;

    try {
      await Promise.all(
        validDrugs.map((drug) =>
          pharmoraApi.createReminder({
            medicine_name: drug.name.trim(),
            dosage: `${drug.dosage} (${drug.duration})`,
            reminder_time: inferReminderTime(drug.directions),
            frequency: inferFrequency(drug.directions),
          })
        )
      );
      setActionMsg(`Scheduled ${validDrugs.length} smart reminder(s) from this prescription!`);
      if (onNavigateReminders) {
        setTimeout(() => onNavigateReminders(), 1200);
      }
    } catch (err: any) {
      alert(err.message || 'Could not create reminders from prescription.');
    }
  };

  // Check Allergy Guard across all prescribed medicines
  const allergyHits = editableDrugs
    .map((d) => ({
      drugName: d.name,
      matches: detectAllergyConflict([d.name]),
    }))
    .filter((entry) => entry.matches.length > 0);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-[24px] bg-white/95 backdrop-blur-md p-6 shadow-xl border border-white/60">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-[#EBF0FC] text-[#3F62D4] mb-2 uppercase tracking-wider">
              <FileText className="w-3.5 h-3.5" />
              <span>Feature 6: Prescription Reader</span>
            </div>
            <h1 className="text-[22px] font-bold text-[#1E293B] tracking-tight">
              Prescription Digitizer & Handwriting Verifier
            </h1>
            <p className="text-[13px] text-[#64748B] mt-1 max-w-2xl">
              Extract prescribed medicines, dosage instructions, and duration. Unclear lines are flagged for manual verification—then schedule reminders or check interactions in one click.
            </p>
          </div>
        </div>

        {/* Preset Evaluation Buttons */}
        <div className="mt-5 pt-4 border-t border-gray-100 flex flex-wrap items-center gap-2.5">
          <span className="text-[11.5px] font-bold uppercase tracking-wider text-gray-400">
            Instant Test Presets:
          </span>
          {SAMPLE_PRESCRIPTIONS.map((preset, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleSimulatePreset(preset)}
              className="px-3 py-1.5 rounded-xl bg-[#F0F4FC] hover:bg-[#E2ECFD] text-[#3754BC] text-[12px] font-semibold transition-colors cursor-pointer border border-[#D5E1F8]"
            >
              {preset.title}
            </button>
          ))}
        </div>
      </div>

      {/* Upload & Scanner Zone */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-[24px] bg-white/95 backdrop-blur-md p-6 shadow-xl border border-white/60 flex flex-col items-center justify-center text-center">
            {selectedImage ? (
              <div className="w-full space-y-3">
                <div className="relative rounded-2xl overflow-hidden border border-gray-200 shadow-inner max-h-[320px] bg-black/5 flex items-center justify-center">
                  <img
                    src={selectedImage}
                    alt="Prescription preview"
                    className="max-h-[300px] object-contain w-full"
                  />
                  {isProcessing && (
                    <div className="absolute inset-0 bg-blue-900/60 backdrop-blur-xs flex flex-col items-center justify-center text-white p-4">
                      <RefreshCw className="w-8 h-8 animate-spin text-white mb-2" />
                      <div className="text-[13px] font-semibold">{ocrStatus}</div>
                      <div className="w-48 bg-white/30 rounded-full h-1.5 mt-3 overflow-hidden">
                        <div
                          className="bg-white h-full transition-all duration-200"
                          style={{ width: `${ocrProgress}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCameraModal(true)}
                    className="px-3.5 py-2 rounded-xl bg-[#EEF2FF] hover:bg-[#E0E7FF] text-[#3F62D4] text-[12px] font-bold cursor-pointer transition-colors inline-flex items-center gap-1.5"
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>Retake Camera</span>
                  </button>
                  <label className="px-3.5 py-2 rounded-xl bg-[#F0F4FC] hover:bg-[#E3ECFB] text-[#3F62D4] text-[12px] font-bold cursor-pointer transition-colors">
                    Upload Another
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedImage(null);
                      setPrescriptionData(null);
                      setEditableDrugs([]);
                      setUnclearLines([]);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 text-[12px] font-medium transition-colors cursor-pointer"
                  >
                    Reset
                  </button>
                </div>
              </div>
            ) : (
              <div className="w-full py-8 border-2 border-dashed border-[#C5D5FA] rounded-2xl bg-[#FBFDFF] hover:bg-[#F4F8FE] transition-colors p-6 flex flex-col items-center">
                <div className="w-14 h-14 rounded-2xl bg-[#EAF0FC] text-[#3F62D4] flex items-center justify-center mb-3">
                  <FileText className="w-7 h-7" />
                </div>
                <h3 className="text-[15px] font-bold text-[#1E293B]">
                  Capture or Upload Prescription Slip
                </h3>
                <p className="text-[12px] text-[#64748B] max-w-xs mt-1 mb-4">
                  Snap a photo with your live camera or upload an image of your paper prescription.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowCameraModal(true)}
                    className="px-4 py-2.5 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-[12.5px] font-bold cursor-pointer transition-colors shadow-md inline-flex items-center gap-2"
                  >
                    <Video className="w-4 h-4" />
                    <span>Live Camera</span>
                  </button>
                  <label className="px-4 py-2.5 rounded-xl bg-[#3E62D8] hover:bg-[#2B4EC0] text-white text-[12.5px] font-bold cursor-pointer transition-colors shadow-md inline-flex items-center gap-2">
                    <Upload className="w-4 h-4" />
                    <span>Choose Image</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            )}

            <div className="mt-4 p-3 rounded-xl bg-[#F7F9FE] text-[11.5px] text-[#5A6482] w-full text-left border border-[#E2E8F8]">
              <div className="font-bold text-[#2A3558] flex items-center gap-1.5 mb-1">
                <ShieldCheck className="w-3.5 h-3.5 text-[#22C55E]" />
                Prescription Safety Guidelines
              </div>
              {prescriptionData?.verification_warning ||
                'Always verify digitized medications against your original physical prescription slip. Never start or stop prescription medications without consulting your doctor or pharmacist.'}
            </div>
          </div>
        </div>

        {/* Digitized Drugs Table & Review */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-[24px] bg-white/95 backdrop-blur-md p-6 shadow-xl border border-white/60">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <Pill className="w-5 h-5 text-[#3E62D8]" />
                <h2 className="text-[17px] font-bold text-[#1E293B]">
                  Extracted Medications ({editableDrugs.length})
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleAddManualDrug}
                  className="px-3 py-1.5 rounded-xl bg-[#F0F4FC] hover:bg-[#E0E7FF] text-[#3F62D4] text-[11.5px] font-bold transition-colors cursor-pointer inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Item</span>
                </button>
                {editableDrugs.length > 0 && (
                  <button
                    type="button"
                    onClick={handleSaveToHistory}
                    className="px-3.5 py-1.5 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-[11.5px] font-bold shadow-sm transition-colors cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save Archive</span>
                  </button>
                )}
              </div>
            </div>

            {actionMsg && (
              <div className="mt-4 p-3 rounded-xl bg-[#E8F8F5] text-[#1D8565] text-[12px] font-bold flex items-center gap-2 border border-[#B9E9DC]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{actionMsg}</span>
              </div>
            )}

            {allergyHits.length > 0 && (
              <div className="mt-4 p-4 rounded-2xl bg-red-50 border-2 border-red-300 text-red-900 flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <div className="text-[12.5px]">
                  <strong className="text-red-800 block">Allergy Guard Warning Detected!</strong>
                  {allergyHits.map((hit, idx) => (
                    <div key={idx}>
                      <strong>{hit.drugName}</strong> may conflict with your listed allergy:{' '}
                      <strong>{hit.matches.join(', ')}</strong>.
                    </div>
                  ))}
                </div>
              </div>
            )}

            {unclearLines.length > 0 && (
              <div className="mt-4 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-[12px] text-amber-900">
                <div className="font-bold flex items-center gap-1.5 mb-1 text-amber-800">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  Unrecognized / Ambiguous Lines Flagged for Review:
                </div>
                <ul className="list-disc list-inside space-y-0.5 text-[11.5px]">
                  {unclearLines.map((line, i) => (
                    <li key={i} className="truncate">{line}</li>
                  ))}
                </ul>
              </div>
            )}

            {editableDrugs.length === 0 ? (
              <div className="py-12 text-center text-gray-400">
                <FileText className="w-10 h-10 mx-auto text-gray-300 mb-2" />
                <p className="text-[13px] font-medium text-gray-500">
                  No prescription processed yet
                </p>
                <p className="text-[11.5px] text-gray-400">
                  Capture a photo, upload an image, or pick a test preset above to parse medicines.
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {editableDrugs.map((drug, index) => (
                  <div
                    key={drug.id}
                    className={`p-4 rounded-2xl border transition-colors ${
                      drug.isAmbiguous || !drug.name
                        ? 'bg-amber-50/50 border-amber-300'
                        : 'bg-[#F8FAFD] border-[#E5EBF8] hover:border-[#3E62D8]/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[11px] font-bold text-[#3E62D8] uppercase tracking-wider">
                        Rx Item #{index + 1}
                      </span>
                      {drug.isAmbiguous || !drug.name ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FEF3C7] text-[#B45309]">
                          <AlertTriangle className="w-3 h-3" />
                          Please Verify Manually
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#DCFCE7] text-[#15803D]">
                          <CheckCircle2 className="w-3 h-3" />
                          Matched Database
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] font-bold text-gray-500 uppercase">
                          Medicine Name & Strength
                        </label>
                        <input
                          type="text"
                          value={drug.name}
                          onChange={(e) => handleUpdateDrug(drug.id, 'name', e.target.value)}
                          placeholder="Enter medicine name"
                          className="w-full mt-1 px-3 py-1.5 rounded-xl bg-white border border-gray-200 text-[13px] font-bold text-[#1E293B] focus:outline-none focus:ring-1 focus:ring-[#3E62D8]"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-gray-500 uppercase">
                          Dosage / Form
                        </label>
                        <input
                          type="text"
                          value={drug.dosage}
                          onChange={(e) => handleUpdateDrug(drug.id, 'dosage', e.target.value)}
                          className="w-full mt-1 px-3 py-1.5 rounded-xl bg-white border border-gray-200 text-[13px] text-[#2A3558] focus:outline-none focus:ring-1 focus:ring-[#3E62D8]"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-gray-500 uppercase">
                          Directions / Frequency
                        </label>
                        <input
                          type="text"
                          value={drug.directions}
                          onChange={(e) => handleUpdateDrug(drug.id, 'directions', e.target.value)}
                          className="w-full mt-1 px-3 py-1.5 rounded-xl bg-white border border-gray-200 text-[13px] text-[#2A3558] focus:outline-none focus:ring-1 focus:ring-[#3E62D8]"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-gray-500 uppercase">
                          Duration
                        </label>
                        <div className="flex items-center gap-2 mt-1">
                          <input
                            type="text"
                            value={drug.duration}
                            onChange={(e) => handleUpdateDrug(drug.id, 'duration', e.target.value)}
                            className="w-full px-3 py-1.5 rounded-xl bg-white border border-gray-200 text-[13px] text-[#2A3558] focus:outline-none focus:ring-1 focus:ring-[#3E62D8]"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveDrug(drug.id)}
                            className="px-2 py-1.5 text-red-500 hover:text-red-700 text-[12px] font-semibold cursor-pointer"
                            title="Remove item"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}

                {/* Connected Action Bar: Rx -> Reminders & Interactions */}
                <div className="pt-3 flex flex-wrap items-center gap-2.5 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={handleCreateRemindersFromRx}
                    className="px-4 py-2 rounded-xl bg-[#3E62D8] hover:bg-[#2B4EC0] text-white text-[12px] font-bold shadow-sm transition-colors cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Bell className="w-4 h-4" />
                    <span>Schedule All Reminders</span>
                  </button>
                  {onCheckInteractions && editableDrugs.length >= 2 && (
                    <button
                      type="button"
                      onClick={() =>
                        onCheckInteractions(editableDrugs.map((d) => d.name).filter(Boolean))
                      }
                      className="px-4 py-2 rounded-xl bg-[#FEF3C7] hover:bg-[#FDE68A] text-[#92400E] text-[12px] font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <ShieldAlert className="w-4 h-4" />
                      <span>Check All Rx Interactions</span>
                    </button>
                  )}
                </div>

                {/* Additional Physician Notes */}
                <div className="pt-2">
                  <label className="text-[11px] font-bold text-gray-500 uppercase">
                    Raw OCR Notes & Advice
                  </label>
                  <textarea
                    rows={3}
                    value={doctorNotes}
                    onChange={(e) => setDoctorNotes(e.target.value)}
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-[#F8FAFD] border border-gray-200 text-[12px] text-[#2A3558] focus:outline-none focus:ring-1 focus:ring-[#3E62D8]"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Past Prescription History */}
          {savedHistory.length > 0 && (
            <div className="rounded-[24px] bg-white/95 backdrop-blur-md p-6 shadow-xl border border-white/60">
              <h3 className="text-[15px] font-bold text-[#1E293B] mb-3 flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#3E62D8]" />
                Saved Prescription Archive ({savedHistory.length})
              </h3>
              <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                {savedHistory.map((rec) => (
                  <div
                    key={rec.id}
                    className="p-3 rounded-xl bg-[#F8FAFD] border border-gray-200 text-[12px] flex items-center justify-between"
                  >
                    <div>
                      <div className="font-bold text-[#2A3558]">
                        Prescription from {rec.date}
                      </div>
                      <div className="text-[11px] text-gray-500">
                        {rec.drugs?.map((d: any) => d.name).join(', ')}
                      </div>
                    </div>
                    <span className="text-[11px] font-semibold text-[#3E62D8]">
                      {rec.drugs?.length} Medicines
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {showCameraModal && (
        <CameraCaptureModal
          title="Capture Prescription Slip"
          onCapture={handleCameraCaptured}
          onClose={() => setShowCameraModal(false)}
        />
      )}
    </div>
  );
};
