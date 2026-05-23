import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUserId } from '@/lib/session';
import { errorResponse } from '@/lib/http';
import { assertDocumentAccess } from '@/lib/permissions';

const patchSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  content: z.string().optional(),
});

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const userId = await requireUserId();
    const { id } = await params;
    const access = await assertDocumentAccess(id, userId, 'read');
    const doc = await prisma.document.findUniqueOrThrow({
      where: { id: access.documentId },
      select: {
        id: true,
        title: true,
        content: true,
        updatedAt: true,
        ownerId: true,
        owner: { select: { id: true, name: true, email: true } },
        shares: {
          select: { id: true, role: true, user: { select: { id: true, name: true, email: true } } },
        },
      },
    });
    return NextResponse.json({ ...doc, isOwner: access.isOwner, canEdit: access.canEdit });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const userId = await requireUserId();
    const { id } = await params;
    await assertDocumentAccess(id, userId, 'edit');
    const body = patchSchema.parse(await req.json());
    if (body.title === undefined && body.content === undefined) {
      return NextResponse.json({ error: 'No fields to update' }, { status: 400 });
    }
    const doc = await prisma.document.update({
      where: { id },
      data: {
        ...(body.title !== undefined ? { title: body.title } : {}),
        ...(body.content !== undefined ? { content: body.content } : {}),
      },
      select: { id: true, title: true, updatedAt: true },
    });
    return NextResponse.json(doc);
  } catch (err) {
    return errorResponse(err);
  }
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const userId = await requireUserId();
    const { id } = await params;
    const access = await assertDocumentAccess(id, userId, 'read');
    if (!access.isOwner) {
      return NextResponse.json({ error: 'Only the owner can delete this document' }, { status: 403 });
    }
    await prisma.document.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
