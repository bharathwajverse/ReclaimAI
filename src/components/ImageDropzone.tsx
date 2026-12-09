import { useEffect, useMemo, useState } from 'react';
import { Camera, Trash2, Upload } from 'lucide-react';

interface ImageDropzoneProps {
  isFound: boolean;
  imageFile: File | null;
  onSelectFile: (file: File | null) => void;
  onValidationError: (message: string | null) => void;
}

const ACCEPTED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

export function ImageDropzone({
  isFound,
  imageFile,
  onSelectFile,
  onValidationError,
}: ImageDropzoneProps) {
  const [dragActive, setDragActive] = useState(false);

  const previewUrl = useMemo(() => (imageFile ? URL.createObjectURL(imageFile) : null), [imageFile]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function validateAndSelect(file: File | null) {
    if (!file) {
      onSelectFile(null);
      return;
    }
    if (!ACCEPTED_MIME_TYPES.has(file.type)) {
      onValidationError('Please upload a JPEG, PNG, or WebP photograph.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      onValidationError('Photograph exceeds the 4 MB size limit.');
      return;
    }
    onValidationError(null);
    onSelectFile(file);
  }

  return (
    <section className="space-y-3 border-t border-[#DDE2D8] pt-6">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#17251F]">
        <Camera className="h-4 w-4 text-[#153F35]" aria-hidden="true" />
        <span>2. Photograph {isFound ? '(Recommended — stored privately)' : '(Optional)'}</span>
      </h2>
      <p className="text-xs text-[#617168]">
        Accepted formats: JPEG, PNG, or WebP up to 4 MB. EXIF/GPS metadata is automatically stripped.
      </p>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          const file = e.dataTransfer.files?.[0] || null;
          validateAndSelect(file);
        }}
        className={`rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
          dragActive ? 'border-[#153F35] bg-[#F0F2EB]' : 'border-[#DDE2D8] bg-[#F7F7F2]'
        }`}
      >
        {previewUrl ? (
          <div className="space-y-3">
            <img
              src={previewUrl}
              alt="Uploaded item preview"
              className="mx-auto max-h-48 rounded-lg border border-[#DDE2D8] object-contain"
            />
            <div className="flex items-center justify-center gap-3">
              <label
                htmlFor="image"
                className="cursor-pointer rounded-lg border border-[#DDE2D8] bg-white px-3 py-1.5 text-xs font-semibold text-[#17251F] hover:bg-[#F0F2EB]"
              >
                Replace photo
              </label>
              <button
                type="button"
                onClick={() => validateAndSelect(null)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#F3C5C0] bg-[#FCE8E6] px-3 py-1.5 text-xs font-semibold text-[#A83232]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Remove
              </button>
            </div>
          </div>
        ) : (
          <label htmlFor="image" className="flex cursor-pointer flex-col items-center gap-2 py-2">
            <Upload className="h-6 w-6 text-[#153F35]" aria-hidden="true" />
            <span className="text-xs font-semibold text-[#17251F]">
              Drag and drop a photograph here, or click to browse
            </span>
          </label>
        )}
        <input
          id="image"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => validateAndSelect(e.target.files?.[0] || null)}
          className="sr-only"
        />
      </div>
    </section>
  );
}
