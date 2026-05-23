import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { getSession } from '@/lib/session';
import { errorResponse } from '@/lib/http';

const signupSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(80),
  email: z.string().email().max(200),
  password: z.string().min(8, 'Password must be at least 8 characters').max(200),
});

export async function POST(req: NextRequest) {
  try {
    const body = signupSchema.parse(await req.json());
    const email = body.email.toLowerCase();
    try {
      const user = await prisma.user.create({
        data: {
          email,
          name: body.name,
          password: await bcrypt.hash(body.password, 10),
        },
        select: { id: true, email: true, name: true },
      });
      const session = await getSession();
      session.userId = user.id;
      await session.save();
      return NextResponse.json(user, { status: 201 });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        return NextResponse.json({ error: 'An account with that email already exists' }, { status: 409 });
      }
      throw err;
    }
  } catch (err) {
    return errorResponse(err);
  }
}
