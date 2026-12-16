import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Phone,
  Search,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { toBanglaDigits } from '../utils/format';

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    settings,
    cartCount,
    customerProfile,
    firebaseUser,
    isAdmin,
    toastMessage,
  } = useStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const navigate = useNavigate();
  const location = useLocation();

  const isAdminRoute = location.pathname.startsWith('/admin');
  if (isAdminRoute) {
    return (
      <div className="min-h-screen bg-[#FAF8F2] text-[#142419]">
        {children}
        {toastMessage && (
          <div className="fixed bottom-5 right-5 z-50 bg-[#143D28] text-white px-4 py-3 rounded-lg shadow-lg text-sm font-medium">
            {toastMessage}
          </div>
        )}
      </div>
    );
  }

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    setSearchOpen(false);
    navigate(q ? `/products?q=${encodeURIComponent(q)}` : '/products');
  };

  const whatsappHref = `https://wa.me/${(settings.whatsappNumber || '8801700000000').replace(/[^0-9]/g, '')}?text=${encodeURIComponent('আসসালামু আলাইকুম, আমি খাঁটি মধু ঘর থেকে পণ্য সম্পর্কে জানতে চাই।')}`;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F2] text-[#142419]">
      {/* Slim Dismissible / Announcement Bar (<= 36px) */}
      {settings.announcementActive && settings.announcementText && (
        <div className="bg-[#143D28] text-[#FAF8F2] text-xs py-2 px-4 text-center">
          <p className="max-w-6xl mx-auto truncate">{settings.announcementText}</p>
        </div>
      )}

      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#143D28]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Lockup (Single line) */}
          <Link to="/" className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <img
              src={settings.logoUrl || '/assets/aistudio/1796983035295_6bfd352c.jpg'}
              alt={settings.brandName}
              className="w-9 h-9 rounded-full object-cover border border-[#D97706]/40 shrink-0"
              referrerPolicy="no-referrer"
            />
            <span className="font-display text-lg sm:text-xl font-bold text-[#143D28] tracking-tight">
              {settings.brandName}
            </span>
          </Link>

          {/* Zone 2: 4-5 Concise Single-Line Nav Links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#142419]/80">
            <Link to="/" className="hover:text-[#143D28] transition-colors whitespace-nowrap shrink-0">
              হোম
            </Link>
            <Link to="/products" className="hover:text-[#143D28] transition-colors whitespace-nowrap shrink-0">
              সকল পণ্য
            </Link>
            <Link to="/orders" className="hover:text-[#143D28] transition-colors whitespace-nowrap shrink-0">
              অর্ডার ট্র্যাকিং
            </Link>
            <a href="/#why-us" className="hover:text-[#143D28] transition-colors whitespace-nowrap shrink-0">
              কেন আমরাই সেরা
            </a>
            <a href="/#contact" className="hover:text-[#143D28] transition-colors whitespace-nowrap shrink-0">
              যোগাযোগ
            </a>
          </nav>

          {/* Zone 3: Compact Storefront Action Controls */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen((prev) => !prev)}
              aria-label="পণ্য খুঁজুন"
              className="w-10 h-10 rounded-lg flex items-center justify-center text-[#142419]/80 hover:bg-[#F3EFE4] transition-colors"
            >
              <Search className="w-4 h-4" />
            </button>

            <Link
              to={isAdmin ? '/admin/dashboard' : customerProfile || firebaseUser ? '/profile' : '/login'}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium text-[#142419]/85 hover:bg-[#F3EFE4] transition-colors whitespace-nowrap shrink-0"
            >
              <User className="w-4 h-4" />
              <span>{isAdmin ? 'অ্যাডমিন' : customerProfile?.name?.split(' ')[0] || 'অ্যাকাউন্ট'}</span>
            </Link>

            <Link
              to="/cart"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-[#143D28] text-white hover:bg-[#0F2E1E] transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>কার্ট</span>
              <span className="font-mono-num text-xs bg-[#D97706] text-white px-1.5 py-0.5 rounded">
                {toBanglaDigits(cartCount)}
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="মেনু"
              className="md:hidden w-10 h-10 rounded-lg flex items-center justify-center text-[#143D28] hover:bg-[#F3EFE4]"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Expandable Search Bar */}
        {searchOpen && (
          <div className="border-t border-[#143D28]/10 bg-white px-4 py-3">
            <form onSubmit={handleSearchSubmit} className="max-w-3xl mx-auto flex gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="সুন্দরবনের মধু, খাঁটি ঘি, সরিষার তেল, খেজুরের গুড় খুঁজুন..."
                className="flex-1 px-4 py-2.5 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm focus:outline-none focus:border-[#D97706]"
                autoFocus
              />
              <button
                type="submit"
                className="px-5 py-2.5 bg-[#D97706] text-white text-sm font-semibold rounded-lg hover:bg-[#B45309] transition-colors whitespace-nowrap shrink-0"
              >
                খুঁজুন
              </button>
            </form>
          </div>
        )}

        {/* Mobile Drawer Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#143D28]/10 bg-white px-4 py-4 space-y-2">
            <Link
              to="/"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 px-3 rounded-lg text-sm font-medium hover:bg-[#F3EFE4]"
            >
              হোম
            </Link>
            <Link
              to="/products"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 px-3 rounded-lg text-sm font-medium hover:bg-[#F3EFE4]"
            >
              সকল পণ্য
            </Link>
            <Link
              to="/orders"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 px-3 rounded-lg text-sm font-medium hover:bg-[#F3EFE4]"
            >
              অর্ডার ট্র্যাকিং
            </Link>
            <Link
              to={isAdmin ? '/admin/dashboard' : customerProfile || firebaseUser ? '/profile' : '/login'}
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 px-3 rounded-lg text-sm font-medium hover:bg-[#F3EFE4]"
            >
              {isAdmin ? 'অ্যাডমিন ড্যাশবোর্ড' : customerProfile || firebaseUser ? 'আমার প্রোফাইল' : 'লগইন / রেজিস্ট্রেশন'}
            </Link>
            <Link
              to="/admin/login"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 px-3 rounded-lg text-xs text-[#142419]/60 hover:bg-[#F3EFE4]"
            >
              অ্যাডমিন প্যানেল লগইন
            </Link>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      {/* Storefront Footer */}
      <footer id="contact" className="bg-[#0F2E1E] text-[#FAF8F2] mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-4 gap-10">
          <div className="md:col-span-2 space-y-4">
            <div className="flex items-center gap-3">
              <img
                src={settings.logoUrl || '/assets/aistudio/1796983035295_6bfd352c.jpg'}
                alt={settings.brandName}
                className="w-11 h-11 rounded-full object-cover border border-[#D97706]/50"
                referrerPolicy="no-referrer"
              />
              <div>
                <h3 className="font-display text-xl font-bold text-white">{settings.brandName}</h3>
                <p className="text-xs text-[#FAF8F2]/75">{settings.tagline}</p>
              </div>
            </div>
            <p className="text-sm text-[#FAF8F2]/80 max-w-md leading-relaxed">
              {settings.footerText}
            </p>
          </div>

          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-[#FBBF24]">গুরুত্বপূর্ণ লিংক</h4>
            <ul className="space-y-2 text-sm text-[#FAF8F2]/80">
              <li><Link to="/products" className="hover:text-white transition-colors">সকল পণ্য</Link></li>
              <li><Link to="/cart" className="hover:text-white transition-colors">শপিং কার্ট</Link></li>
              <li><Link to="/orders" className="hover:text-white transition-colors">অর্ডার ট্র্যাকিং</Link></li>
              <li><Link to="/login" className="hover:text-white transition-colors">কাস্টমার লগইন</Link></li>
              <li><Link to="/admin/login" className="hover:text-white transition-colors">অ্যাডমিন লগইন</Link></li>
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-[#FBBF24]">যোগাযোগ ও ঠিকানা</h4>
            <ul className="space-y-2.5 text-sm text-[#FAF8F2]/85">
              <li className="flex items-start gap-2.5">
                <Phone className="w-4 h-4 text-[#FBBF24] shrink-0 mt-0.5" />
                <span>{settings.contactPhone}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Mail className="w-4 h-4 text-[#FBBF24] shrink-0 mt-0.5" />
                <span className="break-all">{settings.contactEmail}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#FBBF24] shrink-0 mt-0.5" />
                <span>{settings.address}</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-white/10 py-5 px-4 text-center text-xs text-[#FAF8F2]/65">
          © {toBanglaDigits(new Date().getFullYear())} {settings.brandName} · সর্বস্বত্ব সংরক্ষিত
        </div>
      </footer>

      {/* Floating WhatsApp Support Button */}
      <a
        href={whatsappHref}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="হোয়াটসঅ্যাপ সাপোর্ট"
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 px-4 py-3 rounded-full bg-[#16A34A] text-white shadow-lg hover:bg-[#15803D] transition-transform hover:-translate-y-0.5 text-sm font-semibold"
      >
        <MessageCircle className="w-5 h-5" />
        <span className="hidden sm:inline">হোয়াটসঅ্যাপ</span>
      </a>

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-20 right-5 z-50 bg-[#143D28] text-white px-4 py-3 rounded-lg shadow-xl text-sm font-medium border border-[#D97706]/30">
          {toastMessage}
        </div>
      )}
    </div>
  );
};
