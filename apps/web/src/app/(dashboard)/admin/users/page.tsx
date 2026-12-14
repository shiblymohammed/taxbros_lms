'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  IdCard,
  KeyRound,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { CredentialsDialog } from '@/components/features/admin/credentials-dialog';
import { PermissionsDialog } from '@/components/features/admin/permissions-dialog';
import { UserFormDialog } from '@/components/features/admin/user-form-dialog';
import { useToast } from '@/hooks/use-toast';
import {
  displayName,
  usersApi,
  type AdminUser,
  type StaffCategory,
  type UserFilters,
  type UserStatus,
} from '@/lib/admin-api';
import { classesApi, type Class } from '@/lib/api';
import { getStoredUser, type UserRole } from '@/lib/auth';
import { getApiErrorMessage } from '@/lib/lab-validation';
import { InlineWave } from '@/components/ui/wave-loader';
import {
  DeleteUserDialog,
  type DeletableUser,
} from '@/components/features/admin/delete-user-dialog';

const PAGE_SIZE = 20;

const ROLE_LABEL: Record<UserRole, string> = {
  SUPER_ADMIN: 'Super admin',
  ADMINISTRATOR: 'Administrator',
  MANAGER: 'Manager',
  STAFF: 'Staff',
  STUDENT: 'Student',
};

const ROLE_BADGE_STYLE: Record<UserRole, string> = {
  SUPER_ADMIN: 'border border-teal-200 bg-teal-50 text-teal-800',
  ADMINISTRATOR: 'border border-indigo-200 bg-indigo-50 text-indigo-800',
  MANAGER: 'border border-violet-200 bg-violet-50 text-violet-800',
  STAFF: 'border border-sky-200 bg-sky-50 text-sky-800',
  STUDENT: 'border border-slate-200 bg-slate-100 text-slate-700',
};

const AVATAR_STYLE: Record<UserRole, string> = {
  SUPER_ADMIN: 'bg-[#0f4c5c] text-white',
  ADMINISTRATOR: 'bg-indigo-100 text-indigo-800',
  MANAGER: 'bg-violet-100 text-violet-800',
  STAFF: 'bg-sky-100 text-sky-800',
  STUDENT: 'bg-teal-50 text-[#0f4c5c] ring-1 ring-inset ring-teal-200/80',
};

const STATUS_STYLE: Record<UserStatus, string> = {
  ACTIVE: 'border border-emerald-200 bg-emerald-50 text-emerald-700',
  INACTIVE: 'border border-slate-200 bg-slate-100 text-slate-600',
  PENDING: 'border border-amber-200 bg-amber-50 text-amber-800',
};

const STATUS_DOT: Record<UserStatus, string> = {
  ACTIVE: 'bg-emerald-500',
  INACTIVE: 'bg-slate-400',
  PENDING: 'bg-amber-500',
};

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

type Confirm = { kind: 'deactivate' | 'reset'; user: AdminUser } | null;

/** Role-specific search filters (R1.11 students, R1.12 staff). */
const EMPTY_EXTRA = {
  admissionId: '',
  classId: '',
  admissionDateFrom: '',
  admissionDateTo: '',
  staffId: '',
  department: '',
  designation: '',
  category: '' as '' | StaffCategory,
};
type ExtraFilters = typeof EMPTY_EXTRA;

function extraFiltersFor(role: 'ALL' | UserRole, f: ExtraFilters): Partial<UserFilters> {
  if (role === 'STUDENT') {
    return {
      admissionId: f.admissionId,
      classId: f.classId,
      admissionDateFrom: f.admissionDateFrom,
      admissionDateTo: f.admissionDateTo,
    };
  }
  if (role === 'STAFF') {
    return {
      staffId: f.staffId,
      department: f.department,
      designation: f.designation,
      category: f.category || undefined,
    };
  }
  return {};
}

