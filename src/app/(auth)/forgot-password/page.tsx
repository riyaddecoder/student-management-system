'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import {
  forgotPasswordAction,
  type PasswordFormState,
} from '@/features/core-foundation/users/actions';

const INITIAL_STATE: PasswordFormState = {};

export default function ForgotPasswordPage() {
  const [state, formAction, isPending] = useActionState(forgotPasswordAction, INITIAL_STATE);

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-12">
      <div className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-8 shadow-sm">
        <div className="mb-6 space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            Student Management Registry
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
            Forgot password
          </h1>
          <p className="text-sm text-zinc-600">
            Enter your account email to receive a one-time password reset link.
          </p>
        </div>

        <form action={formAction} className="space-y-4">
          {state.error ? (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
            >
              {state.error}
            </div>
          ) : null}

          {state.successMessage ? (
            <div
              role="status"
              className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
            >
              {state.successMessage}
            </div>
          ) : null}

          <div className="space-y-1.5">
            <label htmlFor="email" className="block text-sm font-medium text-zinc-800">
              Email address
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-xs outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10"
            />
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="w-full rounded-md bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isPending ? 'Sending link…' : 'Send reset link'}
          </button>

          <div className="text-center">
            <Link
              href="/login"
              className="text-xs font-medium text-zinc-600 underline-offset-4 hover:text-zinc-900 hover:underline"
            >
              Back to sign in
            </Link>
          </div>
        </form>
      </div>
    </main>
  );
}
