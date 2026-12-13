'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import type { PasswordFormState } from '@/features/core-foundation/users/actions';

const INITIAL_STATE: PasswordFormState = {};

interface PasswordActionFormProps {
  action: (prevState: PasswordFormState, formData: FormData) => Promise<PasswordFormState>;
  submitLabel: string;
  pendingLabel: string;
  token?: string;
}

export function PasswordActionForm({
  action,
  submitLabel,
  pendingLabel,
  token,
}: PasswordActionFormProps) {
  const [state, formAction, isPending] = useActionState(action, INITIAL_STATE);

  return (
    <form action={formAction} className="space-y-4">
      {token ? <input type="hidden" name="token" value={token} /> : null}

      {state.error ? (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {state.error}
        </div>
      ) : null}

      <div className="space-y-1.5">
        <label htmlFor="newPassword" className="block text-sm font-medium text-zinc-800">
          New password
        </label>
        <input
          id="newPassword"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-xs outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10"
        />
        <p className="text-xs text-zinc-500">
          Minimum 8 characters with at least one letter and one number.
        </p>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="confirmPassword" className="block text-sm font-medium text-zinc-800">
          Confirm password
        </label>
        <input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-xs outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10"
        />
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="w-full rounded-md bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? pendingLabel : submitLabel}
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
  );
}
