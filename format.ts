const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBanglaDigits(value: number | string): string {
  return String(value).replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

export function formatBDT(amount: number): string {
  const rounded = Math.round(amount);
  return `৳${toBanglaDigits(rounded.toLocaleString('en-US'))}`;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || `item-${Date.now()}`;
}

export function formatOrderDate(value: unknown): string {
  if (!value) return 'আজ';
  let date: Date | null = null;
  if (typeof value === 'string') {
    date = new Date(value);
  } else if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    date = (value as { toDate: () => Date }).toDate();
  } else if (typeof value === 'object' && value !== null && 'seconds' in value) {
    date = new Date(((value as { seconds: number }).seconds || 0) * 1000);
  }
  if (!date || Number.isNaN(date.getTime())) return 'সাম্প্রতিক';
  return date.toLocaleDateString('bn-BD', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function getOrderStatusBn(status: string): string {
  const map: Record<string, string> = {
    pending: 'অপেক্ষমাণ',
    confirmed: 'নিশ্চিত হয়েছে',
    processing: 'প্রস্তুত হচ্ছে',
    shipped: 'ডেলিভারির পথে',
    delivered: 'সম্পন্ন হয়েছে',
    cancelled: 'বাতিল হয়েছে',
  };
  return map[status] || status;
}

export function getPaymentStatusBn(status: string): string {
  const map: Record<string, string> = {
    pending: 'বাকি (COD)',
    verified: 'যাচাইকৃত (MFS/ব্যাংক)',
    paid: 'পরিশোধিত',
    failed: 'ব্যর্থ',
  };
  return map[status] || status;
}

export function getPaymentMethodBn(method: string): string {
  const map: Record<string, string> = {
    cod: 'ক্যাশ অন ডেলিভারি',
    bkash: 'বিকাশ (bKash)',
    nagad: 'নগদ (Nagad)',
    rocket: 'রকেট (Rocket)',
    bank: 'ব্যাংক পেমেন্ট',
    online: 'অনলাইন গেটওয়ে',
  };
  return map[method] || method;
}
