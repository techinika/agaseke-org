'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Loader2, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { AuthSplitShell } from '@/components/shared/auth-split-shell';
import { resetPassword } from '@/lib/firebase/auth';
import { toast } from 'sonner';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email) return;
    setIsLoading(true);
    const { error } = await resetPassword(email);
    setIsLoading(false);
    if (error) {
      toast.error(error);
      return;
    }
    setSent(true);
  }

  if (sent) {
    return (
      <AuthSplitShell
        title="Check your email"
        subtitle={`We sent a password reset link to ${email}`}
      >
        <Card>
          <CardContent className="space-y-5 p-6 text-center">
            <div className="mx-auto flex size-12 items-center justify-center rounded-xl border border-success/30 bg-success/10">
              <CheckCircle2 className="size-6 text-success" />
            </div>
            <p className="text-sm text-muted-foreground">
              If you don&apos;t see it, check your spam folder. The link expires in 1 hour.
            </p>
            <Link href="/auth/login" className="block">
              <Button variant="outline" size="lg" className="w-full">
                <ArrowLeft className="size-4" />
                Back to login
              </Button>
            </Link>
          </CardContent>
        </Card>
      </AuthSplitShell>
    );
  }

  return (
    <AuthSplitShell
      title="Reset password"
      subtitle="Enter your email address and we'll send you a reset link"
      footer={
        <Link href="/auth/login" className="inline-flex items-center gap-1.5 font-medium text-foreground hover:text-primary">
          <ArrowLeft className="size-4" />
          Back to login
        </Link>
      }
    >
      <Card>
        <CardContent className="p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email address</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@organization.org"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                className="h-11"
              />
            </div>
            <Button type="submit" size="lg" className="w-full" disabled={isLoading}>
              {isLoading ? <Loader2 className="size-4 animate-spin" /> : null}
              Send reset link
            </Button>
          </form>
        </CardContent>
      </Card>
    </AuthSplitShell>
  );
}
