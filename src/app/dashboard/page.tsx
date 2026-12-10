import React from 'react';
import { redirect } from 'next/navigation';
import { and, eq, ne } from 'drizzle-orm';
import { db } from '../../lib/db';
import { couples, users } from '../../lib/schema';
import { getSession } from '../../lib/session';
import { DashboardClient } from './DashboardClient';

export const dynamic = 'force-dynamic';

export default async function DashboardPageRoute() {
  const session = await getSession();

  if (!session) {
    redirect('/auth');
  }

  const [user] = await db
    .select({ id: users.id, name: users.name, coupleId: users.coupleId })
    .from(users)
    .where(eq(users.id, session.userId))
    .limit(1);

  if (!user) {
    redirect('/auth');
  }

  let partnerName: string | null = null;
  let coupleName: string | null = null;

  if (user.coupleId) {
    const [partner] = await db
      .select({ id: users.id, name: users.name })
      .from(users)
      .where(and(eq(users.coupleId, user.coupleId), ne(users.id, user.id)))
      .limit(1);

    const [couple] = await db
      .select({ name: couples.name })
      .from(couples)
      .where(eq(couples.id, user.coupleId))
      .limit(1);

    partnerName = partner?.name ?? null;
    coupleName = couple?.name ?? null;
  }

  return (
    <main className="min-h-screen w-full max-w-full overflow-x-hidden bg-[#0b0a15] text-slate-100">
      <DashboardClient
        currentUserId={String(user.id)}
        currentUserName={user.name}
        partnerName={partnerName}
        coupleName={coupleName}
      />
    </main>
  );
}
