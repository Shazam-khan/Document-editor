'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEditor, EditorContent, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import TipTapLink from '@tiptap/extension-link';
import TextAlign from '@tiptap/extension-text-align';
import CharacterCount from '@tiptap/extension-character-count';
import ShareDialog from './ShareDialog';
import LinkDialog from './LinkDialog';

type DocShape = {
  id: string;
  title: string;
  content: string;
  owner: { id: string; name: string; email: string };
  shares: { id: string; role: string; user: { id: string; name: string; email: string } }[];
};

type SaveState = 'idle' | 'saving' | 'saved' | 'error';

function parseInitialContent(raw: string): string | object {
  if (!raw) return { type: 'doc', content: [{ type: 'paragraph' }] };
  const trimmed = raw.trim();
  if (trimmed.startsWith('<')) return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

export default function EditorView({
  doc,
  isOwner,
  canEdit,
  currentUser,
}: {
  doc: DocShape;
  isOwner: boolean;
  canEdit: boolean;
  currentUser: { id: string; name: string; email: string };
}) {
  const router = useRouter();
  const [title, setTitle] = useState(doc.title);
  const [shares, setShares] = useState(doc.shares);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [shareOpen, setShareOpen] = useState(false);
  const [linkDialogState, setLinkDialogState] = useState<{ open: boolean; initialUrl: string }>({ open: false, initialUrl: '' });
  const [error, setError] = useState<string | null>(null);

  const titleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const contentTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      TipTapLink.configure({
        openOnClick: false,
        autolink: true,
        HTMLAttributes: { rel: 'noopener noreferrer nofollow', target: '_blank' },
      }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      CharacterCount,
    ],
    content: parseInitialContent(doc.content),
    editable: canEdit,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: 'tiptap min-h-[60vh] max-w-3xl mx-auto p-6 bg-white rounded-lg border border-neutral-200',
        'data-placeholder': 'Start writing…',
      },
    },
    onUpdate({ editor }) {
      if (!canEdit) return;
      scheduleSaveContent(editor);
    },
  });

  function scheduleSaveContent(ed: Editor) {
    if (contentTimer.current) clearTimeout(contentTimer.current);
    setSaveState('saving');
    contentTimer.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/documents/${doc.id}`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ content: JSON.stringify(ed.getJSON()) }),
        });
        if (!res.ok) throw new Error((await res.json()).error ?? 'Save failed');
        setSaveState('saved');
        setError(null);
      } catch (e) {
        setSaveState('error');
        setError((e as Error).message);
      }
    }, 600);
  }

  function onTitleChange(v: string) {
    setTitle(v);
    if (!canEdit) return;
    if (titleTimer.current) clearTimeout(titleTimer.current);
    setSaveState('saving');
    titleTimer.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/documents/${doc.id}`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ title: v.trim() || 'Untitled' }),
        });
        if (!res.ok) throw new Error((await res.json()).error ?? 'Rename failed');
        setSaveState('saved');
        setError(null);
        router.refresh();
      } catch (e) {
        setSaveState('error');
        setError((e as Error).message);
      }
    }, 500);
  }

  useEffect(() => {
    return () => {
      if (titleTimer.current) clearTimeout(titleTimer.current);
      if (contentTimer.current) clearTimeout(contentTimer.current);
    };
  }, []);

  async function handleDelete() {
    if (!confirm('Delete this document? This cannot be undone.')) return;
    const res = await fetch(`/api/documents/${doc.id}`, { method: 'DELETE' });
    if (res.ok) router.push('/dashboard');
    else setError((await res.json()).error ?? 'Delete failed');
  }

  return (
    <main className="min-h-screen">
      <header className="border-b border-neutral-200 bg-white sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-6 py-3 flex items-center gap-3">
          <Link href="/dashboard" className="text-sm text-neutral-600 hover:text-ink">← Docs</Link>
          <input
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            disabled={!canEdit}
            placeholder="Untitled"
            className="flex-1 px-2 py-1 text-lg font-medium bg-transparent rounded focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:text-neutral-700"
          />
          <SaveBadge state={saveState} canEdit={canEdit} />
          <div className="flex items-center gap-2">
            <ExportMenu docId={doc.id} title={title} />
            {isOwner && (
              <button
                onClick={() => setShareOpen(true)}
                className="text-sm bg-ink text-white px-3 py-1.5 rounded-md"
              >
                Share
              </button>
            )}
            {isOwner && (
              <button onClick={handleDelete} className="text-sm text-red-700 hover:underline" title="Delete document">
                Delete
              </button>
            )}
          </div>
        </div>
        {editor && canEdit && (
          <Toolbar
            editor={editor}
            onOpenLinkDialog={() => {
              const existing = (editor.getAttributes('link').href as string | undefined) ?? '';
              setLinkDialogState({ open: true, initialUrl: existing });
            }}
          />
        )}
      </header>

      <div className="px-4 py-6">
        {!canEdit && (
          <div className="max-w-3xl mx-auto mb-3 text-sm bg-amber-50 border border-amber-200 text-amber-800 rounded px-3 py-2 flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4 shrink-0" aria-hidden="true">
              <path d="M10 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z" />
              <path fillRule="evenodd" d="M.664 10.59a1.651 1.651 0 0 1 0-1.18l.879-2.51a8.001 8.001 0 0 1 14.914 0l.879 2.51a1.651 1.651 0 0 1 0 1.18l-.879 2.51a8.001 8.001 0 0 1-14.914 0l-.879-2.51ZM10 14a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" clipRule="evenodd" />
            </svg>
            <span><strong>View-only access</strong> — you can read and export this document, but not edit it.</span>
          </div>
        )}
        {error && (
          <div className="max-w-3xl mx-auto mb-3 text-sm bg-red-50 border border-red-200 text-red-700 rounded px-3 py-2">
            {error}
          </div>
        )}
        <EditorContent editor={editor} />
        {editor && <CountFooter editor={editor} />}
      </div>

      {shareOpen && (
        <ShareDialog
          documentId={doc.id}
          owner={doc.owner}
          shares={shares}
          currentUser={currentUser}
          onClose={() => setShareOpen(false)}
          onChange={(next) => setShares(next)}
        />
      )}

      {linkDialogState.open && editor && (
        <LinkDialog
          initialUrl={linkDialogState.initialUrl}
          onApply={(url) => {
            editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
            setLinkDialogState({ open: false, initialUrl: '' });
          }}
          onRemove={() => {
            editor.chain().focus().extendMarkRange('link').unsetLink().run();
            setLinkDialogState({ open: false, initialUrl: '' });
          }}
          onClose={() => setLinkDialogState({ open: false, initialUrl: '' })}
        />
      )}
    </main>
  );
}

