import { useRef, useState, type ChangeEvent } from 'react';
import { Upload, X, Loader2 } from 'lucide-react';
import { uploadPropertyImages } from '../lib/firestoreService';

interface ImageUploaderProps {
  images: string[];
  onChange: (images: string[]) => void;
  maxImages?: number;
  label?: string;
}

export function ImageUploader({
  images,
  onChange,
  maxImages = 10,
  label = 'Property Photographs',
}: ImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  async function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const remaining = maxImages - images.length;
    if (remaining <= 0) {
      setError(`Maximum ${maxImages} photographs allowed.`);
      return;
    }

    const selected = Array.from(fileList).slice(0, remaining);
    setError('');
    setUploading(true);
    try {
      const urls = await uploadPropertyImages(selected);
      onChange([...images, ...urls]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  function removeImage(idx: number) {
    onChange(images.filter((_, i) => i !== idx));
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <label className="block text-sm font-medium text-[#18181B]">{label}</label>
        <span className="text-xs text-[#6B6862] tabular-nums">
          {images.length} / {maxImages} uploaded
        </span>
      </div>

      <div
        onClick={() => !uploading && inputRef.current?.click()}
        className="border border-dashed border-[#D6D0C6] rounded-xl p-6 text-center bg-[#F7F5F2] hover:bg-[#EFECE6] transition-colors cursor-pointer"
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          onChange={handleFileSelect}
          className="hidden"
        />
        <div className="flex flex-col items-center gap-2 text-[#52525B]">
          {uploading ? (
            <Loader2 className="w-6 h-6 animate-spin text-[#1E2923]" />
          ) : (
            <Upload className="w-6 h-6 text-[#1E2923]" />
          )}
          <div className="text-sm font-medium text-[#18181B]">
            {uploading ? 'Uploading photographs...' : 'Click to upload photographs'}
          </div>
          <p className="text-xs text-[#6B6862]">
            JPEG, PNG, or WebP up to 5 MB each. First photo is used as the cover.
          </p>
        </div>
      </div>

      {error && <p className="text-xs text-[#B91C1C]">{error}</p>}

      {images.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          {images.map((url, idx) => (
            <div
              key={`${url}-${idx}`}
              className="relative aspect-[4/3] rounded-lg overflow-hidden border border-[#E5E0D8] bg-[#EFECE6]"
            >
              <img
                src={url}
                alt={`Uploaded property view ${idx + 1}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => removeImage(idx)}
                aria-label="Remove photograph"
                className="absolute top-1.5 right-1.5 w-6 h-6 rounded-md bg-white/90 text-[#18181B] flex items-center justify-center hover:bg-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
              {idx === 0 && (
                <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 text-[11px] font-medium bg-[#18181B]/80 text-white rounded">
                  Cover
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
