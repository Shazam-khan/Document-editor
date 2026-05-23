import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/db';
import { getSession } from '@/lib/session';
import { errorResponse } from '@/lib/http';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const body = loginSchema.parse(await req.json());
    const user = await prisma.user.findUnique({ where: { email: body.email.toLowerCase() } });
    if (!user || !(await bcrypt.compare(body.password, user.password))) {
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
    }
    const session = await getSession();
    session.userId = user.id;
    await session.save();
    return NextResponse.json({ id: user.id, email: user.email, name: user.name });
  } catch (err) {
    return errorResponse(err);
  }
}
