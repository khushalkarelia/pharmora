import React, { useState, useEffect } from 'react';
import {
  Package,
  Bell,
  Search,
  Camera,
  ShieldAlert,
  FileText,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  Clock,
  ArrowRight,
  TrendingUp,
  HeartPulse,
  Plus
} from 'lucide-react';
import { pharmoraApi, CabinetItem, ReminderItem, Medicine } from '../../services/api';
import { NavTab } from '../../components/layout/Sidebar';
import { loadPatientProfile } from '../../utils/userProfile';

interface DashboardScreenProps {
  onNavigate: (tab: NavTab) => void;
  onSelectMedicine?: (med: Medicine) => void;
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({ onNavigate }) => {
  const [cabinetItems, setCabinetItems] = useState<CabinetItem[]>([]);
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(() => loadPatientProfile());

  useEffect(() => {
    const onProfileChange = () => setProfile(loadPatientProfile());
    window.addEventListener('pharmora-profile-updated', onProfileChange);

    Promise.all([
      pharmoraApi.getCabinet().catch(() => []),
      pharmoraApi.getReminders().catch(() => []),
    ]).then(([cab, rem]) => {
      setCabinetItems(cab);
      setReminders(rem);
      setLoading(false);
    });

    return () => window.removeEventListener('pharmora-profile-updated', onProfileChange);
  }, []);

  const expiringItems = cabinetItems.filter(
    (item) => item.expiry_status === 'expiring_soon' || item.expiry_status === 'expired'
  );

  const lowStockItems = cabinetItems.filter((item) => item.is_low_stock);

  const takenReminders = reminders.filter((r) => r.today_status === 'taken');
  const adherenceRate = reminders.length > 0
    ? Math.round((takenReminders.length / reminders.length) * 100)
    : 100;

  const handleQuickStatus = async (reminderId: string, status: 'taken' | 'skipped') => {
    try {
      const updated = await pharmoraApi.logReminderStatus(reminderId, status);
      setReminders((prev) =>
        prev.map((r) => (r.id === reminderId ? { ...r, today_status: updated.today_status } : r))
      );
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-[24px] bg-gradient-to-r from-[#2952CC] via-[#3561DE] to-[#4F78EB] text-white p-7 shadow-[0_12px_36px_rgba(41,82,204,0.25)]">
        <div className="relative z-10 max-w-2xl">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-white/20 backdrop-blur-md mb-3 uppercase tracking-wider">
            Smart Healthcare Assistant
          </span>
          <h1 className="text-[26px] sm:text-[30px] font-extrabold tracking-tight leading-tight">
            Welcome back, {profile.name}
          </h1>
          <p className="mt-2 text-[14px] text-white/85 leading-relaxed">
            Your personal medicine intelligence system. Manage your verified medicine cabinet, track schedules, verify prescriptions, and guard against harmful drug-drug interactions.
          </p>

          {profile.allergies && (
            <div className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-red-500/25 border border-red-200/40 text-[12px] font-semibold text-white">
              <ShieldAlert className="w-3.5 h-3.5 text-amber-200 shrink-0" />
              <span>Allergy Guard Active: {profile.allergies}</span>
            </div>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('search')}
              className="px-4 py-2.5 rounded-xl bg-white text-[#2952CC] text-[12.5px] font-bold shadow-md hover:bg-[#F3F6FD] transition-all cursor-pointer flex items-center gap-2"
            >
              <Search className="w-4 h-4" />
              <span>Search Medicines</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('scanner')}
              className="px-4 py-2.5 rounded-xl bg-white/20 hover:bg-white/30 text-white text-[12.5px] font-bold backdrop-blur-md transition-all cursor-pointer flex items-center gap-2 border border-white/30"
            >
              <Camera className="w-4 h-4" />
              <span>Scan Medicine Strip</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('prescription')}
              className="px-4 py-2.5 rounded-xl bg-white/20 hover:bg-white/30 text-white text-[12.5px] font-bold backdrop-blur-md transition-all cursor-pointer flex items-center gap-2 border border-white/30"
            >
              <FileText className="w-4 h-4" />
              <span>Read Prescription</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('interactions')}
              className="px-4 py-2.5 rounded-xl bg-white/20 hover:bg-white/30 text-white text-[12.5px] font-bold backdrop-blur-md transition-all cursor-pointer flex items-center gap-2 border border-white/30"
            >
              <ShieldAlert className="w-4 h-4" />
              <span>Check Interactions</span>
            </button>
          </div>
        </div>

        {/* Ambient decorative circle */}
        <div className="absolute right-[-40px] bottom-[-40px] w-64 h-64 rounded-full bg-white/10 blur-2xl pointer-events-none" />
      </div>

      {/* 4 Quick Stat Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Stat 1: Total Cabinet Medicines */}
        <div
          onClick={() => onNavigate('cabinet')}
          className="rounded-[20px] bg-white/95 backdrop-blur-md p-5 shadow-lg border border-white/60 hover:shadow-xl transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-bold uppercase tracking-wider text-gray-400">Cabinet Size</span>
            <div className="w-9 h-9 rounded-xl bg-[#EEF2FF] text-[#4F46E5] flex items-center justify-center group-hover:scale-110 transition-transform">
              <Package className="w-4.5 h-4.5" />
            </div>
          </div>
          <div className="text-[28px] font-extrabold text-[#1E293B] mt-2">
            {cabinetItems.length}
          </div>
          <p className="text-[11.5px] text-[#64748B] mt-1 flex items-center justify-between">
            <span>Verified in inventory</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#4F46E5] group-hover:translate-x-1 transition-transform" />
          </p>
        </div>

        {/* Stat 2: Expiring Soon / Expired */}
        <div
          onClick={() => onNavigate('cabinet')}
          className="rounded-[20px] bg-white/95 backdrop-blur-md p-5 shadow-lg border border-white/60 hover:shadow-xl transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-bold uppercase tracking-wider text-gray-400">Expiry Alerts</span>
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform ${
              expiringItems.length > 0 ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-600'
            }`}>
              <AlertTriangle className="w-4.5 h-4.5" />
            </div>
          </div>
          <div className={`text-[28px] font-extrabold mt-2 ${expiringItems.length > 0 ? 'text-red-600' : 'text-[#1E293B]'}`}>
            {expiringItems.length}
          </div>
          <p className="text-[11.5px] text-[#64748B] mt-1 flex items-center justify-between">
            <span>{expiringItems.length > 0 ? 'Action required' : 'All medicines safe'}</span>
            <ArrowRight className="w-3.5 h-3.5 text-gray-400 group-hover:translate-x-1 transition-transform" />
          </p>
        </div>

        {/* Stat 3: Active Reminders Today */}
        <div
          onClick={() => onNavigate('reminders')}
          className="rounded-[20px] bg-white/95 backdrop-blur-md p-5 shadow-lg border border-white/60 hover:shadow-xl transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-bold uppercase tracking-wider text-gray-400">Today's Doses</span>
            <div className="w-9 h-9 rounded-xl bg-[#E0F2FE] text-[#0284C7] flex items-center justify-center group-hover:scale-110 transition-transform">
              <Bell className="w-4.5 h-4.5" />
            </div>
          </div>
          <div className="text-[28px] font-extrabold text-[#1E293B] mt-2">
            {reminders.length}
          </div>
          <p className="text-[11.5px] text-[#64748B] mt-1 flex items-center justify-between">
            <span>{takenReminders.length} of {reminders.length} taken</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#0284C7] group-hover:translate-x-1 transition-transform" />
          </p>
        </div>

        {/* Stat 4: Adherence Score */}
        <div
          onClick={() => onNavigate('reminders')}
          className="rounded-[20px] bg-white/95 backdrop-blur-md p-5 shadow-lg border border-white/60 hover:shadow-xl transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-bold uppercase tracking-wider text-gray-400">Adherence</span>
            <div className="w-9 h-9 rounded-xl bg-[#ECFDF5] text-[#059669] flex items-center justify-center group-hover:scale-110 transition-transform">
              <HeartPulse className="w-4.5 h-4.5" />
            </div>
          </div>
          <div className="text-[28px] font-extrabold text-[#059669] mt-2">
            {adherenceRate}%
          </div>
          <p className="text-[11.5px] text-[#64748B] mt-1 flex items-center justify-between">
            <span>Healthy compliance</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#059669] group-hover:translate-x-1 transition-transform" />
          </p>
        </div>
      </div>

      {/* Main Split: Today's Schedule + Cabinet Expiry Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Today's Regimen & Instant Action (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-[24px] bg-white/95 backdrop-blur-md p-6 shadow-xl border border-white/60">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-[#3E62D8]" />
                <h2 className="text-[17px] font-bold text-[#1E293B]">
                  Today's Medication Schedule
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('reminders')}
                className="text-[12px] font-bold text-[#3E62D8] hover:underline cursor-pointer flex items-center gap-1"
              >
                <span>View All</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {reminders.length === 0 ? (
              <div className="py-10 text-center">
                <Bell className="w-9 h-9 text-gray-300 mx-auto mb-2" />
                <p className="text-[13px] text-gray-500 font-medium">No dose reminders scheduled for today</p>
                <button
                  type="button"
                  onClick={() => onNavigate('reminders')}
                  className="mt-3 px-4 py-2 rounded-xl bg-[#3E62D8] text-white text-[12px] font-bold hover:bg-[#2F52C4] transition-colors inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create Schedule</span>
                </button>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {reminders.slice(0, 4).map((rem) => {
                  const isTaken = rem.today_status === 'taken';
                  const isSkipped = rem.today_status === 'skipped';

                  return (
                    <div
                      key={rem.id}
                      className="p-4 rounded-2xl bg-[#F8FAFD] border border-gray-100 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-[14px] font-bold text-[#1E293B]">
                            {rem.medicine_name}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-[#EEF2FF] text-[#4F46E5]">
                            {rem.dosage}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 mt-1 text-[11.5px] text-[#64748B]">
                          <Clock className="w-3.5 h-3.5" />
                          <span>{rem.reminder_time}</span>
                          <span>•</span>
                          <span>{rem.frequency}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {isTaken ? (
                          <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11.5px] font-bold bg-[#DCFCE7] text-[#15803D]">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Taken</span>
                          </span>
                        ) : isSkipped ? (
                          <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11.5px] font-bold bg-gray-100 text-gray-600">
                            Skipped
                          </span>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleQuickStatus(rem.id, 'taken')}
                              className="px-3 py-1.5 rounded-xl bg-[#10B981] text-white text-[11.5px] font-bold hover:bg-[#059669] transition-colors cursor-pointer"
                            >
                              Take
                            </button>
                            <button
                              type="button"
                              onClick={() => handleQuickStatus(rem.id, 'skipped')}
                              className="px-2.5 py-1.5 rounded-xl bg-gray-100 text-gray-600 text-[11.5px] font-medium hover:bg-gray-200 transition-colors cursor-pointer"
                            >
                              Skip
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Cabinet Expiry & Inventory Alerts (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-[24px] bg-white/95 backdrop-blur-md p-6 shadow-xl border border-white/60">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-[#F59E0B]" />
                <h2 className="text-[17px] font-bold text-[#1E293B]">
                  Cabinet Safety Alerts
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('cabinet')}
                className="text-[12px] font-bold text-[#3E62D8] hover:underline cursor-pointer flex items-center gap-1"
              >
                <span>Cabinet</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {expiringItems.length === 0 && lowStockItems.length === 0 ? (
              <div className="py-8 text-center">
                <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
                <p className="text-[13px] font-bold text-gray-700">All Medications Healthy</p>
                <p className="text-[11.5px] text-gray-400 mt-0.5">
                  No expired or low-stock medicines in your inventory.
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-2.5 max-h-72 overflow-y-auto pr-1">
                {expiringItems.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl bg-red-50/70 border border-red-200 text-[12px] flex items-center justify-between"
                  >
                    <div>
                      <div className="font-bold text-red-900">{item.custom_name}</div>
                      <div className="text-[11px] text-red-700">
                        {item.expiry_status === 'expired'
                          ? `Expired (${Math.abs(item.days_until_expiry)}d ago)`
                          : `Expires in ${item.days_until_expiry} days`}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-200 text-red-800 uppercase">
                      {item.expiry_status === 'expired' ? 'Discard' : 'Expiring'}
                    </span>
                  </div>
                ))}

                {lowStockItems.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-[12px] flex items-center justify-between"
                  >
                    <div>
                      <div className="font-bold text-amber-900">{item.custom_name}</div>
                      <div className="text-[11px] text-amber-700">
                        Low stock: only {item.quantity} left
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-200 text-amber-800 uppercase">
                      Refill
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
