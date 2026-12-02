import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  ArrowRight,
  Pill,
  Camera,
  ShieldAlert,
  Bell,
  Sparkles,
  AlertCircle
} from 'lucide-react';
import { pharmoraApi, AuthUser } from '../../services/api';
import { BioMedicalScrollBackground } from '../../components/common/BioMedicalScrollBackground';
import { loadPatientProfile, savePatientProfile } from '../../utils/userProfile';

interface AuthScreenProps {
  onAuthenticated: (user: AuthUser) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    void pharmoraApi.warmUp();
  }, []);

  const syncProfileFromUser = (user: AuthUser) => {
    const existing = loadPatientProfile();
    savePatientProfile({
      ...existing,
      name: user.full_name,
      email: user.email,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (mode === 'signup' && !fullName.trim()) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!email.trim() || !password.trim()) {
      setErrorMsg('Please enter both email and password.');
      return;
    }
    if (mode === 'signup' && password.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }

    setLoading(true);
    try {
      const res =
        mode === 'signin'
          ? await pharmoraApi.login(email.trim(), password)
          : await pharmoraApi.signup(fullName.trim(), email.trim(), password);

      syncProfileFromUser(res.user);
      onAuthenticated(res.user);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Authentication failed. Please check your details.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoSignIn = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      // Ensure demo user exists via /auth/me first, then authenticate cleanly
      await pharmoraApi.getMe().catch(() => null);
      const res = await pharmoraApi.login('demo@pharmora.health', 'demo1234');
      syncProfileFromUser(res.user);
      onAuthenticated(res.user);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not reach backend server for Demo Sign-In.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full text-[#1E293B] flex items-center justify-center p-4 sm:p-6 lg:p-10 selection:bg-[#3F63D6]/20">
      {/* Interactive Bio-Medical Scroll & Molecular Background */}
      <BioMedicalScrollBackground />

      <div className="relative z-10 w-full max-w-[1080px] grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
        {/* Left Column: Brand Value Proposition */}
        <div className="lg:col-span-6 space-y-6 px-2">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/90 backdrop-blur-md shadow-sm border border-[#D5E1F8] text-[#2952CC] text-[12px] font-bold">
            <ShieldCheck className="w-4 h-4 text-[#10B981]" />
            <span>Pharmora • Smart Medicine & Healthcare Assistant</span>
          </div>

          <h1 className="text-[32px] sm:text-[40px] font-extrabold tracking-tight text-[#1E293B] leading-[1.15]">
            Understand every medicine with{' '}
            <span className="bg-gradient-to-r from-[#2563EB] to-[#0D9488] bg-clip-text text-transparent">
              clinical precision.
            </span>
          </h1>

          <p className="text-[14.5px] text-[#475569] leading-relaxed max-w-lg">
            Search verified pharmacopoeia drug facts, scan foil strips and prescriptions with OCR, guard against dangerous drug interactions, and track your daily doses safely.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {[
              {
                icon: Pill,
                title: 'Verified Drug Database',
                desc: 'Active salts, uses, warnings & precautions',
                color: 'bg-[#EEF2FF] text-[#3F62D4]',
              },
              {
                icon: Camera,
                title: 'Strip & Rx OCR Scanner',
                desc: 'Live camera & expiry extraction',
                color: 'bg-[#ECFDF5] text-[#059669]',
              },
              {
                icon: ShieldAlert,
                title: 'Interaction & Allergy Guard',
                desc: 'Double-dosing & sensitivity alerts',
                color: 'bg-[#FEF3C7] text-[#D97706]',
              },
              {
                icon: Bell,
                title: 'Smart Dose Reminders',
                desc: 'Daily schedules & weekly adherence',
                color: 'bg-[#E0F2FE] text-[#0284C7]',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl bg-white/85 backdrop-blur-md p-3.5 border border-white/80 shadow-sm flex items-start gap-3"
                >
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${item.color}`}>
                    <Icon className="w-4.5 h-4.5" />
                  </div>
                  <div>
                    <div className="text-[13px] font-bold text-[#1E293B]">{item.title}</div>
                    <div className="text-[11.5px] text-[#64748B] leading-snug">{item.desc}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Sign In / Sign Up Card */}
        <div className="lg:col-span-6">
          <div className="rounded-[28px] bg-white/95 backdrop-blur-xl p-6 sm:p-8 shadow-[0_20px_60px_rgba(30,41,59,0.12)] border border-white">
            {/* Mode Switch Tabs */}
            <div className="grid grid-cols-2 p-1 rounded-2xl bg-[#F1F5F9] mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setErrorMsg(null);
                }}
                className={`py-2.5 rounded-xl text-[13px] font-bold transition-all cursor-pointer ${
                  mode === 'signin'
                    ? 'bg-white text-[#2563EB] shadow-sm'
                    : 'text-[#64748B] hover:text-[#1E293B]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setErrorMsg(null);
                }}
                className={`py-2.5 rounded-xl text-[13px] font-bold transition-all cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-white text-[#2563EB] shadow-sm'
                    : 'text-[#64748B] hover:text-[#1E293B]'
                }`}
              >
                Create Account
              </button>
            </div>

            <div className="mb-5">
              <h2 className="text-[22px] font-extrabold text-[#1E293B] tracking-tight">
                {mode === 'signin' ? 'Welcome back to Pharmora' : 'Create your Health Account'}
              </h2>
              <p className="text-[12.5px] text-[#64748B] mt-1">
                {mode === 'signin'
                  ? 'Sign in to access your medicine cabinet, reminders, and prescriptions.'
                  : 'Get started with a private personal medicine cabinet and allergy guard.'}
              </p>
            </div>

            {errorMsg && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[12.5px] font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'signup' && (
                <div>
                  <label className="block text-[11.5px] font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Aarav Sharma"
                      className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#F8FAFD] border border-gray-200 text-[13.5px] text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#3F63D6]/30"
                      required
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[11.5px] font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#F8FAFD] border border-gray-200 text-[13.5px] text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#3F63D6]/30"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11.5px] font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter your password'}
                    className="w-full pl-10 pr-11 py-3 rounded-xl bg-[#F8FAFD] border border-gray-200 text-[13.5px] text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#3F63D6]/30"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-[#2952CC] to-[#3E62D8] hover:from-[#2345B0] hover:to-[#2E50C2] disabled:opacity-50 text-white text-[13.5px] font-bold shadow-lg shadow-[#3E62D8]/25 transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <span>
                  {loading
                    ? 'Please wait...'
                    : mode === 'signin'
                    ? 'Sign In to Pharmora'
                    : 'Create Account & Continue'}
                </span>
                {!loading && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>

            {/* Divider + Demo Account Option */}
            <div className="mt-5 pt-5 border-t border-gray-100 space-y-3">
              <button
                type="button"
                onClick={handleDemoSignIn}
                disabled={loading}
                className="w-full py-2.5 rounded-xl bg-[#F0F4FC] hover:bg-[#E2ECFD] border border-[#D5E1F8] text-[#2952CC] text-[12.5px] font-bold transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4 text-[#3E62D8]" />
                <span>Quick Demo Sign-In (demo@pharmora.health)</span>
              </button>

              <p className="text-[11px] text-center text-[#64748B]">
                Protected with JWT authentication • Deterministic medical verification without AI guesswork
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
