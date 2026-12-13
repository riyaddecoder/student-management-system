'use client';

import * as React from 'react';
import Link from 'next/link';
import { useActionState } from 'react';
import { AlertCircle, Eye, EyeOff } from 'lucide-react';
import { loginAction, type LoginFormState } from '@/features/core-foundation/auth/actions';

const INITIAL_STATE: LoginFormState = {};

export function LoginForm({
  nextPath,
  statusNotice,
}: {
  nextPath?: string;
  statusNotice?: string;
}) {
  const [state, formAction, isPending] = useActionState(loginAction, INITIAL_STATE);
  const [showPassword, setShowPassword] = React.useState(false);

  return (
    <form action={formAction} className="space-y-4">
      {nextPath ? <input type="hidden" name="next" value={nextPath} /> : null}

      {statusNotice ? (
        <div
          role="status"
          className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900"
        >
          {statusNotice}
        </div>
      ) : null}

      {state.error ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{state.error}</span>
        </div>
      ) : null}

      <div className="field-group space-y-1.5">
        <label htmlFor="email" className="block text-sm font-medium text-slate-800">
          Email address
        </label>
        <span id="email-hint" className="field-hint">
          Use your assigned Registry email (e.g. name@registry.local).
        </span>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          spellCheck={false}
          enterKeyHint="next"
          aria-describedby="email-hint"
          required
          placeholder="admin@registry.local"
          className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-xs outline-none transition-colors focus:border-slate-900 focus:ring-2 focus:ring-slate-900/15"
        />
        <div id="email-error" className="error-msg">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Enter an email address in the format name@domain.com.</span>
        </div>
      </div>

      <div className="field-group space-y-1.5">
        <div className="flex items-center justify-between">
          <label htmlFor="password" className="block text-sm font-medium text-slate-800">
            Password
          </label>
          <Link
            href="/forgot-password"
            className="text-xs font-medium text-slate-600 underline-offset-4 hover:text-slate-900 hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            enterKeyHint="done"
            required
            className="w-full rounded-md border border-slate-300 bg-white py-2 pr-10 pl-3 text-sm text-slate-900 shadow-xs outline-none transition-colors focus:border-slate-900 focus:ring-2 focus:ring-slate-900/15"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            aria-pressed={showPassword}
            className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-900"
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        <div id="password-error" className="error-msg">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Password is required to sign in.</span>
        </div>
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="w-full rounded-md bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? 'Signing in…' : 'Sign in'}
      </button>
    </form>
  );
}
