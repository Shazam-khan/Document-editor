'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

type Mode = 'login' | 'signup';

const DEMO_USERS = [
  { email: 'alice@demo.local', label: 'Alice', color: 'bg-blue-100 text-blue-700 hover:bg-blue-200 border-blue-200' },
  { email: 'bob@demo.local', label: 'Bob', color: 'bg-amber-100 text-amber-700 hover:bg-amber-200 border-amber-200' },
  { email: 'carol@demo.local', label: 'Carol', color: 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200 border-emerald-200' },
];

export default function AuthForm() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [quickLoading, setQuickLoading] = useState<string | null>(null);

  async function performLogin(loginEmail: string, loginPassword: string) {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: loginEmail, password: loginPassword }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error ?? 'Login failed');
    }
    router.push('/dashboard');
    router.refresh();
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        await performLogin(email, password);
      } else {
        const res = await fetch('/api/auth/signup', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ name, email, password }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          setError(data.error ?? 'Sign up failed');
          return;
        }
        router.push('/dashboard');
        router.refresh();
      }
    } catch (e2) {
      setError((e2 as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function quickSignIn(demoEmail: string) {
    setError(null);
    setQuickLoading(demoEmail);
    try {
      await performLogin(demoEmail, 'password');
    } catch (e2) {
      setError((e2 as Error).message);
    } finally {
      setQuickLoading(null);
    }
  }

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
    setPassword('');
  }

  return (
    <div>
      <div role="tablist" className="grid grid-cols-2 gap-1 bg-neutral-100 rounded-md p-1 mb-5 text-sm">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'login'}
          onClick={() => switchMode('login')}
          className={`rounded py-1.5 ${mode === 'login' ? 'bg-white shadow-sm font-medium' : 'text-neutral-600'}`}
        >
          Sign in
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'signup'}
          onClick={() => switchMode('signup')}
          className={`rounded py-1.5 ${mode === 'signup' ? 'bg-white shadow-sm font-medium' : 'text-neutral-600'}`}
        >
          Sign up
        </button>
      </div>

      <form onSubmit={submit} className="space-y-3">
        {mode === 'signup' && (
          <label className="block">
            <span className="text-sm text-neutral-700">Name</span>
            <input
              type="text"
              required
              autoFocus
              className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
            />
          </label>
        )}
        <label className="block">
          <span className="text-sm text-neutral-700">Email</span>
          <input
            type="email"
            required
            autoFocus={mode === 'login'}
            className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className="block">
          <span className="text-sm text-neutral-700">Password</span>
          <input
            type="password"
            required
            minLength={mode === 'signup' ? 8 : undefined}
            className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {mode === 'signup' && <span className="text-xs text-neutral-500">At least 8 characters.</span>}
        </label>
        {error && <div className="text-sm text-red-600">{error}</div>}
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-ink text-white rounded-md py-2 disabled:opacity-60"
        >
          {loading ? (mode === 'login' ? 'Signing in…' : 'Creating account…') : mode === 'login' ? 'Sign in' : 'Create account'}
        </button>
      </form>

      {mode === 'login' && (
        <div className="mt-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="flex-1 h-px bg-neutral-200" />
            <span className="text-xs text-neutral-500 uppercase tracking-wide">Demo accounts</span>
            <div className="flex-1 h-px bg-neutral-200" />
          </div>
          <div className="grid grid-cols-3 gap-2">
            {DEMO_USERS.map((u) => {
              const initial = u.label[0];
              const isBusy = quickLoading === u.email;
              return (
                <button
                  key={u.email}
                  type="button"
                  onClick={() => quickSignIn(u.email)}
                  disabled={quickLoading !== null || loading}
                  className={`flex flex-col items-center gap-1.5 py-2.5 rounded-md border ${u.color} text-sm font-medium transition-colors disabled:opacity-60 disabled:cursor-wait`}
                >
                  <span className="w-7 h-7 rounded-full bg-white/70 flex items-center justify-center text-sm font-semibold">
                    {initial}
                  </span>
                  {isBusy ? 'Signing in…' : u.label}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-neutral-500 mt-2 text-center">
            One-click sign in for reviewers. Password is <code>password</code>.
          </p>
        </div>
      )}
    </div>
  );
}
