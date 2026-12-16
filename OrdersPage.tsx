import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, Package, Truck, XCircle } from 'lucide-react';
import { collection, doc, getDocs, limit, orderBy, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { useStore } from '../context/StoreContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { Order } from '../types';
import {
  formatBDT,
  formatOrderDate,
  getOrderStatusBn,
  getPaymentMethodBn,
  getPaymentStatusBn,
  toBanglaDigits,
} from '../utils/format';

const STEPS = ['pending', 'confirmed', 'processing', 'shipped', 'delivered'] as const;

export const OrdersPage: React.FC = () => {
  const { firebaseUser, customerToken, showToast } = useStore();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const merged: Record<string, Order> = {};

      if (customerToken) {
        const res = await fetch('/api/orders/my', {
          headers: { Authorization: `Bearer ${customerToken}` },
        });
        if (res.ok) {
          const data = (await res.json()) as { orders?: Order[] };
          for (const o of data.orders || []) {
            merged[o.id] = { ...o, source: 'server' };
          }
        }
      }

      if (firebaseUser) {
        try {
          const snap = await getDocs(
            query(
              collection(db, 'orders'),
              where('customerUid', '==', firebaseUser.uid),
              orderBy('createdAt', 'desc'),
              limit(30),
            ),
          );
          for (const d of snap.docs) {
            merged[d.id] = { id: d.id, ...(d.data() as Omit<Order, 'id'>), source: 'firestore' };
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, 'orders');
        }
      }

      setOrders(Object.values(merged));
    } finally {
      setLoading(false);
    }
  }, [firebaseUser, customerToken]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const handleCancelOrder = async (order: Order) => {
    if (!firebaseUser || order.source !== 'firestore') {
      showToast('অর্ডার বাতিল করতে অনুগ্রহ করে সাপোর্টে যোগাযোগ করুন।');
      return;
    }
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        orderStatus: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      showToast('অর্ডারটি বাতিল করা হয়েছে।');
      await loadOrders();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    }
  };

  if (!firebaseUser && !customerToken) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
        <Package className="w-10 h-10 mx-auto text-[#143D28]" />
        <h1 className="font-display text-2xl font-bold text-[#143D28]">অর্ডার ইতিহাস ও ট্র্যাকিং</h1>
        <p className="text-sm text-[#142419]/75">
          আপনার সকল অর্ডারের বর্তমান অবস্থা দেখতে অনুগ্রহ করে লগইন করুন।
        </p>
        <Link to="/login" className="inline-block px-6 py-2.5 bg-[#143D28] text-white rounded-lg text-sm font-semibold">
          লগইন করুন
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#143D28]">আমার অর্ডারসমূহ ও ট্র্যাকিং</h1>
          <p className="text-sm text-[#142419]/70 mt-1">আপনার প্রতিটি অর্ডারের রিয়েল-টাইম অবস্থা দেখুন</p>
        </div>
        <button
          type="button"
          onClick={() => void loadOrders()}
          className="px-4 py-2 rounded-lg border border-[#143D28]/20 text-xs font-semibold text-[#143D28] hover:bg-white"
        >
          রিফ্রেশ করুন
        </button>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((n) => (
            <div key={n} className="h-44 bg-white border border-[#143D28]/10 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white border border-[#143D28]/10 rounded-xl p-12 text-center space-y-4">
          <p className="text-base font-semibold text-[#143D28]">আপনার কোনো অর্ডার পাওয়া যায়নি</p>
          <Link to="/products" className="inline-block px-6 py-2.5 bg-[#D97706] text-white rounded-lg text-sm font-semibold">
            কেনাকাটা শুরু করুন
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {orders.map((order) => {
            const stepIndex = STEPS.indexOf(order.orderStatus as (typeof STEPS)[number]);
            const isCancelled = order.orderStatus === 'cancelled';

            return (
              <div key={order.id} className="bg-white border border-[#143D28]/10 rounded-xl p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#143D28]/10">
                  <div>
                    <p className="text-xs text-[#142419]/60">অর্ডার নম্বর</p>
                    <p className="font-mono-num font-bold text-[#143D28] text-base">{order.orderNumber}</p>
                  </div>
                  <div className="text-xs text-[#142419]/70 flex flex-wrap items-center gap-3">
                    <span>তারিখ: {formatOrderDate(order.createdAt)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{getPaymentMethodBn(order.paymentMethod)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-[#143D28]">{getPaymentStatusBn(order.paymentStatus)}</span>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="text-xs text-[#142419]/60">মোট বিল</p>
                    <p className="text-lg font-bold text-[#143D28]">{formatBDT(order.totalAmount)}</p>
                  </div>
                </div>

                {/* Order Status Stepper */}
                {isCancelled ? (
                  <div className="flex items-center gap-2 text-sm text-[#DC2626] bg-red-50 rounded-lg p-3">
                    <XCircle className="w-4 h-4 shrink-0" />
                    <span>এই অর্ডারটি বাতিল করা হয়েছে।</span>
                  </div>
                ) : (
                  <div className="grid grid-cols-5 gap-2 text-center">
                    {STEPS.map((st, idx) => {
                      const active = idx <= stepIndex;
                      return (
                        <div key={st} className="space-y-1.5">
                          <div className={`h-1.5 rounded-full ${active ? 'bg-[#16A34A]' : 'bg-[#143D28]/10'}`} />
                          <div className="flex items-center justify-center gap-1 text-[11px] font-medium">
                            {idx === 0 && <Clock className="w-3 h-3 hidden sm:inline" />}
                            {idx === 3 && <Truck className="w-3 h-3 hidden sm:inline" />}
                            {idx === 4 && <CheckCircle2 className="w-3 h-3 hidden sm:inline" />}
                            <span className={active ? 'text-[#143D28] font-semibold' : 'text-[#142419]/45'}>
                              {getOrderStatusBn(st)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="bg-[#FAF8F2] rounded-lg p-4 space-y-2 text-xs">
                  {order.items.map((item, idx) => (
                    <div key={idx} className="flex justify-between tabular-nums">
                      <span>
                        {item.nameBn} × {toBanglaDigits(item.quantity)}
                      </span>
                      <span className="font-semibold">{formatBDT(item.price * item.quantity)}</span>
                    </div>
                  ))}
                  <div className="pt-2 border-t border-[#143D28]/10 text-[#142419]/75">
                    ডেলিভারি ঠিকানা: {order.deliveryAddress} ({order.shippingArea})
                  </div>
                </div>

                {order.orderStatus === 'pending' && order.source === 'firestore' && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => void handleCancelOrder(order)}
                      className="text-xs font-semibold text-[#DC2626] hover:underline"
                    >
                      অর্ডার বাতিল করুন
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
