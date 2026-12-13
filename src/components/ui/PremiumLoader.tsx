'use client';

import React from 'react';
import { Sparkles } from 'lucide-react';

interface PremiumLoaderProps {
  title?: string;
  subtitle?: string;
  minHeight?: string;
  compact?: boolean;
}

export function PremiumLoader({
  title = 'Loading Royal Atelier Data...',
  subtitle = 'Synchronizing boutique catalog, bespoke tailoring orders, and storefront analytics...',
  minHeight = 'min-h-[360px]',
  compact = false,
}: PremiumLoaderProps) {
  return (
    <div
      className={`w-full flex flex-col items-center justify-center text-center p-6 ${
        compact ? 'py-12' : minHeight
      } select-none`}
    >
      {/* Ambient Radial Aura */}
      <div className="relative flex items-center justify-center">
        <div className="absolute w-28 h-28 rounded-full bg-[#E2BF71]/25 blur-2xl animate-pulse pointer-events-none" />

        {/* Outer Rotating 24K Gold Ring */}
        <div className="w-16 h-16 rounded-full border-2 border-transparent border-t-[#E2BF71] border-r-[#C8942D]/55 animate-spin" />

        {/* Inner Counter-Rotating Royal Plum Ring */}
        <div className="absolute w-11 h-11 rounded-full border-2 border-transparent border-b-[#720156] border-l-[#FCE8A8] animate-spin [animation-direction:reverse] [animation-duration:1.3s]" />

        {/* Central Imperial Plum Medallion */}
        <div className="absolute w-8 h-8 rounded-full bg-gradient-to-br from-[#580142] to-[#3D0231] border border-[#E2BF71] flex items-center justify-center shadow-[0_0_16px_rgba(114,1,86,0.35)]">
          <Sparkles className="w-3.5 h-3.5 text-[#FCE8A8] animate-pulse" />
        </div>
      </div>

      {/* Typography Hierarchy */}
      <div className="mt-5 space-y-1.5 max-w-md">
        <div className="inline-flex items-center gap-1.5 px-3.5 py-0.5 rounded-full bg-[#FAF3E6] border border-[#E2BF71] text-[10px] font-sans font-bold uppercase tracking-[0.22em] text-[#720156]">
          <span>Nalmara Fashion Atelier</span>
        </div>

        <h3 className="text-lg font-serif font-bold text-[#4A0D3F] tracking-wide">
          {title}
        </h3>

        {subtitle && (
          <p className="text-xs text-[#6F4B62] font-normal leading-relaxed">
            {subtitle}
          </p>
        )}

        <div className="pt-2 flex justify-center">
          <div className="w-36 h-0.5 rounded-full bg-gradient-to-r from-transparent via-[#E2BF71] to-transparent animate-pulse" />
        </div>
      </div>
    </div>
  );
}

export default PremiumLoader;
