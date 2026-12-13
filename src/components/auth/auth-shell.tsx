import { ShieldCheck } from 'lucide-react';

export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid min-h-screen bg-slate-50 lg:grid-cols-[440px_1fr]">
      <aside className="hidden flex-col justify-between bg-slate-900 p-10 text-slate-50 lg:flex">
        <div className="space-y-8">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 ring-1 ring-white/20">
              <ShieldCheck className="h-5 w-5 text-white" />
            </span>
            <div>
              <p className="text-sm font-semibold tracking-tight text-white">
                Student Management Registry
              </p>
              <p className="text-xs text-slate-400">Academic Operations &amp; Records</p>
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-2xl font-semibold tracking-tight text-white">
              Focused Registry workflows, enforced by role.
            </h2>
            <p className="text-sm leading-relaxed text-slate-300">
              Manage student enrolment, programme fee obligations, assessment submissions, and
              published marksheets from a unified Registry workbench.
            </p>
          </div>
        </div>

        <div className="space-y-3 border-t border-white/10 pt-6 text-xs text-slate-400">
          <p className="font-medium uppercase tracking-wider text-slate-300">Role Portals</p>
          <ul className="space-y-1.5">
            <li>Registry Administrator — Enrolment, fees, user onboarding</li>
            <li>Academic Staff — Assessments, grading, result release</li>
            <li>Student — Submissions and published marksheets</li>
          </ul>
        </div>
      </aside>

      <main className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md space-y-6">
          <div className="flex items-center gap-2.5 lg:hidden">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-semibold text-slate-900">Student Management Registry</p>
              <p className="text-xs text-slate-500">Academic Operations</p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
            <div className="mb-6 space-y-1.5">
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
              <p className="text-sm text-slate-600">{subtitle}</p>
            </div>
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
