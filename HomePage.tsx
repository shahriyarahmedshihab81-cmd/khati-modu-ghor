import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Leaf,
  MapPin,
  PhoneCall,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Truck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import { formatBDT, toBanglaDigits } from '../utils/format';

export const HomePage: React.FC = () => {
  const { categories, products, settings, reviews } = useStore();
  const [heroSearch, setHeroSearch] = useState('');
  const [collectionTab, setCollectionTab] = useState<'best' | 'new' | 'offer'>('best');
  const navigate = useNavigate();

  const activeBanner = settings.heroBanners?.find((b) => b.active) || settings.heroBanners?.[0];
  const activeProducts = products.filter((p) => p.active);
  const featuredProducts = activeProducts.filter((p) => p.featured).slice(0, 6);
  const bestSellers = activeProducts.filter((p) => p.bestSeller).slice(0, 6);
  const newArrivals = activeProducts.filter((p) => p.newArrival).slice(0, 6);
  const specialOffers = activeProducts.filter((p) => p.discountPrice && p.discountPrice < p.price).slice(0, 6);

  const displayedTabProducts =
    collectionTab === 'best'
      ? bestSellers.length > 0
        ? bestSellers
        : activeProducts.slice(0, 6)
      : collectionTab === 'new'
        ? newArrivals.length > 0
          ? newArrivals
          : activeProducts.slice(0, 6)
        : specialOffers.length > 0
          ? specialOffers
          : activeProducts.slice(0, 6);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    navigate(heroSearch.trim() ? `/products?q=${encodeURIComponent(heroSearch.trim())}` : '/products');
  };

  return (
    <div>
      {/* Hero Banner with Animated Text */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#F4EFE1] to-[#FAF8F2] border-b border-[#143D28]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="text-sm font-medium text-[#B45309] flex items-center gap-2"
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>{activeBanner?.badgeText || '১০০% ভেজালমুক্ত ও ল্যাব-পরীক্ষিত'}</span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.08 }}
              className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-[#143D28] leading-[1.22]"
            >
              {activeBanner?.title || 'প্রকৃতির খাঁটি স্বাদ, বিশ্বাসের সাথে।'}
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.16 }}
              className="text-base sm:text-lg text-[#142419]/80 max-w-2xl leading-relaxed"
            >
              {activeBanner?.subtitle ||
                'সুন্দরবনের মধু, সরিষা ও লিচু ফুলের মধু, খাঁটি গাওয়া ঘি, কাঠের ঘানির সরিষার তেল ও গ্রামবাংলার বিশুদ্ধ খাবার সরাসরি আপনার ঘরে।'}
            </motion.p>

            {/* Integrated Search Bar */}
            <form onSubmit={handleSearch} className="max-w-xl flex flex-col sm:flex-row gap-2.5 pt-1">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#142419]/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={heroSearch}
                  onChange={(e) => setHeroSearch(e.target.value)}
                  placeholder="কী খুঁজছেন? যেমন: সুন্দরবনের মধু, ঘি, খেজুরের গুড়..."
                  className="w-full pl-10 pr-4 py-3 rounded-lg bg-white border border-[#143D28]/20 text-sm focus:outline-none focus:border-[#D97706]"
                />
              </div>
              <button
                type="submit"
                className="px-6 py-3 rounded-lg bg-[#143D28] text-white text-sm font-semibold hover:bg-[#0F2E1E] transition-colors whitespace-nowrap shrink-0"
              >
                পণ্য খুঁজুন
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                to={activeBanner?.ctaLink || '/products'}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#D97706] text-white font-semibold text-sm hover:bg-[#B45309] transition-colors whitespace-nowrap shrink-0"
              >
                <span>{activeBanner?.ctaText || 'সকল পণ্য দেখুন'}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/orders"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-white border border-[#143D28]/20 text-[#143D28] font-semibold text-sm hover:bg-[#F3EFE4] transition-colors whitespace-nowrap shrink-0"
              >
                <span>অর্ডার ট্র্যাক করুন</span>
              </Link>
            </div>
          </div>

          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.12 }}
            className="lg:col-span-5 flex items-center justify-center"
          >
            <div className="w-full max-w-md lg:max-w-none bg-white border border-[#143D28]/10 rounded-2xl p-5 shadow-sm">
              <div className="aspect-square rounded-xl overflow-hidden bg-[#FAF8F2]">
                <img
                  src={activeBanner?.imageUrl || '/assets/aistudio/1796983035295_6bfd352c.jpg'}
                  alt={settings.brandName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="pt-4 flex items-center justify-between text-xs text-[#142419]/75">
                <span>সরাসরি মৌচাক ও গ্রামীণ সংগ্রহ</span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-[#143D28]">১০০% বিশুদ্ধতার নিশ্চয়তা</span>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Full-Width 4-Column Trust Strip */}
        <div className="border-t border-[#143D28]/10 bg-white/75">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 grid grid-cols-2 lg:grid-cols-4 gap-6 text-sm">
            <div className="flex items-center gap-3">
              <ShieldCheck className="w-5 h-5 text-[#143D28] shrink-0" />
              <div>
                <p className="font-semibold text-[#142419]">ল্যাব-পরীক্ষিত খাঁটি পণ্য</p>
                <p className="text-xs text-[#142419]/65">কোনো চিনি বা কেমিক্যাল নেই</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Truck className="w-5 h-5 text-[#D97706] shrink-0" />
              <div>
                <p className="font-semibold text-[#142419]">সারাদেশে হোম ডেলিভারি</p>
                <p className="text-xs text-[#142419]/65">২৪–৭২ ঘণ্টায় দ্রুত পৌঁছে যায়</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 text-[#143D28] shrink-0" />
              <div>
                <p className="font-semibold text-[#142419]">ক্যাশ অন ডেলিভারি</p>
                <p className="text-xs text-[#142419]/65">পণ্য হাতে পেয়ে যাচাই করে পেমেন্ট</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Award className="w-5 h-5 text-[#D97706] shrink-0" />
              <div>
                <p className="font-semibold text-[#142419]">সহজ রিটার্ন সুবিধা</p>
                <p className="text-xs text-[#142419]/65">গুণমানে আপত্তি থাকলে ফেরত</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Product Categories Grid (All 12+ Categories) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-medium text-[#B45309] mb-1">বিশুদ্ধ খাদ্যসম্ভার</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#143D28]">
              পণ্যের ক্যাটাগরি সমূহ
            </h2>
          </div>
          <Link
            to="/products"
            className="text-sm font-semibold text-[#143D28] hover:text-[#D97706] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <span>সব ক্যাটাগরি দেখুন</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {categories
            .filter((c) => c.active)
            .map((cat) => (
              <Link
                key={cat.id}
                to={`/products?category=${encodeURIComponent(cat.id)}`}
                className="group bg-white border border-[#143D28]/10 rounded-xl p-4 hover:border-[#D97706] hover:shadow-sm transition-all flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <h3 className="font-semibold text-sm sm:text-base text-[#142419] group-hover:text-[#D97706] transition-colors truncate">
                    {cat.nameBn}
                  </h3>
                  {cat.description && (
                    <p className="text-xs text-[#142419]/65 mt-1 line-clamp-2">{cat.description}</p>
                  )}
                </div>
                <ArrowRight className="w-4 h-4 text-[#143D28]/40 group-hover:text-[#D97706] shrink-0 mt-1 transition-colors" />
              </Link>
            ))}
        </div>
      </section>

      {/* Featured Products */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-medium text-[#B45309] mb-1">নির্বাচিত সংগ্রহ</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#143D28]">
              বিশেষ ও জনপ্রিয় পণ্যসমূহ
            </h2>
          </div>
          <Link
            to="/products"
            className="text-sm font-semibold text-[#143D28] hover:text-[#D97706] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <span>সকল পণ্য দেখুন</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {featuredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* Best Sellers, New Arrivals & Special Offers */}
      <section className="bg-white border-y border-[#143D28]/10 py-14 my-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-medium text-[#B45309] mb-1">সাপ্তাহিক বাছাই</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#143D28]">
                বেস্ট সেলিং, নতুন ও বিশেষ অফার
              </h2>
            </div>

            <div className="inline-flex items-center gap-1 p-1 bg-[#FAF8F2] border border-[#143D28]/10 rounded-lg self-start">
              <button
                type="button"
                onClick={() => setCollectionTab('best')}
                className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  collectionTab === 'best'
                    ? 'bg-[#143D28] text-white'
                    : 'text-[#142419]/75 hover:text-[#143D28]'
                }`}
              >
                বেস্ট সেলিং
              </button>
              <button
                type="button"
                onClick={() => setCollectionTab('new')}
                className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  collectionTab === 'new'
                    ? 'bg-[#143D28] text-white'
                    : 'text-[#142419]/75 hover:text-[#143D28]'
                }`}
              >
                নতুন এসেছে
              </button>
              <button
                type="button"
                onClick={() => setCollectionTab('offer')}
                className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  collectionTab === 'offer'
                    ? 'bg-[#D97706] text-white'
                    : 'text-[#142419]/75 hover:text-[#143D28]'
                }`}
              >
                বিশেষ অফার
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {displayedTabProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      </section>

      {/* Why Choose Khati Modhu Ghor */}
      <section id="why-us" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="max-w-2xl mb-10">
          <p className="text-xs font-medium text-[#B45309] mb-1">আমাদের প্রতিশ্রুতি</p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#143D28]">
            কেন {settings.brandName}-এর ওপর আস্থা রাখবেন?
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white border border-[#143D28]/10 rounded-xl p-6 space-y-3">
            <Leaf className="w-7 h-7 text-[#143D28]" />
            <h3 className="text-lg font-bold text-[#142419]">সরাসরি উৎস থেকে সংগ্রহ</h3>
            <p className="text-sm text-[#142419]/75 leading-relaxed">
              সুন্দরবনের অভিজ্ঞ মৌয়াল এবং যশোর, পাবনা ও দিনাজপুরের বিশ্বস্ত খামারিদের কাছ থেকে কোনো মধ্যস্বত্বভোগী ছাড়াই সংগ্রহ করা হয়।
            </p>
          </div>
          <div className="bg-white border border-[#143D28]/10 rounded-xl p-6 space-y-3">
            <ShieldCheck className="w-7 h-7 text-[#D97706]" />
            <h3 className="text-lg font-bold text-[#142419]">শতভাগ রাসায়নিক ও চিনিমুক্ত</h3>
            <p className="text-sm text-[#142419]/75 leading-relaxed">
              প্রতিটি ব্যাচ বোতলজাত করার আগে বিশুদ্ধতা পরীক্ষা করা হয়। প্রিজারভেটিভ, কৃত্রিম রঙ বা বাড়তি তাপ প্রয়োগ করা হয় না।
            </p>
          </div>
          <div className="bg-white border border-[#143D28]/10 rounded-xl p-6 space-y-3">
            <Truck className="w-7 h-7 text-[#143D28]" />
            <h3 className="text-lg font-bold text-[#142419]">নিরাপদ প্যাকেজিং ও দ্রুত ডেলিভারি</h3>
            <p className="text-sm text-[#142419]/75 leading-relaxed">
              ফুড-গ্রেড জারে ডাবল-সিল প্যাকেজিংয়ে সারাদেশে ডেলিভারি। পণ্য হাতে পেয়ে যাচাই করে মূল্য পরিশোধের সুবিধা রয়েছে।
            </p>
          </div>
        </div>
      </section>

      {/* Customer Reviews */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="mb-8">
          <p className="text-xs font-medium text-[#B45309] mb-1">ক্রেতাদের অভিজ্ঞতা</p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#143D28]">
            সম্মানিত গ্রাহকদের মতামত
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {reviews.slice(0, 3).map((rev) => (
            <div key={rev.id} className="bg-white border border-[#143D28]/10 rounded-xl p-6 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center gap-1 mb-3">
                  {Array.from({ length: rev.rating }).map((_, idx) => (
                    <Star key={idx} className="w-4 h-4 fill-[#D97706] text-[#D97706]" />
                  ))}
                </div>
                <p className="text-sm text-[#142419]/85 leading-relaxed">"{rev.comment}"</p>
              </div>
              <div className="pt-3 border-t border-[#143D28]/10 text-xs">
                <p className="font-semibold text-[#143D28]">{rev.customerName}</p>
                {rev.productName && (
                  <p className="text-[#142419]/60 mt-0.5 truncate">{rev.productName}</p>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Delivery Information & Direct Contact Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="bg-[#143D28] text-white rounded-2xl p-8 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-3">
            <h2 className="font-display text-2xl sm:text-3xl font-bold">
              ডেলিভারি তথ্য ও কাস্টমার সহায়তা
            </h2>
            <p className="text-sm text-[#FAF8F2]/80 max-w-xl leading-relaxed">
              অর্ডার সংক্রান্ত যেকোনো তথ্য বা পাইকারি অর্ডারের জন্য সরাসরি কল করুন অথবা হোয়াটসঅ্যাপে বার্তা পাঠান।
            </p>
            <div className="pt-2 flex flex-wrap gap-6 text-sm">
              {settings.deliveryAreas.map((area) => (
                <div key={area.id} className="flex items-center gap-2 text-[#FAF8F2]/90">
                  <MapPin className="w-4 h-4 text-[#FBBF24] shrink-0" />
                  <span>{area.name}:</span>
                  <span className="font-semibold tabular-nums">{formatBDT(area.charge)}</span>
                  <span className="text-xs text-[#FAF8F2]/65">({area.estimatedDays})</span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col sm:flex-row lg:justify-end gap-3">
            <a
              href={`tel:${settings.contactPhone.replace(/[^0-9+]/g, '')}`}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#D97706] text-white font-semibold text-sm hover:bg-[#B45309] transition-colors whitespace-nowrap"
            >
              <PhoneCall className="w-4 h-4" />
              <span>{settings.contactPhone}</span>
            </a>
            <Link
              to="/products"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-white text-[#143D28] font-semibold text-sm hover:bg-[#FAF8F2] transition-colors whitespace-nowrap"
            >
              <span>কেনাকাটা শুরু করুন</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
