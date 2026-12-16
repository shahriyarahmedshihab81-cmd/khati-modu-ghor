import React from 'react';
import { Link } from 'react-router-dom';
import { Heart, ShoppingBag, Star } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Product } from '../types';
import { formatBDT, toBanglaDigits } from '../utils/format';
import { ProductVisual } from './ProductVisual';

export const ProductCard: React.FC<{ product: Product }> = ({ product }) => {
  const { addToCart, wishlist, toggleWishlist } = useStore();
  const isWished = wishlist.includes(product.id);
  const effectivePrice =
    product.discountPrice && product.discountPrice > 0 ? product.discountPrice : product.price;
  const hasDiscount = Boolean(product.discountPrice && product.discountPrice < product.price);
  const discountPercent = hasDiscount
    ? Math.round(((product.price - effectivePrice) / product.price) * 100)
    : 0;

  return (
    <article className="group bg-white border border-[#143D28]/10 rounded-xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative aspect-[4/3] bg-[#F3EFE4] overflow-hidden">
        <Link to={`/product/${product.id}`} className="block w-full h-full">
          <ProductVisual
            images={product.images}
            styleKey={product.imageStyleKey}
            alt={product.nameBn}
            className="transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </Link>

        <button
          type="button"
          onClick={() => void toggleWishlist(product.id)}
          aria-label={isWished ? 'উইশলিস্ট থেকে সরান' : 'উইশলিস্টে যোগ করুন'}
          className="absolute top-3 right-3 w-9 h-9 rounded-lg bg-white/95 border border-[#143D28]/10 flex items-center justify-center text-[#143D28] hover:text-[#D97706] transition-colors"
        >
          <Heart className={`w-4 h-4 ${isWished ? 'fill-[#D97706] text-[#D97706]' : ''}`} />
        </button>

        {hasDiscount && (
          <span className="absolute top-3 left-3 bg-[#143D28] text-white text-xs font-medium px-2.5 py-1 rounded-md tabular-nums">
            {toBanglaDigits(discountPercent)}% ছাড়
          </span>
        )}
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-[#142419]/60 mb-1.5">
            <span className="truncate">{product.categoryName}</span>
            {product.weight && (
              <>
                <span aria-hidden="true">·</span>
                <span className="shrink-0">{product.weight}</span>
              </>
            )}
          </div>

          <Link to={`/product/${product.id}`} className="block">
            <h3 className="text-base font-semibold text-[#142419] leading-snug line-clamp-2 group-hover:text-[#D97706] transition-colors">
              {product.nameBn}
            </h3>
          </Link>

          <div className="mt-2 flex items-center gap-1.5 text-xs text-[#142419]/70 tabular-nums">
            <Star className="w-3.5 h-3.5 fill-[#D97706] text-[#D97706]" />
            <span>{toBanglaDigits((product.ratingAvg ?? 4.9).toFixed(1))}</span>
            <span aria-hidden="true">·</span>
            <span>{product.stock > 0 ? 'স্টকে আছে' : 'স্টক শেষ'}</span>
          </div>
        </div>

        <div className="pt-3 border-t border-[#143D28]/10 flex items-center justify-between gap-3">
          <div className="flex items-baseline gap-2 tabular-nums">
            <span className="text-lg font-bold text-[#143D28]">{formatBDT(effectivePrice)}</span>
            {hasDiscount && (
              <span className="text-xs text-[#142419]/45 line-through">{formatBDT(product.price)}</span>
            )}
          </div>

          <button
            type="button"
            disabled={product.stock <= 0}
            onClick={() => addToCart(product, 1)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#D97706] text-white hover:bg-[#B45309] disabled:bg-stone-300 disabled:text-stone-600 transition-colors whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>অর্ডার করুন</span>
          </button>
        </div>
      </div>
    </article>
  );
};
