'use client';

import { useState, useMemo } from 'react';
import { useParams } from 'next/navigation';
import { Shield, UserPlus, Trash2, RefreshCw, Crown, Mail } from 'lucide-react';
import { PageHeader } from '@/components/shared/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { QueryErrorBanner } from '@/components/shared/query-error-banner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { useOrganizationBySlug } from '@/hooks/use-organization';
import { useOrgAdmins, useAddOrgAdmin, useUpdateOrgAdmin, useRemoveOrgAdmin } from '@/hooks/use-admins';
import { useAuthStore } from '@/store/auth-store';
import { useUser } from '@/hooks/use-user';
import { ADMIN_ROLES, AdminRole } from '@/types/admin';
import { WORKERS } from '@/lib/workers';
import { toast } from 'sonner';
import { queryDocuments } from '@/lib/firebase/firestore';
import { COLLECTIONS } from '@/lib/constants';
import { where } from 'firebase/firestore';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function AdminsPage() {
  const { slug } = useParams<{ slug: string }>();
  const { data: org } = useOrganizationBySlug(slug);
  const orgId = org?.id ?? '';
  const { user, profile } = useAuthStore();
  const { data: admins, isLoading, isError, refetch } = useOrgAdmins(orgId);
  const addAdmin = useAddOrgAdmin(orgId);
  const updateAdmin = useUpdateOrgAdmin(orgId);
  const removeAdmin = useRemoveOrgAdmin(orgId);

  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [selectedRole, setSelectedRole] = useState<AdminRole>('super-admin');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingAdmin, setPendingAdmin] = useState<{ email: string; displayName: string; role: AdminRole } | null>(null);
  const [adminToRemove, setAdminToRemove] = useState<{ id: string; uid: string; name: string; email?: string } | null>(null);

  const isAdmin = !!profile?.isAdmin || !!org?.adminIds.includes(user?.uid ?? '');

  const creatorUid = org?.adminIds?.[0];
  const { data: creatorProfile } = useUser(creatorUid);

  const creatorHasAdminDoc = useMemo(() => {
    if (!admins || !creatorUid) return false;
    return admins.some((a) => a.uid === creatorUid);
  }, [admins, creatorUid]);

  function openConfirmDialog() {
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedName = displayName.trim();
    if (!trimmedEmail || !trimmedName) {
      toast.error('Please fill in all fields');
      return;
    }
    if (!EMAIL_RE.test(trimmedEmail)) {
      toast.error('Please enter a valid email address');
      return;
    }
    const alreadyAdmin =
      creatorProfile?.email?.toLowerCase() === trimmedEmail ||
      (admins ?? []).some((a) => a.email.toLowerCase() === trimmedEmail);
    if (alreadyAdmin) {
      toast.error('This email is already an administrator or has a pending invitation.');
      return;
    }
    setPendingAdmin({ email: trimmedEmail, displayName: trimmedName, role: selectedRole });
    setConfirmOpen(true);
  }

  async function handleConfirmAddAdmin() {
    if (!pendingAdmin) return;
    setConfirmOpen(false);
    try {
      const users = await queryDocuments<{ id: string; uid: string }>(
        COLLECTIONS.USERS,
        where('email', '==', pendingAdmin.email)
      );
      const existingUser = users[0];
      const uid = existingUser?.uid || existingUser?.id || `pending_${Date.now()}`;

      await addAdmin.mutateAsync({
        uid,
        email: pendingAdmin.email,
        displayName: pendingAdmin.displayName,
        role: pendingAdmin.role,
        addedAt: new Date(),
        addedBy: user?.uid ?? '',
        orgName: org?.name,
        orgSlug: slug,
      });
      toast.success('Admin added');

      const roleName = ADMIN_ROLES.find((r) => r.value === pendingAdmin.role)?.label || pendingAdmin.role;
      const safeRole = escapeHtml(roleName);
      const safeOrgName = escapeHtml(org?.name || 'an organization');
      const safeName = escapeHtml(pendingAdmin.displayName);
      const dashboardHref = `${typeof window !== 'undefined' ? window.location.origin : ''}/org/${encodeURIComponent(slug)}/dashboard`;
      const footerHtml = org?.name
        ? `<p style="color:#999;font-size:12px;margin-top:24px;">You were added as a <strong>${safeRole}</strong> admin for <strong>${safeOrgName}</strong>.</p>`
        : '';
      const token = await user?.getIdToken();
      fetch(`${WORKERS.comm.url}/send`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          orgId: org?.id,
          to: pendingAdmin.email,
          subject: `You've been added as an admin for ${org?.name || 'an organization'}`,
          html: `
            <div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:20px;">
              <h2 style="color:#333;">Admin Invitation</h2>
              <p>Hi ${safeName},</p>
              <p>You have been added as a <strong>${safeRole}</strong> for <strong>${safeOrgName}</strong>.</p>
              <p>Log in to your Quorum account to access the admin dashboard.</p>
              <a href="${escapeHtml(dashboardHref)}"
                 style="display:inline-block;padding:10px 20px;background:#FF0000;color:#fff;text-decoration:none;border-radius:6px;margin-top:12px;">
                Go to Dashboard
              </a>
              ${footerHtml}
            </div>
          `,
        }),
      })
        .then((res) => {
          if (!res.ok) throw new Error('Request failed');
        })
        .catch(() => toast.warning('Admin added, but the invitation email could not be delivered'));

      setEmail('');
      setDisplayName('');
      setSelectedRole('super-admin');
      setPendingAdmin(null);
    } catch {
      toast.error('Failed to add admin');
    }
  }

  async function handleUpdateRole(adminId: string, newRole: AdminRole) {
    try {
      await updateAdmin.mutateAsync({ adminId, data: { role: newRole } });
      toast.success('Role updated');
    } catch {
      toast.error('Failed to update role');
    }
  }

  async function confirmRemoveAdmin() {
    if (!adminToRemove) return;
    try {
      await removeAdmin.mutateAsync({
        adminId: adminToRemove.id,
        uid: adminToRemove.uid,
        email: adminToRemove.email,
      });
      toast.success('Admin removed');
      setAdminToRemove(null);
    } catch {
      toast.error('Failed to remove admin');
    }
  }

  async function handleResendInvitation(adminEmail: string, adminName: string, adminRole: AdminRole) {
    const roleName = ADMIN_ROLES.find((r) => r.value === adminRole)?.label || adminRole;
    const safeRole = escapeHtml(roleName);
    const safeOrgName = escapeHtml(org?.name || 'an organization');
    const safeName = escapeHtml(adminName);
    const dashboardHref = `${typeof window !== 'undefined' ? window.location.origin : ''}/org/${encodeURIComponent(slug)}/dashboard`;
    const footerHtml = org?.name
      ? `<p style="color:#999;font-size:12px;margin-top:24px;">You were added as a <strong>${safeRole}</strong> admin for <strong>${safeOrgName}</strong>.</p>`
      : '';
    const token = await user?.getIdToken().catch(() => null);
    fetch(`${WORKERS.comm.url}/send`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        orgId: org?.id,
        to: adminEmail,
        subject: `Reminder: You've been added as an admin for ${org?.name || 'an organization'}`,
        html: `
          <div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:20px;">
            <h2 style="color:#333;">Admin Invitation Reminder</h2>
            <p>Hi ${safeName},</p>
            <p>This is a reminder that you have been added as a <strong>${safeRole}</strong> for <strong>${safeOrgName}</strong>.</p>
            <p>Log in to your Quorum account to access the admin dashboard.</p>
            <a href="${escapeHtml(dashboardHref)}"
               style="display:inline-block;padding:10px 20px;background:#FF0000;color:#fff;text-decoration:none;border-radius:6px;margin-top:12px;">
              Go to Dashboard
            </a>
            ${footerHtml}
          </div>
        `,
      }),
    })
      .then((res) => {
        if (!res.ok) throw new Error('Request failed');
        toast.success('Invitation resent');
      })
      .catch(() => toast.error('Failed to resend invitation'));
  }

  if (isLoading) {
    return (
      <div className="space-y-8">
        <PageHeader eyebrow="Access Control" title="Admin Roles" description="Manage organization administrators" />
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Access Control"
        title="Admin Roles"
        description="Manage organization administrators and delegated permissions"
      />

      {isError && (
        <QueryErrorBanner
          message="Unable to load organization administrators. Please retry."
          onRetry={() => refetch()}
        />
      )}

      {isAdmin && (
        <Card>
          <CardHeader>
            <CardTitle className="font-display text-lg">Add Administrator</CardTitle>
            <CardDescription>Invite a team member with scoped access to manage this organization</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@example.com"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="displayName">Full name</Label>
                <Input
                  id="displayName"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Jane Doe"
                />
              </div>
            </div>
            <div className="space-y-2 max-w-sm">
              <Label>Role</Label>
              <Select value={selectedRole} onValueChange={(v) => setSelectedRole(v as AdminRole)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ADMIN_ROLES.map((role) => (
                    <SelectItem key={role.value} value={role.value}>
                      {role.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button onClick={openConfirmDialog} disabled={addAdmin.isPending}>
              {addAdmin.isPending ? (
                <RefreshCw className="mr-2 size-4 animate-spin" />
              ) : (
                <UserPlus className="mr-2 size-4" />
              )}
              Add administrator
            </Button>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-lg">Current Administrators</CardTitle>
          <CardDescription>
            {(admins?.length ?? 0) + (creatorHasAdminDoc || !creatorUid ? 0 : 1)} administrator(s) configured
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!creatorUid && (!admins || admins.length === 0) ? (
            <EmptyState
              icon={Shield}
              title="No administrators configured"
              description="Add administrators to help manage your organization."
            />
          ) : (
            <div className="divide-y divide-border/70 rounded-lg border border-border/80">
              {creatorUid && (
                <div className="flex flex-wrap items-center justify-between gap-3 bg-muted/20 p-4">
                  <div className="flex items-center gap-3">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-amber-500/10">
                      <Crown className="size-4 text-amber-600" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">{creatorProfile?.displayName || 'Organization Creator'}</p>
                      <p className="text-xs text-muted-foreground">{creatorProfile?.email || creatorUid}</p>
                    </div>
                  </div>
                  <Badge variant="secondary" className="capitalize gap-1">
                    <Crown className="size-3" />
                    Creator
                  </Badge>
                </div>
              )}

              {admins && admins.length > 0 &&
                admins
                  .filter((admin) => admin.uid !== creatorUid)
                  .map((admin) => (
                    <div
                      key={admin.id}
                      className="flex flex-wrap items-center justify-between gap-3 p-4 transition-colors hover:bg-muted/30"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary/10">
                          <Shield className="size-4 text-primary" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-medium truncate">{admin.displayName}</p>
                            {admin.uid.startsWith('pending_') && (
                              <Badge variant="outline" className="text-xs text-amber-600 border-amber-300">
                                Pending
                              </Badge>
                            )}
                          </div>
                          <p className="truncate text-xs text-muted-foreground">{admin.email}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {isAdmin && admin.uid !== user?.uid ? (
                          <>
                            {admin.uid.startsWith('pending_') && (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleResendInvitation(admin.email, admin.displayName, admin.role)}
                                title="Resend invitation"
                                aria-label={`Resend invitation to ${admin.displayName}`}
                                className="hover:text-primary"
                              >
                                <Mail className="size-4" />
                              </Button>
                            )}
                            <Select
                              value={admin.role}
                              onValueChange={(v) => handleUpdateRole(admin.id, v as AdminRole)}
                            >
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {ADMIN_ROLES.map((role) => (
                                  <SelectItem key={role.value} value={role.value}>
                                    {role.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() =>
                                setAdminToRemove({
                                  id: admin.id,
                                  uid: admin.uid,
                                  name: admin.displayName,
                                  email: admin.email,
                                })
                              }
                              aria-label={`Remove ${admin.displayName}`}
                              title="Remove administrator"
                              className="hover:text-destructive"
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          </>
                        ) : (
                          <Badge variant="secondary" className="capitalize">
                            {ADMIN_ROLES.find((r) => r.value === admin.role)?.label || admin.role}
                          </Badge>
                        )}
                      </div>
                    </div>
                  ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-lg">Role Permissions</CardTitle>
          <CardDescription>Access boundaries across administrator roles</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid divide-y sm:grid-cols-3 sm:divide-x sm:divide-y-0 rounded-lg border border-border/80">
            {ADMIN_ROLES.map((role) => (
              <div key={role.value} className="p-4">
                <div className="mb-1.5 flex items-center gap-2">
                  <Shield className="size-4 text-primary" />
                  <h3 className="text-sm font-semibold">{role.label}</h3>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">{role.description}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Dialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        onExitComplete={() => {
          if (!confirmOpen && !addAdmin.isPending) {
            setPendingAdmin(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Admin Invitation</DialogTitle>
            <DialogDescription>
              You are about to add the following person as an administrator. They will receive an invitation email.
            </DialogDescription>
          </DialogHeader>
          {pendingAdmin && (
            <div className="rounded-lg border p-4 space-y-2 text-sm">
              <p><span className="font-medium">Name:</span> {pendingAdmin.displayName}</p>
              <p><span className="font-medium">Email:</span> {pendingAdmin.email}</p>
              <p><span className="font-medium">Role:</span> {ADMIN_ROLES.find((r) => r.value === pendingAdmin.role)?.label || pendingAdmin.role}</p>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>Cancel</Button>
            <Button onClick={handleConfirmAddAdmin} disabled={addAdmin.isPending}>
              {addAdmin.isPending ? (
                <RefreshCw className="mr-2 size-4 animate-spin" />
              ) : (
                <UserPlus className="mr-2 size-4" />
              )}
              Send Invitation
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!adminToRemove}
        onOpenChange={(open) => { if (!open) setAdminToRemove(null); }}
        title="Remove administrator"
        description={`Remove ${adminToRemove?.name ?? 'this person'} as an administrator? They will immediately lose dashboard access.`}
        confirmLabel="Remove admin"
        variant="destructive"
        isPending={removeAdmin.isPending}
        onConfirm={confirmRemoveAdmin}
      />
    </div>
  );
}
