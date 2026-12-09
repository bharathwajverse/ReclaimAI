import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Camera, Lock, Trash2, Upload } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { ItemCategory, MatchRecord, Report, ReportType } from '../../shared/types';

const CATEGORIES: ItemCategory[] = [
  'ID Card',
  'Electronics',
  'Wallet & Keys',
  'Books & Notes',
  'Accessories',
  'Bags & Apparel',
  'Other',
];

export function ReportFormPage({ type }: { type: ReportType }) {
  const navigate = useNavigate();
  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState<ItemCategory>('Electronics');
  const [color, setColor] = useState('');
  const [brand, setBrand] = useState('');
  const [campusLocation, setCampusLocation] = useState('');
  const [eventTime, setEventTime] = useState(new Date().toISOString().slice(0, 16));
  const [description, setDescription] = useState('');
  const [distinguishingAttributes, setDistinguishingAttributes] = useState('');
  const [confidentialDetails, setConfidentialDetails] = useState('');
  const [hiddenMarkings, setHiddenMarkings] = useState('');
  const [serialOrIdHint, setSerialOrIdHint] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!imageFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(imageFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  function handleFileSelected(file: File | null) {
    if (!file) {
      setImageFile(null);
      return;
    }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Please upload a JPEG, PNG, or WebP photograph.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setError('Photograph exceeds the 4 MB size limit.');
      return;
    }
    setError(null);
    setImageFile(file);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);

    try {
      const form = new FormData();
      form.append('type', type);
      form.append('itemName', itemName);
      form.append('category', category);
      form.append('color', color);
      form.append('brand', brand);
      form.append('campusLocation', campusLocation);
      form.append('eventTime', new Date(eventTime).toISOString());
      form.append('description', description);
      form.append('distinguishingAttributes', distinguishingAttributes);
      if (type === 'found') {
        form.append('confidentialDetails', confidentialDetails);
        form.append('hiddenMarkings', hiddenMarkings);
        form.append('serialOrIdHint', serialOrIdHint);
      }
      if (imageFile) {
        form.append('image', imageFile);
      }

      const result = await apiFetch<{ report: Report; matches: MatchRecord[] }>('/api/reports', {
        method: 'POST',
        body: form,
      });

      if (result.matches.length > 0) {
        navigate('/matches');
      } else {
        navigate('/my-reports');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit report.');
    } finally {
      setSubmitting(false);
    }
  }

  const isFound = type === 'found';

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#17251F] sm:text-3xl">
          {isFound ? 'I found something' : 'I lost something'}
        </h1>
        <p className="mt-1 text-sm text-[#617168]">
          {isFound
            ? 'Share item details and confidential ownership clues so ReclaimAI can match the rightful owner safely.'
            : 'Describe your lost item. Photographs are optional for lost reports. Perception and Matching Agents run immediately upon submission.'}
        </p>

        <div className="mt-4 inline-flex rounded-[10px] border border-[#DDE2D8] bg-[#F0F2EB] p-1">
          <Link
            to="/report-lost"
            className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors ${
              !isFound ? 'bg-white text-[#153F35]' : 'text-[#617168] hover:text-[#17251F]'
            }`}
          >
            I lost something
          </Link>
          <Link
            to="/report-found"
            className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors ${
              isFound ? 'bg-white text-[#153F35]' : 'text-[#617168] hover:text-[#17251F]'
            }`}
          >
            I found something
          </Link>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-[#F3C5C0] bg-[#FCE8E6] p-4 text-sm text-[#A83232]">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-8 rounded-2xl border border-[#DDE2D8] bg-white p-6 sm:p-8">
        {/* 1. Item details */}
        <section className="space-y-4">
          <h2 className="font-display text-base font-bold text-[#17251F]">1. Item details</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="itemName" className="block text-xs font-semibold text-[#17251F]">
                Item name *
              </label>
              <input
                id="itemName"
                type="text"
                required
                minLength={2}
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder="e.g. Sony WH-1000XM5 Headphones"
                className="mt-1.5 h-11 w-full rounded-[8px] border border-[#DDE2D8] px-3 text-sm"
              />
            </div>

            <div>
              <label htmlFor="category" className="block text-xs font-semibold text-[#17251F]">
                Category *
              </label>
              <select
                id="category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ItemCategory)}
                className="mt-1.5 h-11 w-full rounded-[8px] border border-[#DDE2D8] bg-white px-3 text-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="color" className="block text-xs font-semibold text-[#17251F]">
                Primary color *
              </label>
              <input
                id="color"
                type="text"
                required
                minLength={2}
                value={color}
                onChange={(e) => setColor(e.target.value)}
                placeholder="e.g. Matte Black"
                className="mt-1.5 h-11 w-full rounded-[8px] border border-[#DDE2D8] px-3 text-sm"
              />
            </div>

            <div>
              <label htmlFor="brand" className="block text-xs font-semibold text-[#17251F]">
                Brand (if known)
              </label>
              <input
                id="brand"
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g. Sony, Apple, Herschel"
                className="mt-1.5 h-11 w-full rounded-[8px] border border-[#DDE2D8] px-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="description" className="block text-xs font-semibold text-[#17251F]">
              Description *
            </label>
            <textarea
              id="description"
              required
              minLength={5}
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe appearance, sleeve or case, and context..."
              className="mt-1.5 w-full rounded-[8px] border border-[#DDE2D8] px-3 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="distinguishingAttributes" className="block text-xs font-semibold text-[#17251F]">
              Visible distinguishing attributes
            </label>
            <input
              id="distinguishingAttributes"
              type="text"
              value={distinguishingAttributes}
              onChange={(e) => setDistinguishingAttributes(e.target.value)}
              placeholder="e.g. Scratches, stickers, lanyard, protective case"
              className="mt-1.5 h-11 w-full rounded-[8px] border border-[#DDE2D8] px-3 text-sm"
            />
          </div>
        </section>

        {/* 2. Photograph */}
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
              handleFileSelected(file);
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
                    onClick={() => handleFileSelected(null)}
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
              onChange={(e) => handleFileSelected(e.target.files?.[0] || null)}
              className="sr-only"
            />
          </div>
        </section>

        {/* 3. Location and time */}
        <section className="space-y-4 border-t border-[#DDE2D8] pt-6">
          <h2 className="font-display text-base font-bold text-[#17251F]">3. Location and time</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="campusLocation" className="block text-xs font-semibold text-[#17251F]">
                Campus location *
              </label>
              <input
                id="campusLocation"
                type="text"
                required
                value={campusLocation}
                onChange={(e) => setCampusLocation(e.target.value)}
                placeholder="e.g. Central Library 2nd Floor"
                className="mt-1.5 h-11 w-full rounded-[8px] border border-[#DDE2D8] px-3 text-sm"
              />
            </div>

            <div>
              <label htmlFor="eventTime" className="block text-xs font-semibold text-[#17251F]">
                Date &amp; time *
              </label>
              <input
                id="eventTime"
                type="datetime-local"
                required
                value={eventTime}
                onChange={(e) => setEventTime(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-[8px] border border-[#DDE2D8] px-3 text-sm tabular-nums"
              />
            </div>
          </div>
        </section>

        {/* 4. Private ownership evidence for found reports */}
        {isFound && (
          <section className="space-y-4 rounded-xl border border-[#DDE2D8] bg-[#F0F2EB] p-5">
            <div className="flex items-center gap-2 text-xs font-bold text-[#153F35]">
              <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>4. Private ownership evidence</span>
            </div>
            <p className="text-xs text-[#617168]">
              These details help verify the rightful owner and are not shown publicly. Provide at least one private detail.
            </p>
            <div>
              <label htmlFor="confidentialDetails" className="block text-xs font-semibold text-[#17251F]">
                Confidential contents or inside details
              </label>
              <input
                id="confidentialDetails"
                type="text"
                value={confidentialDetails}
                onChange={(e) => setConfidentialDetails(e.target.value)}
                placeholder="e.g. Teal braided cable and library seat slip #204 inside pocket"
                className="mt-1.5 h-11 w-full rounded-[8px] border border-[#DDE2D8] bg-white px-3 text-sm"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="hiddenMarkings" className="block text-xs font-semibold text-[#17251F]">
                  Hidden markings or stickers
                </label>
                <input
                  id="hiddenMarkings"
                  type="text"
                  value={hiddenMarkings}
                  onChange={(e) => setHiddenMarkings(e.target.value)}
                  placeholder="e.g. Initials A.S. on inner tag"
                  className="mt-1.5 h-11 w-full rounded-[8px] border border-[#DDE2D8] bg-white px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="serialOrIdHint" className="block text-xs font-semibold text-[#17251F]">
                  Partial serial or ID hint
                </label>
                <input
                  id="serialOrIdHint"
                  type="text"
                  value={serialOrIdHint}
                  onChange={(e) => setSerialOrIdHint(e.target.value)}
                  placeholder="e.g. Ends in 7492"
                  className="mt-1.5 h-11 w-full rounded-[8px] border border-[#DDE2D8] bg-white px-3 text-sm"
                />
              </div>
            </div>
          </section>
        )}

        <div aria-live="polite">
          <button
            type="submit"
            disabled={submitting}
            className="h-12 w-full rounded-[10px] bg-[#153F35] text-sm font-semibold text-white transition-colors hover:bg-[#0F3028] disabled:opacity-60"
          >
            {submitting
              ? 'Analyzing with Gemini Perception & Matching Agents...'
              : `Submit ${isFound ? 'found' : 'lost'} report`}
          </button>
        </div>
      </form>
    </div>
  );
}
