import React, { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, KeyRound, MapPin, Phone, ShieldCheck, User } from 'lucide-react';
import { ConfirmationResult, RecaptchaVerifier, signInWithPhoneNumber } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { useStore } from '../context/StoreContext';
import type { CustomerProfile } from '../types';

export const RegisterPage: React.FC = () => {
  const { settings, setCustomerSession, showToast } = useStore();
  const navigate = useNavigate();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [phone, setPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [challengeToken, setChallengeToken] = useState('');
  const [sandboxOtpHint, setSandboxOtpHint] = useState('');
  const [otpProof, setOtpProof] = useState('');
  const [firebaseIdToken, setFirebaseIdToken] = useState('');

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [name, setName] = useState('');
  const [area, setArea] = useState(settings.deliveryAreas[0]?.name || 'ঢাকা সিটি');
  const [address, setAddress] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [authMode, setAuthMode] = useState<'firebase' | 'server'>('server');

  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);
  const confirmationRef = useRef<ConfirmationResult | null>(null);

  const normalizeBdPhone = (raw: string) => {
    const digits = raw.replace(/[^0-9]/g, '');
    if (digits.startsWith('8801') && digits.length === 13) return '0' + digits.slice(3);
    return digits;
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const normalized = normalizeBdPhone(phone);
    if (!/^01[3-9]\d{8}$/.test(normalized)) {
      setErrorMsg('সঠিক ১১ সংখ্যার বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।');
      return;
    }

    setLoading(true);
    try {
      // Try Firebase Phone Auth first if configured in Firebase Console
      try {
        if (!recaptchaRef.current) {
          recaptchaRef.current = new RecaptchaVerifier(auth, 'recaptcha-container', {
            size: 'invisible',
          });
        }
        const confirmation = await signInWithPhoneNumber(auth, `+88${normalized}`, recaptchaRef.current);
        confirmationRef.current = confirmation;
        setAuthMode('firebase');
        setStep(2);
        showToast('Firebase Phone Auth থেকে আপনার মোবাইলে OTP পাঠানো হয়েছে।');
        setLoading(false);
        return;
      } catch {
        // Fallback cleanly to server-assisted HMAC OTP challenge when Phone Auth is not yet enabled in Firebase Console
        if (recaptchaRef.current) {
          recaptchaRef.current.clear();
          recaptchaRef.current = null;
        }
      }

      const res = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: normalized, purpose: 'register' }),
      });
      const data = (await res.json()) as {
        challengeToken?: string;
        sandboxOtpHint?: string;
        error?: string;
      };
      if (!res.ok || !data.challengeToken) {
        throw new Error(data.error || 'OTP পাঠানো যায়নি।');
      }
      setAuthMode('server');
      setChallengeToken(data.challengeToken);
      if (data.sandboxOtpHint) {
        setSandboxOtpHint(data.sandboxOtpHint);
      }
      setStep(2);
      showToast('ভেরিফিকেশন কোড পাঠানো হয়েছে।');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'OTP পাঠাতে সমস্যা হয়েছে।');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      if (authMode === 'firebase' && confirmationRef.current) {
        const cred = await confirmationRef.current.confirm(otpCode.trim());
        const idToken = await cred.user.getIdToken();
        setFirebaseIdToken(idToken);
        setStep(3);
        showToast('মোবাইল নম্বর সফলভাবে যাচাই হয়েছে।');
        return;
      }

      const normalized = normalizeBdPhone(phone);
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: normalized, code: otpCode.trim(), challengeToken }),
      });
      const data = (await res.json()) as { verified?: boolean; otpProof?: string; error?: string };
      if (!res.ok || !data.verified || !data.otpProof) {
        throw new Error(data.error || 'OTP কোডটি সঠিক নয়।');
      }
      setOtpProof(data.otpProof);
      setStep(3);
      showToast('মোবাইল নম্বর সফলভাবে যাচাই হয়েছে।');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'OTP যাচাই ব্যর্থ হয়েছে।');
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (password.length < 6) {
      setErrorMsg('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('পাসওয়ার্ড দুটি মিলছে না।');
      return;
    }
    if (name.trim().length < 2 || address.trim().length < 5) {
      setErrorMsg('অনুগ্রহ করে আপনার পূর্ণ নাম এবং ডেলিভারি ঠিকানা দিন।');
      return;
    }

    setLoading(true);
    try {
      const normalized = normalizeBdPhone(phone);
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: normalized,
          password,
          name: name.trim(),
          address: address.trim(),
          area,
          otpProof,
          firebaseIdToken,
        }),
      });
      const data = (await res.json()) as { token?: string; customer?: CustomerProfile; error?: string };
      if (!res.ok || !data.token || !data.customer) {
        throw new Error(data.error || 'অ্যাকাউন্ট তৈরি করা যায়নি।');
      }

      // Sync customer profile to Firestore if Firebase Auth user is active
      if (auth.currentUser) {
        try {
          await setDoc(doc(db, 'customers', auth.currentUser.uid), {
            uid: auth.currentUser.uid,
            name: name.trim(),
            phone: normalized,
            addresses: data.customer.addresses,
            wishlist: [],
            blocked: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch {
          // ignore if Firebase Phone Auth wasn't active
        }
      }

      setCustomerSession(data.token, data.customer);
      showToast('অভিনন্দন! আপনার অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে।');
      navigate('/profile');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'রেজিস্ট্রেশন ব্যর্থ হয়েছে।');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-12">
      <div id="recaptcha-container" />
      <div className="bg-white border border-[#143D28]/15 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="space-y-1.5 text-center">
          <h1 className="font-display text-2xl font-bold text-[#143D28]">নতুন কাস্টমার অ্যাকাউন্ট</h1>
          <p className="text-xs text-[#142419]/70">
            ধাপ {step === 1 ? '১/৩: মোবাইল নম্বর' : step === 2 ? '২/৩: OTP যাচাই' : '৩/৩: পাসওয়ার্ড ও ঠিকানা'}
          </p>
        </div>

        {/* Step Indicator */}
        <div className="grid grid-cols-3 gap-2">
          {[1, 2, 3].map((s) => (
            <div
              key={s}
              className={`h-1.5 rounded-full transition-colors ${
                step >= s ? 'bg-[#D97706]' : 'bg-[#143D28]/10'
              }`}
            />
          ))}
        </div>

        {errorMsg && (
          <div className="bg-red-50 border border-red-200 text-[#DC2626] text-xs rounded-lg p-3">
            {errorMsg}
          </div>
        )}

        {step === 1 && (
          <form onSubmit={handleSendOtp} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#142419]/80 mb-1.5">
                মোবাইল নম্বর (বাংলাদেশ) *
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-[#142419]/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm focus:outline-none focus:border-[#D97706]"
                />
              </div>
              <p className="text-xs text-[#142419]/60 mt-1.5">
                আপনার মোবাইল নম্বরে ৬ সংখ্যার একটি ভেরিফিকেশন কোড (OTP) পাঠানো হবে।
              </p>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-lg bg-[#143D28] text-white text-sm font-semibold hover:bg-[#0F2E1E] disabled:opacity-60 transition-colors"
            >
              {loading ? 'কোড পাঠানো হচ্ছে...' : 'OTP পাঠান'}
            </button>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            {sandboxOtpHint && (
              <div className="bg-[#FEF7E0] border border-[#D97706]/30 text-[#78350F] text-xs rounded-lg p-3">
                প্রিভিউ/টেস্টিং মোড OTP কোড: <strong className="font-mono-num text-sm">{sandboxOtpHint}</strong>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#142419]/80 mb-1.5">
                ৬ সংখ্যার OTP কোড দিন *
              </label>
              <div className="relative">
                <ShieldCheck className="w-4 h-4 text-[#142419]/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="6-digit OTP"
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm font-mono-num tracking-widest focus:outline-none focus:border-[#D97706]"
                />
              </div>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-4 py-2.5 rounded-lg border border-[#143D28]/20 text-sm font-medium text-[#143D28]"
              >
                নম্বর পরিবর্তন
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 py-2.5 rounded-lg bg-[#D97706] text-white text-sm font-semibold hover:bg-[#B45309] disabled:opacity-60"
              >
                {loading ? 'যাচাই হচ্ছে...' : 'OTP যাচাই করুন'}
              </button>
            </div>
          </form>
        )}

        {step === 3 && (
          <form onSubmit={handleCompleteRegistration} className="space-y-4">
            <div className="flex items-center gap-2 text-xs text-[#16A34A] bg-emerald-50 border border-emerald-200 rounded-lg p-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>মোবাইল নম্বর যাচাই সম্পন্ন হয়েছে ({phone})</span>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#142419]/80 mb-1">আপনার পূর্ণ নাম *</label>
              <div className="relative">
                <User className="w-4 h-4 text-[#142419]/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="যেমন: তানভীর আহমেদ"
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#142419]/80 mb-1">ডেলিভারি এলাকা *</label>
              <select
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm"
              >
                {settings.deliveryAreas.map((a) => (
                  <option key={a.id} value={a.name}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#142419]/80 mb-1">ডেলিভারি ঠিকানা *</label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-[#142419]/45 absolute left-3.5 top-3" />
                <textarea
                  rows={2}
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="বাসা/রোড/এলাকা/জেলা"
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#142419]/80 mb-1">পাসওয়ার্ড তৈরি করুন *</label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#142419]/45 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="কমপক্ষে ৬ অক্ষর"
                    className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#142419]/80 mb-1">পাসওয়ার্ড নিশ্চিত করুন *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="পুনরায় লিখুন"
                  className="w-full px-3 py-2.5 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-lg bg-[#143D28] text-white text-sm font-semibold hover:bg-[#0F2E1E] disabled:opacity-60 transition-colors"
            >
              {loading ? 'অ্যাকাউন্ট তৈরি হচ্ছে...' : 'অ্যাকাউন্ট তৈরি করুন'}
            </button>
          </form>
        )}

        <div className="pt-4 border-t border-[#143D28]/10 text-center text-xs text-[#142419]/75">
          ইতোমধ্যে অ্যাকাউন্ট আছে?{' '}
          <Link to="/login" className="font-semibold text-[#D97706] hover:underline">
            লগইন করুন
          </Link>
        </div>
      </div>
    </div>
  );
};
