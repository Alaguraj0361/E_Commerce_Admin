'use client';

import React, { useEffect } from 'react';
import { RefreshCw, AlertTriangle } from 'lucide-react';

export default function AdminErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const isChunkError =
    error?.name === 'ChunkLoadError' ||
    /Loading chunk|Failed to fetch dynamically imported module/i.test(error?.message || '');

  useEffect(() => {
    if (!isChunkError || typeof window === 'undefined') return;
    try {
      const lastReload = Number(sessionStorage.getItem('admin_chunk_reload') || '0');
      if (Date.now() - lastReload > 15000) {
        sessionStorage.setItem('admin_chunk_reload', String(Date.now()));
        window.location.reload();
      }
    } catch {
      // Ignore sessionStorage restrictions
    }
  }, [isChunkError]);

  return (
    <div className="min-h-screen flex items-center justify-center p-6 text-[#2B1726]">
      <div className="max-w-md w-full rounded-[28px] p-[2px] bg-gradient-to-br from-[#D6A645] via-[#FFF3C4] to-[#9E6B1E] shadow-[0_24px_60px_-14px_rgba(61,2,49,0.28)]">
        <div className="rounded-[26px] bg-gradient-to-b from-[#FFFFFF] via-[#FFFDF8] to-[#FAF0DC] p-7 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#720156] to-[#3D0231] border border-[#E2BF71] text-[#FCE8A8] flex items-center justify-center mx-auto shadow-md">
            <AlertTriangle className="w-5 h-5" />
          </div>

          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#9A7228]">
              {isChunkError ? 'Bundle Refresh Required' : 'Console Runtime Recovery'}
            </span>
            <h2 className="font-serif text-xl font-bold text-[#4A0D3F] mt-1">
              {isChunkError ? 'Refreshing Admin Assets...' : 'Something Went Wrong'}
            </h2>
            <p className="text-xs text-[#5B4152] mt-1.5 leading-relaxed">
              {isChunkError
                ? 'A development bundle update took longer than expected. Reload the console to load the latest compiled chunks.'
                : error?.message || 'An unexpected error occurred inside the Admin Atelier console.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-full bg-gradient-to-r from-[#7B0A60] via-[#5B0446] to-[#3A012C] text-[#FCE8A8] border border-[#E2BF71] text-xs font-serif font-bold uppercase tracking-wider shadow-md hover:brightness-110 transition-all cursor-pointer inline-flex items-center gap-2"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reload Console</span>
            </button>

            <button
              type="button"
              onClick={() => reset()}
              className="px-5 py-2.5 rounded-full bg-white hover:bg-[#FAF3E6] border border-[#E2BF71] text-xs font-serif font-bold text-[#4A0D3F] transition-colors cursor-pointer"
            >
              Try Again
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
