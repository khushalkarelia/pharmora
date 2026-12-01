import React, { useEffect, useMemo, useState } from 'react';
import { Bell, Search, Settings, X, Dna, User as UserIcon } from 'lucide-react';
import { Sidebar, NavTab } from '../components/layout/Sidebar';
import { BioMedicalScrollBackground } from '../components/common/BioMedicalScrollBackground';
import { VoiceAssistantWidget } from '../components/assistant/VoiceAssistantWidget';

// Feature Screens
import { AuthScreen } from '../features/auth/AuthScreen';
import { DashboardScreen } from '../features/dashboard/DashboardScreen';
import { MedicineSearchScreen } from '../features/medicines/MedicineSearchScreen';
import { MedicineScannerScreen } from '../features/medicines/MedicineScannerScreen';
import { InteractionCheckerScreen } from '../features/interactions/InteractionCheckerScreen';
import { CabinetScreen } from '../features/cabinet/CabinetScreen';
import { RemindersScreen } from '../features/reminders/RemindersScreen';
import { PrescriptionReaderScreen } from '../features/prescriptions/PrescriptionReaderScreen';
import { ProfileScreen } from '../features/profile/ProfileScreen';
import { SettingsScreen } from '../features/settings/SettingsScreen';
import {
  AuthUser,
  getStoredToken,
  getStoredUser,
  pharmoraApi,
  Medicine
} from '../services/api';

