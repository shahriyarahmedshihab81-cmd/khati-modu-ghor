import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import { formatBDT, toBanglaDigits } from '../utils/format';

export const ProductsPage: React.FC = () => {
  const { products, categories, catalogLoading } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialCat = searchParams.get('category') || 'all';
  const initialQuery = searchParams.get('q') || '';

  const [selectedCategory, setSelectedCategory] = useState<string>(initialCat);
  const [searchTerm, setSearchTerm] = useState<string>(initialQuery);
  const [maxPrice, setMaxPrice] = useState<number>(3000);
  const [sortBy, setSortBy] = useState<'default' | 'price-asc' | 'price-desc' | 'offer'>('default');

  const handleCategoryChange = (catId: string) => {
    setSelectedCategory(catId);
    const next = new URLSearchParams(searchParams);
    if (catId === 'all') {
      next.delete('category');
    } else {
      next.set('category', catId);
    }
    setSearchParams(next, { replace: true });
  };

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = products.filter((p) => {
      if (!p.active) return false;
      if (selectedCategory !== 'all' && p.categoryId !== selectedCategory) return false;
      const effectivePrice = p.discountPrice && p.discountPrice > 0 ? p.discountPrice : p.price;
      if (effectivePrice > maxPrice) return false;
      if (q) {
        const hay = `${p.nameBn} ${p.nameEn || ''} ${p.categoryName} ${p.description} ${p.origin || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'price-asc') {
      return [...list].sort(
        (a, b) => (a.discountPrice || a.price) - (b.discountPrice || b.price),
      );
    }
    if (sortBy === 'price-desc') {
      return [...list].sort(
        (a, b) => (b.discountPrice || b.price) - (a.discountPrice || a.price),
      );
    }
    if (sortBy === 'offer') {
      return [...list].sort((a, b) => {
        const aDisc = a.discountPrice ? a.price - a.discountPrice : 0;
        const bDisc = b.discountPrice ? b.price - b.discountPrice : 0;
        return bDisc - aDisc;
      });
    }
    return list;
  }, [products, selectedCategory, searchTerm, maxPrice, sortBy]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 pb-6 border-b border-[#143D28]/10">
        <div>
          <p className="text-xs font-medium text-[#B45309] mb-1">সকল খাঁটি পণ্য</p>
          <h1 className="font-display text-3xl font-bold text-[#143D28]">আমাদের পণ্য সম্ভার</h1>
        </div>
        <p className="text-sm text-[#142419]/70 tabular-nums">
          মোট {toBanglaDigits(filteredProducts.length)}টি পণ্য পাওয়া গেছে
        </p>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white border border-[#143D28]/10 rounded-xl p-5 mb-8 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-[#142419]/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="পণ্যের নাম বা ধরন দিয়ে খুঁজুন..."
              className="w-full pl-10 pr-9 py-2.5 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm focus:outline-none focus:border-[#D97706]"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#142419]/50 hover:text-[#142419]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="md:col-span-4 flex items-center gap-3">
            <SlidersHorizontal className="w-4 h-4 text-[#143D28] shrink-0" />
            <label className="text-xs font-medium text-[#142419]/75 whitespace-nowrap">
              সর্বোচ্চ মূল্য: <span className="font-bold text-[#143D28] tabular-nums">{formatBDT(maxPrice)}</span>
            </label>
            <input
              type="range"
              min={300}
              max={5000}
              step={100}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="flex-1 accent-[#D97706]"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm focus:outline-none focus:border-[#D97706]"
            >
              <option value="default">সাজান: জনপ্রিয়তা অনুযায়ী</option>
              <option value="price-asc">মূল্য: কম থেকে বেশি</option>
              <option value="price-desc">মূল্য: বেশি থেকে কম</option>
              <option value="offer">সর্বোচ্চ ছাড় আগে</option>
            </select>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-[#143D28]/10">
          <button
            type="button"
            onClick={() => handleCategoryChange('all')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              selectedCategory === 'all'
                ? 'bg-[#143D28] text-white'
                : 'bg-[#FAF8F2] text-[#142419]/80 hover:bg-[#F3EFE4]'
            }`}
          >
            সকল ক্যাটাগরি
          </button>
          {categories
            .filter((c) => c.active)
            .map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleCategoryChange(cat.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  selectedCategory === cat.id
                    ? 'bg-[#D97706] text-white'
                    : 'bg-[#FAF8F2] text-[#142419]/80 hover:bg-[#F3EFE4]'
                }`}
              >
                {cat.nameBn}
              </button>
            ))}
        </div>
      </div>

      {catalogLoading && products.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-80 bg-white border border-[#143D28]/10 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="bg-white border border-[#143D28]/10 rounded-xl p-12 text-center space-y-4">
          <p className="text-lg font-semibold text-[#143D28]">কোনো পণ্য খুঁজে পাওয়া যায়নি</p>
          <p className="text-sm text-[#142419]/70">অনুগ্রহ করে সার্চ শব্দ বা ক্যাটাগরি ফিল্টার পরিবর্তন করে আবার চেষ্টা করুন।</p>
          <button
            type="button"
            onClick={() => {
              setSearchTerm('');
              setMaxPrice(5000);
              handleCategoryChange('all');
            }}
            className="px-5 py-2.5 bg-[#143D28] text-white text-sm font-semibold rounded-lg hover:bg-[#0F2E1E]"
          >
            সব ফিল্টার রিসেট করুন
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
};
