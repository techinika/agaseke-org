'use client';

import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Loader2, LogIn } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { logInWithEmail, logInWithGoogle } from '@/lib/firebase/auth';
import { toast } from 'sonner';

interface SignInModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  redirectPath?: string;
}

function subscribeViewport(callback: () => void) {
  const mq = window.matchMedia('(min-width: 640px)');
  mq.addEventListener('change', callback);
  return () => mq.removeEventListener('change', callback);
}

function getIsDesktopSnapshot() {
  return window.matchMedia('(min-width: 640px)').matches;
}

function getServerSnapshot() {
  return true;
}

export function SignInModal({ open, onOpenChange, redirectPath }: SignInModalProps) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const isDesktop = useSyncExternalStore(subscribeViewport, getIsDesktopSnapshot, getServerSnapshot);

  function getRedirectPath(): string {
    if (redirectPath && !redirectPath.startsWith('/auth/')) return redirectPath;
    return '/org';
  }

  const signUpHref =
    redirectPath && !redirectPath.startsWith('/auth/')
      ? `/auth/signup?redirect=${encodeURIComponent(redirectPath)}`
      : '/auth/signup';

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email || !password) return;
    setIsLoading(true);
    const { user, error } = await logInWithEmail(email, password);
    setIsLoading(false);
    if (error) {
      toast.error(error);
      return;
    }
    if (user) {
      onOpenChange(false);
      router.push(getRedirectPath());
    }
  }

  async function handleGoogleLogin() {
    setIsGoogleLoading(true);
    const { user, error } = await logInWithGoogle();
    setIsGoogleLoading(false);
    if (error) {
      toast.error(error);
      return;
    }
    if (user) {
      onOpenChange(false);
      router.push(getRedirectPath());
    }
  }

  const formContent = (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="modal-email">Email</Label>
          <Input
            id="modal-email"
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
          />
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="modal-password">Password</Label>
            <Link
              href="/auth/forgot-password"
              className="text-xs font-medium text-muted-foreground transition-colors hover:text-primary"
              onClick={() => onOpenChange(false)}
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Input
              id="modal-password"
              type={showPassword ? 'text' : 'password'}
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              className="pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </div>
        <Button type="submit" className="w-full" disabled={isLoading}>
          {isLoading ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
          Sign in
        </Button>
      </form>

      <div className="relative">
        <Separator />
        <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-popover px-3 text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
          Or
        </span>
      </div>

      <Button
        variant="outline"
        className="w-full"
        onClick={handleGoogleLogin}
        disabled={isGoogleLoading}
      >
        {isGoogleLoading ? (
          <Loader2 className="mr-2 size-4 animate-spin" />
        ) : (
          <svg className="mr-2 size-4" viewBox="0 0 24 24">
            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
            <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
          </svg>
        )}
        Continue with Google
      </Button>

      <p className="text-center text-sm text-muted-foreground">
        Don&apos;t have an account?{' '}
        <Link
          href={signUpHref}
          className="font-medium text-primary hover:underline"
          onClick={() => onOpenChange(false)}
        >
          Sign up
        </Link>
      </p>
    </div>
  );

  if (isDesktop) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-sm" showCloseButton>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-display text-xl">
              <LogIn className="size-4 text-primary" />
              Sign in
            </DialogTitle>
            <DialogDescription>
              Sign in to your account to join, donate, or access member features.
            </DialogDescription>
          </DialogHeader>
          <div className="px-1 py-2">
            {formContent}
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="rounded-t-2xl px-6 pb-8 pt-6" showCloseButton>
        <SheetHeader className="px-0 pb-2">
          <SheetTitle className="flex items-center gap-2 font-display text-xl">
            <LogIn className="size-4 text-primary" />
            Sign in
          </SheetTitle>
          <SheetDescription>
            Sign in to your account to join, donate, or access member features.
          </SheetDescription>
        </SheetHeader>
        <div className="px-0 pt-2">
          {formContent}
        </div>
      </SheetContent>
    </Sheet>
  );
}
