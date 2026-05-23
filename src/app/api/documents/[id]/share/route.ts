import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUserId, HttpError } from '@/lib/session';
import { errorResponse } from '@/lib/http';
import { assertDocumentAccess } from '@/lib/permissions';

const shareSchema = z.object({
  email: z.string().email(),
  role: z.enum(['editor', 'viewer']).default('editor'),
});

type Params = { params: Promise<{ id: string }> };

async function requireOwner(id: string, userId: string) {
  const access = await assertDocumentAccess(id, userId, 'read');
  if (!access.isOwner) throw new HttpError(403, 'Only the owner can manage sharing');
  return access;
}

export async function POST(req: NextRequest, { params }: Params) {
  try {
    const userId = await requireUserId();
    const { id } = await params;
    await requireOwner(id, userId);
    const body = shareSchema.parse(await req.json());
    const targetUser = await prisma.user.findUnique({ where: { email: body.email.toLowerCase() } });
    if (!targetUser) return NextResponse.json({ error: 'No user with that email' }, { status: 404 });
    if (targetUser.id === userId) {
      return NextResponse.json({ error: 'You already own this document' }, { status: 400 });
    }
    const share = await prisma.share.upsert({
      where: { documentId_userId: { documentId: id, userId: targetUser.id } },
      update: { role: body.role },
      create: { documentId: id, userId: targetUser.id, role: body.role },
      select: { id: true, role: true, user: { select: { id: true, name: true, email: true } } },
    });
    return NextResponse.json(share, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function DELETE(req: NextRequest, { params }: Params) {
  try {
    const userId = await requireUserId();
    const { id } = await params;
    await requireOwner(id, userId);
    const url = new URL(req.url);
    const shareUserId = url.searchParams.get('userId');
    if (!shareUserId) return NextResponse.json({ error: 'userId query param required' }, { status: 400 });
    await prisma.share.delete({
      where: { documentId_userId: { documentId: id, userId: shareUserId } },
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
