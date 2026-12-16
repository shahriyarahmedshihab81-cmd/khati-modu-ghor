import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { KeyRound, Phone, ShieldCheck } from 'lucide-react';
import { signInWithPopup } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { ADMIN_EMAILS, auth, db, googleProvider } from '../lib/firebase';
import { useStore } from '../context/StoreContext';
import type { CustomerProfile } from '../types';

export const LoginPage: React.FC = () => {
  const { setCustomerSession, showToast } = useStore();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'forgot'>('login');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');

  // Forgot password OTP state
  const [resetStep, setResetStep] = useState<1 | 2 | 3>(1);
  const [otpCode, setOtpCode] = useState('');
  const [challengeToken, setChallengeToken] = useState('');
  const [sandboxOtpHint, setSandboxOtpHint] = useState('');
  const [otpProof, setOtpProof] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const normalizeBdPhone = (raw: string) => {
    const digits = raw.replace(/[^0-9]/g, '');
    if (digits.startsWith('8801') && digits.length === 13) return '0' + digits.slice(3);
    return digits;
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const normalized = normalizeBdPhone(phone);
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: normalized, password }),
      });
      const data = (await res.json()) as { token?: string; customer?: CustomerProfile; error?: string };
      if (!res.ok || !data.token || !data.customer) {
        throw new Error(data.error || 'লগইন সফল হয়নি।');
      }
      setCustomerSession(data.token, data.customer);
      showToast(`স্বাগতম, ${data.customer.name}!`);
      navigate('/profile');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'লগইন করতে সমস্যা হয়েছে।');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const user = cred.user;
      if (user.email && ADMIN_EMAILS.includes(user.email.toLowerCase())) {
        navigate('/admin/dashboard');
        return;
      }
      const custRef = doc(db, 'customers', user.uid);
      const snap = await getDoc(custRef);
      if (!snap.exists()) {
        const newProfile: CustomerProfile = {
          uid: user.uid,
          name: user.displayName || 'গ্রাহক',
          phone: user.phoneNumber || '',
          email: user.email || '',
          addresses: [],
          wishlist: [],
          blocked: false,
        };
        await setDoc(custRef, {
          ...newProfile,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      showToast('গুগল অ্যাকাউন্ট দিয়ে সফলভাবে লগইন হয়েছে!');
      navigate('/profile');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'গুগল লগইন ব্যর্থ হয়েছে।');
    } finally {
      setLoading(false);
    }
  };

  const handleSendResetOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const normalized = normalizeBdPhone(phone);
      const res = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: normalized, purpose: 'reset' }),
      });
      const data = (await res.json()) as {
        challengeToken?: string;
        sandboxOtpHint?: string;
        error?: string;
      };
      if (!res.ok || !data.challengeToken) {
        throw new Error(data.error || 'OTP পাঠানো যায়নি।');
      }
      setChallengeToken(data.challengeToken);
      setSandboxOtpHint(data.sandboxOtpHint || '');
      setResetStep(2);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'সমস্যা হয়েছে।');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyResetOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const normalized = normalizeBdPhone(phone);
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: normalized, code: otpCode.trim(), challengeToken }),
      });
      const data = (await res.json()) as { verified?: boolean; otpProof?: string; error?: string };
      if (!res.ok || !data.verified || !data.otpProof) {
        throw new Error(data.error || 'OTP সঠিক নয়।');
      }
      setOtpProof(data.otpProof);
      setResetStep(3);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'OTP যাচাই ব্যর্থ।');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const normalized = normalizeBdPhone(phone);
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: normalized, newPassword, otpProof }),
      });
      const data = (await res.json()) as { success?: boolean; message?: string; error?: string };
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'পাসওয়ার্ড পরিবর্তন করা যায়নি।');
      }
      showToast(data.message || 'পাসওয়ার্ড পরিবর্তন হয়েছে।');
      setMode('login');
      setResetStep(1);
      setPassword('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ত্রুটি ঘটেছে।');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="bg-white border border-[#143D28]/15 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-1.5">
          <h1 className="font-display text-2xl font-bold text-[#143D28]">
            {mode === 'login' ? 'কাস্টমার লগইন' : 'OTP দিয়ে পাসওয়ার্ড পুনরুদ্ধার'}
          </h1>
          <p className="text-xs text-[#142419]/70">
            {mode === 'login'
              ? 'আপনার মোবাইল নম্বর ও পাসওয়ার্ড দিয়ে প্রবেশ করুন'
              : 'মোবাইল নম্বরে OTP যাচাই করে নতুন পাসওয়ার্ড সেট করুন'}
          </p>
        </div>

        {errorMsg && (
          <div className="bg-red-50 border border-red-200 text-[#DC2626] text-xs rounded-lg p-3">
            {errorMsg}
          </div>
        )}

        {mode === 'login' ? (
          <>
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#142419]/80 mb-1.5">মোবাইল নম্বর *</label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-[#142419]/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="017XXXXXXXX"
                    className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-[#142419]/80">পাসওয়ার্ড *</label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setResetStep(1);
                      setErrorMsg('');
                    }}
                    className="text-xs font-medium text-[#D97706] hover:underline"
                  >
                    পাসওয়ার্ড ভুলে গেছেন?
                  </button>
                </div>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#142419]/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="আপনার পাসওয়ার্ড"
                    className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-lg bg-[#143D28] text-white text-sm font-semibold hover:bg-[#0F2E1E] disabled:opacity-60 transition-colors"
              >
                {loading ? 'প্রবেশ করছে...' : 'লগইন করুন'}
              </button>
            </form>

            <div className="relative flex py-1 items-center">
              <div className="flex-grow border-t border-[#143D28]/10" />
              <span className="shrink mx-3 text-xs text-[#142419]/50">অথবা</span>
              <div className="flex-grow border-t border-[#143D28]/10" />
            </div>

            <button
              type="button"
              onClick={() => void handleGoogleSignIn()}
              disabled={loading}
              className="w-full py-2.5 rounded-lg border border-[#143D28]/20 bg-white text-sm font-semibold text-[#142419] hover:bg-[#FAF8F2] transition-colors"
            >
              গুগল (Google) দিয়ে লগইন করুন
            </button>
          </>
        ) : (
          <div className="space-y-4">
            {resetStep === 1 && (
              <form onSubmit={handleSendResetOtp} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#142419]/80 mb-1.5">নিবন্ধিত মোবাইল নম্বর *</label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="017XXXXXXXX"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 rounded-lg bg-[#D97706] text-white text-sm font-semibold"
                >
                  {loading ? 'পাঠানো হচ্ছে...' : 'রিকভারি OTP পাঠান'}
                </button>
              </form>
            )}

            {resetStep === 2 && (
              <form onSubmit={handleVerifyResetOtp} className="space-y-4">
                {sandboxOtpHint && (
                  <div className="bg-[#FEF7E0] border border-[#D97706]/30 text-[#78350F] text-xs rounded-lg p-3">
                    প্রিভিউ OTP কোড: <strong className="font-mono-num">{sandboxOtpHint}</strong>
                  </div>
                )}
                <div>
                  <label className="block text-xs font-medium text-[#142419]/80 mb-1.5">OTP কোড *</label>
                  <div className="relative">
                    <ShieldCheck className="w-4 h-4 text-[#142419]/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder="6-digit OTP"
                      className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm font-mono-num"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 rounded-lg bg-[#D97706] text-white text-sm font-semibold"
                >
                  OTP যাচাই করুন
                </button>
              </form>
            )}

            {resetStep === 3 && (
              <form onSubmit={handleResetPassword} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#142419]/80 mb-1.5">নতুন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর) *</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 rounded-lg bg-[#143D28] text-white text-sm font-semibold"
                >
                  পাসওয়ার্ড আপডেট করুন
                </button>
              </form>
            )}

            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg('');
              }}
              className="w-full text-xs text-[#143D28] font-medium hover:underline"
            >
              লগইন পাতায় ফিরে যান
            </button>
          </div>
        )}

        <div className="pt-4 border-t border-[#143D28]/10 text-center text-xs text-[#142419]/75 space-y-2">
          <p>
            নতুন ক্রেতা?{' '}
            <Link to="/register" className="font-semibold text-[#D97706] hover:underline">
              নতুন অ্যাকাউন্ট খুলুন
            </Link>
          </p>
          <p>
            <Link to="/admin/login" className="text-[#142419]/55 hover:text-[#143D28]">
              অ্যাডমিন প্যানেল লগইন →
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
