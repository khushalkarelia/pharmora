import React, { useState, useEffect } from 'react';
import { User, Save, CheckCircle2, ShieldAlert, Printer, Copy, HeartPulse, Phone } from 'lucide-react';
import { loadPatientProfile, savePatientProfile } from '../../utils/userProfile';
import { pharmoraApi, CabinetItem } from '../../services/api';

export const ProfileScreen: React.FC = () => {
  const initial = loadPatientProfile();
  const [name, setName] = useState(initial.name);
  const [email, setEmail] = useState(initial.email);
  const [bloodGroup, setBloodGroup] = useState(initial.bloodGroup);
  const [allergies, setAllergies] = useState(initial.allergies);
  const [chronicConditions, setChronicConditions] = useState(initial.chronicConditions);
  const [emergencyContact, setEmergencyContact] = useState(initial.emergencyContact);
  const [savedNotice, setSavedNotice] = useState(false);
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [cabinetMeds, setCabinetMeds] = useState<CabinetItem[]>([]);

  useEffect(() => {
    pharmoraApi.getCabinet().then(setCabinetMeds).catch(() => {});
  }, []);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    savePatientProfile({
      name: name.trim() || 'Patient',
      email: email.trim(),
      bloodGroup: bloodGroup.trim(),
      allergies: allergies.trim(),
      chronicConditions: chronicConditions.trim(),
      emergencyContact: emergencyContact.trim(),
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  const handleCopyEmergencySummary = async () => {
    const activeMedsList = cabinetMeds.map((c) => c.custom_name).join(', ') || 'None recorded';
    const summary = [
      `PHARMORA EMERGENCY MEDICAL CARD`,
      `Name: ${name}`,
      `Blood Group: ${bloodGroup}`,
      `Drug Allergies: ${allergies || 'None reported'}`,
      `Chronic Conditions: ${chronicConditions || 'None reported'}`,
      `Emergency Contact: ${emergencyContact}`,
      `Current Cabinet Medicines: ${activeMedsList}`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(summary);
      setCopiedNotice(true);
      setTimeout(() => setCopiedNotice(false), 2500);
    } catch {
      alert(summary);
    }
  };

  const handlePrintEmergencyCard = () => {
    const activeMedsList = cabinetMeds.map((c) => c.custom_name).join(', ') || 'None recorded';
    const printWindow = window.open('', '_blank', 'width=640,height=520');
    if (!printWindow) return;
    printWindow.document.write(`
      <html>
        <head>
          <title>Pharmora Emergency Medical Card - ${name}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 28px; color: #1e293b; }
            .card { border: 2px solid #dc2626; border-radius: 16px; padding: 24px; max-width: 560px; }
            .badge { background: #dc2626; color: white; display: inline-block; padding: 4px 12px; border-radius: 99px; font-size: 11px; font-weight: bold; }
            h1 { margin: 12px 0 4px; font-size: 22px; }
            .row { margin: 10px 0; padding-bottom: 8px; border-bottom: 1px solid #e2e8f0; }
            .label { font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: bold; }
            .val { font-size: 15px; font-weight: bold; margin-top: 2px; }
            .allergy { color: #b91c1c; }
          </style>
        </head>
        <body>
          <div class="card">
            <span class="badge">PHARMORA EMERGENCY HEALTH ID</span>
            <h1>${name}</h1>
            <div class="row"><div class="label">Blood Group</div><div class="val">${bloodGroup}</div></div>
            <div class="row"><div class="label">Known Drug Allergies</div><div class="val allergy">${allergies || 'None reported'}</div></div>
            <div class="row"><div class="label">Chronic Conditions</div><div class="val">${chronicConditions || 'None'}</div></div>
            <div class="row"><div class="label">Emergency Contact</div><div class="val">${emergencyContact}</div></div>
            <div class="row"><div class="label">Home Medicine Cabinet</div><div class="val">${activeMedsList}</div></div>
          </div>
          <script>window.print();</script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="rounded-[24px] bg-white/95 backdrop-blur-md p-6 shadow-xl border border-white/60">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-[#EEF2FF] text-[#4F46E5] mb-2 uppercase tracking-wider">
              <User className="w-3.5 h-3.5" />
              <span>User Profile & Allergy Guard</span>
            </div>
            <h1 className="text-[22px] font-bold text-[#1E293B] tracking-tight">
              Personal Medical Profile
            </h1>
            <p className="text-[13px] text-[#64748B] mt-1 max-w-2xl">
              Your saved drug allergies automatically trigger real-time Allergy Guard alerts across Medicine Search, Scanner OCR, and Prescription Reader.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Profile Card Summary + Emergency Card */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-[24px] bg-white/95 backdrop-blur-md p-6 shadow-xl border border-white/60 flex flex-col items-center text-center">
            <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-[#3E62D8] to-[#60A5FA] text-white flex items-center justify-center text-[28px] font-bold shadow-lg mb-3">
              {name.charAt(0)}
            </div>
            <h2 className="text-[18px] font-bold text-[#1E293B]">{name}</h2>
            <p className="text-[12px] text-[#64748B]">{email}</p>

            <div className="w-full mt-5 pt-4 border-t border-gray-100 text-left space-y-2.5 text-[12px]">
              <div className="flex items-center justify-between">
                <span className="text-gray-500">Blood Group</span>
                <span className="font-bold text-[#1E293B]">{bloodGroup}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-gray-500 shrink-0">Allergies</span>
                <span className="font-bold text-red-600 text-right">{allergies || 'None'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-500">Allergy Guard</span>
                <span className="px-2 py-0.5 rounded text-[10.5px] font-bold bg-emerald-100 text-emerald-700">
                  {allergies ? 'Active Protection' : 'Standby'}
                </span>
              </div>
            </div>
          </div>

          {/* Printable Emergency Card */}
          <div className="rounded-[24px] bg-gradient-to-br from-[#FFF5F5] to-white p-5 shadow-xl border border-red-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-red-700">
                <HeartPulse className="w-4 h-4 text-red-600" />
                Emergency Medical Card
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-600 text-white">
                {bloodGroup}
              </span>
            </div>
            <div className="text-[12px] space-y-1.5 text-gray-700">
              <div className="flex items-start gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
                <span><strong>Allergies:</strong> {allergies || 'None recorded'}</span>
              </div>
              <div className="flex items-start gap-1.5">
                <Phone className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
                <span><strong>ICE:</strong> {emergencyContact}</span>
              </div>
            </div>
            <div className="pt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrintEmergencyCard}
                className="flex-1 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-[11.5px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Card</span>
              </button>
              <button
                type="button"
                onClick={handleCopyEmergencySummary}
                className="flex-1 py-2 rounded-xl bg-white hover:bg-red-50 text-red-700 border border-red-200 text-[11.5px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{copiedNotice ? 'Copied!' : 'Copy Info'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Edit Form */}
        <div className="lg:col-span-8">
          <form onSubmit={handleSave} className="rounded-[24px] bg-white/95 backdrop-blur-md p-6 shadow-xl border border-white/60 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <h3 className="text-[16px] font-bold text-[#1E293B]">Edit Profile Information</h3>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#3E62D8] text-white text-[12px] font-bold shadow-md hover:bg-[#2C4FC0] transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Save className="w-4 h-4" />
                <span>Save & Sync Guard</span>
              </button>
            </div>

            {savedNotice && (
              <div className="p-3 rounded-xl bg-emerald-50 text-emerald-800 text-[12px] font-bold flex items-center gap-2 border border-emerald-200">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Profile saved and Allergy Guard rules updated across Pharmora!
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-[11.5px] font-bold text-gray-500 uppercase">Full Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full mt-1 px-3.5 py-2 rounded-xl bg-[#F8FAFD] border border-gray-200 text-[13px] font-medium text-[#1E293B] focus:outline-none focus:ring-1 focus:ring-[#3E62D8]"
                />
              </div>
              <div>
                <label className="text-[11.5px] font-bold text-gray-500 uppercase">Email Address</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full mt-1 px-3.5 py-2 rounded-xl bg-[#F8FAFD] border border-gray-200 text-[13px] font-medium text-[#1E293B] focus:outline-none focus:ring-1 focus:ring-[#3E62D8]"
                />
              </div>
              <div>
                <label className="text-[11.5px] font-bold text-gray-500 uppercase">Blood Group</label>
                <input
                  type="text"
                  value={bloodGroup}
                  onChange={(e) => setBloodGroup(e.target.value)}
                  className="w-full mt-1 px-3.5 py-2 rounded-xl bg-[#F8FAFD] border border-gray-200 text-[13px] font-medium text-[#1E293B] focus:outline-none focus:ring-1 focus:ring-[#3E62D8]"
                />
              </div>
              <div>
                <label className="text-[11.5px] font-bold text-gray-500 uppercase">Emergency Contact</label>
                <input
                  type="text"
                  value={emergencyContact}
                  onChange={(e) => setEmergencyContact(e.target.value)}
                  className="w-full mt-1 px-3.5 py-2 rounded-xl bg-[#F8FAFD] border border-gray-200 text-[13px] font-medium text-[#1E293B] focus:outline-none focus:ring-1 focus:ring-[#3E62D8]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-[11.5px] font-bold text-gray-500 uppercase">Drug Allergies (Comma-separated for Allergy Guard)</label>
                <input
                  type="text"
                  value={allergies}
                  onChange={(e) => setAllergies(e.target.value)}
                  placeholder="e.g. Penicillin, Sulfonamides, Ibuprofen"
                  className="w-full mt-1 px-3.5 py-2 rounded-xl bg-[#F8FAFD] border border-gray-200 text-[13px] font-medium text-red-600 focus:outline-none focus:ring-1 focus:ring-[#3E62D8]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-[11.5px] font-bold text-gray-500 uppercase">Chronic Conditions</label>
                <input
                  type="text"
                  value={chronicConditions}
                  onChange={(e) => setChronicConditions(e.target.value)}
                  placeholder="e.g. Type 2 Diabetes, Hypertension, Asthma"
                  className="w-full mt-1 px-3.5 py-2 rounded-xl bg-[#F8FAFD] border border-gray-200 text-[13px] font-medium text-[#1E293B] focus:outline-none focus:ring-1 focus:ring-[#3E62D8]"
                />
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
