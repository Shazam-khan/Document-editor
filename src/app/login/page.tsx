import { redirect } from 'next/navigation';
import { getCurrentUserId } from '@/lib/session';
import AuthForm from './AuthForm';

export default async function LoginPage() {
  const userId = await getCurrentUserId();
  if (userId) redirect('/dashboard');
  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white border border-neutral-200 rounded-xl shadow-sm p-6">
        <h1 className="text-2xl font-semibold mb-1">Ajaia Document Editor</h1>
        <p className="text-sm text-neutral-600 mb-6">A lightweight collaborative document editor.</p>
        <AuthForm />
      </div>
    </main>
  );
}
