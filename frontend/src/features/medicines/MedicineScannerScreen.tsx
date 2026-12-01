import React, { useState } from 'react';
import {
  Camera,
  Upload,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  FileText,
  Pill,
  Save,
  RefreshCw,
  Check,
  Video
} from 'lucide-react';
import Tesseract from 'tesseract.js';
import { pharmoraApi } from '../../services/api';
import { CameraCaptureModal } from '../../components/common/CameraCaptureModal';
import { detectAllergyConflict } from '../../utils/userProfile';

function normalizeExpiryToIso(raw: string): string {
  const val = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(val)) return val;
  const mmYyyy = val.match(/^(\d{1,2})[\/\-](\d{4})$/);
  if (mmYyyy) {
    const month = mmYyyy[1].padStart(2, '0');
    return `${mmYyyy[2]}-${month}-28`;
  }
  const mmYy = val.match(/^(\d{1,2})[\/\-](\d{2})$/);
  if (mmYy) {
    const month = mmYy[1].padStart(2, '0');
    return `20${mmYy[2]}-${month}-28`;
  }
  return val;
}

export const MedicineScannerScreen: React.FC = () => {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [showCameraModal, setShowCameraModal] = useState(false);
  const [ocrStatus, setOcrStatus] = useState<string>('');
  const [ocrProgress, setOcrProgress] = useState<number>(0);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [stripResult, setStripResult] = useState<any | null>(null);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [saveErrorMsg, setSaveErrorMsg] = useState<string | null>(null);

  // Editable verification fields
  const [verifiedName, setVerifiedName] = useState('');
  const [verifiedGeneric, setVerifiedGeneric] = useState('');
  const [verifiedStrength, setVerifiedStrength] = useState('');
  const [verifiedExpiry, setVerifiedExpiry] = useState('');
  const [verifiedBatch, setVerifiedBatch] = useState('');
  const [verifiedMfg, setVerifiedMfg] = useState('');

  const SAMPLE_STRIPS = [
    {
      title: 'Dolo-650 Paracetamol Strip',
      text: 'Dolo-650 Tablets Paracetamol Tablets IP 650 mg B.No. D24982 Mfd by Micro Labs Limited EXP. 10/2027'
    },
    {
      title: 'Augmentin 625 Duo Box',
      text: 'Augmentin 625 Duo Amoxicillin and Potassium Clavulanate Tablets IP 500mg/125mg B.No. AG9023 GlaxoSmithKline Pharmaceuticals Ltd EXP: 08/2026'
    },
    {
      title: 'Pan-D Gastro-Resistant Strip',
      text: 'Pan-D Capsules Pantoprazole Gastro-resistant 40mg and Domperidone Prolonged-release 30mg B.No. PD8831 Alkem Laboratories Ltd EXP. 04/2027'
    }
  ];

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      setSelectedImage(dataUrl);
      runOcrOnImage(dataUrl);
    };
    reader.readAsDataURL(file);
  };

  const handleCameraCaptured = (dataUrl: string) => {
    setShowCameraModal(false);
    setSelectedImage(dataUrl);
    runOcrOnImage(dataUrl);
  };

  const runOcrOnImage = async (imageSrc: string) => {
    setIsProcessing(true);
    setOcrProgress(10);
    setOcrStatus('Initializing OCR Worker...');
    setSaveSuccessMsg(null);
    setSaveErrorMsg(null);

    try {
      const result = await Tesseract.recognize(imageSrc, 'eng', {
        logger: (m) => {
          if (m.status === 'recognizing text') {
            setOcrStatus('Scanning packaging characters...');
            setOcrProgress(Math.round(m.progress * 100));
          }
        },
      });

      const extractedText = result.data.text;
      setOcrStatus('Matching extracted text against verified database...');
      await parseStripWithBackend(extractedText);
    } catch (err: any) {
      console.error(err);
      setOcrStatus('OCR recognition error. Please upload a clear well-lit image.');
      setIsProcessing(false);
    }
  };

  const parseStripWithBackend = async (rawText: string) => {
    setIsProcessing(true);
    setSaveErrorMsg(null);
    try {
      const parsed = await pharmoraApi.parseStripOcr(rawText);
      setStripResult(parsed);
      const brandVal = Array.isArray(parsed.detected_brand_name)
        ? parsed.detected_brand_name.join(' ')
        : (parsed.detected_brand_name || '');
      setVerifiedName(brandVal);
      setVerifiedGeneric(parsed.detected_generic_salt || parsed.detected_generic || '');
      setVerifiedStrength(parsed.detected_strength || '');
      setVerifiedExpiry(parsed.detected_expiry_date || '');
      setVerifiedBatch(parsed.detected_batch_number || '');
      setVerifiedMfg(parsed.detected_manufacturer || '');
    } catch (e: any) {
      console.error(e);
      setSaveErrorMsg('Could not reach backend OCR analyzer. Please review fields manually.');
    } finally {
      setIsProcessing(false);
      setOcrProgress(100);
    }
  };

  const handleSimulateSample = async (sample: typeof SAMPLE_STRIPS[0]) => {
    setIsProcessing(true);
    setOcrProgress(50);
    setOcrStatus('Parsing packaging text sample...');
    setSelectedImage(null);
    setSaveSuccessMsg(null);
    setSaveErrorMsg(null);
    await parseStripWithBackend(sample.text);
  };

  const handleSaveToCabinet = async () => {
    setSaveErrorMsg(null);
    if (!verifiedName.trim() || !verifiedExpiry.trim()) {
      setSaveErrorMsg('Medicine Brand Name and Expiry Date are required before saving.');
      return;
    }

    const isoExpiry = normalizeExpiryToIso(verifiedExpiry);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(isoExpiry)) {
      setSaveErrorMsg('Please format Expiry Date as YYYY-MM-DD or MM/YYYY (e.g. 10/2027).');
      return;
    }

    try {
      await pharmoraApi.addToCabinet({
        custom_name: `${verifiedName.trim()}${verifiedStrength ? ` (${verifiedStrength.trim()})` : ''}`,
        quantity: 1,
        expiry_date: isoExpiry,
        storage_notes: `Generic: ${verifiedGeneric || 'N/A'} • Batch: ${verifiedBatch || 'N/A'} • Mfg: ${verifiedMfg || 'N/A'} • Scanned via OCR`,
      });
      setSaveSuccessMsg(`Saved "${verifiedName}" to your Personal Medicine Cabinet!`);
      setTimeout(() => setSaveSuccessMsg(null), 4000);
    } catch (err: any) {
      setSaveErrorMsg(err.message || 'Error saving to cabinet.');
    }
  };

  const matchedAllergies = stripResult
    ? detectAllergyConflict([verifiedName, verifiedGeneric, stripResult.raw_extracted_text])
    : [];

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="rounded-[24px] bg-white/95 backdrop-blur-md p-6 shadow-xl border border-white/60">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-[#EBF0FC] text-[#3F62D4] mb-2 uppercase tracking-wider">
              <Camera className="w-3.5 h-3.5" />
              <span>Feature 2: Smart Medicine Scanner (OCR)</span>
            </div>
            <h1 className="text-[22px] font-bold text-[#1E293B] tracking-tight">
              Medicine Packaging & Foil Strip Scanner
            </h1>
            <p className="text-[13px] text-[#64748B] mt-1 max-w-xl">
              Capture via live camera or upload a strip photo. OCR extracts brand name, active salt, strength, batch number, manufacturer, and expiry date for your verification.
            </p>
          </div>
        </div>

        {/* Preset Sample Buttons */}
        <div className="mt-5 pt-4 border-t border-gray-100 flex flex-wrap items-center gap-2">
          <span className="text-[11.5px] font-bold uppercase tracking-wider text-gray-400">
            Instant Test Strips:
          </span>
          {SAMPLE_STRIPS.map((sample, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleSimulateSample(sample)}
              className="px-3 py-1.5 rounded-xl bg-[#F0F4FC] hover:bg-[#E2ECFD] text-[#3754BC] text-[12px] font-semibold transition-colors cursor-pointer border border-[#D5E1F8]"
            >
              {sample.title}
            </button>
          ))}
        </div>
      </div>

      {/* Main Grid: Upload Area vs Verification Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Upload & Camera Zone */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-[24px] bg-white/95 backdrop-blur-md p-6 shadow-xl border border-white/60 flex flex-col items-center justify-center text-center">
            {selectedImage ? (
              <div className="w-full space-y-3">
                <div className="relative rounded-2xl overflow-hidden border border-gray-200 shadow-inner max-h-[300px] bg-black/5 flex items-center justify-center">
                  <img
                    src={selectedImage}
                    alt="Packaging preview"
                    className="max-h-[280px] object-contain w-full"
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
                      setStripResult(null);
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
                  <Camera className="w-7 h-7" />
                </div>
                <h3 className="text-[15px] font-bold text-[#1E293B]">
                  Capture or Upload Medicine Strip
                </h3>
                <p className="text-[12px] text-[#64748B] max-w-xs mt-1 mb-4">
                  Use your live device camera or upload a photo of your medicine foil strip, carton, or label.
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
                    <span>Upload Image</span>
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
          </div>
        </div>

        {/* Verification & Correction Area */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-[24px] bg-white/95 backdrop-blur-md p-6 shadow-xl border border-white/60">
            <div className="flex items-center justify-between pb-4 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <Pill className="w-5 h-5 text-[#3E62D8]" />
                <h2 className="text-[17px] font-bold text-[#1E293B]">
                  OCR Extracted Information & Verification
                </h2>
              </div>
              {stripResult && (
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                    stripResult.is_clear === false
                      ? 'bg-red-100 text-red-700'
                      : 'bg-[#DCFCE7] text-[#15803D]'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  {stripResult.is_clear === false
                    ? 'Low Clarity - Retake Recommended'
                    : `Confidence: ${Math.round(
                        (stripResult.confidence_score || 90) > 1
                          ? (stripResult.confidence_score || 90)
                          : (stripResult.confidence_score || 0.9) * 100
                      )}%`}
                </span>
              )}
            </div>

            {saveSuccessMsg && (
              <div className="mt-4 p-3 rounded-xl bg-[#E8F8F5] text-[#1D8565] text-[12px] font-bold flex items-center gap-2 border border-[#B9E9DC]">
                <CheckCircle2 className="w-4 h-4" />
                {saveSuccessMsg}
              </div>
            )}

            {saveErrorMsg && (
              <div className="mt-4 p-3 rounded-xl bg-red-50 text-red-700 text-[12px] font-bold flex items-center gap-2 border border-red-200">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                {saveErrorMsg}
              </div>
            )}

            {matchedAllergies.length > 0 && (
              <div className="mt-4 p-4 rounded-2xl bg-red-50 border-2 border-red-300 text-red-900 flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <div className="text-[12.5px]">
                  <strong className="text-red-800 block">
                    Allergy Guard Alert ({matchedAllergies.join(', ')})
                  </strong>
                  Your profile indicates sensitivity to <strong>{matchedAllergies.join(', ')}</strong>. Please verify carefully with a doctor before consuming this medicine.
                </div>
              </div>
            )}

            {!stripResult ? (
              <div className="py-12 text-center text-gray-400">
                <FileText className="w-10 h-10 mx-auto text-gray-300 mb-2" />
                <p className="text-[13px] font-medium text-gray-500">
                  Awaiting image scan or preset selection
                </p>
                <p className="text-[11.5px] text-gray-400">
                  Select a test strip above, capture via camera, or upload packaging to extract fields.
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                {stripResult.is_clear === false && stripResult.clarity_message ? (
                  <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-[12.5px] text-red-800 flex items-start gap-2.5">
                    <AlertTriangle className="w-5 h-5 shrink-0 text-red-600 mt-0.5" />
                    <div>
                      <strong>Image Quality Insufficient:</strong> {stripResult.clarity_message}
                    </div>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-xl bg-[#FEF3C7]/40 border border-[#FDE68A] text-[12px] text-[#92400E] flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-[#D97706]" />
                    <span>
                      <strong>Verification Required:</strong> Highlighted amber fields could not be read reliably. Fill or correct them manually before saving.
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="text-[11.5px] font-bold text-gray-500 uppercase">
                      Medicine Brand Name *
                    </label>
                    <input
                      type="text"
                      value={verifiedName}
                      onChange={(e) => setVerifiedName(e.target.value)}
                      placeholder="Unclear - enter manually"
                      className={`w-full mt-1 px-3 py-2 rounded-xl border text-[13px] font-bold text-[#1E293B] focus:outline-none focus:ring-1 focus:ring-[#3E62D8] ${
                        !verifiedName ? 'bg-amber-50 border-amber-400' : 'bg-[#F8FAFD] border-gray-200'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-[11.5px] font-bold text-gray-500 uppercase">
                      Generic Active Salt
                    </label>
                    <input
                      type="text"
                      value={verifiedGeneric}
                      onChange={(e) => setVerifiedGeneric(e.target.value)}
                      placeholder="Unclear - enter manually"
                      className={`w-full mt-1 px-3 py-2 rounded-xl border text-[13px] text-[#2A3558] focus:outline-none focus:ring-1 focus:ring-[#3E62D8] ${
                        !verifiedGeneric ? 'bg-amber-50 border-amber-400' : 'bg-[#F8FAFD] border-gray-200'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-[11.5px] font-bold text-gray-500 uppercase">
                      Strength / Dosage Form
                    </label>
                    <input
                      type="text"
                      value={verifiedStrength}
                      onChange={(e) => setVerifiedStrength(e.target.value)}
                      placeholder="Unclear - e.g. 500mg"
                      className={`w-full mt-1 px-3 py-2 rounded-xl border text-[13px] text-[#2A3558] focus:outline-none focus:ring-1 focus:ring-[#3E62D8] ${
                        !verifiedStrength ? 'bg-amber-50 border-amber-400' : 'bg-[#F8FAFD] border-gray-200'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-[11.5px] font-bold text-gray-500 uppercase">
                      Expiry Date (YYYY-MM-DD or MM/YYYY) *
                    </label>
                    <input
                      type="text"
                      value={verifiedExpiry}
                      onChange={(e) => setVerifiedExpiry(e.target.value)}
                      placeholder="e.g. 10/2027"
                      className={`w-full mt-1 px-3 py-2 rounded-xl border text-[13px] font-bold text-red-600 focus:outline-none focus:ring-1 focus:ring-[#3E62D8] ${
                        !verifiedExpiry ? 'bg-amber-50 border-amber-400' : 'bg-[#F8FAFD] border-gray-200'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-[11.5px] font-bold text-gray-500 uppercase">
                      Batch / Lot Number
                    </label>
                    <input
                      type="text"
                      value={verifiedBatch}
                      onChange={(e) => setVerifiedBatch(e.target.value)}
                      placeholder="Optional"
                      className={`w-full mt-1 px-3 py-2 rounded-xl border text-[13px] text-[#2A3558] focus:outline-none focus:ring-1 focus:ring-[#3E62D8] ${
                        !verifiedBatch ? 'bg-amber-50 border-amber-300' : 'bg-[#F8FAFD] border-gray-200'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-[11.5px] font-bold text-gray-500 uppercase">
                      Manufacturer
                    </label>
                    <input
                      type="text"
                      value={verifiedMfg}
                      onChange={(e) => setVerifiedMfg(e.target.value)}
                      placeholder="Unclear - enter manufacturer"
                      className={`w-full mt-1 px-3 py-2 rounded-xl border text-[13px] text-[#2A3558] focus:outline-none focus:ring-1 focus:ring-[#3E62D8] ${
                        !verifiedMfg ? 'bg-amber-50 border-amber-300' : 'bg-[#F8FAFD] border-gray-200'
                      }`}
                    />
                  </div>
                </div>

                {stripResult.fake_medicine_warning && (
                  <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-[12px] text-red-900">
                    <strong>Authenticity Notice:</strong> {stripResult.fake_medicine_warning}
                  </div>
                )}

                {Array.isArray(stripResult.packaging_discrepancies) && stripResult.packaging_discrepancies.length > 0 && (
                  <div className="space-y-2 pt-1">
                    {stripResult.packaging_discrepancies.map((alertItem: any, idx: number) => (
                      <div
                        key={idx}
                        className="p-3 rounded-xl bg-orange-50 border border-orange-200 text-[12px] text-orange-900"
                      >
                        <strong>{alertItem.field}:</strong> {alertItem.risk_note || alertItem.message}
                      </div>
                    ))}
                  </div>
                )}

                <div className="pt-3 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={handleSaveToCabinet}
                    className="px-5 py-2.5 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-[13px] font-bold shadow-md transition-colors cursor-pointer flex items-center gap-2"
                  >
                    <Save className="w-4 h-4" />
                    <span>Save to Personal Medicine Cabinet</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {showCameraModal && (
        <CameraCaptureModal
          title="Scan Medicine Strip or Label"
          onCapture={handleCameraCaptured}
          onClose={() => setShowCameraModal(false)}
        />
      )}
    </div>
  );
};
