import { redirect } from 'next/navigation';
import Link from 'next/link';
import { prisma } from '@/lib/db';
import { getCurrentUserId } from '@/lib/session';
import { extractSnippet } from '@/lib/render';
import DashboardActions from './DashboardActions';
import LogoutButton from '@/components/LogoutButton';

export default async function DashboardPage() {
  const userId = await getCurrentUserId();
  if (!userId) redirect('/login');

  const [user, ownedRaw, sharedRaw] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { id: true, name: true, email: true } }),
    prisma.document.findMany({
      where: { ownerId: userId },
      orderBy: { updatedAt: 'desc' },
      select: { id: true, title: true, content: true, updatedAt: true },
    }),
    prisma.document.findMany({
      where: { shares: { some: { userId } } },
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true,
        title: true,
        content: true,
        updatedAt: true,
        owner: { select: { name: true, email: true } },
      },
    }),
  ]);

  const owned = ownedRaw.map((d) => ({
    id: d.id,
    title: d.title,
    snippet: extractSnippet(d.content, 220),
    updatedAt: d.updatedAt,
  }));
  const shared = sharedRaw.map((d) => ({
    id: d.id,
    title: d.title,
    snippet: extractSnippet(d.content, 220),
    updatedAt: d.updatedAt,
    ownerName: d.owner.name,
  }));

  return (
    <main className="min-h-screen">
      <header className="border-b border-neutral-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold">Ajaia Document Editor</h1>
            <p className="text-sm text-neutral-600">
              Welcome, <span className="font-medium">{user.name}</span>
            </p>
          </div>
          <LogoutButton />
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-6 py-8">
        <DashboardActions />

        <section className="mt-8">
          <h2 className="text-lg font-semibold mb-3">Your documents</h2>
          {owned.length === 0 ? (
            <EmptyCard text="You don't own any documents yet. Create one or upload a file above." />
          ) : (
            <DocGrid docs={owned.map((d) => ({ ...d, badge: 'owner' as const }))} />
          )}
        </section>

        <section className="mt-10">
          <h2 className="text-lg font-semibold mb-3">Shared with you</h2>
          {shared.length === 0 ? (
            <EmptyCard text="Nothing has been shared with you yet." />
          ) : (
            <DocGrid
              docs={shared.map((d) => ({
                id: d.id,
                title: d.title,
                snippet: d.snippet,
                updatedAt: d.updatedAt,
                badge: 'shared' as const,
                subtitle: `Owned by ${d.ownerName}`,
              }))}
            />
          )}
        </section>
      </div>
    </main>
  );
}

function EmptyCard({ text }: { text: string }) {
  return <div className="text-sm text-neutral-500 italic bg-white border border-neutral-200 rounded-lg p-4">{text}</div>;
}

type DocCard = {
  id: string;
  title: string;
  snippet: string;
  updatedAt: Date;
  badge: 'owner' | 'shared';
  subtitle?: string;
};

function formatEdited(date: Date) {
  const d = new Date(date);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const day = 24 * 60 * 60 * 1000;
  if (diffMs < day && d.getDate() === now.getDate()) {
    return `Edited today at ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  }
  if (diffMs < 7 * day) {
    return `Edited ${d.toLocaleDateString([], { weekday: 'short' })} at ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  }
  return `Edited ${d.toLocaleDateString()}`;
}

function DocGrid({ docs }: { docs: DocCard[] }) {
  return (
    <ul className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
      {docs.map((d) => (
        <li key={d.id}>
          <Link
            href={`/doc/${d.id}`}
            className="group block aspect-square rounded-xl border border-neutral-200 bg-white overflow-hidden shadow-[0_1px_0_rgba(0,0,0,0.02)] hover:border-blue-300 hover:shadow-lg hover:-translate-y-0.5 transition-all duration-150"
          >
            {/* Page-preview area: a soft tray with an inner "paper" */}
            <div className="relative h-[62%] p-3 bg-gradient-to-b from-neutral-100 to-neutral-50">
              <span
                className={`absolute top-2 right-2 z-10 inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-wide rounded-full px-2 py-0.5 backdrop-blur-sm border ${
                  d.badge === 'owner'
                    ? 'bg-blue-50/90 text-blue-700 border-blue-200'
                    : 'bg-amber-50/90 text-amber-700 border-amber-200'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${d.badge === 'owner' ? 'bg-blue-500' : 'bg-amber-500'}`} />
                {d.badge === 'owner' ? 'Owner' : 'Shared'}
              </span>

              <div className="h-full rounded-md bg-white ring-1 ring-neutral-200/70 shadow-sm p-3 overflow-hidden relative">
                {d.snippet ? (
                  <p className="text-[11px] leading-[1.45] text-neutral-700 line-clamp-[9] whitespace-pre-wrap">
                    {d.snippet}
                  </p>
                ) : (
                  <p className="text-xs text-neutral-400 italic">Empty document</p>
                )}
                <div className="absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-white via-white/80 to-transparent pointer-events-none" />
              </div>
            </div>

            {/* Footer with title + meta */}
            <div className="h-[38%] px-4 py-3 border-t border-neutral-100 flex items-start gap-2.5">
              <div className="mt-0.5 flex-shrink-0 w-8 h-8 rounded-md bg-blue-50 text-blue-600 flex items-center justify-center group-hover:bg-blue-100 transition-colors">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4" aria-hidden="true">
                  <path
                    fillRule="evenodd"
                    d="M4.5 2A1.5 1.5 0 0 0 3 3.5v13A1.5 1.5 0 0 0 4.5 18h11a1.5 1.5 0 0 0 1.5-1.5V7.621a1.5 1.5 0 0 0-.44-1.06l-4.122-4.122A1.5 1.5 0 0 0 11.378 2H4.5Zm2 7.75A.75.75 0 0 1 7.25 9h5.5a.75.75 0 0 1 0 1.5h-5.5a.75.75 0 0 1-.75-.75Zm.75 2.25a.75.75 0 0 0 0 1.5h5.5a.75.75 0 0 0 0-1.5h-5.5Z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>
              <div className="min-w-0 flex-1 flex flex-col justify-between h-full">
                <div className="font-medium text-sm leading-snug truncate group-hover:text-blue-700 transition-colors">
                  {d.title}
                </div>
                <div className="space-y-0.5">
                  {d.subtitle && <div className="text-[11px] text-neutral-500 truncate">{d.subtitle}</div>}
                  <div className="text-[11px] text-neutral-500">{formatEdited(d.updatedAt)}</div>
                </div>
              </div>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
