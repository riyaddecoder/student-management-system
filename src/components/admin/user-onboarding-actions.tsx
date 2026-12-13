'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Copy, Check, KeyRound, Link2, Mail, Power } from 'lucide-react';
import {
  issueInviteLinkAction,
  issueResetLinkAction,
  issueTempPasswordAction,
  toggleUserActiveAction,
} from '@/features/core-foundation/users/actions';
import { Button } from '@/components/ui/button';
import { ModalDialog } from '@/components/ui/dialog';
import { Input, Label } from '@/components/ui/input';

interface ActionOutcome {
  title: string;
  label: string;
  value: string;
  emailed: boolean;
}

export function UserOnboardingActions({
  userId,
  userEmail,
  isSelf,
  isActive,
  hasPassword,
}: {
  userId: string;
  userEmail: string;
  isSelf: boolean;
  isActive: boolean;
  hasPassword: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  const [outcome, setOutcome] = React.useState<ActionOutcome | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);

  async function runInvite() {
    setBusy(true);
    setError(null);
    const res = await issueInviteLinkAction({ userId, sendEmail: true });
    setBusy(false);
    if (!res.ok) {
      setError(res.error.message);
      return;
    }
    setOutcome({
      title: `Invite link for ${userEmail}`,
      label: 'One-time setup link (48h)',
      value: res.data.setupUrl,
      emailed: res.data.emailed,
    });
    router.refresh();
  }

  async function runReset() {
    setBusy(true);
    setError(null);
    const res = await issueResetLinkAction({ userId, sendEmail: true });
    setBusy(false);
    if (!res.ok) {
      setError(res.error.message);
      return;
    }
    setOutcome({
      title: `Password reset link for ${userEmail}`,
      label: 'One-time reset link (1h)',
      value: res.data.resetUrl,
      emailed: res.data.emailed,
    });
    router.refresh();
  }

  async function runTempPassword() {
    setBusy(true);
    setError(null);
    const res = await issueTempPasswordAction({ userId, sendEmail: true });
    setBusy(false);
    if (!res.ok) {
      setError(res.error.message);
      return;
    }
    setOutcome({
      title: `Temporary password for ${userEmail}`,
      label: 'Temporary password (must change on login)',
      value: res.data.tempPassword,
      emailed: res.data.emailed,
    });
    router.refresh();
  }

  async function runToggleActive() {
    setBusy(true);
    setError(null);
    const res = await toggleUserActiveAction({ userId, isActive: !isActive });
    setBusy(false);
    if (!res.ok) {
      setError(res.error.message);
      return;
    }
    router.refresh();
  }

  async function handleCopy() {
    if (!outcome) return;
    await navigator.clipboard.writeText(outcome.value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {!hasPassword ? (
        <Button variant="outline" size="sm" disabled={busy || !isActive} onClick={runInvite}>
          <Link2 className="h-3.5 w-3.5" />
          <span>Invite link</span>
        </Button>
      ) : null}

      <Button variant="outline" size="sm" disabled={busy || !isActive} onClick={runReset}>
        <Mail className="h-3.5 w-3.5" />
        <span>Reset link</span>
      </Button>

      <Button variant="outline" size="sm" disabled={busy || !isActive} onClick={runTempPassword}>
        <KeyRound className="h-3.5 w-3.5" />
        <span>Temp password</span>
      </Button>

      <Button
        variant={isActive ? 'ghost' : 'secondary'}
        size="sm"
        disabled={busy || isSelf}
        onClick={runToggleActive}
        title={isSelf ? 'Cannot deactivate your own account' : undefined}
      >
        <Power className="h-3.5 w-3.5" />
        <span>{isActive ? 'Deactivate' : 'Reactivate'}</span>
      </Button>

      {error ? <span className="text-xs text-red-600">{error}</span> : null}

      <ModalDialog
        open={Boolean(outcome)}
        onClose={() => {
          setOutcome(null);
          setCopied(false);
        }}
        title={outcome?.title ?? ''}
      >
        {outcome ? (
          <div className="space-y-4">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
              {outcome.emailed
                ? 'Sent via configured MailProvider. You can also copy the value below.'
                : 'Generated without sending email.'}
            </div>
            <div className="space-y-1.5">
              <Label>{outcome.label}</Label>
              <div className="flex items-center gap-2">
                <Input readOnly value={outcome.value} data-testid="action-secret-value" />
                <Button variant="outline" size="icon" onClick={handleCopy} aria-label="Copy value">
                  {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>
            </div>
            <div className="flex justify-end">
              <Button
                onClick={() => {
                  setOutcome(null);
                  setCopied(false);
                }}
              >
                Done
              </Button>
            </div>
          </div>
        ) : null}
      </ModalDialog>
    </div>
  );
}
