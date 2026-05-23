import { NextRequest, NextResponse } from 'next/server';
import mammoth from 'mammoth';
import { marked } from 'marked';
import { prisma } from '@/lib/db';
import { requireUserId } from '@/lib/session';
import { errorResponse } from '@/lib/http';

export const runtime = 'nodejs';

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const ACCEPTED = ['.txt', '.md', '.markdown', '.docx'];

function escapeHtml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function txtToHtml(text: string) {
  const blocks = text.replace(/\r\n/g, '\n').split(/\n\s*\n/);
  return blocks
    .map((b) => `<p>${escapeHtml(b).replace(/\n/g, '<br/>')}</p>`)
    .join('');
}

export async function POST(req: NextRequest) {
  try {
    const userId = await requireUserId();
    const form = await req.formData();
    const file = form.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: `File too large (max ${MAX_BYTES / 1024 / 1024} MB)` }, { status: 413 });
    }
    const lower = file.name.toLowerCase();
    const ext = ACCEPTED.find((e) => lower.endsWith(e));
    if (!ext) {
      return NextResponse.json(
        { error: `Unsupported file type. Allowed: ${ACCEPTED.join(', ')}` },
        { status: 415 },
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    let html: string;
    if (ext === '.docx') {
      const result = await mammoth.convertToHtml({ buffer });
      html = result.value || '<p></p>';
    } else if (ext === '.md' || ext === '.markdown') {
      html = await marked.parse(buffer.toString('utf8'), { async: true });
    } else {
      html = txtToHtml(buffer.toString('utf8'));
    }
    if (!html.trim()) html = '<p></p>';

    const title = file.name.replace(/\.[^.]+$/, '').slice(0, 200) || 'Imported document';
    const doc = await prisma.document.create({
      data: { ownerId: userId, title, content: html },
      select: { id: true, title: true },
    });
    return NextResponse.json(doc, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
