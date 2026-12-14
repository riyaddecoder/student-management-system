'use client';

import * as React from 'react';
import Link from 'next/link';
import { useActionState } from 'react';
import { AlertCircle, Eye, EyeOff } from 'lucide-react';
import type { PasswordFormState } from '@/features/core-foundation/users/actions';

const INITIAL_STATE: PasswordFormState = {};

interface PasswordActionFormProps {
  action: (prevState: PasswordFormState, formData: FormData) => Promise<PasswordFormState>;
  submitLabel: string;
  pendingLabel: string;
  token?: string;
  showBackToLogin?: boolean;
}

export function PasswordActionForm({
  action,
  submitLabel,
  pendingLabel,
  token,
  showBackToLogin = true,
}: PasswordActionFormProps) {
  const [state, formAction, isPending] = useActionState(action, INITIAL_STATE);
  const [showPassword, setShowPassword] = React.useState(false);

  return (
    <form action={formAction} className="space-y-4">
      {token ? <input type="hidden" name="token" value={token} /> : null}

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
        <label htmlFor="newPassword" className="block text-sm font-medium text-slate-800">
          New password
        </label>
        <p id="password-rules" className="field-hint">
          At least 8 characters with one letter and one number.
        </p>
        <div className="relative">
          <input
            id="newPassword"
            name="newPassword"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            enterKeyHint="next"
            required
            minLength={8}
            pattern="(?=.*[A-Za-z])(?=.*\d).{8,}"
            aria-describedby="password-rules"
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
        <div id="new-password-error" className="error-msg">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Password must be at least 8 characters with one letter and one number.</span>
        </div>
      </div>

      <div className="field-group space-y-1.5">
        <label htmlFor="confirmPassword" className="block text-sm font-medium text-slate-800">
          Confirm password
        </label>
        <input
          id="confirmPassword"
          name="confirmPassword"
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          enterKeyHint="done"
          required
          minLength={8}
          className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-xs outline-none transition-colors focus:border-slate-900 focus:ring-2 focus:ring-slate-900/15"
        />
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="w-full rounded-md bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? pendingLabel : submitLabel}
      </button>

      {showBackToLogin ? (
        <div className="text-center">
          <Link
            href="/login"
            className="text-xs font-medium text-slate-600 underline-offset-4 hover:text-slate-900 hover:underline"
          >
            Back to sign in
          </Link>
        </div>
      ) : null}
    </form>
  );
}
