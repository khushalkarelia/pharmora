import React, { useState, useEffect, useMemo } from 'react';
import {
  Bell,
  Check,
  X,
  Plus,
  Clock,
  CheckCircle2,
  AlertCircle,
  Trash2,
  TrendingUp,
  BellRing
} from 'lucide-react';
import { pharmoraApi, ReminderItem, Medicine } from '../../services/api';

interface RemindersScreenProps {
  prefillMed?: Medicine | null;
}

const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function getTodayDayIndex(): number {
  const day = new Date().getDay(); // 0=Sun..6=Sat
  return day === 0 ? 6 : day - 1;
}

function playGentleChime() {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.14); // A5
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.5);
  } catch {
    // Ignore audio context restrictions
  }
}

export const RemindersScreen: React.FC<RemindersScreenProps> = ({ prefillMed }) => {
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [notifPermission, setNotifPermission] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported'
  );
  const [alertBanner, setAlertBanner] = useState<string | null>(null);

  // New reminder form
  const [medName, setMedName] = useState('');
  const [dosage, setDosage] = useState('1 Tablet');
  const [timeSlot, setTimeSlot] = useState('08:00 AM');
  const [customTime, setCustomTime] = useState('09:30');
  const [frequency, setFrequency] = useState('Daily');

  const loadReminders = () => {
    setLoading(true);
    pharmoraApi
      .getReminders()
      .then((data) => {
        setReminders(data);
        setLoading(false);
      })
      .catch((err) => {
        console.error(err);
        setLoading(false);
      });
  };

  useEffect(() => {
    loadReminders();
  }, []);

  useEffect(() => {
    if (prefillMed) {
      setMedName(prefillMed.brand_name);
      setDosage(prefillMed.strength ? `1 ${prefillMed.dosage_form || 'Dose'} (${prefillMed.strength})` : '1 Tablet');
      setShowAddModal(true);
    }
  }, [prefillMed]);

  const handleEnableNotifications = async () => {
    if (!('Notification' in window)) {
      setAlertBanner('Browser notifications are not supported in this browser.');
      return;
    }
    const perm = await Notification.requestPermission();
    setNotifPermission(perm);
    if (perm === 'granted') {
      playGentleChime();
      new Notification('Pharmora Medicine Reminders Active', {
        body: 'You will receive timely, supportive reminders for your scheduled doses.',
      });
      setAlertBanner('Notifications enabled! A test alert was just delivered.');
      setTimeout(() => setAlertBanner(null), 4000);
    } else {
      setAlertBanner(`Notification permission status: ${perm}`);
    }
  };

  const handleTriggerTestAlert = (reminder: ReminderItem) => {
    playGentleChime();
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(`Medicine Reminder: ${reminder.medicine_name}`, {
        body: `Time for ${reminder.dosage} (${reminder.reminder_time}). Stay consistent!`,
      });
    }
    setAlertBanner(`Reminder test triggered for ${reminder.medicine_name} (${reminder.reminder_time}).`);
    setTimeout(() => setAlertBanner(null), 3500);
  };

  const handleCreateReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!medName.trim()) return;

    const finalTime =
      timeSlot === 'custom'
        ? (() => {
            const [hh, mm] = customTime.split(':').map(Number);
            const suffix = hh >= 12 ? 'PM' : 'AM';
            const h12 = ((hh + 11) % 12) + 1;
            return `${String(h12).padStart(2, '0')}:${String(mm || 0).padStart(2, '0')} ${suffix}`;
          })()
        : timeSlot;

    try {
      await pharmoraApi.createReminder({
        medicine_name: medName.trim(),
        dosage,
        reminder_time: finalTime,
        frequency,
      });
      setShowAddModal(false);
      setMedName('');
      loadReminders();
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdateStatus = async (reminderId: string, status: 'taken' | 'skipped') => {
    try {
      const updated = await pharmoraApi.logReminderStatus(reminderId, status);
      setReminders((prev) =>
        prev.map((r) => (r.id === reminderId ? { ...r, today_status: updated.today_status } : r))
      );
      if (status === 'taken') {
        playGentleChime();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteReminder = async (reminderId: string) => {
    if (!window.confirm('Delete this medicine reminder schedule?')) return;
    try {
      await pharmoraApi.deleteReminder(reminderId);
      setReminders((prev) => prev.filter((r) => r.id !== reminderId));
    } catch (err) {
      console.error(err);
    }
  };

  const takenCount = reminders.filter((r) => r.today_status === 'taken').length;
  const adherencePercent =
    reminders.length > 0 ? Math.round((takenCount / reminders.length) * 100) : 100;

  // Persist today's adherence rate to build a real weekly chart over time
  const weeklyData = useMemo(() => {
    const todayIdx = getTodayDayIndex();
    let stored: Record<string, number> = {};
    try {
      stored = JSON.parse(localStorage.getItem('pharmora_weekly_adherence') || '{}');
    } catch {
      stored = {};
    }
    stored[WEEK_DAYS[todayIdx]] = adherencePercent;
    try {
      localStorage.setItem('pharmora_weekly_adherence', JSON.stringify(stored));
    } catch {}

    return WEEK_DAYS.map((day, idx) => ({
      day,
      isToday: idx === todayIdx,
      pct: stored[day] !== undefined ? stored[day] : idx < todayIdx ? 100 : 0,
    }));
  }, [adherencePercent]);

  return (
    <div className="space-y-6">
      {/* Top Banner & Adherence Score */}
      <div className="rounded-[24px] bg-white/95 backdrop-blur-md p-6 shadow-xl border border-white/60">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-[#EBF0FC] text-[#3F62D4] mb-2 uppercase tracking-wider">
              <Bell className="w-3.5 h-3.5" />
              <span>Feature 5: Smart Medicine Reminders</span>
            </div>
            <h2 className="text-[20px] font-bold text-[#1E293B] tracking-tight">
              Smart Medicine Reminders
            </h2>
            <p className="text-[13px] text-[#64748B]">
              Track your daily regimen with encouraging browser notifications, custom timings, and weekly adherence insights.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleEnableNotifications}
              className={`px-3.5 py-2.5 rounded-xl text-[12px] font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
                notifPermission === 'granted'
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-[#EEF2FF] text-[#3E62D8] hover:bg-[#E0E7FF]'
              }`}
            >
              <BellRing className="w-4 h-4" />
              <span>
                {notifPermission === 'granted' ? 'Alerts Enabled' : 'Enable Browser Alerts'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="px-4 py-2.5 rounded-xl bg-[#3E62D8] text-white text-[12.5px] font-bold shadow-md hover:bg-[#2B4FC2] transition-colors cursor-pointer flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>New Schedule</span>
            </button>
          </div>
        </div>

        {alertBanner && (
          <div className="mt-4 p-3 rounded-xl bg-blue-50 text-[#2563EB] text-[12px] font-semibold border border-blue-200 flex items-center justify-between">
            <span>{alertBanner}</span>
            <button type="button" onClick={() => setAlertBanner(null)} className="cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Today's Adherence + Weekly Summary Split */}
        <div className="mt-5 pt-4 border-t border-gray-100 grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Today's Progress */}
          <div className="bg-[#F8FAFC] p-4 rounded-2xl border border-gray-100 flex flex-col justify-between">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                Today's Regimen Progress
              </span>
              <div className="text-[19px] font-extrabold text-[#1E293B] mt-1">
                {reminders.length > 0
                  ? `${takenCount} of ${reminders.length} doses taken (${adherencePercent}%)`
                  : 'No doses scheduled yet'}
              </div>
              <p className="text-[12px] text-gray-500 mt-1">
                {adherencePercent === 100
                  ? 'Wonderful consistency! You are completely on track with your routine.'
                  : 'Every dose counts toward your recovery — take your time and stay steady.'}
              </p>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden mt-3">
              <div
                className="bg-gradient-to-r from-[#3E62D8] to-[#10B981] h-3 rounded-full transition-all duration-500"
                style={{ width: `${adherencePercent}%` }}
              />
            </div>
          </div>

          {/* Weekly Adherence Chart */}
          <div className="bg-[#F8FAFC] p-4 rounded-2xl border border-gray-100">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-[#3E62D8]" />
                Weekly Adherence Summary
              </span>
              <span className="text-[11px] font-bold text-[#3E62D8]">Mon – Sun</span>
            </div>
            <div className="grid grid-cols-7 gap-2 items-end h-20 pt-2">
              {weeklyData.map((d) => (
                <div key={d.day} className="flex flex-col items-center gap-1 h-full justify-end">
                  <div className="w-full max-w-[26px] bg-gray-200/80 rounded-t-md h-14 flex items-end overflow-hidden">
                    <div
                      className={`w-full rounded-t-md transition-all duration-500 ${
                        d.isToday
                          ? 'bg-gradient-to-t from-[#3E62D8] to-[#10B981]'
                          : 'bg-[#60A5FA]/80'
                      }`}
                      style={{ height: `${Math.max(8, d.pct)}%` }}
                      title={`${d.day}: ${d.pct}%`}
                    />
                  </div>
                  <span
                    className={`text-[10.5px] font-bold ${
                      d.isToday ? 'text-[#3E62D8]' : 'text-gray-400'
                    }`}
                  >
                    {d.day}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Reminders List */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-32 rounded-[22px] bg-white/70 animate-pulse border border-white/40" />
          ))}
        </div>
      ) : reminders.length === 0 ? (
        <div className="rounded-[24px] bg-white/90 backdrop-blur-md p-10 text-center shadow-lg border border-white/50">
          <Bell className="w-12 h-12 text-[#9BB3F5] mx-auto mb-3" />
          <h3 className="text-[16px] font-bold text-[#1E293B]">No Reminders Scheduled</h3>
          <p className="text-[13px] text-[#64748B] mt-1 max-w-sm mx-auto">
            Add your daily morning, afternoon, evening, or custom medicine timings to receive alerts.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {reminders.map((r) => (
            <div
              key={r.id}
              className={`rounded-[22px] bg-white/95 backdrop-blur-md p-5 shadow-lg border transition-all flex flex-col justify-between ${
                r.today_status === 'taken'
                  ? 'border-emerald-300 bg-emerald-50/20'
                  : r.today_status === 'skipped'
                  ? 'border-amber-300 bg-amber-50/20'
                  : 'border-white/60'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-[17px] font-bold text-[#1E293B]">{r.medicine_name}</h3>
                    <p className="text-[12.5px] text-[#64748B] font-medium">
                      {r.dosage} • {r.frequency}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#EEF2FF] text-[#3F62D4] font-bold text-[12px]">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{r.reminder_time}</span>
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-2">
                  <span className="text-[12px] text-gray-500">Status for Today:</span>
                  {r.today_status === 'taken' ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase text-emerald-700 bg-emerald-100 px-2.5 py-0.5 rounded-full">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Dose Taken</span>
                    </span>
                  ) : r.today_status === 'skipped' ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase text-amber-700 bg-amber-100 px-2.5 py-0.5 rounded-full">
                      <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                      <span>Dose Skipped</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase text-gray-600 bg-gray-100 px-2.5 py-0.5 rounded-full">
                      <Clock className="w-3.5 h-3.5 text-gray-400" />
                      <span>Pending Intake</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleTriggerTestAlert(r)}
                    title="Test Notification Alert"
                    className="p-1.5 rounded-lg text-[#3E62D8] hover:bg-blue-50 transition-colors cursor-pointer"
                  >
                    <BellRing className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteReminder(r.id)}
                    title="Delete Schedule"
                    className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleUpdateStatus(r.id, 'skipped')}
                    className={`px-3 py-1.5 rounded-xl text-[12px] font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
                      r.today_status === 'skipped'
                        ? 'bg-amber-600 text-white'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Skipped</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateStatus(r.id, 'taken')}
                    className={`px-3.5 py-1.5 rounded-xl text-[12px] font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
                      r.today_status === 'taken'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[#3E62D8] text-white hover:bg-[#2B4FC2]'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Mark Taken</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* New Reminder Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md rounded-[28px] bg-white p-6 sm:p-8 shadow-2xl border border-gray-100">
            <div className="flex items-center justify-between pb-4 border-b border-gray-100">
              <h3 className="text-[18px] font-bold text-[#1E293B]">Schedule Medicine Reminder</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1 text-gray-400 hover:text-gray-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateReminder} className="mt-4 space-y-4 text-[13px]">
              <div>
                <label className="block font-semibold text-[#1E293B] mb-1">Medicine Name</label>
                <input
                  type="text"
                  value={medName}
                  onChange={(e) => setMedName(e.target.value)}
                  placeholder="e.g. Augmentin 625, Metformin 500"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#3F63D6]/30"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#1E293B] mb-1">Dosage</label>
                  <input
                    type="text"
                    value={dosage}
                    onChange={(e) => setDosage(e.target.value)}
                    placeholder="e.g. 1 Tablet, 5ml"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#3F63D6]/30"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#1E293B] mb-1">Reminder Time</label>
                  <select
                    value={timeSlot}
                    onChange={(e) => setTimeSlot(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#3F63D6]/30 bg-white"
                  >
                    <option value="08:00 AM">Morning (08:00 AM)</option>
                    <option value="01:00 PM">Afternoon (01:00 PM)</option>
                    <option value="08:00 PM">Evening (08:00 PM)</option>
                    <option value="10:00 PM">Night / Bedtime (10:00 PM)</option>
                    <option value="custom">Custom Time...</option>
                  </select>
                </div>
              </div>

              {timeSlot === 'custom' && (
                <div>
                  <label className="block font-semibold text-[#1E293B] mb-1">Custom Time</label>
                  <input
                    type="time"
                    value={customTime}
                    onChange={(e) => setCustomTime(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#3F63D6]/30"
                  />
                </div>
              )}

              <div>
                <label className="block font-semibold text-[#1E293B] mb-1">Frequency</label>
                <select
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#3F63D6]/30 bg-white"
                >
                  <option value="Daily">Daily</option>
                  <option value="Twice Daily">Twice Daily</option>
                  <option value="Weekly">Weekly</option>
                  <option value="As Needed">As Needed</option>
                </select>
              </div>

              <div className="pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl bg-gray-100 text-gray-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#3E62D8] text-white font-semibold hover:bg-[#2B4FC2] cursor-pointer"
                >
                  Save Reminder
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
