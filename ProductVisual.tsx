import React, { useState } from 'react';

interface Props {
  images?: string[];
  styleKey?: string;
  alt: string;
  className?: string;
}

const PALETTE_MAP: Record<string, { bg: string; jar: string; accent: string; label: string }> = {
  sundarban: { bg: 'from-[#F7EFE0] to-[#EDE1C9]', jar: '#C96A08', accent: '#143D28', label: 'সুন্দরবনের মধু' },
  kalojira: { bg: 'from-[#F2ECE1] to-[#E6DCC8]', jar: '#78350F', accent: '#1E293B', label: 'কালোজিরা মধু' },
  sorisha: { bg: 'from-[#FEF7E0] to-[#F7E8B6]', jar: '#EAB308', accent: '#143D28', label: 'সরিষা ফুল' },
  lichu: { bg: 'from-[#FDF2EC] to-[#F5DFD3]', jar: '#EA8C2A', accent: '#991B1B', label: 'লিচু ফুল' },
  ghee: { bg: 'from-[#FEF6DC] to-[#F5E3A8]', jar: '#D97706', accent: '#78350F', label: 'খাঁটি গাওয়া ঘি' },
  oil: { bg: 'from-[#F8F3DC] to-[#EBE0B2]', jar: '#CA8A04', accent: '#143D28', label: 'কাঠের ঘানি' },
  coconut: { bg: 'from-[#F3F7F4] to-[#E3EDE6]', jar: '#F8FAFC', accent: '#143D28', label: 'ভার্জিন নারিকেল' },
  jaggery: { bg: 'from-[#F5EAE2] to-[#E7D3C4]', jar: '#7C2D12', accent: '#D97706', label: 'খেজুরের গুড়' },
  nut: { bg: 'from-[#F6EFE6] to-[#EADBC8]', jar: '#B45309', accent: '#143D28', label: 'হানি নাটস' },
  organic: { bg: 'from-[#EEF5F0] to-[#DCE8DF]', jar: '#1E462F', accent: '#D97706', label: 'অর্গানিক' },
  honeycomb: { bg: 'from-[#FEF3D8] to-[#F7DC9C]', jar: '#D97706', accent: '#78350F', label: 'মৌচাক মধু' },
  deshi: { bg: 'from-[#F5F1E8] to-[#E8E0CE]', jar: '#92400E', accent: '#143D28', label: 'দেশি খাবার' },
};

export const ProductVisual: React.FC<Props> = ({ images, styleKey = 'sundarban', alt, className = '' }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const firstImage = images && images.length > 0 ? images[0] : '';
  const theme = PALETTE_MAP[styleKey] || PALETTE_MAP.sundarban;

  if (firstImage && !imgFailed) {
    return (
      <img
        src={firstImage}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`w-full h-full object-cover ${className}`}
        loading="lazy"
      />
    );
  }

  return (
    <div className={`w-full h-full bg-gradient-to-br ${theme.bg} flex flex-col items-center justify-center p-6 select-none relative overflow-hidden ${className}`}>
      <svg viewBox="0 0 180 180" className="w-36 h-36 drop-shadow-sm" aria-label={alt}>
        <defs>
          <linearGradient id={`jar-${styleKey}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={theme.jar} stopOpacity="0.92" />
            <stop offset="100%" stopColor="#78350F" stopOpacity="0.95" />
          </linearGradient>
        </defs>
        {/* Studio pedestal shadow */}
        <ellipse cx="90" cy="152" rx="48" ry="10" fill="#142419" fillOpacity="0.1" />
        {/* Glass jar body */}
        <rect x="48" y="54" width="84" height="92" rx="18" fill={`url(#jar-${styleKey})`} stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="2" />
        {/* Burlap/cloth lid */}
        <path d="M44 50 C44 38, 136 38, 136 50 L139 62 C139 66, 41 66, 41 62 Z" fill="#D4B483" stroke="#9A7B4F" strokeWidth="1.5" />
        <path d="M46 58 Q90 65 134 58" fill="none" stroke="#854D0E" strokeWidth="2.5" strokeLinecap="round" />
        {/* Highlight */}
        <rect x="57" y="70" width="8" height="58" rx="4" fill="#FFFFFF" fillOpacity="0.28" />
        {/* Label */}
        <rect x="60" y="84" width="60" height="36" rx="6" fill="#FAF8F2" stroke={theme.accent} strokeWidth="1.2" />
        <circle cx="90" cy="96" r="5" fill="#D97706" />
        <line x1="70" y1="108" x2="110" y2="108" stroke={theme.accent} strokeWidth="2" strokeLinecap="round" />
        {/* Botanical leaf */}
        <path d="M132 138 C144 126, 156 128, 152 142 C145 148, 135 145, 132 138 Z" fill="#143D28" fillOpacity="0.85" />
      </svg>
      <span className="mt-1 text-xs font-medium tracking-wide text-[#143D28]/70">{theme.label}</span>
    </div>
  );
};
