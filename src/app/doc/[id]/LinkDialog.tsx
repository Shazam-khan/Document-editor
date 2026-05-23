'use client';
import { useEffect, useRef, useState } from 'react';

export default function LinkDialog({
  initialUrl,
  onApply,
  onRemove,
  onClose,
}: {
  initialUrl: string;
  onApply: (url: string) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const [url, setUrl] = useState(initialUrl);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus on mount and select-all so editing an existing link feels fast
  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  // Close on Escape
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  function normalize(raw: string): string | null {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    if (/^(https?:|mailto:|tel:|\/)/i.test(trimmed)) return trimmed;
    // Looks like a domain or path → prefix https://
    if (/^[\w-]+(\.[\w-]+)+/.test(trimmed)) return `https://${trimmed}`;
    return trimmed; // let the browser deal with weirder cases
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const normalized = normalize(url);
    if (!normalized) {
      setError('Please enter a URL');
      return;
    }
    onApply(normalized);
  }

  const isEdit = initialUrl.length > 0;

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center p-4 z-30" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-xl shadow-xl w-full max-w-md p-5"
      >
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5 text-blue-600" aria-hidden="true">
              <path fillRule="evenodd" d="M12.232 4.232a2.5 2.5 0 0 1 3.536 3.536l-1.225 1.224a.75.75 0 0 0 1.061 1.06l1.224-1.224a4 4 0 0 0-5.656-5.656l-3 3a4 4 0 0 0 .225 5.865.75.75 0 0 0 .977-1.138 2.5 2.5 0 0 1-.142-3.667l3-3Z" clipRule="evenodd" />
              <path fillRule="evenodd" d="M11.603 7.963a.75.75 0 0 0-.977 1.138 2.5 2.5 0 0 1 .142 3.667l-3 3a2.5 2.5 0 0 1-3.536-3.536l1.225-1.224a.75.75 0 0 0-1.061-1.06l-1.224 1.224a4 4 0 1 0 5.656 5.656l3-3a4 4 0 0 0-.225-5.865Z" clipRule="evenodd" />
            </svg>
            {isEdit ? 'Edit link' : 'Add link'}
          </h2>
          <button onClick={onClose} aria-label="Close" className="text-neutral-500 hover:text-ink">✕</button>
        </div>

        <form onSubmit={submit} className="space-y-3">
          <label className="block">
            <span className="text-sm text-neutral-700">URL</span>
            <input
              ref={inputRef}
              type="text"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                if (error) setError(null);
              }}
              placeholder="https://example.com"
              className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <span className="text-xs text-neutral-500 mt-1 block">
              We'll add <code className="text-[11px]">https://</code> automatically if you skip it.
            </span>
          </label>
          {error && <div className="text-sm text-red-600">{error}</div>}
          <div className="flex items-center justify-between gap-2 pt-1">
            {isEdit ? (
              <button
                type="button"
                onClick={onRemove}
                className="text-sm text-red-700 hover:underline px-1"
              >
                Remove link
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="text-sm border border-neutral-300 rounded-md px-3 py-1.5 hover:bg-neutral-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="text-sm bg-ink text-white rounded-md px-3 py-1.5"
              >
                {isEdit ? 'Update' : 'Apply'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
