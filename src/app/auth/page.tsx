import { redirect } from 'next/navigation';
import { getSession } from '../../lib/session';
import { AuthPageClient } from './AuthPageClient';

export const dynamic = 'force-dynamic';

export default async function AuthPage() {
  const session = await getSession();

  if (session) {
    redirect('/dashboard');
  }

  return <AuthPageClient />;
}
