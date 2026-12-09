'use client';

import { useState, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { Loader2, Check, ChevronLeft, ImageIcon, Upload, Home, Building2, Plus, Shield } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { TopUserMenu } from '@/components/shared/top-user-menu';
import { QuorumLogo } from '@/components/shared/quorum-logo';
import { useAuthStore } from '@/store/auth-store';
import { addDocument, setDocument, queryDocuments } from '@/lib/firebase/firestore';
import { COLLECTIONS, CATEGORIES, COUNTRIES } from '@/lib/constants';
import { WORKERS } from '@/lib/workers';
import { toast } from 'sonner';
import { Organization } from '@/types/organization';
import { where } from 'firebase/firestore';
import { createUserDocument, getUserDocument } from '@/lib/firebase/auth';

interface FormData {
  name: string;
  description: string;
  category: string;
  country: string;
  logoURL: string;
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

const STEPS = [
  { num: 1, label: 'Identity' },
  { num: 2, label: 'Location' },
  { num: 3, label: 'Logo' },
];

export default function CreateOrgPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, profile, isLoading: authLoading, setProfile } = useAuthStore();
  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [form, setForm] = useState<FormData>({
    name: '',
    description: '',
    category: '',
    country: '',
    logoURL: '',
  });
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [logoUploading, setLogoUploading] = useState(false);

  function updateField(field: keyof FormData, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function canProceed(): boolean {
    switch (step) {
      case 1:
        return form.name.trim().length >= 2 && form.description.trim().length >= 10;
      case 2:
        return !!form.category && !!form.country;
      default:
        return true;
    }
  }

  async function handleSubmit() {
    if (!user) {
      toast.error('You must be logged in to create an organization.');
      return;
    }
    const trimmedName = form.name.trim();
    const trimmedDescription = form.description.trim();
    if (trimmedName.length < 2 || trimmedDescription.length < 10) {
      toast.error('Please enter a valid organization name and mission description.');
      return;
    }
    setIsSubmitting(true);
    try {
      const slug = slugify(trimmedName);
      if (!slug) {
        toast.error('Invalid organization name.');
        return;
      }

      const existing = await queryDocuments<Organization>(
        COLLECTIONS.ORGANIZATIONS,
        where('slug', '==', slug)
      );
      if (existing.length > 0) {
        toast.error('An organization with this name already exists. Please use a different name.');
        return;
      }

      const existingUserDoc = await getUserDocument(user.uid);
      if (!existingUserDoc) {
        await createUserDocument(user.uid, {
          email: user.email!,
          displayName: user.displayName || 'Admin',
          photoURL: user.photoURL,
        });
      }

      await addDocument(COLLECTIONS.ORGANIZATIONS, {
        name: trimmedName,
        slug,
        description: trimmedDescription,
        logoURL: form.logoURL || null,
        coverURL: null,
        brandColor: '#FF0000',
        subscriptionPlan: 'starter',
        adminIds: [user.uid],
        memberIds: [],
        status: 'active',
        country: form.country,
        category: form.category,
      });

      await setDocument(`${COLLECTIONS.USERS}/${user.uid}`, {
        type: 'org_admin',
      });
      if (profile) {
        setProfile({ ...profile, type: 'org_admin' });
      }
      queryClient.invalidateQueries({ queryKey: ['organizations'] });

      toast.success('Organization created!');
      router.push(`/org/${slug}/dashboard`);
    } catch (error) {
      toast.error('Failed to create organization. Please try again.');
      console.error(error);
    } finally {
      setIsSubmitting(false);
    }
  }

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="size-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CardTitle>Sign in required</CardTitle>
            <CardDescription>You need to be logged in to create an organization.</CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center">
            <Button onClick={() => router.push('/auth/login')}>Sign in</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-20 md:pb-0">
      <header className="sticky top-0 z-40 border-b border-border/80 bg-background/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between gap-4 px-4 sm:px-6 md:h-16">
          <div className="flex items-center gap-3">
            <Link href="/" className="inline-flex items-center">
              <QuorumLogo size="sm" />
            </Link>
            <Link
              href="/org"
              className="hidden items-center gap-1 border-l border-border/80 pl-3 text-sm text-muted-foreground transition-colors hover:text-foreground sm:inline-flex"
            >
              <ChevronLeft className="size-4" />
              Organizations
            </Link>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <TopUserMenu showNameOnDesktop />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-xl px-4 py-6 md:py-12">
        <div className="mb-8">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-primary">
            New organization
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">
            Launch your portal
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Set up your white-labeled organization workspace in three quick steps.
          </p>
        </div>

        {/* Crisp step ledger */}
        <div className="mb-6 grid grid-cols-3 overflow-hidden rounded-xl border border-border/80 bg-card text-xs">
          {STEPS.map((s) => (
            <div
              key={s.num}
              className={`flex items-center gap-2 border-r border-border/70 px-4 py-3 last:border-r-0 ${
                s.num === step ? 'bg-muted/60 font-semibold text-foreground' : 'text-muted-foreground'
              }`}
            >
              <span
                className={`flex size-5 shrink-0 items-center justify-center rounded-md font-mono text-[11px] ${
                  s.num < step
                    ? 'bg-primary text-primary-foreground'
                    : s.num === step
                      ? 'border border-primary text-primary'
                      : 'border border-border'
                }`}
              >
                {s.num < step ? <Check className="size-3" /> : s.num}
              </span>
              <span className="truncate">{s.label}</span>
            </div>
          ))}
        </div>

        <Card>
          <CardHeader className="border-b border-border/70">
            <CardTitle>
              {step === 1 && 'Basic information'}
              {step === 2 && 'Category & location'}
              {step === 3 && 'Organization logo'}
            </CardTitle>
            <CardDescription>
              {step === 1 && 'Tell supporters who you are and what you stand for'}
              {step === 2 && 'Classify your organization and country of operation'}
              {step === 3 && 'Add an emblem or logo (optional — you can change this anytime)'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5 pt-5">
            {step === 1 && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="name">Organization name *</Label>
                  <Input
                    id="name"
                    placeholder="e.g. Kigali Community Library"
                    value={form.name}
                    onChange={(e) => updateField('name', e.target.value)}
                  />
                  {form.name && (
                    <p className="font-mono text-xs text-muted-foreground">
                      Portal URL: /org/{slugify(form.name) || '...'}
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="description">Mission &amp; description *</Label>
                  <Textarea
                    id="description"
                    placeholder="Briefly describe your organization's mission..."
                    rows={4}
                    value={form.description}
                    onChange={(e) => updateField('description', e.target.value)}
                  />
                </div>
              </>
            )}

            {step === 2 && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="category">Category *</Label>
                  <Select value={form.category} onValueChange={(v) => v && updateField('category', v)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a category" />
                    </SelectTrigger>
                    <SelectContent>
                      {CATEGORIES.map((cat) => (
                        <SelectItem key={cat.value} value={cat.value}>
                          {cat.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="country">Country *</Label>
                  <Select value={form.country} onValueChange={(v) => v && updateField('country', v)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a country" />
                    </SelectTrigger>
                    <SelectContent>
                      {COUNTRIES.map((c) => (
                        <SelectItem key={c.value} value={c.value}>
                          {c.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}

            {step === 3 && (
              <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-border/80 bg-muted/20 p-8 text-center">
                {form.logoURL ? (
                  <img
                    src={form.logoURL}
                    alt="Preview"
                    referrerPolicy="no-referrer"
                    className="size-20 rounded-xl border object-cover"
                  />
                ) : (
                  <div className="flex size-14 items-center justify-center rounded-xl border bg-background">
                    <ImageIcon className="size-6 text-muted-foreground" />
                  </div>
                )}
                <div>
                  <p className="text-sm font-medium">Upload organization logo</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">PNG, JPG, WebP or SVG. Max 5MB.</p>
                </div>
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/jpg,image/gif,image/webp,image/svg+xml"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file || !user) return;
                    if (file.size > 5 * 1024 * 1024) {
                      toast.error('Logo must be 5 MB or smaller.');
                      if (logoInputRef.current) logoInputRef.current.value = '';
                      return;
                    }
                    setLogoUploading(true);
                    try {
                      const formData = new FormData();
                      formData.append('file', file);
                      formData.append('folder', 'logos');
                      const token = await user.getIdToken();
                      const res = await fetch(`${WORKERS.uploads.url}/upload`, {
                        method: 'POST',
                        body: formData,
                        headers: { Authorization: `Bearer ${token}` },
                      });
                      if (!res.ok) throw new Error('Upload failed');
                      const data = await res.json();
                      updateField('logoURL', data.url);
                    } catch {
                      toast.error('Upload failed');
                    } finally {
                      setLogoUploading(false);
                      if (logoInputRef.current) logoInputRef.current.value = '';
                    }
                  }}
                />
                <Button
                  variant="outline"
                  size="sm"
                  disabled={logoUploading}
                  onClick={() => logoInputRef.current?.click()}
                >
                  {logoUploading ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
                  {logoUploading ? 'Uploading...' : 'Choose file'}
                </Button>
              </div>
            )}
          </CardContent>
          <div className="flex items-center justify-between border-t border-border/70 px-6 py-4">
            {step > 1 ? (
              <Button variant="outline" onClick={() => setStep(step - 1)}>
                <ChevronLeft className="size-4" />
                Back
              </Button>
            ) : (
              <div />
            )}
            {step < 3 ? (
              <Button onClick={() => setStep(step + 1)} disabled={!canProceed()}>
                Continue
              </Button>
            ) : (
              <Button onClick={handleSubmit} disabled={isSubmitting}>
                {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : null}
                Create organization
              </Button>
            )}
          </div>
        </Card>
      </div>

      {/* Bottom-stuck mobile navigation */}
      <nav
        className="fixed inset-x-0 bottom-0 z-50 border-t border-border/80 bg-background/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] md:hidden"
        aria-label="Create organization mobile navigation"
      >
        <div className={`grid h-15 ${profile?.isAdmin ? 'grid-cols-4' : 'grid-cols-3'}`}>
          <Link
            href="/"
            className="flex flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <Home className="size-4" />
            <span>Home</span>
          </Link>
          <Link
            href="/org"
            className="flex flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <Building2 className="size-4" />
            <span>Orgs</span>
          </Link>
          <Link
            href="/org/create"
            className="relative flex flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium text-primary before:absolute before:inset-x-4 before:top-0 before:h-0.5 before:bg-primary"
          >
            <Plus className="size-4" />
            <span>New</span>
          </Link>
          {profile?.isAdmin && (
            <Link
              href="/admin/organizations"
              className="flex flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <Shield className="size-4" />
              <span>Admin</span>
            </Link>
          )}
        </div>
      </nav>
    </div>
  );
}
