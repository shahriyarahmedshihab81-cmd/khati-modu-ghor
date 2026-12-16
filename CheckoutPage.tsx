import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { CheckCircle2, CreditCard, Lock, ShieldCheck, Truck } from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { useStore } from '../context/StoreContext';
import { db } from '../lib/firebase';
import type { Order, PaymentMethodKey } from '../types';
import { formatBDT, getPaymentMethodBn, toBanglaDigits } from '../utils/format';

export const CheckoutPage: React.FC = () => {
  const {
    cart,
    cartSubtotal,
    settings,
    customerProfile,
    firebaseUser,
    clearCart,
    showToast,
  } = useStore();
  const location = useLocation();
  const navigate = useNavigate();
  const locState = (location.state as { couponCode?: string; discountAmount?: number } | null) || {};

  const [name, setName] = useState(customerProfile?.name || firebaseUser?.displayName || '');
  const [phone, setPhone] = useState(customerProfile?.phone || '');
  const [address, setAddress] = useState(customerProfile?.addresses?.[0]?.address || '');
  const [selectedAreaId, setSelectedAreaId] = useState(
    settings.deliveryAreas.find((a) => a.active)?.id || 'dhaka-city',
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodKey>('cod');
  const [transactionId, setTransactionId] = useState('');
  const [senderPhone, setSenderPhone] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (customerProfile) {
      if (!name) setName(customerProfile.name);
      if (!phone) setPhone(customerProfile.phone);
      if (!address && customerProfile.addresses?.[0]?.address) {
        setAddress(customerProfile.addresses[0].address);
      }
    }
  }, [customerProfile, name, phone, address]);

  const activeAreas = settings.deliveryAreas.filter((a) => a.active);
  const selectedArea = activeAreas.find((a) => a.id === selectedAreaId) || activeAreas[0];
  const deliveryCharge = selectedArea ? selectedArea.charge : 60;
  const discountAmount = locState.discountAmount || 0;
  const totalAmount = Math.max(0, cartSubtotal - discountAmount + deliveryCharge);

  const enabledMethods = (Object.keys(settings.paymentMethods) as PaymentMethodKey[]).filter(
    (key) => settings.paymentMethods[key]?.enabled,
  );

  if (completedOrder) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-14">
        <div className="bg-white border border-[#143D28]/15 rounded-2xl p-8 space-y-6 text-center">
          <div className="w-16 h-16 mx-auto rounded-full bg-emerald-50 text-[#16A34A] flex items-center justify-center">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#143D28]">
              আপনার অর্ডার সফলভাবে নিশ্চিত হয়েছে!
            </h1>
            <p className="text-sm text-[#142419]/75">
              অর্ডার নম্বর: <span className="font-mono-num font-bold text-[#143D28]">{completedOrder.orderNumber}</span>
            </p>
          </div>

          <div className="bg-[#FAF8F2] border border-[#143D28]/10 rounded-xl p-5 text-left text-sm space-y-2 tabular-nums">
            <div className="flex justify-between">
              <span className="text-[#142419]/70">গ্রাহকের নাম:</span>
              <span className="font-semibold">{completedOrder.customerName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#142419]/70">মোবাইল নম্বর:</span>
              <span className="font-mono-num">{completedOrder.customerPhone}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#142419]/70">পেমেন্ট মাধ্যম:</span>
              <span>{getPaymentMethodBn(completedOrder.paymentMethod)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#142419]/70">মোট বিল:</span>
              <span className="font-bold text-[#143D28]">{formatBDT(completedOrder.totalAmount)}</span>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              to="/orders"
              className="px-6 py-3 rounded-lg bg-[#143D28] text-white text-sm font-semibold hover:bg-[#0F2E1E]"
            >
              অর্ডার ট্র্যাক করুন
            </Link>
            <Link
              to="/products"
              className="px-6 py-3 rounded-lg bg-white border border-[#143D28]/20 text-[#143D28] text-sm font-semibold hover:bg-[#FAF8F2]"
            >
              আরও কেনাকাটা করুন
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#143D28]">চেকআউটের জন্য কার্টে কোনো পণ্য নেই</h1>
        <Link to="/products" className="inline-block px-6 py-3 bg-[#D97706] text-white rounded-lg text-sm font-semibold">
          পণ্য নির্বাচন করুন
        </Link>
      </div>
    );
  }

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2 || phone.trim().length < 10 || address.trim().length < 5) {
      showToast('অনুগ্রহ করে সঠিক নাম, মোবাইল নম্বর এবং পূর্ণ ডেলিভারি ঠিকানা দিন।');
      return;
    }

    if (['bkash', 'nagad', 'rocket', 'bank'].includes(paymentMethod) && transactionId.trim().length < 6) {
      showToast('অনুগ্রহ করে পেমেন্ট ট্রানজেকশন আইডি (Transaction ID) দিন।');
      return;
    }

    setSubmitting(true);
    try {
      // 1. Server-Side Payment Initiation
      const initRes = await fetch('/api/payments/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentMethod, totalAmount }),
      });
      const initData = (await initRes.json()) as { intentToken?: string; error?: string };
      if (!initRes.ok || !initData.intentToken) {
        throw new Error(initData.error || 'পেমেন্ট সেশন শুরু করা যায়নি।');
      }

      // 2. Server-Side Payment Verification (never trusting frontend confirmation alone)
      const verifyRes = await fetch('/api/payments/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          intentToken: initData.intentToken,
          paymentMethod,
          transactionId: paymentMethod === 'online' ? `ONLINE-${Date.now()}` : transactionId.trim(),
          senderPhone: senderPhone.trim(),
          totalAmount,
        }),
      });
      const verifyData = (await verifyRes.json()) as {
        verified?: boolean;
        paymentStatus?: 'pending' | 'verified' | 'paid' | 'failed';
        paymentRef?: string;
        receiptToken?: string;
        error?: string;
      };
      if (!verifyRes.ok || !verifyData.verified || !verifyData.receiptToken) {
        throw new Error(verifyData.error || 'পেমেন্ট যাচাই ব্যর্থ হয়েছে।');
      }

      const items = cart.map((c) => ({
        productId: c.product.id,
        nameBn: c.product.nameBn,
        price: c.product.discountPrice && c.product.discountPrice > 0 ? c.product.discountPrice : c.product.price,
        quantity: c.quantity,
        weight: c.product.weight || '',
      }));

      const customerUid =
        firebaseUser?.uid || customerProfile?.uid || `guest_${phone.replace(/[^0-9]/g, '')}`;

      // 3. Record server-verified order
      const orderRes = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          receiptToken: verifyData.receiptToken,
          customerUid,
          customerName: name.trim(),
          customerPhone: phone.trim(),
          deliveryAddress: address.trim(),
          shippingArea: selectedArea?.name || 'ঢাকা সিটি',
          items,
          subtotal: cartSubtotal,
          discountAmount,
          couponCode: locState.couponCode || undefined,
          deliveryCharge,
          totalAmount,
          note: note.trim() || undefined,
        }),
      });
      const orderJson = (await orderRes.json()) as { order?: Order; error?: string };
      if (!orderRes.ok || !orderJson.order) {
        throw new Error(orderJson.error || 'অর্ডার সংরক্ষণ করা যায়নি।');
      }

      // 4. Sync order directly to Firestore if signed in with Firebase Auth
      if (firebaseUser) {
        try {
          const fsOrderId = orderJson.order.id;
          await setDoc(doc(db, 'orders', fsOrderId), {
            orderNumber: orderJson.order.orderNumber,
            customerUid: firebaseUser.uid,
            customerName: name.trim(),
            customerPhone: phone.trim(),
            deliveryAddress: address.trim(),
            shippingArea: selectedArea?.name || 'ঢাকা সিটি',
            items,
            subtotal: cartSubtotal,
            discountAmount,
            ...(locState.couponCode ? { couponCode: locState.couponCode } : {}),
            deliveryCharge,
            totalAmount,
            paymentMethod,
            paymentStatus: 'pending',
            ...(verifyData.paymentRef ? { paymentRef: verifyData.paymentRef } : {}),
            orderStatus: 'pending',
            ...(note.trim() ? { note: note.trim() } : {}),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (fsErr) {
          console.warn('Firestore order sync note:', fsErr);
        }
      }

      clearCart();
      setCompletedOrder(orderJson.order);
      showToast('অর্ডার সফলভাবে সম্পন্ন হয়েছে!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'অর্ডার সম্পন্ন করতে সমস্যা হয়েছে।');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex items-center justify-between mb-8">
        <h1 className="font-display text-3xl font-bold text-[#143D28]">চেকআউট ও পেমেন্ট</h1>
        <button
          type="button"
          onClick={() => navigate('/cart')}
          className="text-sm text-[#143D28] hover:text-[#D97706] font-medium"
        >
          কার্ট পরিবর্তন করুন
        </button>
      </div>

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* Delivery Information */}
          <div className="bg-white border border-[#143D28]/10 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#143D28]">
              <Truck className="w-5 h-5" />
              <h2 className="font-display text-xl font-bold">ডেলিভারি ঠিকানা ও তথ্য</h2>
            </div>

            {customerProfile?.addresses && customerProfile.addresses.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-medium text-[#142419]/70">সংরক্ষিত ঠিকানা থেকে বেছে নিন:</p>
                <div className="flex flex-wrap gap-2">
                  {customerProfile.addresses.map((addr) => (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => {
                        setAddress(addr.address);
                        if (addr.phone) setPhone(addr.phone);
                      }}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#FAF8F2] border border-[#143D28]/20 hover:border-[#D97706]"
                    >
                      {addr.label}: {addr.address.slice(0, 30)}...
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#142419]/75 mb-1.5">আপনার পূর্ণ নাম *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="যেমন: মো. রাশেদ করিম"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm focus:outline-none focus:border-[#D97706]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#142419]/75 mb-1.5">মোবাইল নম্বর *</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm focus:outline-none focus:border-[#D97706]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#142419]/75 mb-1.5">ডেলিভারি এলাকা *</label>
              <select
                value={selectedAreaId}
                onChange={(e) => setSelectedAreaId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm focus:outline-none focus:border-[#D97706]"
              >
                {activeAreas.map((area) => (
                  <option key={area.id} value={area.id}>
                    {area.name} — {formatBDT(area.charge)} ({area.estimatedDays})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#142419]/75 mb-1.5">বিস্তারিত ডেলিভারি ঠিকানা *</label>
              <textarea
                rows={3}
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="বাসা/হোল্ডিং নম্বর, রোড, এলাকা, থানা ও জেলা"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm focus:outline-none focus:border-[#D97706]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#142419]/75 mb-1.5">বিশেষ নির্দেশনা (ঐচ্ছিক)</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="ডেলিভারি সংক্রান্ত কোনো অনুরোধ থাকলে লিখুন"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm focus:outline-none focus:border-[#D97706]"
              />
            </div>
          </div>

          {/* Payment Methods */}
          <div className="bg-white border border-[#143D28]/10 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#143D28]">
              <CreditCard className="w-5 h-5" />
              <h2 className="font-display text-xl font-bold">পেমেন্ট মেথড নির্বাচন করুন</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {enabledMethods.map((methodKey) => {
                const cfg = settings.paymentMethods[methodKey];
                const active = paymentMethod === methodKey;
                return (
                  <button
                    key={methodKey}
                    type="button"
                    onClick={() => setPaymentMethod(methodKey)}
                    className={`p-4 rounded-xl border text-left transition-all ${
                      active
                        ? 'border-[#D97706] bg-[#FEF7E0]/40'
                        : 'border-[#143D28]/15 bg-[#FAF8F2] hover:border-[#143D28]/35'
                    }`}
                  >
                    <p className="font-semibold text-sm text-[#143D28]">{cfg.label}</p>
                    {cfg.accountNumber && (
                      <p className="text-xs font-mono-num text-[#B45309] mt-1">{cfg.accountNumber}</p>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="bg-[#FAF8F2] border border-[#143D28]/10 rounded-xl p-4 text-xs text-[#142419]/80 space-y-3">
              <p>{settings.paymentMethods[paymentMethod]?.instructions}</p>

              {['bkash', 'nagad', 'rocket', 'bank'].includes(paymentMethod) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-xs font-medium text-[#142419] mb-1">
                      ট্রানজেকশন আইডি (TrxID / Ref) *
                    </label>
                    <input
                      type="text"
                      required
                      value={transactionId}
                      onChange={(e) => setTransactionId(e.target.value)}
                      placeholder="যেমন: 9K7A2B4C8X"
                      className="w-full px-3 py-2 rounded-lg border border-[#143D28]/20 bg-white text-sm uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#142419] mb-1">
                      প্রেরকের নম্বর (ঐচ্ছিক)
                    </label>
                    <input
                      type="tel"
                      value={senderPhone}
                      onChange={(e) => setSenderPhone(e.target.value)}
                      placeholder="01XXXXXXXXX"
                      className="w-full px-3 py-2 rounded-lg border border-[#143D28]/20 bg-white text-sm"
                    />
                  </div>
                </div>
              )}

              {paymentMethod === 'online' && (
                <div className="flex items-center gap-2 text-[#143D28] font-medium">
                  <Lock className="w-4 h-4" />
                  <span>সার্ভার-যাচাইকৃত নিরাপদ অনলাইন পেমেন্ট গেটওয়ে সক্রিয় আছে।</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Order Summary */}
        <aside className="lg:col-span-5 bg-white border border-[#143D28]/10 rounded-xl p-6 space-y-5 sticky top-24">
          <h2 className="font-display text-xl font-bold text-[#143D28]">আপনার অর্ডার</h2>

          <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
            {cart.map(({ product, quantity }) => {
              const unitPrice =
                product.discountPrice && product.discountPrice > 0 ? product.discountPrice : product.price;
              return (
                <div key={product.id} className="flex justify-between gap-3 text-sm tabular-nums">
                  <div className="min-w-0">
                    <p className="font-medium text-[#142419] truncate">{product.nameBn}</p>
                    <p className="text-xs text-[#142419]/60">পরিমাণ: {toBanglaDigits(quantity)}</p>
                  </div>
                  <span className="font-semibold text-[#143D28] shrink-0">
                    {formatBDT(unitPrice * quantity)}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="space-y-2.5 pt-4 border-t border-[#143D28]/10 text-sm tabular-nums">
            <div className="flex justify-between">
              <span className="text-[#142419]/75">সাবটোটাল</span>
              <span>{formatBDT(cartSubtotal)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-[#16A34A]">
                <span>কুপন ছাড় ({locState.couponCode})</span>
                <span>-{formatBDT(discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[#142419]/75">ডেলিভারি চার্জ ({selectedArea?.name})</span>
              <span>{formatBDT(deliveryCharge)}</span>
            </div>
            <div className="flex justify-between text-lg font-bold text-[#143D28] pt-3 border-t border-[#143D28]/10">
              <span>সর্বমোট</span>
              <span>{formatBDT(totalAmount)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-lg bg-[#D97706] text-white font-semibold text-sm hover:bg-[#B45309] disabled:opacity-60 transition-colors"
          >
            {submitting ? 'যাচাই ও অর্ডার সম্পন্ন হচ্ছে...' : `অর্ডার নিশ্চিত করুন (${formatBDT(totalAmount)})`}
          </button>

          <p className="flex items-center justify-center gap-1.5 text-xs text-[#142419]/65">
            <ShieldCheck className="w-4 h-4 text-[#143D28]" />
            <span>সার্ভার-যাচাইকৃত নিরাপদ অর্ডার প্রসেসিং</span>
          </p>
        </aside>
      </form>
    </div>
  );
};
