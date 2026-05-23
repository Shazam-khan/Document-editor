'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

export default function DashboardActions() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function createNew() {
    setBusy('create');
    setError(null);
    try {
      const res = await fetch('/api/documents', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
      if (!res.ok) throw new Error((await res.json()).error ?? 'Create failed');
      const doc = await res.json();
      router.push(`/doc/${doc.id}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function onUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setBusy('upload');
    setError(null);
    try {
      const fd = new FormData();
      fd.append('file', f);
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      if (!res.ok) throw new Error((await res.json()).error ?? 'Upload failed');
      const doc = await res.json();
      router.push(`/doc/${doc.id}`);
    } catch (e2) {
      setError((e2 as Error).message);
    } finally {
      setBusy(null);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  return (
    <div>
      <div className="flex flex-wrap gap-3">
        <button
          onClick={createNew}
          disabled={busy !== null}
          className="bg-ink text-white rounded-md px-4 py-2 text-sm disabled:opacity-60"
        >
          {busy === 'create' ? 'Creating…' : '+ New document'}
        </button>
        <button
          onClick={() => fileRef.current?.click()}
          disabled={busy !== null}
          className="border border-neutral-300 rounded-md px-4 py-2 text-sm hover:bg-neutral-50 disabled:opacity-60"
        >
          {busy === 'upload' ? 'Uploading…' : 'Import from file (.txt, .md, .docx)'}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".txt,.md,.markdown,.docx"
          className="hidden"
          onChange={onUpload}
        />
      </div>
      {error && <div className="mt-3 text-sm text-red-600">{error}</div>}
    </div>
  );
}