function SaveBadge({ state, canEdit }: { state: SaveState; canEdit: boolean }) {
  if (!canEdit) return <span className="text-xs text-neutral-500">View only</span>;
  if (state === 'saving') return <span className="text-xs text-neutral-500">Saving…</span>;
  if (state === 'saved') return <span className="text-xs text-green-700">Saved</span>;
  if (state === 'error') return <span className="text-xs text-red-700">Save failed</span>;
  return <span className="text-xs text-neutral-400">·</span>;
}

function CountFooter({ editor }: { editor: Editor }) {
  const storage = editor.storage.characterCount as { characters: () => number; words: () => number } | undefined;
  if (!storage) return null;
  const chars = storage.characters();
  const words = storage.words();
  return (
    <div className="max-w-3xl mx-auto mt-2 text-[11px] text-neutral-500 text-right pr-2">
      {words} {words === 1 ? 'word' : 'words'} · {chars} {chars === 1 ? 'character' : 'characters'}
    </div>
  );
}

function Toolbar({ editor, onOpenLinkDialog }: { editor: Editor; onOpenLinkDialog: () => void }) {
  const btn = (active: boolean, disabled = false) =>
    `px-2 py-1 text-sm rounded ${active ? 'bg-neutral-900 text-white' : 'hover:bg-neutral-100'} ${
      disabled ? 'opacity-40 cursor-not-allowed' : ''
    }`;

  return (
    <div className="max-w-5xl mx-auto px-6 py-2 flex flex-wrap items-center gap-1 border-t border-neutral-100">
      <button onClick={() => editor.chain().focus().toggleBold().run()} className={btn(editor.isActive('bold'))} title="Bold (Ctrl+B)">
        <b>B</b>
      </button>
      <button onClick={() => editor.chain().focus().toggleItalic().run()} className={btn(editor.isActive('italic'))} title="Italic (Ctrl+I)">
        <i>I</i>
      </button>
      <button onClick={() => editor.chain().focus().toggleUnderline().run()} className={btn(editor.isActive('underline'))} title="Underline (Ctrl+U)">
        <u>U</u>
      </button>
      <button onClick={() => editor.chain().focus().toggleStrike().run()} className={btn(editor.isActive('strike'))} title="Strikethrough">
        <s>S</s>
      </button>
      <button onClick={() => editor.chain().focus().toggleCode().run()} className={btn(editor.isActive('code'))} title="Inline code">
        <span className="font-mono text-xs">{'`c`'}</span>
      </button>
      <button onClick={onOpenLinkDialog} className={btn(editor.isActive('link'))} title="Add / edit link">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4" aria-hidden="true">
          <path fillRule="evenodd" d="M12.232 4.232a2.5 2.5 0 0 1 3.536 3.536l-1.225 1.224a.75.75 0 0 0 1.061 1.06l1.224-1.224a4 4 0 0 0-5.656-5.656l-3 3a4 4 0 0 0 .225 5.865.75.75 0 0 0 .977-1.138 2.5 2.5 0 0 1-.142-3.667l3-3Z" clipRule="evenodd" />
          <path fillRule="evenodd" d="M11.603 7.963a.75.75 0 0 0-.977 1.138 2.5 2.5 0 0 1 .142 3.667l-3 3a2.5 2.5 0 0 1-3.536-3.536l1.225-1.224a.75.75 0 0 0-1.061-1.06l-1.224 1.224a4 4 0 1 0 5.656 5.656l3-3a4 4 0 0 0-.225-5.865Z" clipRule="evenodd" />
        </svg>
      </button>

      <div className="w-px h-5 bg-neutral-200 mx-1" />

      <button
        onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
        className={btn(editor.isActive('heading', { level: 1 }))}
        title="Heading 1"
      >
        H1
      </button>
      <button
        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
        className={btn(editor.isActive('heading', { level: 2 }))}
        title="Heading 2"
      >
        H2
      </button>
      <button
        onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
        className={btn(editor.isActive('heading', { level: 3 }))}
        title="Heading 3"
      >
        H3
      </button>
      <button
        onClick={() => editor.chain().focus().setParagraph().run()}
        className={btn(editor.isActive('paragraph'))}
        title="Paragraph"
      >
        P
      </button>

      <div className="w-px h-5 bg-neutral-200 mx-1" />

      <button
        onClick={() => editor.chain().focus().toggleBulletList().run()}
        className={btn(editor.isActive('bulletList'))}
        title="Bulleted list"
      >
        • List
      </button>
      <button
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
        className={btn(editor.isActive('orderedList'))}
        title="Numbered list"
      >
        1. List
      </button>
      <button
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
        className={btn(editor.isActive('blockquote'))}
        title="Quote"
      >
        ❝
      </button>
      <button
        onClick={() => editor.chain().focus().toggleCodeBlock().run()}
        className={btn(editor.isActive('codeBlock'))}
        title="Code block"
      >
        {'</>'}
      </button>

      <div className="w-px h-5 bg-neutral-200 mx-1" />

      <button
        onClick={() => editor.chain().focus().setTextAlign('left').run()}
        className={btn(editor.isActive({ textAlign: 'left' }))}
        title="Align left"
      >
        <AlignIcon variant="left" />
      </button>
      <button
        onClick={() => editor.chain().focus().setTextAlign('center').run()}
        className={btn(editor.isActive({ textAlign: 'center' }))}
        title="Align center"
      >
        <AlignIcon variant="center" />
      </button>
      <button
        onClick={() => editor.chain().focus().setTextAlign('right').run()}
        className={btn(editor.isActive({ textAlign: 'right' }))}
        title="Align right"
      >
        <AlignIcon variant="right" />
      </button>

      <div className="w-px h-5 bg-neutral-200 mx-1" />

      <button onClick={() => editor.chain().focus().undo().run()} className={btn(false)} title="Undo (Ctrl+Z)">
        ↶
      </button>
      <button onClick={() => editor.chain().focus().redo().run()} className={btn(false)} title="Redo (Ctrl+Shift+Z)">
        ↷
      </button>
    </div>
  );
}