/** User management (R1, R3, R36.4). */
export default function UsersPage() {
  const { toast } = useToast();
  const me = typeof window !== 'undefined' ? getStoredUser() : null;
  // Staff see only the account types their permissions cover (MANAGE_STUDENTS / MANAGE_STAFF)
  const isStaffUser = me?.role === 'STAFF';
  const manageable: Array<'STUDENT' | 'STAFF'> = isStaffUser
    ? [
        ...(me?.permissions?.includes('MANAGE_STUDENTS') ? (['STUDENT'] as const) : []),
        ...(me?.permissions?.includes('MANAGE_STAFF') ? (['STAFF'] as const) : []),
      ]
    : ['STUDENT', 'STAFF'];

  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [role, setRole] = useState<'ALL' | UserRole>(() =>
    isStaffUser && manageable.length === 1 ? manageable[0] : 'ALL'
  );
  const [status, setStatus] = useState<'ALL' | UserStatus>('ALL');
  const [page, setPage] = useState(1);
  const [extra, setExtra] = useState<ExtraFilters>(EMPTY_EXTRA);
  const [appliedExtra, setAppliedExtra] = useState<ExtraFilters>(EMPTY_EXTRA);
  const [classes, setClasses] = useState<Class[]>([]);

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminUser | null>(null);
  const [credentials, setCredentials] = useState<{
    email: string;
    password: string;
    title: string;
  } | null>(null);
  const [permissionsFor, setPermissionsFor] = useState<{
    staffProfileId: string;
    name: string;
  } | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [toDelete, setToDelete] = useState<DeletableUser | null>(null);

  // Debounce the search box and the text filters
  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search.trim());
      setAppliedExtra(extra);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search, extra]);

  // Class list for the student class filter
  useEffect(() => {
    if (role !== 'STUDENT' || classes.length > 0) return;
    classesApi
      .getAll()
      .then(setClasses)
      .catch(() => setClasses([]));
  }, [role, classes.length]);

  const setExtraField = <K extends keyof ExtraFilters>(key: K, value: ExtraFilters[K]) =>
    setExtra((prev) => ({ ...prev, [key]: value }));
  const hasExtra = Object.values(extraFiltersFor(role, extra)).some((v) => v);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await usersApi.list({
        search: query || undefined,
        role: role === 'ALL' ? undefined : role,
        status: status === 'ALL' ? undefined : status,
        ...extraFiltersFor(role, appliedExtra),
        page,
        limit: PAGE_SIZE,
      });
      setUsers(result.data);
      setTotal(result.meta.total);
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Could not load users',
        description: getApiErrorMessage(err),
      });
    } finally {
      setLoading(false);
    }
  }, [query, role, status, appliedExtra, page, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const replaceUser = (updated: AdminUser) =>
    setUsers((prev) => prev.map((u) => (u.id === updated.id ? { ...u, ...updated } : u)));

  const activate = async (user: AdminUser) => {
    setBusyId(user.id);
    try {
      replaceUser(await usersApi.activate(user.id));
      toast({ title: 'Account activated', description: `${displayName(user)} can sign in.` });
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Not activated',
        description: getApiErrorMessage(err),
      });
    } finally {
      setBusyId(null);
    }
  };

  const runConfirmed = async () => {
    if (!confirm) return;
    const { kind, user } = confirm;
    setConfirm(null);
    setBusyId(user.id);
    try {
      if (kind === 'deactivate') {
        replaceUser(await usersApi.deactivate(user.id));
        toast({
          title: 'Account deactivated',
          description: `${displayName(user)} has been signed out and can no longer sign in.`,
        });
      } else {
        const result = await usersApi.resetPassword(user.id);
        setUsers((prev) =>
          prev.map((u) => (u.id === user.id ? { ...u, mustChangePassword: true } : u))
        );
        setCredentials({
          email: result.email,
          password: result.temporaryPassword,
          title: 'Password reset',
        });
      }
    } catch (err) {
      toast({
        variant: 'destructive',
        title: kind === 'deactivate' ? 'Not deactivated' : 'Password not reset',
        description: getApiErrorMessage(err),
      });
    } finally {
      setBusyId(null);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="container mx-auto max-w-7xl px-4 py-6 sm:py-8">
      <Card>
        <CardHeader className="gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle role="heading" aria-level={1} className="text-xl font-bold sm:text-2xl">
              Users
            </CardTitle>
            <CardDescription>Create accounts, manage access and staff permissions.</CardDescription>
          </div>
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
            className="gap-2"
          >
            <Plus className="h-4 w-4" /> Add user
          </Button>
        </CardHeader>
        <CardContent>
          <div className="mb-4 grid gap-3 md:grid-cols-[minmax(0,1fr)_12rem_12rem]">
            <label className="relative block">
              <span className="sr-only">Search by name or email</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name or email"
                className="pl-9"
              />
            </label>
            <Select
              value={role}
              onValueChange={(v) => {
                setRole(v as typeof role);
                setExtra(EMPTY_EXTRA);
                setAppliedExtra(EMPTY_EXTRA);
                setPage(1);
              }}
            >
              <SelectTrigger aria-label="Filter by role">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(!isStaffUser || manageable.length > 1) && (
                  <SelectItem value="ALL">All roles</SelectItem>
                )}
                {manageable.includes('STUDENT') && (
                  <SelectItem value="STUDENT">Students</SelectItem>
                )}
                {manageable.includes('STAFF') && <SelectItem value="STAFF">Staff</SelectItem>}
                {!isStaffUser && <SelectItem value="MANAGER">Managers</SelectItem>}
                {!isStaffUser && <SelectItem value="ADMINISTRATOR">Administrators</SelectItem>}
                {!isStaffUser && <SelectItem value="SUPER_ADMIN">Super admins</SelectItem>}
              </SelectContent>
            </Select>
            <Select
              value={status}
              onValueChange={(v) => {
                setStatus(v as typeof status);
                setPage(1);
              }}
            >
              <SelectTrigger aria-label="Filter by status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Any status</SelectItem>
                <SelectItem value="ACTIVE">Active</SelectItem>
                <SelectItem value="PENDING">Pending</SelectItem>
                <SelectItem value="INACTIVE">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {role === 'STUDENT' && (
            <div className="mb-4 grid gap-3 rounded-lg border bg-gray-50 p-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="text-sm">
                <span className="mb-1 block font-medium text-gray-700">Admission ID</span>
                <Input
                  value={extra.admissionId}
                  onChange={(e) => setExtraField('admissionId', e.target.value)}
                  placeholder="e.g. TB-2026"
                />
              </label>
              <label className="text-sm">
                <span className="mb-1 block font-medium text-gray-700">Class</span>
                <Select
                  value={extra.classId || 'ALL'}
                  onValueChange={(v) => setExtraField('classId', v === 'ALL' ? '' : v)}
                >
                  <SelectTrigger aria-label="Filter by class">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Any class</SelectItem>
                    {classes.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
              <label className="text-sm">
                <span className="mb-1 block font-medium text-gray-700">Admitted from</span>
                <Input
                  type="date"
                  value={extra.admissionDateFrom}
                  onChange={(e) => setExtraField('admissionDateFrom', e.target.value)}
                />
              </label>
              <label className="text-sm">
                <span className="mb-1 block font-medium text-gray-700">Admitted to</span>
                <Input
                  type="date"
                  value={extra.admissionDateTo}
                  min={extra.admissionDateFrom || undefined}
                  onChange={(e) => setExtraField('admissionDateTo', e.target.value)}
                />
              </label>
            </div>
          )}

          {role === 'STAFF' && (
            <div className="mb-4 grid gap-3 rounded-lg border bg-gray-50 p-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="text-sm">
                <span className="mb-1 block font-medium text-gray-700">Staff ID</span>
                <Input
                  value={extra.staffId}
                  onChange={(e) => setExtraField('staffId', e.target.value)}
                  placeholder="e.g. ST-01"
                />
              </label>
              <label className="text-sm">
                <span className="mb-1 block font-medium text-gray-700">Department</span>
                <Input
                  value={extra.department}
                  onChange={(e) => setExtraField('department', e.target.value)}
                />
              </label>
              <label className="text-sm">
                <span className="mb-1 block font-medium text-gray-700">Designation</span>
                <Input
                  value={extra.designation}
                  onChange={(e) => setExtraField('designation', e.target.value)}
                />
              </label>
              <label className="text-sm">
                <span className="mb-1 block font-medium text-gray-700">Category</span>
                <Select
                  value={extra.category || 'ALL'}
                  onValueChange={(v) =>
                    setExtraField('category', v === 'ALL' ? '' : (v as StaffCategory))
                  }
                >
                  <SelectTrigger aria-label="Filter by category">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Any category</SelectItem>
                    <SelectItem value="TEACHING">Teaching</SelectItem>
                    <SelectItem value="NON_TEACHING">Non-teaching</SelectItem>
                  </SelectContent>
                </Select>
              </label>
            </div>
          )}

          {hasExtra && (
            <div className="-mt-2 mb-4">
              <Button
                variant="ghost"
                size="sm"
                className="gap-1.5"
                onClick={() => setExtra(EMPTY_EXTRA)}
              >
                <X className="h-4 w-4" /> Clear {role === 'STUDENT' ? 'student' : 'staff'} filters
              </Button>
            </div>
          )}

          {loading && users.length === 0 ? (
            <div className="space-y-3" aria-busy="true">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="h-16 animate-pulse rounded-xl bg-slate-100" />
              ))}
            </div>
          ) : users.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 py-14 text-center text-sm text-slate-500">
              No users match these filters.
            </div>
          ) : (
            <>
              {/* Desktop Structured Data Table */}
              <div
                className={`hidden overflow-x-auto rounded-xl border border-slate-200/90 bg-white md:block ${
                  loading ? 'tb-refreshing' : ''
                }`}
                aria-busy={loading}
              >
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="px-4 py-3">User</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">ID &amp; Details</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users.map((user) => {
                      const name = displayName(user);
                      const profileId =
                        user.studentProfile?.admissionId ?? user.staffProfile?.staffId;
                      const isSelf = me?.id === user.id;
                      const isSuper = user.role === 'SUPER_ADMIN';
                      const busy = busyId === user.id;
                      const canEdit = !isSuper && !(isStaffUser && isSelf);
                      const canResetOrToggle = !isSelf && !isSuper;
                      const canDelete =
                        !isSelf &&
                        (user.role === 'STUDENT' || user.role === 'STAFF') &&
                        manageable.includes(user.role);

                      return (
                        <tr
                          key={user.id}
                          className="transition-colors hover:bg-slate-50/75"
                        >
                          {/* User Avatar + Name + Email */}
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-3">
                              <div
                                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${AVATAR_STYLE[user.role]}`}
                                aria-hidden="true"
                              >
                                {initialsFor(name)}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="truncate font-semibold text-slate-900">
                                    {name}
                                  </span>
                                  {isSelf && (
                                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                                      you
                                    </span>
                                  )}
                                  {user.mustChangePassword && (
                                    <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700 ring-1 ring-inset ring-amber-200">
                                      Temp password
                                    </span>
                                  )}
                                </div>
                                <p className="truncate text-xs text-slate-500">{user.email}</p>
                              </div>
                            </div>
                          </td>

                          {/* Role Badge */}
                          <td className="whitespace-nowrap px-4 py-3.5">
                            <span
                              className={`inline-flex items-center rounded-md px-2.5 py-0.5 text-xs font-medium ${ROLE_BADGE_STYLE[user.role]}`}
                            >
                              {ROLE_LABEL[user.role]}
                            </span>
                          </td>

                          {/* ID & Department/Designation */}
                          <td className="px-4 py-3.5">
                            {profileId ? (
                              <div className="min-w-0">
                                <span className="font-mono text-xs font-semibold text-slate-700">
                                  {profileId}
                                </span>
                                {user.staffProfile && (
                                  <p className="mt-0.5 truncate text-xs text-slate-500">
                                    {user.staffProfile.designation}, {user.staffProfile.department}
                                  </p>
                                )}
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400">—</span>
                            )}
                          </td>

                          {/* Status Pill */}
                          <td className="whitespace-nowrap px-4 py-3.5">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLE[user.status]}`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT[user.status]}`}
                                aria-hidden="true"
                              />
                              {user.status.charAt(0) + user.status.slice(1).toLowerCase()}
                            </span>
                          </td>

                          {/* Aligned Right-Hand Actions */}
                          <td className="whitespace-nowrap px-4 py-3.5">
                            <div className="flex items-center justify-end gap-1.5">
                              {busy && <InlineWave className="mr-1 text-slate-400" />}

                              {/* Slot 1: Edit (fixed width for vertical alignment) */}
                              {canEdit ? (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="h-8 w-[74px] justify-center gap-1.5 border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                                  disabled={busy}
                                  onClick={() => {
                                    setEditing(user);
                                    setFormOpen(true);
                                  }}
                                >
                                  <Pencil className="h-3.5 w-3.5" /> Edit
                                </Button>
                              ) : (
                                <span className="inline-block w-[74px]" aria-hidden="true" />
                              )}

                              {/* Slot 2: Profile (Student) OR Permissions (Staff/Manager) — fixed width */}
                              {user.studentProfile ? (
                                <Button
                                  asChild
                                  variant="outline"
                                  size="sm"
                                  className="h-8 w-[108px] justify-center gap-1.5 border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                                >
                                  <Link href={`/admin/students/${user.studentProfile.id}`}>
                                    <IdCard className="h-3.5 w-3.5" /> Profile
                                  </Link>
                                </Button>
                              ) : user.staffProfile && !isStaffUser ? (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="h-8 w-[108px] justify-center gap-1.5 border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                                  disabled={busy}
                                  onClick={() =>
                                    setPermissionsFor({
                                      staffProfileId: user.staffProfile!.id,
                                      name,
                                    })
                                  }
                                >
                                  <ShieldCheck className="h-3.5 w-3.5" /> Permissions
                                </Button>
                              ) : (
                                <span className="inline-block w-[108px]" aria-hidden="true" />
                              )}

                              <span
                                className="mx-1 h-5 w-px bg-slate-200"
                                aria-hidden="true"
                              />

                              {/* Slot 3: Reset Password icon button */}
                              {canResetOrToggle ? (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                                  disabled={busy}
                                  title="Reset password"
                                  aria-label={`Reset password for ${name}`}
                                  onClick={() => setConfirm({ kind: 'reset', user })}
                                >
                                  <KeyRound className="h-4 w-4" />
                                </Button>
                              ) : (
                                <span className="inline-block h-8 w-8" aria-hidden="true" />
                              )}

                              {/* Slot 4: Deactivate / Activate icon button */}
                              {canResetOrToggle ? (
                                user.status === 'ACTIVE' ? (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 text-amber-700 hover:bg-amber-50 hover:text-amber-800"
                                    disabled={busy}
                                    title="Deactivate account"
                                    aria-label={`Deactivate ${name}`}
                                    onClick={() => setConfirm({ kind: 'deactivate', user })}
                                  >
                                    <UserX className="h-4 w-4" />
                                  </Button>
                                ) : (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"
                                    disabled={busy}
                                    title="Activate account"
                                    aria-label={`Activate ${name}`}
                                    onClick={() => activate(user)}
                                  >
                                    <UserCheck className="h-4 w-4" />
                                  </Button>
                                )
                              ) : (
                                <span className="inline-block h-8 w-8" aria-hidden="true" />
                              )}

                              {/* Slot 5: Permanent Delete icon button (fixed spacer when not deletable) */}
                              {canDelete ? (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-red-600 hover:bg-red-50 hover:text-red-700"
                                  disabled={busy}
                                  title="Delete user permanently"
                                  aria-label={`Delete ${name}`}
                                  onClick={() =>
                                    setToDelete({
                                      id: user.id,
                                      name,
                                      role: user.role as DeletableUser['role'],
                                    })
                                  }
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              ) : (
                                <span className="inline-block h-8 w-8" aria-hidden="true" />
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Stacked Cards */}
              <ul
                className={`divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white md:hidden ${
                  loading ? 'tb-refreshing' : ''
                }`}
                aria-busy={loading}
              >
                {users.map((user) => {
                  const name = displayName(user);
                  const profileId = user.studentProfile?.admissionId ?? user.staffProfile?.staffId;
                  const isSelf = me?.id === user.id;
                  const isSuper = user.role === 'SUPER_ADMIN';
                  const busy = busyId === user.id;
                  return (
                    <li key={user.id} className="space-y-3 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${AVATAR_STYLE[user.role]}`}
                            aria-hidden="true"
                          >
                            {initialsFor(name)}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-slate-900">
                              {name} {isSelf && <span className="text-xs text-slate-400">(you)</span>}
                            </p>
                            <p className="truncate text-xs text-slate-500">{user.email}</p>
                            {profileId && (
                              <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500">
                                {profileId}
                                {user.staffProfile &&
                                  ` · ${user.staffProfile.designation}, ${user.staffProfile.department}`}
                              </p>
                            )}
                          </div>
                        </div>
                        <span
                          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_STYLE[user.status]}`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT[user.status]}`}
                            aria-hidden="true"
                          />
                          {user.status.charAt(0) + user.status.slice(1).toLowerCase()}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${ROLE_BADGE_STYLE[user.role]}`}
                        >
                          {ROLE_LABEL[user.role]}
                        </span>
                        {user.mustChangePassword && (
                          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 ring-1 ring-inset ring-amber-200">
                            Temp password
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-2 pt-1">
                        {busy && <InlineWave className="self-center text-slate-400" />}
                        {!isSuper && !(isStaffUser && isSelf) && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 gap-1.5 text-xs"
                            disabled={busy}
                            onClick={() => {
                              setEditing(user);
                              setFormOpen(true);
                            }}
                          >
                            <Pencil className="h-3.5 w-3.5" /> Edit
                          </Button>
                        )}
                        {user.studentProfile && (
                          <Button asChild variant="outline" size="sm" className="h-8 gap-1.5 text-xs">
                            <Link href={`/admin/students/${user.studentProfile.id}`}>
                              <IdCard className="h-3.5 w-3.5" /> Profile
                            </Link>
                          </Button>
                        )}
                        {user.staffProfile && !isStaffUser && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 gap-1.5 text-xs"
                            disabled={busy}
                            onClick={() =>
                              setPermissionsFor({
                                staffProfileId: user.staffProfile!.id,
                                name,
                              })
                            }
                          >
                            <ShieldCheck className="h-3.5 w-3.5" /> Permissions
                          </Button>
                        )}
                        {!isSelf && !isSuper && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 gap-1.5 text-xs"
                            disabled={busy}
                            onClick={() => setConfirm({ kind: 'reset', user })}
                          >
                            <KeyRound className="h-3.5 w-3.5" /> Reset password
                          </Button>
                        )}
                        {!isSelf &&
                          !isSuper &&
                          (user.status === 'ACTIVE' ? (
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8 gap-1.5 text-xs text-amber-700"
                              disabled={busy}
                              onClick={() => setConfirm({ kind: 'deactivate', user })}
                            >
                              <UserX className="h-3.5 w-3.5" /> Deactivate
                            </Button>
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8 gap-1.5 text-xs text-emerald-700"
                              disabled={busy}
                              onClick={() => activate(user)}
                            >
                              <UserCheck className="h-3.5 w-3.5" /> Activate
                            </Button>
                          ))}
                        {!isSelf &&
                          (user.role === 'STUDENT' || user.role === 'STAFF') &&
                          manageable.includes(user.role) && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 gap-1.5 text-xs text-red-700 hover:bg-red-50"
                              disabled={busy}
                              onClick={() =>
                                setToDelete({
                                  id: user.id,
                                  name,
                                  role: user.role as DeletableUser['role'],
                                })
                              }
                            >
                              <Trash2 className="h-3.5 w-3.5" /> Delete
                            </Button>
                          )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-gray-600">
            <span>
              {total} user{total === 1 ? '' : 's'}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </Button>
              <span>
                Page {page} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages || loading}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <UserFormDialog
        open={formOpen}
        user={editing}
        canCreateAdmins={me?.role === 'SUPER_ADMIN' || me?.role === 'ADMINISTRATOR'}
        allowedRoles={manageable}
        onClose={() => setFormOpen(false)}
        onSaved={(saved, temporaryPassword) => {
          setFormOpen(false);
          if (editing) {
            replaceUser(saved);
            toast({ title: 'User updated' });
          } else {
            load();
            if (temporaryPassword) {
              setCredentials({
                email: saved.email,
                password: temporaryPassword,
                title: 'Account created',
              });
            }
          }
        }}
      />

      <CredentialsDialog credentials={credentials} onClose={() => setCredentials(null)} />
      <DeleteUserDialog
        user={toDelete}
        onClose={() => setToDelete(null)}
        onDeleted={(deleted) => {
          setToDelete(null);
          // Remove it from the list in place (no reload, no scroll jump)
          setUsers((prev) => prev.filter((u) => u.id !== deleted.id));
          setTotal((t) => Math.max(0, t - 1));
        }}
      />
      <PermissionsDialog staff={permissionsFor} onClose={() => setPermissionsFor(null)} />

      <Dialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {confirm?.kind === 'deactivate' ? 'Deactivate account?' : 'Reset password?'}
            </DialogTitle>
            <DialogDescription>
              {confirm &&
                (confirm.kind === 'deactivate'
                  ? `${displayName(confirm.user)} will be signed out everywhere and can't sign in until reactivated. Their records are kept.`
                  : `${displayName(confirm.user)} will be signed out everywhere and given a temporary password to change at next sign-in.`)}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setConfirm(null)}>
              Cancel
            </Button>
            <Button
              variant={confirm?.kind === 'deactivate' ? 'destructive' : 'default'}
              onClick={runConfirmed}
            >
              {confirm?.kind === 'deactivate' ? 'Deactivate' : 'Reset password'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
