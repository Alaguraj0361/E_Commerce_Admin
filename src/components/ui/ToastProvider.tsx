'use client';

import { Toaster as SonnerToaster } from 'sonner';

export const ToastProvider = () => {
  return (
    <SonnerToaster
      position="top-right"
      offset={16}
      mobileOffset={{ top: 68, right: 12, left: 12 }}
      toastOptions={{
        className: 'border-[1.5px] border-[#E2BF71] bg-[#FFFDF8] text-[#3A1432] shadow-[0_14px_34px_-8px_rgba(74,2,56,0.22)] rounded-2xl p-4 text-xs font-sans font-medium',
      }}
      richColors
      closeButton
    />
  );
};
