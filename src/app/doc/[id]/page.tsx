import { redirect, notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { getCurrentUserId } from '@/lib/session';
import { assertDocumentAccess } from '@/lib/permissions';
import { HttpError } from '@/lib/session';
import EditorView from './EditorView';

export default async function DocPage({ params }: { params: Promise<{ id: string }> }) {
  const userId = await getCurrentUserId();
  if (!userId) redirect('/login');
  const { id } = await params;

  let access;
  try {
    access = await assertDocumentAccess(id, userId, 'read');
  } catch (e) {
    if (e instanceof HttpError && e.status === 404) notFound();
    throw e;
  }

  const doc = await prisma.document.findUniqueOrThrow({
    where: { id: access.documentId },
    include: {
      owner: { select: { id: true, name: true, email: true } },
      shares: { select: { id: true, role: true, user: { select: { id: true, name: true, email: true } } } },
    },
  });

  const me = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { id: true, name: true, email: true } });

  return (
    <EditorView
      doc={{
        id: doc.id,
        title: doc.title,
        content: doc.content,
        owner: doc.owner,
        shares: doc.shares,
      }}
      isOwner={access.isOwner}
      canEdit={access.canEdit}
      currentUser={me}
    />
  );
}
