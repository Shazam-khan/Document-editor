import { prisma } from './db';
import { HttpError } from './session';

export type DocumentAccess = { documentId: string; ownerId: string; isOwner: boolean; canEdit: boolean };

export async function assertDocumentAccess(
  documentId: string,
  userId: string,
  mode: 'read' | 'edit',
): Promise<DocumentAccess> {
  const doc = await prisma.document.findUnique({
    where: { id: documentId },
    select: { id: true, ownerId: true, shares: { where: { userId }, select: { role: true } } },
  });
  if (!doc) throw new HttpError(404, 'Document not found');

  const isOwner = doc.ownerId === userId;
  const share = doc.shares[0];
  const hasShare = Boolean(share);

  if (!isOwner && !hasShare) throw new HttpError(404, 'Document not found');
  if (mode === 'edit' && !isOwner && share?.role !== 'editor') {
    throw new HttpError(403, 'You do not have edit access to this document');
  }

  return { documentId: doc.id, ownerId: doc.ownerId, isOwner, canEdit: isOwner || share?.role === 'editor' };
}
