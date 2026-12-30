'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  UserCog,
  Plus,
  Search,
  Edit2,
  Trash2,
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  X,
  Eye,
  EyeOff,
  Loader2,
  Users,
  Lock,
  Power,
  MessageCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/utils';
import { ALL_ROLES, ROLE_META } from '../../lib/rbac';
import { useAdminAuthStore } from '../../store/adminAuthStore';
import { AdminPageBanner } from '../../components/layout/AdminPageBanner';
import { BulkWhatsAppModal } from '../../components/customers/BulkWhatsAppModal';
import { User, UserRole } from '../../types';

export default function UsersAndRolesPage() {
  const { user: currentUser } = useAdminAuthStore();
  const isStrictAdmin = currentUser?.role === 'admin';

  const [users, setUsers] = useState<User[]>([]);
  const [counts, setCounts] = useState<Record<UserRole, number>>({
    admin: 0,
    manager: 0,
    cashier: 0,
    tailor: 0,
    customer: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Form Fields
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('cashier');
  const [isActive, setIsActive] = useState(true);

  // Delete State
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isBulkWhatsAppOpen, setIsBulkWhatsAppOpen] = useState(false);

  const fetchUsers = useCallback(async () => {
    try {
      setIsLoading(true);
      const res = await api.get('/admin/users');
      if (res.data?.success && res.data.data) {
        setUsers(res.data.data.users || []);
        if (res.data.data.counts) {
          setCounts(res.data.data.counts);
        }
      }
    } catch (error: any) {
      toast.error(error?.customMessage || 'Failed to load staff & customer accounts');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const assignableRoles: UserRole[] = isStrictAdmin
    ? ALL_ROLES
    : ['cashier', 'tailor', 'customer'];

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        `${u.firstName} ${u.lastName}`.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.phone && u.phone.toLowerCase().includes(q)) ||
        ROLE_META[u.role]?.label.toLowerCase().includes(q)
      );
    });
  }, [users, roleFilter, searchQuery]);

  const openCreateModal = () => {
    setEditingUser(null);
    setFirstName('');
    setLastName('');
    setEmail('');
    setPhone('');
    setPassword('');
    setRole('cashier');
    setIsActive(true);
    setShowPassword(false);
    setIsModalOpen(true);
  };

  const openEditModal = (u: User) => {
    setEditingUser(u);
    setFirstName(u.firstName || '');
    setLastName(u.lastName || '');
    setEmail(u.email || '');
    setPhone(u.phone || '');
    setPassword('');
    setRole(u.role || 'cashier');
    setIsActive(u.isActive !== false);
    setShowPassword(false);
    setIsModalOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim() || !email.trim()) {
      toast.error('First name, last name, and email are required.');
      return;
    }

    if (!editingUser && password.length < 6) {
      toast.error('Password must be at least 6 characters when creating a user.');
      return;
    }

    if (editingUser && password && password.length < 6) {
      toast.error('New password must be at least 6 characters.');
      return;
    }

    setIsSaving(true);
    try {
      const targetId = editingUser?._id || editingUser?.id;
      if (editingUser && targetId) {
        const payload: Record<string, any> = {
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
          role,
          isActive,
        };
        if (password.trim()) {
          payload.password = password;
        }
        const res = await api.put(`/admin/users/${targetId}`, payload);
        if (res.data?.success) {
          toast.success('Account updated successfully');
        }
      } else {
        const res = await api.post('/admin/users', {
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
          password,
          role,
          isActive,
        });
        if (res.data?.success) {
          toast.success(`Created ${ROLE_META[role].shortLabel} account for ${firstName.trim()}`);
        }
      }
      setIsModalOpen(false);
      await fetchUsers();
    } catch (error: any) {
      toast.error(error?.customMessage || 'Could not save user account');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (u: User) => {
    const targetId = u._id || u.id;
    if (!targetId) return;
    try {
      const nextActive = u.isActive === false;
      const res = await api.put(`/admin/users/${targetId}`, { isActive: nextActive });
      if (res.data?.success) {
        toast.success(`${u.firstName} marked ${nextActive ? 'Active' : 'Inactive'}`);
        await fetchUsers();
      }
    } catch (error: any) {
      toast.error(error?.customMessage || 'Could not update status');
    }
  };

  const handleConfirmDelete = async () => {
    const targetId = deleteTarget?._id || deleteTarget?.id;
    if (!targetId) return;
    setIsDeleting(true);
    try {
      const res = await api.delete(`/admin/users/${targetId}`);
      if (res.data?.success) {
        toast.success('User account deleted');
        setDeleteTarget(null);
        await fetchUsers();
      }
    } catch (error: any) {
      toast.error(error?.customMessage || 'Could not delete user');
    } finally {
      setIsDeleting(false);
    }
  };

  const selectedRoleMeta = ROLE_META[role];
  const canManageRow = (rowRole: UserRole) =>
    isStrictAdmin || (rowRole !== 'admin' && rowRole !== 'manager');

  return (
    <div className="space-y-6 text-[#2B1726]">
      <AdminPageBanner
        badge="Role-Based Access Control"
        title="Users &"
        titleHighlight="Staff Roles"
        countBadge={`${users.length} Accounts`}
        subtitle="Create and manage Cashier, Tailor, Manager, Admin, and Customer accounts. Customer accounts are strictly blocked from accessing the Admin Panel."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setIsBulkWhatsAppOpen(true)}
              className="px-4 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold uppercase tracking-wider flex items-center gap-2 shadow-[0_6px_18px_rgba(16,185,129,0.35)] hover:scale-[1.02] transition-all cursor-pointer border border-emerald-300/80"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Bulk WhatsApp ({counts.customer ?? 0})</span>
            </button>
            <button
              onClick={openCreateModal}
              className="royal-btn-shine px-5 py-2.5 rounded-full bg-gradient-to-r from-[#FFF6D6] via-[#F3D480] to-[#DFB24D] text-[#3D0231] text-xs font-extrabold uppercase tracking-wider flex items-center gap-2 shadow-[0_6px_20px_rgba(226,191,113,0.4)] hover:scale-[1.03] transition-all cursor-pointer border border-[#FFFDF9]"
            >
              <Plus className="w-4 h-4 text-[#3D0231] stroke-[2.5]" />
              <span>Create User</span>
            </button>
          </div>
        }
      />

      {/* 5-Role Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {ALL_ROLES.map((r) => {
          const meta = ROLE_META[r];
          const isSelectedFilter = roleFilter === r;
          return (
            <button
              key={r}
              type="button"
              onClick={() => setRoleFilter(isSelectedFilter ? 'all' : r)}
              className={`atelier-card-sheen text-left bg-white rounded-[20px] p-4 border-[1.5px] transition-all cursor-pointer ${
                isSelectedFilter
                  ? 'border-[#720156] ring-2 ring-[#E2BF71]/70 shadow-[0_14px_30px_-8px_rgba(114,1,86,0.22)] -translate-y-0.5'
                  : 'border-[#E2BF71] shadow-[0_10px_26px_-8px_rgba(128,88,32,0.12)] hover:-translate-y-0.5'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[9.5px] font-bold uppercase tracking-wider ${meta.badgeClass}`}
                >
                  {meta.shortLabel}
                </span>
                {meta.adminPanelAllowed ? (
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <Lock className="w-4 h-4 text-rose-600 shrink-0" />
                )}
              </div>
              <p className="mt-3 text-2xl font-sans font-bold tabular-nums text-[#4A0D3F]">
                {counts[r] ?? 0}
              </p>
              <p className="text-[10.5px] text-[#6F4B62] font-medium mt-0.5 truncate">
                {meta.adminPanelAllowed ? 'Admin Panel Allowed' : 'Storefront Only'}
              </p>
            </button>
          );
        })}
      </div>

      {/* Role Filter Pills + Search Bar */}
      <div className="bg-white rounded-[22px] p-4 sm:p-5 border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.12)] flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setRoleFilter('all')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-sans font-bold transition-all cursor-pointer border ${
              roleFilter === 'all'
                ? 'bg-gradient-to-b from-[#7B0A60] to-[#4A0238] text-[#FCE8A8] border-[#E7C065] shadow-sm'
                : 'bg-[#FFFDF8] text-[#4A0D3F] border-[#E2BF71]/80 hover:border-[#720156]'
            }`}
          >
            All ({users.length})
          </button>
          {ALL_ROLES.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRoleFilter(r)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-sans font-bold transition-all cursor-pointer border ${
                roleFilter === r
                  ? 'bg-gradient-to-b from-[#7B0A60] to-[#4A0238] text-[#FCE8A8] border-[#E7C065] shadow-sm'
                  : 'bg-[#FFFDF8] text-[#4A0D3F] border-[#E2BF71]/80 hover:border-[#720156]'
              }`}
            >
              {ROLE_META[r].shortLabel} ({counts[r] ?? 0})
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 text-[#720156] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, email, phone or role..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FFFDF8] border border-[#DFBE76]/85 text-xs font-medium text-[#2B1726] placeholder-[#6F4B62]/65 focus:outline-none focus:ring-2 focus:ring-[#720156]/15 focus:border-[#720156]"
          />
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-[24px] border-[1.5px] border-[#E2BF71] shadow-[0_14px_34px_-8px_rgba(128,88,32,0.14)] overflow-hidden">
        {isLoading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-7 h-7 animate-spin text-[#720156]" />
            <p className="text-xs font-medium text-[#5B4152]">Loading staff &amp; user directory...</p>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="py-16 text-center space-y-3 px-6">
            <div className="w-14 h-14 rounded-full bg-[#FAF3E6] border border-[#E2BF71] flex items-center justify-center mx-auto text-[#720156]">
              <Users className="w-6 h-6" />
            </div>
            <h3 className="font-serif font-bold text-lg text-[#4A0D3F]">No accounts found</h3>
            <p className="text-xs text-[#5B4152] max-w-sm mx-auto">
              No users matched the current role filter or search query. Click Create User to add a Cashier, Tailor, Manager, Admin, or Customer.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gradient-to-r from-[#4A0D3F] via-[#66044E] to-[#3D0231] text-[#FCE8A8] text-[10.5px] font-bold uppercase tracking-[0.16em]">
                  <th className="py-3.5 px-5">User / Contact</th>
                  <th className="py-3.5 px-4">Assigned Role</th>
                  <th className="py-3.5 px-4">Panel Access</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 hidden md:table-cell">Joined</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEDDBB]/60 text-xs">
                {filteredUsers.map((u) => {
                  const uid = u._id || u.id;
                  const meta = ROLE_META[u.role] || ROLE_META.customer;
                  const active = u.isActive !== false;
                  const isSelf = (currentUser?.id || currentUser?._id) === uid;
                  const editable = canManageRow(u.role);

                  return (
                    <tr
                      key={uid}
                      className="hover:bg-[#FFFDF8] transition-colors"
                    >
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#720156] to-[#3D0231] text-[#FCE8A8] border border-[#E2BF71] flex items-center justify-center font-sans font-bold text-xs shrink-0">
                            {u.firstName?.[0] || 'U'}
                          </div>
                          <div className="min-w-0">
                            <p className="font-sans font-bold text-sm text-[#2B1726] flex items-center gap-1.5">
                              <span className="truncate">
                                {u.firstName} {u.lastName}
                              </span>
                              {isSelf && (
                                <span className="text-[9.5px] font-sans font-bold px-2 py-0.5 rounded-full bg-[#FAF0DD] text-[#720156] border border-[#E2BF71]">
                                  You
                                </span>
                              )}
                            </p>
                            <p className="text-[11px] text-[#5B4152] truncate">{u.email}</p>
                            {u.phone && (
                              <p className="text-[10.5px] text-[#9A7228] font-medium">{u.phone}</p>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        {meta.adminPanelAllowed ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>
                              {u.role === 'cashier'
                                ? 'Billing POS'
                                : u.role === 'tailor'
                                  ? 'Stitching Studio'
                                  : 'Admin Panel'}
                            </span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700">
                            <Lock className="w-3.5 h-3.5" />
                            <span>Blocked (Storefront)</span>
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            active
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}
                        >
                          {active ? (
                            <>
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Active</span>
                            </>
                          ) : (
                            <>
                              <XCircle className="w-3 h-3" />
                              <span>Inactive</span>
                            </>
                          )}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 hidden md:table-cell text-[#5B4152]">
                        {u.createdAt ? formatDate(u.createdAt) : '—'}
                      </td>

                      <td className="py-3.5 px-5 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {editable && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditModal(u)}
                                className="p-2 rounded-xl text-[#8A6020] hover:text-[#4A0D3F] hover:bg-[#FAF0DD] transition-colors cursor-pointer"
                                title="Edit user & role"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                              {!isSelf && (
                                <button
                                  type="button"
                                  onClick={() => handleToggleActive(u)}
                                  className={`p-2 rounded-xl transition-colors cursor-pointer ${
                                    active
                                      ? 'text-amber-700 hover:bg-amber-50'
                                      : 'text-emerald-700 hover:bg-emerald-50'
                                  }`}
                                  title={active ? 'Deactivate user' : 'Activate user'}
                                >
                                  <Power className="w-4 h-4" />
                                </button>
                              )}
                            </>
                          )}

                          {isStrictAdmin && !isSelf && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(u)}
                              className="p-2 rounded-xl text-rose-600 hover:text-rose-800 hover:bg-rose-50 transition-colors cursor-pointer"
                              title="Delete user"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit User Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-[#FFFDF9] rounded-3xl border-2 border-[#E2BF71] max-w-xl w-full my-8 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
            <div className="p-6 bg-gradient-to-r from-[#4A0D3F] via-[#720156] to-[#3D0231] text-[#FFFDF9] flex items-center justify-between border-b-2 border-[#E2BF71]">
              <div>
                <span className="text-[10px] font-sans font-bold uppercase tracking-widest text-[#FCE8A8] flex items-center gap-1.5">
                  <UserCog className="w-3.5 h-3.5" />
                  <span>Staff &amp; Role Management</span>
                </span>
                <h2 className="text-xl font-serif font-bold text-white mt-0.5">
                  {editingUser ? `Edit: ${editingUser.firstName} ${editingUser.lastName}` : 'Create New User Account'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-xl text-[#FCE8A8] hover:bg-[#FCE8A8]/20 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="p-6 space-y-4 overflow-y-auto flex-1 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-sans font-bold text-[#2B1726] mb-1.5">
                    First Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Enter first name"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2BF71]/80 text-xs font-medium text-[#2B1726] focus:outline-none focus:ring-2 focus:ring-[#720156]/15 focus:border-[#720156]"
                  />
                </div>
                <div>
                  <label className="block font-sans font-bold text-[#2B1726] mb-1.5">
                    Last Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Enter last name"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2BF71]/80 text-xs font-medium text-[#2B1726] focus:outline-none focus:ring-2 focus:ring-[#720156]/15 focus:border-[#720156]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-sans font-bold text-[#2B1726] mb-1.5">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="user@nalmarafashion.com"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2BF71]/80 text-xs font-medium text-[#2B1726] focus:outline-none focus:ring-2 focus:ring-[#720156]/15 focus:border-[#720156]"
                  />
                </div>
                <div>
                  <label className="block font-sans font-bold text-[#2B1726] mb-1.5">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2BF71]/80 text-xs font-medium text-[#2B1726] focus:outline-none focus:ring-2 focus:ring-[#720156]/15 focus:border-[#720156]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-sans font-bold text-[#2B1726] mb-1.5">
                    Assigned Role *
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF3E6] border border-[#E2BF71] text-xs font-bold text-[#4A0D3F] focus:outline-none focus:ring-2 focus:ring-[#720156]/15 focus:border-[#720156] cursor-pointer"
                  >
                    {assignableRoles.map((r) => (
                      <option key={r} value={r}>
                        {ROLE_META[r].label} ({ROLE_META[r].shortLabel})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-sans font-bold text-[#2B1726] mb-1.5">
                    {editingUser ? 'Reset Password (Optional)' : 'Login Password *'}
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required={!editingUser}
                      minLength={editingUser && !password ? undefined : 6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={editingUser ? 'Leave blank to keep current' : 'Min 6 characters'}
                      className="w-full pl-3.5 pr-9 py-2.5 rounded-xl bg-white border border-[#E2BF71]/80 text-xs font-medium text-[#2B1726] focus:outline-none focus:ring-2 focus:ring-[#720156]/15 focus:border-[#720156]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6F4B62] hover:text-[#4A0D3F] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Live Role Access Preview Card */}
              <div
                className={`rounded-2xl p-4 border ${
                  selectedRoleMeta.adminPanelAllowed
                    ? 'bg-[#FAF3E6]/80 border-[#E2BF71]'
                    : 'bg-rose-50/90 border-rose-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="font-sans font-bold text-xs text-[#4A0D3F] flex items-center gap-1.5">
                    {selectedRoleMeta.adminPanelAllowed ? (
                      <ShieldCheck className="w-4 h-4 text-emerald-700" />
                    ) : (
                      <ShieldAlert className="w-4 h-4 text-rose-700" />
                    )}
                    <span>Role Access Preview: {selectedRoleMeta.label}</span>
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold uppercase ${selectedRoleMeta.badgeClass}`}
                  >
                    {selectedRoleMeta.adminPanelAllowed ? 'Admin Panel Access' : 'No Admin Access'}
                  </span>
                </div>
                <p className="text-[11px] text-[#5B4152] mb-2">{selectedRoleMeta.description}</p>
                <ul className="space-y-1">
                  {selectedRoleMeta.accessSummary.map((item) => (
                    <li
                      key={item}
                      className={`text-[11px] font-medium flex items-center gap-1.5 ${
                        selectedRoleMeta.adminPanelAllowed ? 'text-[#2B1726]' : 'text-rose-800'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          selectedRoleMeta.adminPanelAllowed ? 'bg-[#720156]' : 'bg-rose-600'
                        }`}
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Account Active Toggle */}
              <div className="rounded-2xl bg-[#FAF3E6]/70 border border-[#E2BF71]/80 px-4 py-3">
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <span className="block font-sans font-bold text-xs text-[#2B1726]">
                      Account Active
                    </span>
                    <span className="block text-[11px] text-[#5B4152] mt-0.5">
                      {isActive
                        ? 'User can sign in according to assigned role permissions'
                        : 'Account is suspended and blocked from signing in'}
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="w-4 h-4 rounded accent-[#720156] cursor-pointer shrink-0"
                  />
                </label>
              </div>

              <div className="pt-3 border-t border-[#E8DCC8] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 rounded-2xl border border-[#E2BF71] text-xs font-semibold text-[#4A0D3F] hover:bg-[#FAF3E6] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-6 py-2.5 rounded-2xl bg-gradient-to-r from-[#7B0A60] via-[#5B0446] to-[#3A012C] text-[#FCE8A8] border border-[#E2BF71] text-xs font-sans font-bold uppercase tracking-wider shadow-md hover:brightness-110 disabled:opacity-60 cursor-pointer flex items-center gap-2"
                >
                  {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingUser ? 'Update Account' : 'Create Account'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-[#FFFDF9] rounded-3xl border-2 border-[#E2BF71] p-6 max-w-sm w-full space-y-4 shadow-2xl">
            <h3 className="font-serif font-bold text-base text-[#2B1726]">Delete User Account?</h3>
            <p className="text-xs text-[#5B4152] leading-relaxed">
              Are you sure you want to delete{' '}
              <strong>
                {deleteTarget.firstName} {deleteTarget.lastName}
              </strong>{' '}
              ({deleteTarget.email})? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#E2BF71] text-xs font-semibold text-[#4A0D3F] hover:bg-[#FAF3E6] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {isDeleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Bulk WhatsApp Broadcast Modal for Storefront Customers */}
      <BulkWhatsAppModal
        isOpen={isBulkWhatsAppOpen}
        onClose={() => setIsBulkWhatsAppOpen(false)}
        customers={users}
      />
    </div>
  );
}