export default function App() {
  const [authUser, setAuthUser] = useState<AuthUser | null>(() => {
    const token = getStoredToken();
    return token ? getStoredUser() : null;
  });
  const [activeNav, setActiveNav] = useState<NavTab>('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [conflictTargetMed, setConflictTargetMed] = useState<Medicine | null>(null);
  const [conflictTargetNames, setConflictTargetNames] = useState<string[] | null>(null);
  const [cabinetPrefillMed, setCabinetPrefillMed] = useState<Medicine | null>(null);
  const [reminderPrefillMed, setReminderPrefillMed] = useState<Medicine | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [glassMode, setGlassMode] = useState<boolean>(true);
  const [openPopover, setOpenPopover] = useState<'notifications' | 'settings' | null>(null);

  const [notifications, setNotifications] = useState([
    {
      id: 'notif-1',
      title: 'Dose Reminder: Pantoprazole 40mg',
      detail: 'Scheduled for 8:00 AM before breakfast.',
      time: '15m ago',
      unread: true,
    },
    {
      id: 'notif-2',
      title: 'Cabinet Expiry Notice',
      detail: 'Cetirizine 10mg expires in 14 days.',
      time: '1h ago',
      unread: true,
    },
    {
      id: 'notif-3',
      title: 'Prescription Verified',
      detail: 'Metro Clinic slip was successfully archived.',
      time: 'Yesterday',
      unread: false,
    },
  ]);

  const unreadNotifCount = useMemo(
    () => notifications.filter((n) => n.unread).length,
    [notifications]
  );

  useEffect(() => {
    const token = getStoredToken();
    if (!token) return;
    pharmoraApi
      .getMe()
      .then((user) => setAuthUser(user))
      .catch(() => {
        pharmoraApi.logout();
        setAuthUser(null);
      });
  }, []);

  const handleLogout = () => {
    pharmoraApi.logout();
    setAuthUser(null);
    setActiveNav('dashboard');
    setSearchQuery('');
    setConflictTargetMed(null);
    setConflictTargetNames(null);
    setCabinetPrefillMed(null);
    setReminderPrefillMed(null);
  };

  if (!authUser) {
    return (
      <AuthScreen
        onAuthenticated={(user) => {
          setAuthUser(user);
          setActiveNav('dashboard');
        }}
      />
    );
  }

  const showNotice = (msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => {
      setStatusNotice((prev) => (prev === msg ? null : prev));
    }, 2800);
  };

  const handleSelectNav = (section: NavTab) => {
    setActiveNav(section);
    setOpenPopover(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleMarkAllNotifsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  };

  return (
    <div className="relative min-h-screen w-full text-[#2B365A] selection:bg-[#3F63D6]/20">
      {/* Dynamic Bio-Medical Scroll & Interactive Molecular Background */}
      <BioMedicalScrollBackground />

      {/* Main Clinical Dashboard UI Layer (Floating Above Animation) */}
      <div
        className={`relative z-10 w-full min-h-screen p-4 sm:p-6 lg:p-7 transition-colors duration-300 ${
          glassMode ? 'bg-[#F4F7FC]/30 backdrop-blur-[2px]' : 'bg-[#F6F8FC]/90'
        }`}
      >
        <div className="mx-auto max-w-[1440px] flex flex-col lg:flex-row gap-5 lg:gap-6 items-stretch">
          {/* Column 1: Left Navigation Sidebar (9 exact items) */}
          <Sidebar
            activeSection={activeNav}
            onSelectSection={handleSelectNav}
            onLogout={handleLogout}
          />

          {/* Column 2: Main Workspace Area */}
          <main className="flex-1 min-w-0 flex flex-col gap-5">
            {/* Top Search & Action Icons Bar */}
            <header className="relative flex items-center justify-between gap-4">
              {/* Quick Search Box (Switches to Search View) */}
              <div className="relative flex-1 max-w-[480px]">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (activeNav !== 'search' && e.target.value) {
                      setActiveNav('search');
                    }
                  }}
                  onFocus={() => {
                    if (activeNav !== 'search') setActiveNav('search');
                  }}
                  placeholder="Search medicines, active salts, or interactions..."
                  aria-label="Search medicines"
                  className="w-full rounded-[16px] bg-white/95 backdrop-blur-md pl-5 pr-12 py-3 text-[13px] text-[#2A3558] placeholder:text-[#A3ACC5] shadow-[0_6px_24px_rgba(0,0,0,0.14)] border border-white/60 focus:outline-none focus:ring-2 focus:ring-[#3F63D6]/40 transition-shadow"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#9AA4C0] hover:text-[#3F63D6] transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                ) : (
                  <Search className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 w-[17px] h-[17px] text-[#5671DC]" />
                )}
              </div>

              {/* Right Utility Icon Buttons */}
              <div className="flex items-center gap-2.5 shrink-0">
                {/* Signed-in User Badge */}
                <button
                  type="button"
                  onClick={() => handleSelectNav('profile')}
                  title={`Signed in as ${authUser.email}`}
                  className="hidden md:inline-flex items-center gap-1.5 px-3 py-2.5 rounded-[14px] bg-white/95 backdrop-blur-md text-[#1E293B] text-[12px] font-bold shadow-[0_6px_24px_rgba(0,0,0,0.12)] border border-white/60 hover:bg-white transition-all cursor-pointer"
                >
                  <UserIcon className="w-3.5 h-3.5 text-[#3F63D6]" />
                  <span>{authUser.full_name}</span>
                </button>

                {/* DNA View Mode Toggle */}
                <button
                  type="button"
                  onClick={() => setGlassMode(!glassMode)}
                  title={glassMode ? 'Switch to Solid UI' : 'Switch to DNA Glass Mode'}
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-[14px] bg-white/95 backdrop-blur-md text-[#3F5FD0] text-[12px] font-semibold shadow-[0_6px_24px_rgba(0,0,0,0.12)] border border-white/60 hover:bg-white transition-all cursor-pointer"
                >
                  <Dna className="w-4 h-4 text-[#3F63D6] animate-pulse" />
                  <span className="hidden sm:inline">{glassMode ? 'DNA Glass' : 'Solid UI'}</span>
                </button>

                {/* Notification Bell */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() =>
                      setOpenPopover((prev) => (prev === 'notifications' ? null : 'notifications'))
                    }
                    aria-label="Notifications"
                    className="relative flex items-center justify-center w-[44px] h-[44px] rounded-[14px] bg-white/95 backdrop-blur-md text-[#3F5FD0] shadow-[0_6px_24px_rgba(0,0,0,0.12)] border border-white/60 hover:bg-[#F9FBFF] transition-colors cursor-pointer"
                  >
                    <Bell className="w-[18px] h-[18px] fill-[#3F5FD0]" />
                    {unreadNotifCount > 0 && (
                      <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[#F36D4B] ring-2 ring-white" />
                    )}
                  </button>

                  {openPopover === 'notifications' && (
                    <div className="absolute right-0 top-13 z-30 w-80 rounded-[18px] bg-white/98 backdrop-blur-xl border border-[#EAEEF8] shadow-[0_14px_36px_rgba(0,0,0,0.22)] p-4">
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-[12px] font-bold text-[#2A3558]">System Alerts</span>
                        {unreadNotifCount > 0 && (
                          <button
                            type="button"
                            onClick={handleMarkAllNotifsRead}
                            className="text-[11px] font-semibold text-[#4567D8] hover:underline cursor-pointer"
                          >
                            Mark all read
                          </button>
                        )}
                      </div>
                      <div className="space-y-2.5">
                        {notifications.map((n) => (
                          <div
                            key={n.id}
                            className={`rounded-xl p-2.5 text-[12px] ${
                              n.unread ? 'bg-[#F3F6FE]' : 'bg-[#F9FAFD]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-[#2A3558]">{n.title}</span>
                              <span className="text-[10.5px] text-[#96A0BC] tabular-nums">{n.time}</span>
                            </div>
                            <p className="mt-1 text-[11.5px] text-[#6E7898] leading-snug">{n.detail}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Settings Shortcut Button */}
                <button
                  type="button"
                  onClick={() => handleSelectNav('settings')}
                  aria-label="Settings"
                  className="flex items-center justify-center w-[44px] h-[44px] rounded-[14px] bg-white/95 backdrop-blur-md text-[#768FE8] shadow-[0_6px_24px_rgba(0,0,0,0.12)] border border-white/60 hover:text-[#3F5FD0] hover:bg-[#F9FBFF] transition-colors cursor-pointer"
                >
                  <Settings className="w-[18px] h-[18px]" />
                </button>
              </div>
            </header>

            {/* Subtle Transient Notice Toast */}
            {statusNotice && (
              <div className="rounded-xl bg-white/90 backdrop-blur-md text-[#3554C2] px-4 py-2 text-[12px] font-medium flex items-center justify-between border border-[#3F63D6]/20 shadow-md">
                <span>{statusNotice}</span>
                <button
                  type="button"
                  onClick={() => setStatusNotice(null)}
                  aria-label="Dismiss notice"
                  className="text-[#4567D8] hover:text-[#2A3558] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* DYNAMIC SCREEN ROUTING (9 Exact Views) */}
            {activeNav === 'dashboard' && (
              <DashboardScreen
                onNavigate={handleSelectNav}
                onSelectMedicine={(med) => {
                  setConflictTargetMed(med);
                  setActiveNav('interactions');
                }}
              />
            )}

            {activeNav === 'search' && (
              <MedicineSearchScreen
                externalQuery={searchQuery}
                onAddToInteraction={(med) => {
                  setConflictTargetNames(null);
                  setConflictTargetMed(med);
                  setActiveNav('interactions');
                  showNotice(`Added ${med.brand_name} to Interaction Analyzer.`);
                }}
                onAddToCabinet={(med) => {
                  setCabinetPrefillMed(med);
                  setActiveNav('cabinet');
                  showNotice(`Pre-filled ${med.brand_name} for your Personal Cabinet.`);
                }}
                onAddToReminder={(med) => {
                  setReminderPrefillMed(med);
                  setActiveNav('reminders');
                  showNotice(`Pre-filled ${med.brand_name} reminder schedule.`);
                }}
              />
            )}

            {activeNav === 'scanner' && <MedicineScannerScreen />}

            {activeNav === 'interactions' && (
              <InteractionCheckerScreen
                preselectedMed={conflictTargetMed}
                preselectedNames={conflictTargetNames}
              />
            )}

            {activeNav === 'cabinet' && (
              <CabinetScreen
                prefillMedicine={cabinetPrefillMed}
                onCheckInteractions={(names) => {
                  setConflictTargetMed(null);
                  setConflictTargetNames(names);
                  setActiveNav('interactions');
                  showNotice(`Checking interactions across ${names.length} cabinet medicine(s).`);
                }}
              />
            )}

            {activeNav === 'reminders' && <RemindersScreen prefillMed={reminderPrefillMed} />}

            {activeNav === 'prescription' && (
              <PrescriptionReaderScreen
                onNavigateReminders={() => {
                  setReminderPrefillMed(null);
                  setActiveNav('reminders');
                  showNotice('Scheduled reminders from your prescription.');
                }}
                onCheckInteractions={(names) => {
                  setConflictTargetMed(null);
                  setConflictTargetNames(names);
                  setActiveNav('interactions');
                  showNotice(`Evaluating interactions for ${names.length} prescribed medicine(s).`);
                }}
              />
            )}

            {activeNav === 'profile' && <ProfileScreen />}

            {activeNav === 'settings' && <SettingsScreen />}
          </main>
        </div>
      </div>

      {/* Floating Medical Voice AI Assistant Agent */}
      <VoiceAssistantWidget onNavigate={handleSelectNav} />
    </div>
  );
}
