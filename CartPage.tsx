import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Minus, Plus, ShoppingBag, Tag, Trash2 } from 'lucide-react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { useStore } from '../context/StoreContext';
import { ProductVisual } from '../components/ProductVisual';
import { db } from '../lib/firebase';
import type { Coupon } from '../types';
import { formatBDT, toBanglaDigits } from '../utils/format';

export const CartPage: React.FC = () => {
  const { cart, cartSubtotal, updateCartQuantity, removeFromCart, showToast } = useStore();
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  const navigate = useNavigate();

  const discountAmount = appliedCoupon
    ? appliedCoupon.discountType === 'percent'
      ? Math.min(
          appliedCoupon.maxDiscount || Infinity,
          Math.round((cartSubtotal * appliedCoupon.discountValue) / 100),
        )
      : appliedCoupon.discountValue
    : 0;

  const finalSubtotal = Math.max(0, cartSubtotal - discountAmount);

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    setCheckingCoupon(true);
    try {
      const snap = await getDocs(
        query(collection(db, 'coupons'), where('active', '==', true), where('code', '==', code), limit(1)),
      );
      if (!snap.empty) {
        const coupon = { id: snap.docs[0].id, ...snap.docs[0].data() } as Coupon;
        if (cartSubtotal < coupon.minOrderAmount) {
          showToast(`এই কুপনের জন্য ন্যূনতম ${formatBDT(coupon.minOrderAmount)} অর্ডার প্রয়োজন।`);
        } else {
          setAppliedCoupon(coupon);
          showToast(`"${coupon.code}" কুপন সফলভাবে যুক্ত হয়েছে!`);
        }
      } else if (code === 'KHATI10') {
        if (cartSubtotal >= 500) {
          setAppliedCoupon({
            id: 'khati10',
            code: 'KHATI10',
            discountType: 'percent',
            discountValue: 10,
            minOrderAmount: 500,
            maxDiscount: 300,
            active: true,
          });
          showToast('KHATI10 কুপন (১০% ছাড়) যুক্ত হয়েছে!');
        } else {
          showToast('KHATI10 কুপনের জন্য ন্যূনতম ৫০০ টাকার পণ্য থাকতে হবে।');
        }
      } else {
        showToast('দুঃখিত, কুপন কোডটি সঠিক নয় বা মেয়াদ শেষ হয়েছে।');
      }
    } catch {
      showToast('কুপন যাচাই করতে সমস্যা হয়েছে।');
    } finally {
      setCheckingCoupon(false);
    }
  };

  if (cart.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-5">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-[#F3EFE4] flex items-center justify-center text-[#143D28]">
          <ShoppingBag className="w-8 h-8" />
        </div>
        <h1 className="font-display text-2xl font-bold text-[#143D28]">আপনার শপিং কার্টটি খালি</h1>
        <p className="text-sm text-[#142419]/70">
          খাঁটি মধু, ঘি, সরিষার তেল ও অন্যান্য প্রাকৃতিক খাবার কার্টে যোগ করে অর্ডার সম্পন্ন করুন।
        </p>
        <Link
          to="/products"
          className="inline-flex items-center gap-2 px-6 py-3 bg-[#D97706] text-white font-semibold rounded-lg text-sm hover:bg-[#B45309] transition-colors"
        >
          <span>পণ্য ব্রাউজ করুন</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <h1 className="font-display text-3xl font-bold text-[#143D28] mb-8">আপনার শপিং কার্ট</h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-4">
          {cart.map(({ product, quantity }) => {
            const unitPrice =
              product.discountPrice && product.discountPrice > 0 ? product.discountPrice : product.price;
            return (
              <div
                key={product.id}
                className="bg-white border border-[#143D28]/10 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center gap-4"
              >
                <Link to={`/product/${product.id}`} className="w-24 h-20 rounded-lg overflow-hidden bg-[#F3EFE4] shrink-0">
                  <ProductVisual images={product.images} styleKey={product.imageStyleKey} alt={product.nameBn} />
                </Link>

                <div className="flex-1 min-w-0">
                  <Link to={`/product/${product.id}`} className="font-semibold text-[#142419] hover:text-[#D97706] line-clamp-1">
                    {product.nameBn}
                  </Link>
                  <p className="text-xs text-[#142419]/65 mt-0.5">
                    {product.categoryName} {product.weight ? `· ${product.weight}` : ''}
                  </p>
                  <p className="text-sm font-bold text-[#143D28] mt-1 tabular-nums">{formatBDT(unitPrice)}</p>
                </div>

                <div className="flex items-center gap-3 self-end sm:self-center">
                  <div className="inline-flex items-center border border-[#143D28]/20 rounded-lg bg-[#FAF8F2]">
                    <button
                      type="button"
                      onClick={() => updateCartQuantity(product.id, quantity - 1)}
                      className="w-9 h-9 flex items-center justify-center text-[#143D28] hover:bg-[#F3EFE4]"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-9 text-center text-sm font-semibold tabular-nums">{toBanglaDigits(quantity)}</span>
                    <button
                      type="button"
                      onClick={() => updateCartQuantity(product.id, quantity + 1)}
                      className="w-9 h-9 flex items-center justify-center text-[#143D28] hover:bg-[#F3EFE4]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeFromCart(product.id)}
                    aria-label="মুছে ফেলুন"
                    className="w-9 h-9 rounded-lg flex items-center justify-center text-[#DC2626] hover:bg-red-50 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <aside className="lg:col-span-4 bg-white border border-[#143D28]/10 rounded-xl p-6 space-y-5">
          <h2 className="font-display text-xl font-bold text-[#143D28]">অর্ডার সারাংশ</h2>

          <form onSubmit={handleApplyCoupon} className="flex gap-2">
            <div className="relative flex-1">
              <Tag className="w-4 h-4 text-[#142419]/45 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder="কুপন কোড (যেমন: KHATI10)"
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm uppercase focus:outline-none focus:border-[#D97706]"
              />
            </div>
            <button
              type="submit"
              disabled={checkingCoupon}
              className="px-4 py-2 bg-[#143D28] text-white text-xs font-semibold rounded-lg hover:bg-[#0F2E1E] whitespace-nowrap"
            >
              প্রয়োগ করুন
            </button>
          </form>

          <div className="space-y-2.5 text-sm border-t border-[#143D28]/10 pt-4 tabular-nums">
            <div className="flex justify-between">
              <span className="text-[#142419]/75">পণ্যের মোট মূল্য</span>
              <span className="font-semibold">{formatBDT(cartSubtotal)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-[#16A34A]">
                <span>কুপন ছাড় ({appliedCoupon?.code})</span>
                <span>-{formatBDT(discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-bold text-[#143D28] pt-2 border-t border-[#143D28]/10">
              <span>সাবটোটাল</span>
              <span>{formatBDT(finalSubtotal)}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              navigate('/checkout', {
                state: { couponCode: appliedCoupon?.code || '', discountAmount },
              })
            }
            className="w-full py-3.5 rounded-lg bg-[#D97706] text-white font-semibold text-sm hover:bg-[#B45309] transition-colors flex items-center justify-center gap-2"
          >
            <span>চেকআউট সম্পন্ন করুন</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </aside>
      </div>
    </div>
  );
};
