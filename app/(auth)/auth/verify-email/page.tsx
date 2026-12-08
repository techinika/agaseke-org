'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Loader2, Mail, RefreshCw, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { AuthSplitShell } from '@/components/shared/auth-split-shell';
import { verifyEmail } from '@/lib/firebase/auth';
import { useAuthStore } from '@/store/auth-store';
import { toast } from 'sonner';

export default function VerifyEmailPage() {
  const { user } = useAuthStore();
  const [isLoading, setIsLoading] = useState(false);
  const [resent, setResent] = useState(false);

  async function handleResend() {
    setIsLoading(true);
    const { error } = await verifyEmail();
    setIsLoading(false);
    if (error) {
      toast.error(error);
      return;
    }
    setResent(true);
    toast.success('Verification email sent!');
  }

  return (
    <AuthSplitShell
      title="Verify your email"
      subtitle={`We sent a verification link to ${user?.email || 'your email'}`}
      footer={
        <Link href="/auth/login" className="inline-flex items-center gap-1.5 font-medium text-foreground hover:text-primary">
          <ArrowLeft className="size-4" />
          Back to login
        </Link>
      }
    >
      <Card>
        <CardContent className="space-y-5 p-6 text-center">
          <div className="mx-auto flex size-12 items-center justify-center rounded-xl border border-primary/20 bg-primary/10">
            <Mail className="size-6 text-primary" />
          </div>
          <p className="text-sm text-muted-foreground">
            Click the link in the email to activate your account. If you don&apos;t see it, check your spam folder.
          </p>

          {resent && (
            <p className="text-xs font-medium text-success">Verification email resent!</p>
          )}

          <Button
            variant="outline"
            size="lg"
            className="w-full"
            onClick={handleResend}
            disabled={isLoading}
          >
            {isLoading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <RefreshCw className="size-4" />
            )}
            Resend verification email
          </Button>
        </CardContent>
      </Card>
    </AuthSplitShell>
  );
}
