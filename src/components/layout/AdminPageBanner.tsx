'use client';

import React from 'react';

export interface AdminPageBannerProps {
  badge?: string;
  title: string;
  titleHighlight?: string;
  countBadge?: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}

export function AdminPageBanner({
  badge = 'Nalmara Royal Operations',
  title,
  titleHighlight,
  countBadge,
  subtitle,
  actions,
  children,
  className = '',
}: AdminPageBannerProps) {
  return (
    <section
      className={`relative w-full rounded-[24px] overflow-hidden border-[1.5px] border-[#E2BF71]/80 text-white isolate shadow-[0_18px_42px_-12px_rgba(61,2,49,0.34)] ${className}`}
      style={{
        background:
          'linear-gradient(135deg, #3D0231 0%, #580142 52%, #2B0021 100%)',
      }}
    >
      {/* Royal Plum Velvet + Warm 24K Gold Ambient Radial Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 65% at 50% 8%, rgba(235, 188, 92, 0.22) 0%, rgba(92, 5, 71, 0.85) 54%, rgba(43, 0, 33, 0.96) 100%)',
        }}
      />

      {/* Top-Left Corner-Pinned Golden Botanical Filigree */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none hidden md:block absolute top-0 left-0 z-[2] w-28 lg:w-36 origin-top-left animate-royal-corner opacity-90"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/nalmara/festive_gold_filigree_bl.png"
          alt=""
          className="w-full h-auto object-contain scale-y-[-1] drop-shadow-[0_6px_14px_rgba(0,0,0,0.3)]"
        />
      </div>

      {/* Top-Right Corner-Pinned Purple Blossom & Gold Filigree */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none hidden md:block absolute top-0 right-0 z-[2] w-32 lg:w-40 origin-top-right animate-royal-corner-slow opacity-95"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/nalmara/festive_purple_gold_filigree_bl.png"
          alt=""
          className="w-full h-auto object-contain scale-x-[-1] scale-y-[-1] drop-shadow-[0_6px_14px_rgba(0,0,0,0.35)]"
        />
      </div>

      {/* Twinkling 4-Point 24K Gold Stars */}
      <div aria-hidden="true" className="pointer-events-none select-none absolute inset-0 z-[1]">
        <svg viewBox="0 0 24 24" fill="none" className="absolute top-6 left-[19%] w-3 h-3 text-[#FCE8A8] animate-atelier-twinkle">
          <path d="M12 1L14.4 9.6L23 12L14.4 14.4L12 23L9.6 14.4L1 12L9.6 9.6L12 1Z" fill="currentColor" />
        </svg>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="absolute top-8 right-[22%] w-2.5 h-2.5 text-[#FFE8A3] animate-atelier-twinkle"
          style={{ animationDelay: '1.1s' }}
        >
          <path d="M12 1L14.4 9.6L23 12L14.4 14.4L12 23L9.6 14.4L1 12L9.6 9.6L12 1Z" fill="currentColor" />
        </svg>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="absolute bottom-6 left-[34%] w-2 h-2 text-[#F6D782] animate-atelier-twinkle"
          style={{ animationDelay: '2s' }}
        >
          <path d="M12 1L14.4 9.6L23 12L14.4 14.4L12 23L9.6 14.4L1 12L9.6 9.6L12 1Z" fill="currentColor" />
        </svg>
      </div>

      {/* Content */}
      <div className="relative z-10 px-5 sm:px-8 py-6 sm:py-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 animate-royal-fade-up">
          <div className="space-y-2.5 min-w-0">
            {/* Miniature 24K Gold Crown + Eyebrow Badge */}
            <div className="inline-flex items-center gap-2.5">
              <svg viewBox="0 0 60 34" fill="none" className="w-6 h-auto shrink-0 animate-royal-halo" aria-hidden="true">
                <defs>
                  <linearGradient id="adminBannerCrownGold" x1="30" y1="3" x2="30" y2="31" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#FFF4C4" />
                    <stop offset="50%" stopColor="#E6B84C" />
                    <stop offset="100%" stopColor="#B57E1A" />
                  </linearGradient>
                </defs>
                <path
                  d="M11 26L6.5 11.5L18.5 18.5L24 8.5L30 17L36 8.5L41.5 18.5L53.5 11.5L49 26H11Z"
                  fill="url(#adminBannerCrownGold)"
                />
                <rect x="11.5" y="27.5" width="37" height="3.2" rx="1.6" fill="url(#adminBannerCrownGold)" />
                <circle cx="30" cy="5.5" r="2.2" fill="#FFF4C4" />
              </svg>

              <span className="inline-flex items-center px-3.5 py-1 rounded-full bg-white/10 backdrop-blur-sm border border-[#DFBE76]/75 text-[#FCE8A8] text-[10px] sm:text-[10.5px] font-sans font-bold tracking-[0.2em] uppercase shadow-[0_4px_14px_rgba(0,0,0,0.2)]">
                {badge}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-serif font-bold text-2xl sm:text-3xl lg:text-[34px] tracking-[-0.015em] leading-[1.15] text-white drop-shadow-sm">
                <span>{title}</span>
                {titleHighlight && (
                  <>
                    {' '}
                    <span className="italic font-semibold text-[#F6D782]">
                      {titleHighlight}
                    </span>
                  </>
                )}
              </h1>

              {countBadge && (
                <span className="inline-flex items-center px-3 py-1 rounded-full bg-gradient-to-r from-[#FFF6D6] via-[#F3D480] to-[#DFB24D] text-[#3D0231] border border-[#FFFDF9] text-[11px] font-sans font-extrabold tracking-wide shadow-[0_4px_14px_rgba(226,191,113,0.35)]">
                  {countBadge}
                </span>
              )}
            </div>

            {subtitle && (
              <p className="font-serif italic text-xs sm:text-sm text-[#EFE1BD] max-w-2xl leading-relaxed">
                {subtitle}
              </p>
            )}
          </div>

          {actions && (
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {actions}
            </div>
          )}
        </div>

        {children && <div className="mt-5 pt-4 border-t border-[#E2BF71]/25">{children}</div>}
      </div>

      {/* Bottom Full-Width Gleaming 24K Gold Border Line */}
      <div className="h-[2px] w-full bg-gradient-to-r from-[#B8801C] via-[#FFF0B5] to-[#B8801C]" />
    </section>
  );
}

export default AdminPageBanner;
