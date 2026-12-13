'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { AuthShell } from '@/components/auth/auth-shell';
import {
  forgotPasswordAction,
  type PasswordFormState,
} from '@/features/core-foundation/users/actions';

const INITIAL_STATE: PasswordFormState = {};

export default function ForgotPasswordPage() {
  const [state, formAction, isPending] = useActionState(forgotPasswordAction, INITIAL_STATE);

  return (
    <AuthShell
      title="Forgot password"
      subtitle="Enter your account email to receive a one-time password reset link."
    >
      <form action={formAction} className="space-y-4">
        {state.error ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{state.error}</span>
          </div>
        ) : null}

        {state.successMessage ? (
          <div
            role="status"
            className="flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{state.successMessage}</span>
          </div>
        ) : null}

        <div className="field-group space-y-1.5">
          <label htmlFor="email" className="block text-sm font-medium text-slate-800">
            Email address
          </label>
          <span id="forgot-email-hint" className="field-hint">
            We will send a 1-hour reset link if an active account matches.
          </span>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            spellCheck={false}
            enterKeyHint="done"
            aria-describedby="forgot-email-hint"
            required
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-xs outline-none transition-colors focus:border-slate-900 focus:ring-2 focus:ring-slate-900/15"
          />
          <div id="forgot-email-error" className="error-msg">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Enter an email address in the format name@domain.com.</span>
          </div>
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="w-full rounded-md bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? 'Sending link…' : 'Send reset link'}
        </button>

        <div className="text-center">
          <Link
            href="/login"
            className="text-xs font-medium text-slate-600 underline-offset-4 hover:text-slate-900 hover:underline"
          >
            Back to sign in
          </Link>
        </div>
      </form>
    </AuthShell>
  );
}
