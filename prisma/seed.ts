import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const DEMO_USERS = [
  { email: 'alice@demo.local', name: 'Alice Anderson', password: 'password' },
  { email: 'bob@demo.local', name: 'Bob Brennan', password: 'password' },
  { email: 'carol@demo.local', name: 'Carol Chen', password: 'password' },
];

const SAMPLE_DOC = {
  type: 'doc',
  content: [
    {
      type: 'heading',
      attrs: { level: 1 },
      content: [{ type: 'text', text: 'Welcome to Ajaia Docs' }],
    },
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'This is a sample document. Try ' },
        { type: 'text', marks: [{ type: 'bold' }], text: 'bold' },
        { type: 'text', text: ', ' },
        { type: 'text', marks: [{ type: 'italic' }], text: 'italic' },
        { type: 'text', text: ', or ' },
        { type: 'text', marks: [{ type: 'underline' }], text: 'underline' },
        { type: 'text', text: ' from the toolbar.' },
      ],
    },
    {
      type: 'bulletList',
      content: [
        { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Create a new document from the dashboard' }] }] },
        { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Share it with another seeded user' }] }] },
        { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Upload a .txt, .md, or .docx file' }] }] },
      ],
    },
  ],
};

async function main() {
  for (const u of DEMO_USERS) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: {
        email: u.email,
        name: u.name,
        password: await bcrypt.hash(u.password, 10),
      },
    });
  }

  const alice = await prisma.user.findUniqueOrThrow({ where: { email: 'alice@demo.local' } });
  const bob = await prisma.user.findUniqueOrThrow({ where: { email: 'bob@demo.local' } });

  const existing = await prisma.document.findFirst({ where: { ownerId: alice.id, title: 'Welcome to Ajaia Docs' } });
  if (!existing) {
    const doc = await prisma.document.create({
      data: {
        title: 'Welcome to Ajaia Docs',
        ownerId: alice.id,
        content: JSON.stringify(SAMPLE_DOC),
      },
    });
    await prisma.share.create({ data: { documentId: doc.id, userId: bob.id, role: 'editor' } });
  }

  console.log('Seeded demo users (alice, bob, carol) with password "password"');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
