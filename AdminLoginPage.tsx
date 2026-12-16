import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { KeyRound, Lock, Mail, ShieldAlert } from 'lucide-react';
import { signInWithEmailAndPassword, signInWithPopup, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { ADMIN_EMAILS, auth, db, googleProvider } from '../../lib/firebase';
import { useStore } from '../../context/StoreContext';

export const AdminLoginPage: React.FC = () => {
  const { firebaseUser, isAdmin, authReady, showToast } = useStore();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (authReady && firebaseUser && isAdmin) {
      navigate('/admin/dashboard', { replace: true });
    }
  }, [authReady, firebaseUser, isAdmin, navigate]);

  const verifyAdminAccess = async (uid: string, userEmail: string | null, emailVerified: boolean) => {
    const emailAllowed = Boolean(
      userEmail && emailVerified && ADMIN_EMAILS.includes(userEmail.toLowerCase()),
    );
    if (emailAllowed) return true;

    try {
      const snap = await getDoc(doc(db, 'admins', uid));
      if (snap.exists() && snap.data()?.active === true) {
        return true;
      }
    } catch {
      return false;
    }
    return false;
  };

  const handleGoogleAdminLogin = async () => {
    setErrorMsg('');
    setLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const allowed = await verifyAdminAccess(
        cred.user.uid,
        cred.user.email,
        cred.user.emailVerified,
      );
      if (!allowed) {
        await signOut(auth);
        setErrorMsg('অননুমোদিত অ্যাকাউন্ট। শুধুমাত্র অনুমোদিত অ্যাডমিন ইমেইল প্রবেশ করতে পারবেন।');
        return;
      }
      showToast('অ্যাডমিন প্যানেলে স্বাগতম!');
      navigate('/admin/dashboard');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'গুগল অ্যাডমিন লগইন ব্যর্থ হয়েছে।');
    } finally {
      setLoading(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const allowed = await verifyAdminAccess(
        cred.user.uid,
        cred.user.email,
        cred.user.emailVerified,
      );
      if (!allowed) {
        await signOut(auth);
        setErrorMsg('অননুমোদিত ইমেইল বা ইমেইল ভেরিফাইড নয়। সাধারণ গ্রাহক অ্যাডমিন প্যানেলে প্রবেশ করতে পারবেন না।');
        return;
      }
      showToast('অ্যাডমিন লগইন সফল হয়েছে!');
      navigate('/admin/dashboard');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('operation-not-allowed')) {
        setErrorMsg('Firebase Console → Authentication → Sign-in method থেকে Email/Password চালু করুন, অথবা নিচের Google Sign-In ব্যবহার করুন।');
      } else {
        setErrorMsg('ইমেইল বা পাসওয়ার্ড সঠিক নয়, অথবা আপনার অ্যাডমিন অনুমতি নেই।');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0F2E1E] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white border border-[#143D28]/20 rounded-2xl p-8 space-y-6 shadow-xl">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 mx-auto rounded-xl bg-[#FAF8F2] border border-[#D97706]/30 flex items-center justify-center text-[#143D28]">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#143D28]">অ্যাডমিন প্যানেল লগইন</h1>
          <p className="text-xs text-[#142419]/70">
            খাঁটি মধু ঘর · সুরক্ষিত প্রশাসনিক ড্যাশবোর্ড
          </p>
        </div>

        {errorMsg && (
          <div className="bg-red-50 border border-red-200 text-[#DC2626] text-xs rounded-lg p-3 flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <button
          type="button"
          onClick={() => void handleGoogleAdminLogin()}
          disabled={loading}
          className="w-full py-3 rounded-lg bg-[#143D28] text-white text-sm font-semibold hover:bg-[#0F2E1E] disabled:opacity-60 transition-colors"
        >
          {loading ? 'যাচাই হচ্ছে...' : 'অনুমোদিত Gmail / Google দিয়ে লগইন করুন'}
        </button>

        <div className="relative flex py-1 items-center">
          <div className="flex-grow border-t border-[#143D28]/10" />
          <span className="shrink mx-3 text-xs text-[#142419]/50">অথবা ইমেইল ও পাসওয়ার্ড</span>
          <div className="flex-grow border-t border-[#143D28]/10" />
        </div>

        <form onSubmit={handleEmailLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#142419]/80 mb-1">অ্যাডমিন ইমেইল</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#142419]/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@khatimodhughor.com"
                className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#142419]/80 mb-1">পাসওয়ার্ড</label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-[#142419]/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg bg-[#D97706] text-white text-sm font-semibold hover:bg-[#B45309] disabled:opacity-60 transition-colors"
          >
            ইমেইল দিয়ে প্রবেশ করুন
          </button>
        </form>

        <div className="pt-4 border-t border-[#143D28]/10 text-center">
          <Link to="/" className="text-xs font-medium text-[#143D28] hover:underline">
            ← মূল ওয়েবসাইটে ফিরে যান
          </Link>
        </div>
      </div>
    </div>
  );
};
