'use client';
import { useState } from 'react';

type Role = 'editor' | 'viewer';
type ShareItem = { id: string; role: string; user: { id: string; name: string; email: string } };

const ROLE_LABELS: Record<Role, string> = {
  editor: 'Editor',
  viewer: 'Viewer',
};
const ROLE_HINTS: Record<Role, string> = {
  editor: 'Can edit, rename, and export',
  viewer: 'Read-only; can export',
};

export default function ShareDialog({
  documentId,
  owner,
  shares,
  currentUser,
  onClose,
  onChange,
}: {
  documentId: string;
  owner: { id: string; name: string; email: string };
  shares: ShareItem[];
  currentUser: { id: string; name: string; email: string };
  onClose: () => void;
  onChange: (next: ShareItem[]) => void;
}) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('editor');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  async function upsertShare(targetEmail: string, nextRole: Role): Promise<ShareItem | null> {
    const res = await fetch(`/api/documents/${documentId}/share`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: targetEmail, role: nextRole }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error ?? 'Share failed');
    return data as ShareItem;
  }

  async function add() {
    setError(null);
    setBusy(true);
    try {
      const created = await upsertShare(email, role);
      if (!created) return;
      const others = shares.filter((s) => s.user.id !== created.user.id);
      onChange([...others, created]);
      setEmail('');
      setRole('editor');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function changeRole(share: ShareItem, nextRole: Role) {
    setError(null);
    setUpdatingId(share.id);
    try {
      const updated = await upsertShare(share.user.email, nextRole);
      if (!updated) return;
      onChange(shares.map((s) => (s.user.id === updated.user.id ? updated : s)));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setUpdatingId(null);
    }
  }

  async function remove(userId: string) {
    setError(null);
    try {
      const res = await fetch(`/api/documents/${documentId}/share?userId=${userId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error((await res.json()).error ?? 'Remove failed');
      onChange(shares.filter((s) => s.user.id !== userId));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center p-4 z-30" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-xl shadow-xl w-full max-w-lg p-5"
      >
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold">Share document</h2>
          <button onClick={onClose} aria-label="Close" className="text-neutral-500 hover:text-ink">✕</button>
        </div>

        <p className="text-sm text-neutral-600 mb-4">
          Owner: <span className="font-medium">{owner.name}</span> ({owner.email})
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!email || busy) return;
            add();
          }}
          className="space-y-2 mb-4"
        >
          <div className="flex gap-2">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="user@example.com"
              className="flex-1 rounded-md border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as Role)}
              className="rounded-md border border-neutral-300 bg-white px-2 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              aria-label="Role"
            >
              <option value="editor">Editor</option>
              <option value="viewer">Viewer</option>
            </select>
            <button
              type="submit"
              disabled={!email || busy}
              className="bg-ink text-white rounded-md px-3 py-2 text-sm disabled:opacity-60"
            >
              {busy ? 'Adding…' : 'Add'}
            </button>
          </div>
          <p className="text-xs text-neutral-500">{ROLE_HINTS[role]}</p>
        </form>

        {error && <div className="text-sm text-red-600 mb-3">{error}</div>}

        <div className="border-t border-neutral-200 pt-3">
          <div className="text-sm font-medium mb-2">People with access</div>
          {shares.length === 0 ? (
            <div className="text-sm text-neutral-500 italic">Only you can see this document.</div>
          ) : (
            <ul className="divide-y divide-neutral-100">
              {shares.map((s) => {
                const currentRole: Role = s.role === 'viewer' ? 'viewer' : 'editor';
                const isUpdating = updatingId === s.id;
                return (
                  <li key={s.id} className="flex items-center justify-between py-2.5 gap-3">
                    <div className="min-w-0 flex items-center gap-2.5">
                      <Avatar name={s.user.name} />
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">
                          {s.user.name}
                          {s.user.id === currentUser.id && (
                            <span className="text-xs text-neutral-500 font-normal"> (you)</span>
                          )}
                        </div>
                        <div className="text-xs text-neutral-500 truncate">{s.user.email}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        value={currentRole}
                        disabled={isUpdating}
                        onChange={(e) => changeRole(s, e.target.value as Role)}
                        className="text-xs rounded-md border border-neutral-300 bg-white px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60"
                        aria-label={`Role for ${s.user.name}`}
                      >
                        <option value="editor">{ROLE_LABELS.editor}</option>
                        <option value="viewer">{ROLE_LABELS.viewer}</option>
                      </select>
                      <button
                        onClick={() => remove(s.user.id)}
                        className="text-xs text-red-700 hover:underline"
                        aria-label={`Remove ${s.user.name}`}
                      >
                        Remove
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function Avatar({ name }: { name: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
  // Stable color from name hash
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) | 0;
  const palette = ['bg-blue-100 text-blue-700', 'bg-amber-100 text-amber-700', 'bg-emerald-100 text-emerald-700', 'bg-purple-100 text-purple-700', 'bg-pink-100 text-pink-700'];
  const cls = palette[Math.abs(hash) % palette.length];
  return (
    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold ${cls}`} aria-hidden="true">
      {initials || '?'}
    </div>
  );
}
