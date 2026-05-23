import { cookies } from 'next/headers';
import { getIronSession, type SessionOptions } from 'iron-session';

export type SessionData = { userId?: string };

const sessionOptions: SessionOptions = {
  password: process.env.SESSION_SECRET || 'fallback-only-for-build-time-32chars',
  cookieName: 'ajaia_docs_session',
  cookieOptions: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
  },
};

export async function getSession() {
  return getIronSession<SessionData>(await cookies(), sessionOptions);
}

export async function getCurrentUserId(): Promise<string | null> {
  const session = await getSession();
  return session.userId ?? null;
}

export async function requireUserId(): Promise<string> {
  const userId = await getCurrentUserId();
  if (!userId) throw new HttpError(401, 'Not authenticated');
  return userId;
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}
