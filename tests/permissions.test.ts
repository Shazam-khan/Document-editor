import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/lib/db', () => {
  return {
    prisma: {
      document: {
        findUnique: vi.fn(),
      },
    },
  };
});

import { prisma } from '../src/lib/db';
import { assertDocumentAccess } from '../src/lib/permissions';
import { HttpError } from '../src/lib/session';

type FindUniqueArgs = { where: { id: string }; select: unknown };
const findUnique = prisma.document.findUnique as unknown as ReturnType<typeof vi.fn>;

beforeEach(() => {
  findUnique.mockReset();
});

describe('assertDocumentAccess', () => {
  it('returns isOwner=true when user owns the document', async () => {
    findUnique.mockResolvedValue({ id: 'doc1', ownerId: 'alice', shares: [] });
    const access = await assertDocumentAccess('doc1', 'alice', 'edit');
    expect(access).toEqual({ documentId: 'doc1', ownerId: 'alice', isOwner: true, canEdit: true });
  });

  it('grants read access to a user with a share entry', async () => {
    findUnique.mockResolvedValue({ id: 'doc1', ownerId: 'alice', shares: [{ role: 'editor' }] });
    const access = await assertDocumentAccess('doc1', 'bob', 'read');
    expect(access.isOwner).toBe(false);
    expect(access.canEdit).toBe(true);
  });

  it('returns 404 (not 403) for users who have no relationship to the document', async () => {
    // Hiding existence avoids leaking ID enumeration.
    findUnique.mockResolvedValue({ id: 'doc1', ownerId: 'alice', shares: [] });
    await expect(assertDocumentAccess('doc1', 'carol', 'read')).rejects.toMatchObject({
      status: 404,
    });
  });

  it('returns 404 for a non-existent document', async () => {
    findUnique.mockResolvedValue(null);
    await expect(assertDocumentAccess('missing', 'alice', 'read')).rejects.toMatchObject({ status: 404 });
  });

  it('blocks edit for a viewer-only share', async () => {
    findUnique.mockResolvedValue({ id: 'doc1', ownerId: 'alice', shares: [{ role: 'viewer' }] });
    await expect(assertDocumentAccess('doc1', 'bob', 'edit')).rejects.toMatchObject({ status: 403 });
    // But read still works
    const access = await assertDocumentAccess('doc1', 'bob', 'read');
    expect(access.canEdit).toBe(false);
  });

  it('only queries shares for the requesting user', async () => {
    findUnique.mockResolvedValue({ id: 'doc1', ownerId: 'alice', shares: [{ role: 'editor' }] });
    await assertDocumentAccess('doc1', 'bob', 'read');
    const arg = findUnique.mock.calls[0][0] as FindUniqueArgs;
    expect(arg.where.id).toBe('doc1');
    expect(JSON.stringify(arg.select)).toContain('"userId":"bob"');
  });
});
