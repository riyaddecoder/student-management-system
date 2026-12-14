import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export function AdminFeesAccessDenied({ description }: { description: string }) {
  return (
    <Card className="border-red-200">
      <CardHeader>
        <div className="flex items-center gap-2 text-red-700">
          <ShieldAlert className="h-5 w-5" />
          <CardTitle>403 — Access Denied</CardTitle>
        </div>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <Link
          href="/"
          className="inline-flex h-9 items-center rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-slate-900 hover:bg-slate-50"
        >
          Return to overview
        </Link>
      </CardContent>
    </Card>
  );
}