function AlignIcon({ variant }: { variant: 'left' | 'center' | 'right' }) {
  const lines = {
    left: ['w-4', 'w-3', 'w-4', 'w-2.5'],
    center: ['w-4 mx-auto', 'w-2.5 mx-auto', 'w-4 mx-auto', 'w-3 mx-auto'],
    right: ['w-4 ml-auto', 'w-3 ml-auto', 'w-4 ml-auto', 'w-2.5 ml-auto'],
  }[variant];
  return (
    <span className="flex flex-col gap-0.5 w-4" aria-hidden="true">
      {lines.map((cls, i) => (
        <span key={i} className={`block h-0.5 bg-current rounded ${cls}`} />
      ))}
    </span>
  );
}

function ExportMenu({ docId, title }: { docId: string; title: string }) {
  void title;
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (open && ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="text-sm border border-neutral-300 rounded-md px-3 py-1.5 hover:bg-neutral-50"
      >
        Export ▾
      </button>
      {open && (
        <div className="absolute right-0 mt-1 w-48 bg-white border border-neutral-200 rounded-md shadow-md z-20">
          <a
            href={`/api/documents/${docId}/export?format=md`}
            className="block px-3 py-2 text-sm hover:bg-neutral-50"
            onClick={() => setOpen(false)}
          >
            Download as Markdown
          </a>
          <a
            href={`/api/documents/${docId}/export?format=pdf`}
            target="_blank"
            rel="noreferrer"
            className="block px-3 py-2 text-sm hover:bg-neutral-50"
            onClick={() => setOpen(false)}
          >
            Print / Save as PDF
          </a>
          <a
            href={`/api/documents/${docId}/export?format=html`}
            className="block px-3 py-2 text-sm hover:bg-neutral-50"
            onClick={() => setOpen(false)}
          >
            Download as HTML
          </a>
        </div>
      )}
    </div>
  );
}
