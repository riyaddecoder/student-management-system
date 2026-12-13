'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { UserPlus, Copy, Check } from 'lucide-react';
import { createUserAction } from '@/features/core-foundation/users/actions';
import { Button } from '@/components/ui/button';
import { ModalDialog } from '@/components/ui/dialog';
import { Input, Label, Select } from '@/components/ui/input';

interface CreatedSecretState {
  label: string;
  value: string;
  emailed: boolean;
}

export function CreateUserDialog() {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<CreatedSecretState | null>(null);
  const [copied, setCopied] = React.useState(false);

  const [name, setName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [role, setRole] = React.useState<'STAFF' | 'ADMIN'>('STAFF');
  const [onboardingMode, setOnboardingMode] = React.useState<'invite' | 'temp_password'>('invite');
  const [sendEmail, setSendEmail] = React.useState(true);

  function resetForm() {
    setName('');
    setEmail('');
    setRole('STAFF');
    setOnboardingMode('invite');
    setSendEmail(true);
    setError(null);
    setResult(null);
    setCopied(false);
  }

  function handleClose() {
    setOpen(false);
    resetForm();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const res = await createUserAction({
      name,
      email,
      role,
      onboardingMode,
      sendEmail,
    });

    setSubmitting(false);

    if (!res.ok) {
      setError(res.error.message);
      return;
    }

    if (res.data.setupUrl) {
      setResult({
        label: 'One-time setup link',
        value: res.data.setupUrl,
        emailed: res.data.emailed,
      });
    } else if (res.data.tempPassword) {
      setResult({
        label: 'Temporary password (shown once)',
        value: res.data.tempPassword,
        emailed: res.data.emailed,
      });
    }

    router.refresh();
  }

  async function handleCopy() {
    if (!result) return;
    await navigator.clipboard.writeText(result.value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <UserPlus className="h-4 w-4" />
        <span>Add Staff / Admin</span>
      </Button>

      <ModalDialog
        open={open}
        onClose={handleClose}
        title={result ? 'Account Created' : 'Create Staff or Admin Account'}
        description={
          result
            ? 'Copy this one-time credential below if needed.'
            : 'Student accounts are provisioned during enrolment. Create Admin or Staff accounts here.'
        }
      >
        {result ? (
          <div className="space-y-4">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
              {result.emailed
                ? 'Email delivery was triggered via the configured MailProvider.'
                : 'Account created without sending an email.'}
            </div>
            <div className="space-y-1.5">
              <Label>{result.label}</Label>
              <div className="flex items-center gap-2">
                <Input readOnly value={result.value} data-testid="created-secret-value" />
                <Button variant="outline" size="icon" onClick={handleCopy} aria-label="Copy value">
                  {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>
            </div>
            <div className="flex justify-end">
              <Button onClick={handleClose}>Done</Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error ? (
              <div
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
              >
                {error}
              </div>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="create-name">Full name</Label>
              <Input
                id="create-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Dr. Grace Hopper"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="create-email">Email address</Label>
              <Input
                id="create-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="grace.hopper@registry.local"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="create-role">Role</Label>
                <Select
                  id="create-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as 'STAFF' | 'ADMIN')}
                >
                  <option value="STAFF">STAFF</option>
                  <option value="ADMIN">ADMIN</option>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="create-mode">Onboarding</Label>
                <Select
                  id="create-mode"
                  value={onboardingMode}
                  onChange={(e) =>
                    setOnboardingMode(e.target.value as 'invite' | 'temp_password')
                  }
                >
                  <option value="invite">Temporary setup link</option>
                  <option value="temp_password">Temporary password</option>
                </Select>
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={sendEmail}
                onChange={(e) => setSendEmail(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              <span>Send onboarding details by email</span>
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={handleClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Creating…' : 'Create account'}
              </Button>
            </div>
          </form>
        )}
      </ModalDialog>
    </>
  );
}
