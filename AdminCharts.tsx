import React from 'react';
import type { Order } from '../../types';
import { formatBDT, toBanglaDigits } from '../../utils/format';

export const AdminCharts: React.FC<{ orders: Order[] }> = ({ orders }) => {
  const validOrders = orders.filter((o) => o.orderStatus !== 'cancelled');

  // Group revenue by payment method
  const methodTotals: Record<string, number> = {
    cod: 0,
    bkash: 0,
    nagad: 0,
    rocket: 0,
    bank: 0,
    online: 0,
  };
  for (const o of validOrders) {
    methodTotals[o.paymentMethod] = (methodTotals[o.paymentMethod] || 0) + (o.totalAmount || 0);
  }

  const bars = [
    { label: 'COD', value: methodTotals.cod, color: '#143D28' },
    { label: 'bKash', value: methodTotals.bkash, color: '#D97706' },
    { label: 'Nagad', value: methodTotals.nagad, color: '#EA580C' },
    { label: 'Rocket', value: methodTotals.rocket, color: '#7C3AED' },
    { label: 'Bank', value: methodTotals.bank, color: '#0284C7' },
    { label: 'Online', value: methodTotals.online, color: '#16A34A' },
  ];
  const maxVal = Math.max(1000, ...bars.map((b) => b.value));

  const statusCounts = {
    pending: orders.filter((o) => o.orderStatus === 'pending').length,
    processing: orders.filter((o) => ['confirmed', 'processing', 'shipped'].includes(o.orderStatus)).length,
    delivered: orders.filter((o) => o.orderStatus === 'delivered').length,
    cancelled: orders.filter((o) => o.orderStatus === 'cancelled').length,
  };
  const totalCount = Math.max(1, orders.length);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-7 bg-white border border-[#143D28]/15 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-bold text-[#143D28]">পেমেন্ট মাধ্যম অনুযায়ী বিক্রয় বিশ্লেষণ</h3>
          <span className="text-xs text-[#142419]/60 tabular-nums">মোট বৈধ অর্ডার: {toBanglaDigits(validOrders.length)}</span>
        </div>

        <div className="h-52 flex items-end gap-4 pt-6 border-b border-[#143D28]/10 pb-2">
          {bars.map((b) => {
            const pct = Math.max(6, Math.round((b.value / maxVal) * 100));
            return (
              <div key={b.label} className="flex-1 flex flex-col items-center justify-end h-full gap-2">
                <span className="text-[11px] font-medium text-[#142419]/75 tabular-nums">
                  {b.value > 0 ? formatBDT(b.value) : '৳০'}
                </span>
                <div
                  className="w-full max-w-[44px] rounded-t-md transition-all"
                  style={{ height: `${pct}%`, backgroundColor: b.color }}
                />
                <span className="text-xs font-semibold text-[#142419]">{b.label}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="lg:col-span-5 bg-white border border-[#143D28]/15 rounded-xl p-6 space-y-4">
        <h3 className="font-display text-base font-bold text-[#143D28]">অর্ডার স্ট্যাটাস অনুপাত</h3>
        <div className="space-y-4 pt-2 tabular-nums">
          {[
            { label: 'অপেক্ষমাণ (Pending)', count: statusCounts.pending, color: '#D97706' },
            { label: 'প্রক্রিয়াধীন / পথে', count: statusCounts.processing, color: '#0284C7' },
            { label: 'সম্পন্ন (Delivered)', count: statusCounts.delivered, color: '#16A34A' },
            { label: 'বাতিল (Cancelled)', count: statusCounts.cancelled, color: '#DC2626' },
          ].map((row) => {
            const widthPct = Math.round((row.count / totalCount) * 100);
            return (
              <div key={row.label} className="space-y-1.5 text-xs">
                <div className="flex justify-between font-medium">
                  <span>{row.label}</span>
                  <span>
                    {toBanglaDigits(row.count)} ({toBanglaDigits(widthPct)}%)
                  </span>
                </div>
                <div className="h-2 bg-[#FAF8F2] rounded-full overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${widthPct}%`, backgroundColor: row.color }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
