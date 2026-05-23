import { NextRequest, NextResponse } from 'next/server';
import TurndownService from 'turndown';
import { prisma } from '@/lib/db';
import { requireUserId } from '@/lib/session';
import { errorResponse } from '@/lib/http';
import { assertDocumentAccess } from '@/lib/permissions';
import { proseMirrorToHtml } from '@/lib/render';

type Params = { params: Promise<{ id: string }> };

function sanitizeFilename(name: string) {
  return name.replace(/[^a-z0-9-_\. ]/gi, '_').slice(0, 80) || 'document';
}

export async function GET(req: NextRequest, { params }: Params) {
  try {
    const userId = await requireUserId();
    const { id } = await params;
    const access = await assertDocumentAccess(id, userId, 'read');
    const url = new URL(req.url);
    const format = (url.searchParams.get('format') ?? 'md').toLowerCase();
    const doc = await prisma.document.findUniqueOrThrow({
      where: { id: access.documentId },
      select: { title: true, content: true },
    });
    const html = proseMirrorToHtml(doc.content);
    const filename = sanitizeFilename(doc.title);

    if (format === 'md' || format === 'markdown') {
      const td = new TurndownService({ headingStyle: 'atx', bulletListMarker: '-' });
      const md = `${td.turndown(html)}\n`;
      return new NextResponse(md, {
        headers: {
          'Content-Type': 'text/markdown; charset=utf-8',
          'Content-Disposition': `attachment; filename="${filename}.md"`,
        },
      });
    }

    if (format === 'html') {
      const page = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(doc.title)}</title></head><body>${html}</body></html>`;
      return new NextResponse(page, {
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Disposition': `attachment; filename="${filename}.html"`,
        },
      });
    }

    if (format === 'pdf') {
      // Browser-driven PDF: ship a printable HTML page that auto-invokes
      // window.print(). Avoids a server-side Chromium dependency, which
      // would blow up the Vercel function size.
      const page = `<!doctype html><html><head>
<meta charset="utf-8"><title>${escapeHtml(doc.title)}</title>
<style>
  body { font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; max-width: 800px; margin: 2rem auto; padding: 0 1.5rem; color: #1f2328; }
  h1, h2, h3 { line-height: 1.25; }
  ul, ol { padding-left: 1.5rem; }
  blockquote { border-left: 3px solid #d0d7de; padding-left: 1rem; color: #57606a; }
  code { background: #f6f8fa; padding: 0.1rem 0.3rem; border-radius: 4px; }
  @media print { .no-print { display: none; } }
</style>
</head><body>
<div class="no-print" style="background:#fff7e6;border:1px solid #f5c87f;padding:.75rem 1rem;border-radius:8px;margin-bottom:1rem;">
  Use your browser's print dialog (Ctrl/Cmd+P) and choose "Save as PDF".
  <button onclick="window.print()" style="margin-left:1rem;padding:.25rem .75rem;">Print now</button>
</div>
${html}
<script>setTimeout(() => window.print(), 400);</script>
</body></html>`;
      return new NextResponse(page, {
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      });
    }

    return NextResponse.json({ error: 'Unsupported format. Use md, html, or pdf.' }, { status: 400 });
  } catch (err) {
    return errorResponse(err);
  }
}

function escapeHtml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
