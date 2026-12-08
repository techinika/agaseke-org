import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4">
      <div className="max-w-md space-y-5 text-center">
        <p className="font-mono text-sm font-semibold uppercase tracking-[0.12em] text-primary">
          Error 404
        </p>
        <h1 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">
          Page not found
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          The page you&apos;re looking for doesn&apos;t exist, may have changed slug, or has been moved.
        </p>
        <div className="pt-2">
          <Link href="/">
            <Button>
              <ArrowLeft className="mr-2 size-4" />
              Return home
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
