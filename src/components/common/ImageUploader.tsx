import React, { useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';

interface ImageUploaderProps {
  label?: string;
  sublabel?: string;
  imageUrl?: string;
  onImageChange: (url: string) => void;
  className?: string;
  aspectRatio?: 'square' | 'video' | 'wide';
}

export const ImageUploader: React.FC<ImageUploaderProps> = ({
  label = 'Image',
  sublabel = 'PNG, JPG, WebP up to 5MB',
  imageUrl,
  onImageChange,
  className = '',
  aspectRatio = 'square',
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFile = (file: File) => {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      if (e.target?.result) {
        onImageChange(e.target.result as string);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const aspectClass =
    aspectRatio === 'video'
      ? 'aspect-video'
      : aspectRatio === 'wide'
      ? 'aspect-[21/9]'
      : 'aspect-square';

  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <label className="block text-xs font-bold text-slate-700 tracking-wide">
          {label}
        </label>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files[0]) {
            handleFile(e.target.files[0]);
          }
        }}
      />

      {imageUrl ? (
        <div className="relative group rounded-2xl overflow-hidden border border-slate-200 bg-slate-50">
          <div className={`${aspectClass} w-full max-h-48 flex items-center justify-center overflow-hidden`}>
            <img
              src={imageUrl}
              alt="Uploaded Preview"
              className="w-full h-full object-cover"
            />
          </div>

          {/* Action Overlay */}
          <div className="absolute inset-0 bg-slate-900/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 p-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1.5 rounded-xl bg-white text-slate-800 text-xs font-bold flex items-center gap-1.5 hover:bg-slate-100 transition-colors shadow-sm"
            >
              
              <span>Replace</span>
            </button>
            <button
              type="button"
              onClick={() => onImageChange('')}
              className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold flex items-center gap-1.5 hover:bg-rose-700 transition-colors shadow-sm"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove</span>
            </button>
          </div>
        </div>
      ) : (
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-2xl p-4 sm:p-6 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-2 ${
 isDragging
 ? 'border-amber-500 bg-amber-50/50 scale-[0.99]'
 : 'border-slate-300 hover:border-amber-400 hover:bg-slate-50/80 bg-white'
 }`}
        >
          
          <div>
            <span className="text-xs font-bold text-slate-800 block">
              Click to upload or drag &amp; drop
            </span>
            <span className="text-[11px] text-slate-400 mt-0.5 block">
              {sublabel}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
