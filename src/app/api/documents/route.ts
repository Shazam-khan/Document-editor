import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUserId } from '@/lib/session';
import { errorResponse } from '@/lib/http';

const createSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  content: z.string().optional(),
});

export async function GET() {
  try {
    const userId = await requireUserId();
    const [owned, shared] = await Promise.all([
      prisma.document.findMany({
        where: { ownerId: userId },
        orderBy: { updatedAt: 'desc' },
        select: { id: true, title: true, updatedAt: true, createdAt: true },
      }),
      prisma.document.findMany({
        where: { shares: { some: { userId } } },
        orderBy: { updatedAt: 'desc' },
        select: {
          id: true,
          title: true,
          updatedAt: true,
          createdAt: true,
          owner: { select: { name: true, email: true } },
        },
      }),
    ]);
    return NextResponse.json({ owned, shared });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const userId = await requireUserId();
    const body = createSchema.parse(await req.json().catch(() => ({})));
    const doc = await prisma.document.create({
      data: {
        ownerId: userId,
        title: body.title ?? 'Untitled',
        ...(body.content ? { content: body.content } : {}),
      },
      select: { id: true, title: true },
    });
    return NextResponse.json(doc, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
