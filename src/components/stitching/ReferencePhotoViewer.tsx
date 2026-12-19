'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Loader2,
  Trash2,
  X,
  ZoomIn,
} from 'lucide-react';
import { toast } from 'sonner';

const compressReferenceImage = (file: File): Promise<string> => {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_DIM = 960;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_DIM) {
            height = Math.round((height * MAX_DIM) / width);
            width = MAX_DIM;
          }
        } else if (height > MAX_DIM) {
          width = Math.round((width * MAX_DIM) / height);
          height = MAX_DIM;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(typeof e.target?.result === 'string' ? e.target.result : '');
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.onerror = () => resolve(typeof e.target?.result === 'string' ? e.target.result : '');
      img.src = typeof e.target?.result === 'string' ? e.target.result : '';
    };
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
};

export interface ReferenceLightboxState {
  images: string[];
  index: number;
  label?: string;
}

interface ReferencePhotoUploaderProps {
  images: string[];
  onChange: (next: string[]) => void;
  maxImages?: number;
}

export const ReferencePhotoUploader = ({
  images,
  onChange,
  maxImages = 4,
}: ReferencePhotoUploaderProps) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [previewState, setPreviewState] = useState<ReferenceLightboxState | null>(null);

  const remaining = Math.max(0, maxImages - images.length);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    if (remaining <= 0) {
      toast.error(`Maximum ${maxImages} design reference photos allowed per order.`);
      return;
    }

    const validFiles = Array.from(files)
      .filter((f) => {
        if (!f.type.startsWith('image/')) {
          toast.error(`Skipped "${f.name}" — please select an image file.`);
          return false;
        }
        if (f.size > 15 * 1024 * 1024) {
          toast.error(`Skipped "${f.name}" — max file size is 15MB.`);
          return false;
        }
        return true;
      })
      .slice(0, remaining);

    if (validFiles.length === 0) return;

    setIsProcessing(true);
    const toastId = toast.loading(
      `Attaching ${validFiles.length} reference photo${validFiles.length > 1 ? 's' : ''}...`
    );
    try {
      const dataUrls = await Promise.all(validFiles.map((file) => compressReferenceImage(file)));
      const clean = dataUrls.filter(Boolean);
      if (clean.length > 0) {
        onChange([...images, ...clean].slice(0, maxImages));
        toast.success(
          `${clean.length} design photo${clean.length > 1 ? 's' : ''} attached`,
          { id: toastId }
        );
      } else {
        toast.error('Could not process selected photo(s).', { id: toastId });
      }
    } catch {
      toast.error('Failed to attach design photo(s).', { id: toastId });
    } finally {
      setIsProcessing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRemove = (idx: number) => {
    onChange(images.filter((_, i) => i !== idx));
  };

  return (
    <div className="rounded-2xl bg-[#FAF3E6]/60 border border-[#E2BF71]/80 p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <span className="font-sans font-bold text-[#2B1726] flex items-center gap-1.5">
            <Camera className="w-3.5 h-3.5 text-[#720156]" />
            <span>Design Reference Photos (Optional)</span>
          </span>
          <span className="text-[10.5px] text-[#6F4B62] block">
            Attach blouse, neck, sleeve, or embroidery reference photos ({images.length}/{maxImages})
          </span>
        </div>

        {remaining > 0 && (
          <button
            type="button"
            disabled={isProcessing}
            onClick={() => fileInputRef.current?.click()}
            className="px-3 py-1.5 rounded-xl bg-[#720156] hover:bg-[#580142] disabled:opacity-60 text-[#FCE8A8] text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            {isProcessing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <ImagePlus className="w-3.5 h-3.5" />
            )}
            <span>{isProcessing ? 'Processing...' : 'Add Design Photo'}</span>
          </button>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
        disabled={isProcessing}
      />

      {images.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {images.map((src, idx) => (
            <div
              key={`ref-upload-${idx}`}
              className="relative group rounded-xl overflow-hidden border border-[#E2BF71] bg-white aspect-square shadow-2xs"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={src}
                alt={`Design reference ${idx + 1}`}
                onClick={() =>
                  setPreviewState({
                    images,
                    index: idx,
                    label: 'Design Reference Preview',
                  })
                }
                className="w-full h-full object-cover cursor-zoom-in group-hover:scale-105 transition-transform duration-300"
              />
              <button
                type="button"
                onClick={() =>
                  setPreviewState({
                    images,
                    index: idx,
                    label: 'Design Reference Preview',
                  })
                }
                title="Zoom photo"
                className="absolute bottom-1.5 left-1.5 p-1 rounded-lg bg-[#2B0021]/75 text-[#FCE8A8] hover:bg-[#2B0021] cursor-pointer"
              >
                <ZoomIn className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => handleRemove(idx)}
                title="Remove photo"
                className="absolute top-1.5 right-1.5 p-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white shadow-sm cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isProcessing}
          className="w-full py-4 px-3 rounded-xl border border-dashed border-[#C8942D]/70 bg-white/75 hover:bg-white text-[11px] font-medium text-[#6F4B62] flex items-center justify-center gap-2 cursor-pointer transition-colors"
        >
          <ImagePlus className="w-4 h-4 text-[#C8942D]" />
          <span>Tap to upload customer blouse/neck photo from camera or gallery</span>
        </button>
      )}

      <ReferencePhotoLightbox
        state={previewState}
        onClose={() => setPreviewState(null)}
        onChangeIndex={(index) =>
          setPreviewState((prev) => (prev ? { ...prev, index } : null))
        }
      />
    </div>
  );
};

interface ReferencePhotoStripProps {
  images?: string[];
  title?: string;
  compact?: boolean;
  onPreview: (images: string[], index: number) => void;
}

export const ReferencePhotoStrip = ({
  images,
  title = 'Design Reference Photos',
  compact = false,
  onPreview,
}: ReferencePhotoStripProps) => {
  if (!images || images.length === 0) return null;

  return (
    <div className={compact ? 'pt-1.5 space-y-1' : 'space-y-1.5'}>
      <p className="text-[10px] font-bold uppercase tracking-wider text-[#9B6D1B] flex items-center gap-1">
        <Camera className="w-3 h-3 text-[#C8942D]" />
        <span>
          {compact ? `${images.length} Ref Photo${images.length > 1 ? 's' : ''}` : title}
        </span>
      </p>
      <div className="flex flex-wrap gap-2">
        {images.map((src, idx) => (
          <button
            key={`ref-strip-${idx}`}
            type="button"
            onClick={() => onPreview(images, idx)}
            className={`relative group rounded-xl overflow-hidden border border-[#E2BF71] bg-[#FAF3E6] shrink-0 cursor-zoom-in shadow-2xs ${
              compact ? 'w-10 h-10 rounded-lg' : 'w-16 h-16 sm:w-20 sm:h-20'
            }`}
            title={`View design reference ${idx + 1}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt={`Design reference ${idx + 1}`}
              className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
            />
            {!compact && (
              <span className="absolute bottom-1 right-1 p-0.5 rounded bg-[#2B0021]/75 text-[#FCE8A8] opacity-90 group-hover:opacity-100">
                <ZoomIn className="w-3 h-3" />
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
};

interface ReferencePhotoLightboxProps {
  state: ReferenceLightboxState | null;
  onClose: () => void;
  onChangeIndex: (index: number) => void;
}

export const ReferencePhotoLightbox = ({
  state,
  onClose,
  onChangeIndex,
}: ReferencePhotoLightboxProps) => {
  useEffect(() => {
    if (!state) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && state.images.length > 1) {
        onChangeIndex((state.index + 1) % state.images.length);
      }
      if (e.key === 'ArrowLeft' && state.images.length > 1) {
        onChangeIndex((state.index - 1 + state.images.length) % state.images.length);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [state, onClose, onChangeIndex]);

  if (!state || state.images.length === 0) return null;

  const currentSrc = state.images[state.index] || state.images[0];
  const hasMultiple = state.images.length > 1;

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/88 backdrop-blur-sm flex flex-col items-center justify-center p-3 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Design Reference Photo Viewer"
    >
      <div
        className="w-full max-w-4xl flex items-center justify-between gap-2 pb-3 text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#FCE8A8]">
            {state.label || 'Design Reference Photo'}
          </p>
          <p className="text-xs font-semibold text-white/85">
            Photo {state.index + 1} of {state.images.length}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer"
          aria-label="Close photo viewer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div
        className="relative w-full max-w-4xl flex-1 flex items-center justify-center min-h-0"
        onClick={(e) => e.stopPropagation()}
      >
        {hasMultiple && (
          <button
            type="button"
            onClick={() =>
              onChangeIndex((state.index - 1 + state.images.length) % state.images.length)
            }
            aria-label="Previous photo"
            className="absolute left-1 sm:left-3 z-10 p-2 sm:p-2.5 rounded-full bg-[#2B0021]/80 hover:bg-[#720156] border border-[#E2BF71]/60 text-[#FCE8A8] cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={currentSrc}
          alt={`Design reference ${state.index + 1}`}
          className="max-h-[72dvh] sm:max-h-[76dvh] w-auto max-w-full object-contain rounded-2xl border border-[#E2BF71]/60 shadow-2xl bg-black/40"
        />

        {hasMultiple && (
          <button
            type="button"
            onClick={() => onChangeIndex((state.index + 1) % state.images.length)}
            aria-label="Next photo"
            className="absolute right-1 sm:right-3 z-10 p-2 sm:p-2.5 rounded-full bg-[#2B0021]/80 hover:bg-[#720156] border border-[#E2BF71]/60 text-[#FCE8A8] cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>

      {hasMultiple && (
        <div
          className="flex items-center justify-center gap-2 pt-3 overflow-x-auto max-w-full"
          onClick={(e) => e.stopPropagation()}
        >
          {state.images.map((src, idx) => (
            <button
              key={`lb-thumb-${idx}`}
              type="button"
              onClick={() => onChangeIndex(idx)}
              className={`w-12 h-12 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer transition-all ${
                idx === state.index
                  ? 'border-[#FCE8A8] scale-105 opacity-100'
                  : 'border-white/25 opacity-60 hover:opacity-100'
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={`Thumbnail ${idx + 1}`} className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
