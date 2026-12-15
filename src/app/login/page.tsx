'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Lock,
  Mail,
  ShieldCheck,
  Loader2,
  Eye,
  EyeOff,
  ArrowRight,
  ShoppingBag,
  Truck,
  Scissors,
} from 'lucide-react';
import { api } from '../../lib/api';
import { getDefaultRouteForRole, isAdminPanelRole, ROLE_META } from '../../lib/rbac';
import { useAdminAuthStore } from '../../store/adminAuthStore';
import { UserRole } from '../../types';
import { toast } from 'sonner';

function RoyalLotusGold({ className = 'w-9 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 26" fill="none" className={className} aria-hidden="true">
      <path
        d="M20 2C22.8 8.2 22.8 14.5 20 19.5C17.2 14.5 17.2 8.2 20 2Z"
        fill="#F6D782"
        stroke="#B8821D"
        strokeWidth="0.7"
      />
      <path
        d="M18.2 19C12.2 14.6 9.5 8.8 11.4 5.2C14.8 7.5 17.2 12.6 18.2 19Z"
        fill="#E5B64C"
        stroke="#A57016"
        strokeWidth="0.7"
      />
      <path
        d="M21.8 19C27.8 14.6 30.5 8.8 28.6 5.2C25.2 7.5 22.8 12.6 21.8 19Z"
        fill="#E5B64C"
        stroke="#A57016"
        strokeWidth="0.7"
      />
      <path d="M16.5 20.5C9.4 19.4 4.2 15.2 3.2 10.8C8.4 11.5 13.4 14.8 16.5 20.5Z" fill="#CFA03B" />
      <path d="M23.5 20.5C30.6 19.4 35.8 15.2 36.8 10.8C31.6 11.5 26.6 14.8 23.5 20.5Z" fill="#CFA03B" />
      <path d="M12 22.2C16.8 23.8 23.2 23.8 28 22.2" stroke="#D4A646" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

function CoutureDressEmblem() {
  return (
    <div className="relative flex items-center justify-center">
      <svg
        viewBox="0 0 110 86"
        fill="none"
        className="w-24 h-20 drop-shadow-[0_6px_14px_rgba(74,2,56,0.16)]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="adminAuthDressPlum" x1="55" y1="8" x2="55" y2="76" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#850E68" />
            <stop offset="55%" stopColor="#560442" />
            <stop offset="100%" stopColor="#38012A" />
          </linearGradient>
        </defs>
        <path
          d="M36 62C22 62 18 52 24 45C29 40 36 45 33 50C31 53 26 52 26 48"
          stroke="#C79836"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M74 62C88 62 92 52 86 45C81 40 74 45 77 50C79 53 84 52 84 48"
          stroke="#C79836"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path d="M51 11H59V17L55 21L51 17V11Z" fill="#560442" />
        <circle cx="55" cy="9" r="2.5" fill="#D8A742" />
        <path d="M42 23C46 21 64 21 68 23L62 40H48L42 23Z" fill="url(#adminAuthDressPlum)" />
        <rect x="47" y="38.5" width="16" height="3.2" rx="1.5" fill="#E7C065" />
        <path
          d="M47 41.5H63C70 54 75 68 78 76C64 79 46 79 32 76C35 68 40 54 47 41.5Z"
          fill="url(#adminAuthDressPlum)"
        />
        <path d="M55 43V77" stroke="#E7C065" strokeOpacity="0.5" strokeWidth="1" />
        <path d="M50 43L42 76" stroke="#E7C065" strokeOpacity="0.38" strokeWidth="1" />
        <path d="M60 43L68 76" stroke="#E7C065" strokeOpacity="0.38" strokeWidth="1" />
      </svg>
    </div>
  );
}

export default function AdminLoginPage() {
  const router = useRouter();
  const { setUser } = useAdminAuthStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const res = await api.post('/auth/login', { email, password });
      if (res.data?.success && res.data.data?.user) {
        const user = res.data.data.user;
        if (!isAdminPanelRole(user.role)) {
          localStorage.removeItem('admin_token');
          toast.error('Access Denied: Customer accounts are not allowed in the Admin Panel.');
          setIsLoading(false);
          return;
        }

        if (user.isActive === false) {
          localStorage.removeItem('admin_token');
          toast.error('This staff account is inactive. Please contact an Administrator.');
          setIsLoading(false);
          return;
        }

        if (res.data.data?.token) {
          localStorage.setItem('admin_token', res.data.data.token);
        }

        setUser(user);
        const roleLabel = ROLE_META[user.role as UserRole]?.shortLabel || user.role;
        toast.success(`Welcome back, ${user.firstName} (${roleLabel})!`);
        router.push(getDefaultRouteForRole(user.role));
      }
    } catch (error: any) {
      toast.error(error.customMessage || 'Invalid administrator credentials');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="relative min-h-screen w-full overflow-x-clip flex items-center py-10 lg:py-16 text-[#2B1726]"
      style={{
        background:
          'radial-gradient(ellipse 85% 75% at 52% 45%, #FFFDF8 0%, #FAF0D7 56%, #F3E0B8 100%)',
      }}
    >
      {/* Ambient Warm Golden Boutique Bokeh Orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 overflow-hidden z-0"
      >
        <span
          className="absolute -top-12 right-[18%] w-80 h-80 rounded-full blur-3xl opacity-70 animate-atelier-orb"
          style={{
            background:
              'radial-gradient(circle, rgba(255,250,234,0.95) 0%, rgba(235,198,120,0.28) 55%, transparent 100%)',
          }}
        />
        <span
          className="absolute bottom-24 left-[36%] w-72 h-72 rounded-full blur-3xl opacity-60 animate-atelier-orb"
          style={{
            background:
              'radial-gradient(circle, rgba(246,215,130,0.34) 0%, rgba(122,13,94,0.08) 62%, transparent 100%)',
            animationDelay: '2.5s',
          }}
        />
      </div>

      {/* Subtle Twinkling 4-Point 24K Gold Stars */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 z-[2]"
      >
        <svg viewBox="0 0 24 24" fill="none" className="absolute top-12 left-[42%] w-3.5 h-3.5 text-[#DFAF48] animate-atelier-twinkle">
          <path d="M12 1L14.4 9.6L23 12L14.4 14.4L12 23L9.6 14.4L1 12L9.6 9.6L12 1Z" fill="currentColor" />
        </svg>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="absolute top-28 right-[10%] w-3 h-3 text-[#C8942D] animate-atelier-twinkle"
          style={{ animationDelay: '1.2s' }}
        >
          <path d="M12 1L14.4 9.6L23 12L14.4 14.4L12 23L9.6 14.4L1 12L9.6 9.6L12 1Z" fill="currentColor" />
        </svg>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="hidden lg:block absolute bottom-24 left-[58%] w-2.5 h-2.5 text-[#DFAF48] animate-atelier-twinkle"
          style={{ animationDelay: '2.1s' }}
        >
          <path d="M12 1L14.4 9.6L23 12L14.4 14.4L12 23L9.6 14.4L1 12L9.6 9.6L12 1Z" fill="currentColor" />
        </svg>
      </div>

      {/* Left Desktop Warm-Lit Royal Purple Saree Portrait with Seamless Feather Blend */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none hidden lg:block absolute inset-y-0 left-0 w-[34%] xl:w-[35%] z-[1] overflow-hidden"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/nalmara/hd/auth_royal_saree_model.jpg"
          alt=""
          className="w-full h-full object-cover object-[center_14%]"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, rgba(250,240,215,0) 0%, rgba(250,240,215,0.08) 56%, rgba(250,240,215,0.82) 84%, #FAF0D7 100%)',
          }}
        />
        <div
          className="absolute inset-x-0 bottom-0 h-36"
          style={{
            background:
              'linear-gradient(180deg, transparent 0%, rgba(243,224,184,0.92) 100%)',
          }}
        />
      </div>

      {/* Top-Right Corner-Pinned Purple Blossom & Gold Filigree */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none hidden md:block absolute top-0 right-0 z-[2] w-36 lg:w-44 origin-top-right animate-royal-corner-slow opacity-95"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/nalmara/festive_purple_gold_filigree_bl.png"
          alt=""
          className="w-full h-auto object-contain scale-x-[-1] scale-y-[-1] drop-shadow-[0_6px_14px_rgba(74,13,63,0.18)]"
        />
      </div>

      {/* Main 3-Zone Editorial Container */}
      <div className="relative z-10 w-full max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-[27%_31%_42%] items-center gap-8 lg:gap-4 xl:gap-6">
          {/* Zone 1: Portrait Breathing Column on Desktop */}
          <div className="hidden lg:block" />

          {/* Zone 2: Brand Lockup & Executive Atelier Editorial */}
          <div className="text-center flex flex-col items-center space-y-3.5 animate-royal-fade-up px-2">
            {/* Mobile / Tablet Gold-Rimmed Boutique Portrait Medallion */}
            <div className="lg:hidden w-20 h-20 rounded-full p-[2.5px] bg-gradient-to-br from-[#FCE79D] via-[#D8A33A] to-[#B07A18] shadow-[0_8px_20px_rgba(128,88,32,0.24)] mb-1">
              <div className="w-full h-full rounded-full overflow-hidden bg-[#FAF0D7]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/nalmara/hd/auth_royal_saree_model.jpg"
                  alt="Nalmara Fashion Silk Saree"
                  className="w-full h-full object-cover object-top"
                />
              </div>
            </div>

            <div className="hidden lg:block">
              <CoutureDressEmblem />
            </div>

            <div className="space-y-1">
              <h2 className="font-serif text-4xl sm:text-[46px] xl:text-[52px] font-bold tracking-[-0.02em] leading-none text-[#4A0D3F]">
                Nalmara
                <sup className="text-[12px] font-sans font-bold tracking-normal ml-0.5 align-super">
                  ™
                </sup>
              </h2>
              <div className="flex items-center justify-center gap-3 pt-1">
                <span className="h-[1px] w-10 bg-gradient-to-r from-transparent to-[#B68938]" />
                <span className="text-[12px] font-sans font-semibold tracking-[0.34em] text-[#5B2E48] uppercase">
                  FASHION
                </span>
                <span className="h-[1px] w-10 bg-gradient-to-l from-transparent to-[#B68938]" />
              </div>
            </div>

            <div className="pt-1.5 space-y-1">
              <h1 className="font-serif italic text-[28px] sm:text-[34px] xl:text-[38px] leading-[1.12] text-[#4A0D3F] font-semibold">
                <span className="block">Executive</span>
                <span className="block text-[#5E0E4F]">Admin Atelier</span>
              </h1>
              <p className="font-sans text-xs sm:text-[13.5px] font-medium text-[#3A1E30] max-w-[290px] mx-auto leading-relaxed pt-1">
                Authorized command suite for Admin, Manager, Cashier Billing &amp; Master Tailors.
              </p>
            </div>

            {/* Golden Lotus Divider */}
            <div className="flex items-center justify-center gap-2.5 w-full max-w-[220px] py-0.5">
              <span className="h-[1px] flex-1 bg-gradient-to-r from-transparent to-[#CFA042]" />
              <RoyalLotusGold className="w-7 h-5 shrink-0" />
              <span className="h-[1px] flex-1 bg-gradient-to-l from-transparent to-[#CFA042]" />
            </div>

            {/* 3 Executive Pillar Icons */}
            <div className="grid grid-cols-3 gap-3 sm:gap-4 pt-0.5 w-full max-w-[300px]">
              <div className="flex flex-col items-center gap-1.5 text-center">
                <span className="w-9 h-9 rounded-full bg-white/85 border border-[#DFBE76] flex items-center justify-center text-[#4A0D3F] shadow-2xs">
                  <ShoppingBag className="w-4 h-4 stroke-[1.75]" />
                </span>
                <span className="text-[11px] font-sans font-semibold text-[#3A1E30] leading-tight">
                  Catalog Control
                </span>
              </div>

              <div className="flex flex-col items-center gap-1.5 text-center">
                <span className="w-9 h-9 rounded-full bg-white/85 border border-[#DFBE76] flex items-center justify-center text-[#4A0D3F] shadow-2xs">
                  <Truck className="w-4 h-4 stroke-[1.75]" />
                </span>
                <span className="text-[11px] font-sans font-semibold text-[#3A1E30] leading-tight">
                  Live Logistics
                </span>
              </div>

              <div className="flex flex-col items-center gap-1.5 text-center">
                <span className="w-9 h-9 rounded-full bg-white/85 border border-[#DFBE76] flex items-center justify-center text-[#4A0D3F] shadow-2xs">
                  <Scissors className="w-4 h-4 stroke-[1.75]" />
                </span>
                <span className="text-[11px] font-sans font-semibold text-[#3A1E30] leading-tight">
                  Atelier Console
                </span>
              </div>
            </div>
          </div>

          {/* Zone 3: Museum-Grade Gold-Bordered Royal Auth Card */}
          <div className="w-full max-w-[480px] mx-auto lg:ml-auto">
            <div className="relative bg-gradient-to-b from-[#FFFFFF] via-[#FFFDF8] to-[#FDF5E6] rounded-[28px] border-[1.8px] border-[#DFB968] shadow-[0_28px_68px_-14px_rgba(98,14,72,0.22),0_10px_28px_-10px_rgba(184,128,28,0.18)] px-5 sm:px-8 pt-0 pb-7">
              {/* Delicate Inner 24K Gold Hairline Frame */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-[7px] rounded-[22px] border border-[#E7C065]/30"
              />

              {/* Top Floating Golden Lotus Medallion Perched on Border */}
              <div
                aria-hidden="true"
                className="absolute -top-4 left-1/2 -translate-x-1/2 bg-gradient-to-b from-[#FFFDF8] to-[#F9EED7] border border-[#E2BF71] px-3 py-0.5 rounded-full flex items-center justify-center shadow-xs z-20"
              >
                <RoyalLotusGold className="w-7 h-5" />
              </div>

              {/* Hung Royal Plum Ribbon Title Tab */}
              <div className="relative mx-auto w-[82%] sm:w-[74%] rounded-b-[22px] bg-gradient-to-b from-[#7B0A60] via-[#580344] to-[#3B012D] border-x border-b border-[#E7C065]/75 px-5 pt-4 pb-2.5 text-center shadow-[0_12px_24px_rgba(74,2,56,0.28)]">
                <div className="flex items-center justify-center gap-2">
                  <span className="w-1.5 h-1.5 rotate-45 bg-[#F6D782]/85 shrink-0" />
                  <h2 className="font-serif italic text-xl sm:text-[22px] font-semibold text-white tracking-wide">
                    Staff &amp; POS Sign In
                  </h2>
                  <span className="w-1.5 h-1.5 rotate-45 bg-[#F6D782]/85 shrink-0" />
                </div>
              </div>

              {/* Card Body */}
              <div className="relative z-10 pt-6 space-y-5">
                <form onSubmit={handleLogin} className="space-y-4">
                  {/* Email Input Pill */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="admin-email"
                      className="block font-sans text-xs font-semibold text-[#4A0D3F] pl-1"
                    >
                      Staff Email <span className="text-[#8E1159]">*</span>
                    </label>
                    <div className="relative flex items-center rounded-full bg-white border border-[#DFBE76]/90 focus-within:border-[#720156] focus-within:ring-2 focus-within:ring-[#720156]/15 shadow-[inset_0_1px_3px_rgba(90,22,74,0.04)] transition-all">
                      <span className="pl-3.5 pr-2.5 text-[#5E0E4F] shrink-0">
                        <Mail className="w-4 h-4 stroke-[1.9]" />
                      </span>
                      <input
                        id="admin-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Enter admin, manager, cashier or tailor email"
                        className="w-full py-3 pr-4 bg-transparent border-0 text-[13.5px] font-sans text-[#2B1726] placeholder:text-[#9C8393] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Password Input Pill with Eye Toggle */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="admin-password"
                      className="block font-sans text-xs font-semibold text-[#4A0D3F] pl-1"
                    >
                      Password <span className="text-[#8E1159]">*</span>
                    </label>
                    <div className="relative flex items-center rounded-full bg-white border border-[#DFBE76]/90 focus-within:border-[#720156] focus-within:ring-2 focus-within:ring-[#720156]/15 shadow-[inset_0_1px_3px_rgba(90,22,74,0.04)] transition-all">
                      <span className="pl-3.5 pr-2.5 text-[#5E0E4F] shrink-0">
                        <Lock className="w-4 h-4 stroke-[1.9]" />
                      </span>
                      <input
                        id="admin-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full py-3 pr-2 bg-transparent border-0 text-[13.5px] font-sans text-[#2B1726] placeholder:text-[#9C8393] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="pr-3.5 pl-1.5 text-[#6F4B62] hover:text-[#4A0D3F] transition-colors shrink-0 cursor-pointer"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Glossy Royal Plum Submit Pill Button */}
                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={isLoading}
                      className="royal-btn-shine w-full relative overflow-hidden py-3.5 px-6 rounded-full bg-gradient-to-r from-[#870D67] via-[#6B0550] to-[#4A0238] hover:brightness-110 text-white border border-[#E2BF71]/80 font-sans font-semibold text-sm tracking-wide flex items-center justify-center gap-3 shadow-[0_14px_30px_-6px_rgba(92,6,72,0.45)] transition-all active:scale-[0.99] disabled:opacity-60 cursor-pointer"
                    >
                      {isLoading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin text-[#FCE8A8]" />
                          <span>Authenticating Console...</span>
                        </>
                      ) : (
                        <>
                          <span>Sign In to Console</span>
                          <span className="w-6 h-6 rounded-full bg-white/15 border border-[#FCE8A8]/55 flex items-center justify-center text-[#FCE8A8]">
                            <ArrowRight className="w-3.5 h-3.5" />
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                </form>

                {/* Authenticity & SSL Note */}
                <div className="pt-2 flex items-center justify-center gap-1.5 text-[10.5px] font-medium text-[#7A556E]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#C8942D]" />
                  <span>Role-Based Access • Customer Accounts Restricted</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
