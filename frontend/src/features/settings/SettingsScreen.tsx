import React, { useState } from 'react';
import { Settings as SettingsIcon, Bell, Moon, Sun, Shield, Database, Trash2, CheckCircle2 } from 'lucide-react';

export const SettingsScreen: React.FC = () => {
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [soundAlerts, setSoundAlerts] = useState(true);
  const [highContrast, setHighContrast] = useState(false);
  const [offlineSync, setOfflineSync] = useState(true);
  const [clearedNotice, setClearedNotice] = useState(false);

  const handleClearCache = () => {
    if (window.confirm('Clear cached OCR results and recent searches?')) {
      localStorage.removeItem('pharmora_recent_searches');
      localStorage.removeItem('pharmora_bookmarks');
      setClearedNotice(true);
      setTimeout(() => setClearedNotice(false), 3000);
    }
  };

  const handleRequestNotificationPermission = async () => {
    if ('Notification' in window) {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        alert('Browser medicine reminder notifications enabled!');
      } else {
        alert('Notification permission was: ' + perm);
      }
    } else {
      alert('Your browser does not support web notifications.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="rounded-[24px] bg-white/95 backdrop-blur-md p-6 shadow-xl border border-white/60">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-[#F3E8FF] text-[#7E22CE] mb-2 uppercase tracking-wider">
              <SettingsIcon className="w-3.5 h-3.5" />
              <span>System & Preferences</span>
            </div>
            <h1 className="text-[22px] font-bold text-[#1E293B] tracking-tight">
              Settings & Preferences
            </h1>
            <p className="text-[13px] text-[#64748B] mt-1 max-w-xl">
              Configure notification schedules, offline storage, visual display, and system privacy controls.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Notifications & Reminders */}
        <div className="rounded-[24px] bg-white/95 backdrop-blur-md p-6 shadow-xl border border-white/60 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
            <Bell className="w-5 h-5 text-[#3E62D8]" />
            <h2 className="text-[16px] font-bold text-[#1E293B]">Reminders & Notifications</h2>
          </div>

          <div className="space-y-3 text-[13px]">
            <div className="flex items-center justify-between p-3 rounded-xl bg-[#F8FAFD]">
              <div>
                <div className="font-semibold text-[#1E293B]">Browser Notifications</div>
                <div className="text-[11.5px] text-[#64748B]">Push notification alerts for scheduled pill doses</div>
              </div>
              <input
                type="checkbox"
                checked={notificationsEnabled}
                onChange={(e) => setNotificationsEnabled(e.target.checked)}
                className="w-4 h-4 accent-[#3E62D8] cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-[#F8FAFD]">
              <div>
                <div className="font-semibold text-[#1E293B]">Sound Audio Chimes</div>
                <div className="text-[11.5px] text-[#64748B]">Play chime sound when medicine is due</div>
              </div>
              <input
                type="checkbox"
                checked={soundAlerts}
                onChange={(e) => setSoundAlerts(e.target.checked)}
                className="w-4 h-4 accent-[#3E62D8] cursor-pointer"
              />
            </div>

            <button
              type="button"
              onClick={handleRequestNotificationPermission}
              className="w-full py-2.5 rounded-xl bg-[#EEF2FF] text-[#3E62D8] text-[12px] font-bold hover:bg-[#E0E7FF] transition-colors cursor-pointer"
            >
              Test / Grant Browser Notification Permission
            </button>
          </div>
        </div>

        {/* Data & Storage */}
        <div className="rounded-[24px] bg-white/95 backdrop-blur-md p-6 shadow-xl border border-white/60 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
            <Database className="w-5 h-5 text-[#3E62D8]" />
            <h2 className="text-[16px] font-bold text-[#1E293B]">Data & Storage</h2>
          </div>

          <div className="space-y-3 text-[13px]">
            <div className="flex items-center justify-between p-3 rounded-xl bg-[#F8FAFD]">
              <div>
                <div className="font-semibold text-[#1E293B]">Offline Cache</div>
                <div className="text-[11.5px] text-[#64748B]">Keep medicine database cached locally for quick search</div>
              </div>
              <input
                type="checkbox"
                checked={offlineSync}
                onChange={(e) => setOfflineSync(e.target.checked)}
                className="w-4 h-4 accent-[#3E62D8] cursor-pointer"
              />
            </div>

            {clearedNotice && (
              <div className="p-3 rounded-xl bg-emerald-50 text-emerald-800 text-[12px] font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                Local storage cache cleared.
              </div>
            )}

            <button
              type="button"
              onClick={handleClearCache}
              className="w-full py-2.5 rounded-xl bg-red-50 text-red-600 text-[12px] font-bold hover:bg-red-100 transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <Trash2 className="w-4 h-4" />
              <span>Clear Local Search & OCR Cache</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
