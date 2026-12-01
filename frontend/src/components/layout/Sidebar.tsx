import React from 'react';
import {
  Home,
  Search,
  Camera,
  ShieldAlert,
  Package,
  Bell,
  FileText,
  User,
  Settings,
  LogOut,
} from 'lucide-react';

export type NavTab =
  | 'dashboard'
  | 'search'
  | 'scanner'
  | 'interactions'
  | 'cabinet'
  | 'reminders'
  | 'prescription'
  | 'profile'
  | 'settings';

interface SidebarProps {
  activeSection: NavTab;
  onSelectSection: (section: NavTab) => void;
  onLogout?: () => void;
}

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: Home },
  { id: 'search', label: 'Medicine Search', icon: Search },
  { id: 'scanner', label: 'Medicine Scanner', icon: Camera },
  { id: 'interactions', label: 'Interaction Checker', icon: ShieldAlert },
  { id: 'cabinet', label: 'Medicine Cabinet', icon: Package },
  { id: 'reminders', label: 'Reminders', icon: Bell },
  { id: 'prescription', label: 'Prescription Reader', icon: FileText },
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  onLogout,
}) => {
  return (
    <aside
      aria-label="Primary sidebar navigation"
      className="flex lg:flex-col items-center justify-between bg-gradient-to-b from-[#2B4EB8] via-[#355CD0] to-[#2442A0] text-white rounded-[24px] px-4 py-3 lg:px-0 lg:py-6 lg:w-[76px] xl:w-[82px] shrink-0 shadow-[0_12px_30px_rgba(43,78,184,0.25)]"
    >
      {/* Top Brand Wordmark / Logo */}
      <button
        type="button"
        onClick={() => onSelectSection('dashboard')}
        className="flex items-center justify-center tracking-tight font-extrabold text-[15px] text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 rounded-lg px-1 py-1 cursor-pointer transition-transform hover:scale-105"
        aria-label="Pharmora Home"
      >
        <span>Pharmora</span>
      </button>

      {/* Center Navigation Icons */}
      <nav className="flex lg:flex-col items-center gap-1 sm:gap-1.5 lg:gap-2.5 my-0 lg:my-4">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              title={item.label}
              aria-label={item.label}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex items-center justify-center w-10 h-10 rounded-[14px] transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 ${
                isActive
                  ? 'bg-white/25 text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.3)] ring-2 ring-white/50 scale-105'
                  : 'text-white/75 hover:text-white hover:bg-white/12'
              }`}
            >
              <Icon className="w-[18px] h-[18px] stroke-[2.2]" />
            </button>
          );
        })}
      </nav>

      {/* Bottom Sign-Out / Session Button */}
      <button
        type="button"
        onClick={onLogout}
        title="Sign out"
        aria-label="Sign out"
        className="flex items-center justify-center w-10 h-10 rounded-[14px] text-white/75 hover:text-white hover:bg-white/12 transition-colors duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
      >
        <LogOut className="w-[18px] h-[18px] stroke-[2]" />
      </button>
    </aside>
  );
};
