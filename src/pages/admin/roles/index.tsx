import { useState, useMemo, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Layout, Icon } from "@/components/layout/RoleLayout";
import { useApi } from "@/hooks/useApi";
import { userService } from "@/services/modules/userService";
import { auditLogService } from "@/services/modules/auditLogService";
import {
  roleService,
  type RoleMatrixItem,
  type RoleMatrixModule,
} from "@/services/modules/roleService";
import { UserPermissionsModal } from "@/components/rbac/UserPermissionsModal";

const getRoleBadgeStyle = (role: string) => {
  const r = (role || "").toLowerCase();
  if (r.includes("admin")) return "bg-[#dbeafe] text-[#1d4ed8]";
  if (r.includes("coordinator")) return "bg-[#e0e7ff] text-[#3730a3]";
  if (r.includes("approver")) return "bg-[#dcfce7] text-[#16a34a]";
  if (r.includes("driver")) return "bg-[#e0f2fe] text-[#0369a1]";
  if (r.includes("ga")) return "bg-[#fef3c7] text-[#d97706]";
  if (r.includes("security")) return "bg-[#fae8ff] text-[#a21caf]";
  return "bg-[#f1f5f9] text-[#475569]";
};

const getModuleAllPerms = (mod: RoleMatrixModule): string[] => {
  const set = new Set<string>();
  mod.submodules.forEach((sub) => {
    Object.values(sub.actions).forEach((p) => set.add(p));
  });
  return Array.from(set);
};

export default function Role({ onNavigate }: { onNavigate?: (p: string) => void }) {
  const navigate = useNavigate();

  // Dynamic RBAC Matrix State
  const {
    data: matrixData,
    loading: matrixLoading,
    error: matrixError,
    refetch: refetchMatrix,
  } = useApi(() => roleService.getMatrix());

  const roles: RoleMatrixItem[] = matrixData?.roles || [];
  const actions = matrixData?.actions || [];
  const modules = matrixData?.modules || [];

  const [selectedRoleName, setSelectedRoleName] = useState<string>("Approver");
  const [draftPerms, setDraftPerms] = useState<string[]>([]);
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Sync selectedRole when matrix loads
  useEffect(() => {
    if (!roles.length) return;
    const current = roles.find((r) => r.name === selectedRoleName) || roles[0];
    if (current.name !== selectedRoleName) {
      setSelectedRoleName(current.name);
    }
    setDraftPerms([...current.permissions].sort());
  }, [matrixData]); // eslint-disable-line react-hooks/exhaustive-deps

  // Expand all modules by default once loaded (or keep first few open)
  useEffect(() => {
    if (!modules.length) return;
    setExpandedModules((prev) => {
      if (Object.keys(prev).length > 0) return prev;
      const init: Record<string, boolean> = {};
      modules.forEach((m, idx) => {
        init[m.key] = idx < 3;
      });
      return init;
    });
  }, [modules]);

  const selectedRole = useMemo(
    () => roles.find((r) => r.name === selectedRoleName) || roles[0] || null,
    [roles, selectedRoleName]
  );

  const originalSortedPerms = useMemo(
    () => (selectedRole ? [...selectedRole.permissions].sort() : []),
    [selectedRole]
  );

  const isDirty = useMemo(() => {
    if (!selectedRole || selectedRole.is_locked) return false;
    const draftSorted = [...draftPerms].sort();
    if (draftSorted.length !== originalSortedPerms.length) return true;
    return draftSorted.some((p, i) => p !== originalSortedPerms[i]);
  }, [draftPerms, originalSortedPerms, selectedRole]);

  const allAvailablePerms = useMemo(() => {
    const set = new Set<string>();
    modules.forEach((m) => getModuleAllPerms(m).forEach((p) => set.add(p)));
    return Array.from(set);
  }, [modules]);

  const allExpanded = useMemo(
    () => modules.length > 0 && modules.every((m) => expandedModules[m.key]),
    [modules, expandedModules]
  );

  const isAllSelected = useMemo(
    () => allAvailablePerms.length > 0 && allAvailablePerms.every((p) => draftPerms.includes(p)),
    [allAvailablePerms, draftPerms]
  );

  const handleSelectRole = (role: RoleMatrixItem) => {
    if (isDirty && !window.confirm("Ada perubahan hak akses yang belum disimpan. Yakin ingin pindah peran?")) {
      return;
    }
    setSelectedRoleName(role.name);
    setDraftPerms([...role.permissions].sort());
    setToast(null);
  };

  const togglePermission = (permName: string) => {
    if (!selectedRole || selectedRole.is_locked) return;
    setDraftPerms((prev) =>
      prev.includes(permName) ? prev.filter((p) => p !== permName) : [...prev, permName]
    );
  };

  const toggleModuleAction = (mod: RoleMatrixModule, actionKey: string) => {
    if (!selectedRole || selectedRole.is_locked) return;
    const modActionPerms = mod.submodules
      .map((s) => s.actions[actionKey])
      .filter((p): p is string => Boolean(p));
    if (!modActionPerms.length) return;

    const allChecked = modActionPerms.every((p) => draftPerms.includes(p));
    setDraftPerms((prev) => {
      if (allChecked) {
        return prev.filter((p) => !modActionPerms.includes(p));
      }
      return Array.from(new Set([...prev, ...modActionPerms]));
    });
  };

  const toggleSelectAll = () => {
    if (!selectedRole || selectedRole.is_locked) return;
    setDraftPerms(isAllSelected ? [] : [...allAvailablePerms]);
  };

  const toggleExpandAll = () => {
    const next = !allExpanded;
    const state: Record<string, boolean> = {};
    modules.forEach((m) => {
      state[m.key] = next;
    });
    setExpandedModules(state);
  };

  const handleReset = () => {
    if (!selectedRole) return;
    setDraftPerms([...selectedRole.permissions].sort());
    setToast(null);
  };

  const handleSavePermissions = async () => {
    if (!selectedRole || selectedRole.is_locked) return;
    setSaving(true);
    setToast(null);
    try {
      const res = await roleService.updateRolePermissions(selectedRole.id, draftPerms);
      setToast({
        type: "success",
        message: res?.message || `Hak akses peran ${selectedRole.label} berhasil disimpan.`,
      });
      await Promise.all([refetchMatrix(), refetchAudit()]);
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || "Gagal menyimpan perubahan hak akses.";
      setToast({ type: "error", message: msg });
    } finally {
      setSaving(false);
    }
  };

  // User Assignment Filter State
  const [userRoleFilter, setUserRoleFilter] = useState("All Roles");

  // Edit User Assignment Modal State
  const [editingUser, setEditingUser] = useState<any | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedNewRole, setSelectedNewRole] = useState("Employee");
  const [updatingRole, setUpdatingRole] = useState(false);
  const [editRoleError, setEditRoleError] = useState("");

  // Per-User Direct Permission Override Modal (Opsi C ala CMMS)
  const [permModalUserId, setPermModalUserId] = useState<number | string | null>(null);

  // Fetch real users list
  const { data: apiUsersData, refetch: refetchUsers } = useApi(() => userService.getAll({ per_page: 1000 }));
  const rawUsers = apiUsersData || [];

  // Fetch real audit logs
  const { data: apiAuditData, refetch: refetchAudit } = useApi(() => auditLogService.getAll({ per_page: 10 }));
  const auditTimelineList = useMemo(() => {
    if (apiAuditData && apiAuditData.length > 0) {
      return apiAuditData.slice(0, 6).map((log: any) => ({
        title: log.activityType ? String(log.activityType).replace(/^App\\Models\\/, "") : "Activity Log",
        desc: `${log.user} (${log.role || "User"}): ${log.action}`,
        time: log.timestamp || "Baru saja",
        color:
          log.severity === "High"
            ? "border-[#dc2626]"
            : log.severity === "Normal"
            ? "border-[#1e3a8a]"
            : "border-[#d97706]",
      }));
    }
    return [];
  }, [apiAuditData]);

  // Filtered Users based on User Assignment Filter
  const filteredUsers = useMemo(() => {
    if (userRoleFilter === "All Roles") return rawUsers;
    const q = userRoleFilter.toLowerCase();
    return rawUsers.filter((u: any) => {
      const r = (u.roleName || u.role || "").toLowerCase();
      if (q === "administrator" || q === "admin") return r.includes("admin");
      if (q === "driver coordinator") return r.includes("coordinator");
      if (q === "driver") return r.includes("driver") && !r.includes("coordinator");
      return r.includes(q);
    });
  }, [rawUsers, userRoleFilter]);

  const handleOpenEditModal = (user: any) => {
    setEditingUser(user);
    setSelectedNewRole(user.roleName || user.role || "Employee");
    setEditRoleError("");
    setIsEditModalOpen(true);
  };

  const handleSaveUserRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setUpdatingRole(true);
    setEditRoleError("");
    try {
      await userService.update(editingUser.id, {
        roleName: selectedNewRole,
      });
      setIsEditModalOpen(false);
      await Promise.all([refetchUsers(), refetchMatrix(), refetchAudit()]);
    } catch (err: any) {
      const msg = err.response?.data?.message || err.response?.data?.error || err.message;
      setEditRoleError(msg || "Gagal mengubah role user.");
    } finally {
      setUpdatingRole(false);
    }
  };

  return (
    <Layout
      activeNav="Peran & Hak Akses"
      onNavigate={onNavigate}
      topbarTitle="Peran & Hak Akses"
      searchPlaceholder="Pencarian cepat peran & hak akses..."
    >
      <div className="p-4 sm:p-6 space-y-5 animate-fadein pb-12">
        {/* Header */}
        <div
          data-guide="role-management"
          className="flex flex-col sm:flex-row sm:items-start justify-between gap-3"
        >
          <div>
            <h2 className="text-[22px] sm:text-[24px] font-bold text-[#0f172a]">
              Master Data & Hak Akses
            </h2>
            <p className="text-[13px] text-[#64748b] mt-1">
              Kelola matriks izin dinamis per peran (tersinkron ke database & guard Sanctum/Web).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isDirty && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 text-[12px] font-bold">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                Perubahan belum disimpan
              </span>
            )}
            <button
              onClick={handleSavePermissions}
              disabled={!isDirty || saving || !selectedRole || selectedRole.is_locked}
              className="flex items-center gap-2 h-10 px-5 bg-[#1e3a8a] hover:bg-[#1e40af] disabled:bg-slate-300 disabled:cursor-not-allowed text-white rounded-xl text-[13px] font-bold shadow-sm active:scale-95 transition-all cursor-pointer"
            >
              <Icon name="save" className="text-[17px]" />
              {saving ? "Menyimpan..." : "Simpan Perubahan"}
            </button>
          </div>
        </div>

        {/* Toast */}
        {toast && (
          <div
            className={`px-4 py-3 rounded-xl border text-[13px] font-semibold flex items-center justify-between gap-3 ${
              toast.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                : "bg-red-50 border-red-200 text-red-700"
            }`}
          >
            <div className="flex items-center gap-2">
              <Icon name={toast.type === "success" ? "check_circle" : "error"} className="text-[18px]" />
              <span>{toast.message}</span>
            </div>
            <button onClick={() => setToast(null)} className="opacity-70 hover:opacity-100 cursor-pointer">
              <Icon name="close" className="text-[16px]" />
            </button>
          </div>
        )}

        {/* Matrix Error */}
        {matrixError && (
          <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-[13px]">
            Gagal memuat matriks hak akses dari server. Pastikan akun Anda Administrator dan seeder
            <code className="mx-1 px-1.5 py-0.5 bg-red-100 rounded">RolePermissionSeeder</code>
            sudah dijalankan.
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Roles List */}
          <div className="col-span-1 lg:col-span-4 space-y-2.5">
            <div className="px-1 pb-1">
              <h3 className="text-[13px] font-bold text-[#0f172a]">Daftar Peran & Role</h3>
              <p className="text-[11px] text-[#64748b]">Pilih peran untuk mengatur wewenang modul.</p>
            </div>

            {matrixLoading && roles.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#e2e8f0] p-6 text-center text-[12px] text-[#64748b]">
                Memuat daftar peran...
              </div>
            ) : (
              roles.map((r) => {
                const active = selectedRole?.name === r.name;
                return (
                  <button
                    key={r.id}
                    onClick={() => handleSelectRole(r)}
                    className={`w-full flex items-start gap-3 p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                      active
                        ? "border-[#1e3a8a] bg-[#eff6ff] shadow-sm ring-1 ring-[#1e3a8a]/20"
                        : "border-[#e2e8f0] bg-white hover:bg-[#f8fafc]"
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                        active ? "bg-[#1e3a8a] text-white" : "bg-[#f1f5f9] text-[#64748b]"
                      }`}
                    >
                      <Icon name={r.icon} className="text-[20px]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-[13px] font-bold truncate ${active ? "text-[#1e3a8a]" : "text-[#0f172a]"}`}>
                          {r.label}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-white border border-[#e2e8f0] text-[10px] font-bold text-[#475569] flex-shrink-0">
                          {r.users_count} user
                        </span>
                      </div>
                      <div className="text-[11px] text-[#64748b] mt-0.5 line-clamp-2">{r.description}</div>
                      <div className="flex items-center gap-1.5 mt-1.5">
                        <span className="text-[10px] font-mono uppercase tracking-wide text-[#94a3b8]">
                          {r.name}
                        </span>
                        {r.is_locked && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 text-[9px] font-bold">
                            <Icon name="lock" className="text-[10px]" />
                            TERKUNCI
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Right: Permission Matrix Accordion */}
          <div className="col-span-1 lg:col-span-8 space-y-4">
            <div className="bg-white rounded-2xl border border-[#e2e8f0] shadow-sm overflow-hidden">
              {/* Matrix Header Toolbar */}
              <div className="px-5 py-4 border-b border-[#f1f5f9] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[15px] font-bold text-[#0f172a]">Permission Matrix</h3>
                    {selectedRole && (
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getRoleBadgeStyle(selectedRole.name)}`}>
                        {selectedRole.name}
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">
                      {draftPerms.length}/{allAvailablePerms.length} aktif
                    </span>
                  </div>
                  <p className="text-[12px] text-[#64748b] mt-0.5">
                    {selectedRole?.is_locked
                      ? "Peran Administrator memiliki akses penuh permanen untuk mencegah lock-out."
                      : "Klik baris modul untuk membuka atau menyembunyikan sub-modul."}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={toggleExpandAll}
                    className="h-8 px-3 rounded-lg border border-[#e2e8f0] bg-white hover:bg-[#f8fafc] text-[11px] font-semibold text-[#475569] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Icon name={allExpanded ? "unfold_less" : "unfold_more"} className="text-[14px]" />
                    {allExpanded ? "Tutup Semua" : "Buka Semua"}
                  </button>
                  <button
                    onClick={toggleSelectAll}
                    disabled={!selectedRole || selectedRole.is_locked}
                    className="h-8 px-3 rounded-lg border border-[#e2e8f0] bg-white hover:bg-[#f8fafc] disabled:opacity-50 disabled:cursor-not-allowed text-[11px] font-semibold text-[#475569] cursor-pointer"
                  >
                    {isAllSelected ? "Batal Pilih Semua" : "Pilih Semua"}
                  </button>
                  <button
                    onClick={handleReset}
                    disabled={!isDirty}
                    className="h-8 w-8 rounded-lg border border-[#e2e8f0] bg-white hover:bg-[#f8fafc] disabled:opacity-40 disabled:cursor-not-allowed text-[#475569] inline-flex items-center justify-center cursor-pointer"
                    title="Reset perubahan belum disimpan"
                  >
                    <Icon name="refresh" className="text-[15px]" />
                  </button>
                </div>
              </div>

              {/* Matrix Table */}
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px]">
                  <thead>
                    <tr className="bg-[#f8fafc] border-b border-[#e2e8f0]">
                      <th className="px-4 py-3 text-left text-[10px] font-bold text-[#94a3b8] uppercase tracking-wide w-[42%]">
                        Modul / Sub-Modul
                      </th>
                      {actions.map((a) => (
                        <th
                          key={a.key}
                          className="px-2 py-3 text-center text-[10px] font-bold text-[#94a3b8] uppercase tracking-wide"
                        >
                          {a.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {modules.map((mod) => {
                      const modPerms = getModuleAllPerms(mod);
                      const checkedCount = modPerms.filter((p) => draftPerms.includes(p)).length;
                      const expanded = !!expandedModules[mod.key];

                      return (
                        <ModuleRows
                          key={mod.key}
                          mod={mod}
                          actions={actions}
                          draftPerms={draftPerms}
                          checkedCount={checkedCount}
                          totalCount={modPerms.length}
                          expanded={expanded}
                          locked={!!selectedRole?.is_locked}
                          onToggleExpand={() =>
                            setExpandedModules((prev) => ({ ...prev, [mod.key]: !prev[mod.key] }))
                          }
                          onToggleModuleAction={(actionKey) => toggleModuleAction(mod, actionKey)}
                          onTogglePermission={togglePermission}
                        />
                      );
                    })}
                    {!matrixLoading && modules.length === 0 && (
                      <tr>
                        <td colSpan={actions.length + 1} className="px-4 py-8 text-center text-[12px] text-[#94a3b8]">
                          Data modul permission belum tersedia.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Bottom Widgets: User Assignment & Audit Log */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* User Assignment Card */}
              <div className="bg-white rounded-2xl border border-[#e2e8f0] shadow-sm p-4">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h3 className="text-[14px] font-bold text-[#0f172a]">Penetapan Pengguna</h3>
                  <select
                    value={userRoleFilter}
                    onChange={(e) => setUserRoleFilter(e.target.value)}
                    className="h-7 px-2 bg-[#f8fafc] border border-[#e2e8f0] rounded-lg text-[11px] font-semibold text-[#475569] focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/20 cursor-pointer"
                  >
                    <option value="All Roles">Semua Peran</option>
                    <option value="Administrator">Administrator</option>
                    <option value="GA">GA</option>
                    <option value="Driver Coordinator">Driver Coordinator</option>
                    <option value="Approver">Approver</option>
                    <option value="Driver">Driver</option>
                    <option value="Security">Security</option>
                    <option value="Employee">Employee</option>
                  </select>
                </div>
                <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
                  {filteredUsers.length === 0 ? (
                    <div className="py-6 text-center text-[12px] text-[#94a3b8]">
                      Tidak ada user dengan role ini.
                    </div>
                  ) : (
                    filteredUsers.map((u: any) => {
                      const name = u.fullName || u.name;
                      const dept = u.department || u.dept || "Department";
                      const role = u.roleName || u.role || "Employee";
                      const initials = name
                        .split(" ")
                        .filter(Boolean)
                        .map((n: string) => n[0])
                        .join("")
                        .slice(0, 2)
                        .toUpperCase();
                      return (
                        <div
                          key={u.id || name}
                          className="flex items-center gap-3 py-2 border-b border-[#f1f5f9] last:border-0 hover:bg-[#fafbfc] px-1 rounded-lg transition-colors"
                        >
                          {u.img || u.avatarUrl ? (
                            <img
                              src={u.img || u.avatarUrl}
                              alt={name}
                              className="w-8 h-8 rounded-full object-cover border border-[#e2e8f0]"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-[#e2e8f0] text-[#475569] text-[11px] font-bold flex items-center justify-center flex-shrink-0">
                              {initials}
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="text-[12px] font-bold text-[#0f172a] truncate">{name}</div>
                            <div className="text-[10px] text-[#94a3b8] truncate">{dept}</div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${getRoleBadgeStyle(role)}`}
                          >
                            {role}
                          </span>
                          <button
                            onClick={() => setPermModalUserId(u.id)}
                            className="w-7 h-7 rounded-lg hover:bg-emerald-50 flex items-center justify-center transition-colors text-emerald-700 cursor-pointer flex-shrink-0"
                            title="Izin Khusus Pengguna (Override)"
                          >
                            <Icon name="key" className="text-[15px]" />
                          </button>
                          <button
                            onClick={() => handleOpenEditModal(u)}
                            className="w-7 h-7 rounded-lg hover:bg-[#eff6ff] flex items-center justify-center transition-colors text-[#1e3a8a] cursor-pointer flex-shrink-0"
                            title="Ubah Peran Pengguna"
                          >
                            <Icon name="edit" className="text-[15px]" />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Audit Timeline */}
              <div className="bg-white rounded-2xl border border-[#e2e8f0] shadow-sm p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-[14px] font-bold text-[#0f172a]">Kronologi Audit</h3>
                  <button
                    onClick={() => {
                      if (onNavigate) {
                        onNavigate("Audit Logs");
                      } else {
                        navigate("/admin/audit");
                      }
                    }}
                    className="text-[11px] font-bold text-[#1e3a8a] hover:underline cursor-pointer"
                  >
                    Lihat Riwayat
                  </button>
                </div>
                <div className="space-y-3.5 max-h-[280px] overflow-y-auto pr-1">
                  {auditTimelineList.length === 0 ? (
                    <div className="py-6 text-center text-[12px] text-[#94a3b8]">
                      Belum ada log audit terbaru.
                    </div>
                  ) : (
                    auditTimelineList.map((ev: any, i: number) => (
                      <div key={i} className={`pl-3 border-l-2 ${ev.color}`}>
                        <div className="text-[12px] font-bold text-[#0f172a]">{ev.title}</div>
                        <div className="text-[11px] text-[#475569] mt-0.5">{ev.desc}</div>
                        <div className="text-[10px] text-[#94a3b8] mt-0.5">{ev.time}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* EDIT USER ASSIGNMENT MODAL */}
      {isEditModalOpen && editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fadein">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-[#e2e8f0] relative">
            <button
              onClick={() => setIsEditModalOpen(false)}
              className="absolute right-4 top-4 text-[#94a3b8] hover:text-[#0f172a] transition-colors p-1 cursor-pointer"
            >
              <Icon name="close" className="text-[20px]" />
            </button>

            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-xl bg-[#eff6ff] text-[#1e3a8a] flex items-center justify-center">
                <Icon name="manage_accounts" className="text-[22px]" />
              </div>
              <div>
                <h3 className="text-[17px] font-bold text-[#0f172a]">Ubah Penetapan Peran Pengguna</h3>
                <p className="text-[12px] text-[#64748b]">Ubah penetapan role akses untuk user ini.</p>
              </div>
            </div>

            {editRoleError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-[12px] rounded-xl font-semibold">
                {editRoleError}
              </div>
            )}

            <form onSubmit={handleSaveUserRole} className="space-y-4">
              <div className="p-3 bg-[#f8fafc] rounded-xl border border-[#e2e8f0] flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-[#1e3a8a] text-white font-bold flex items-center justify-center text-[12px]">
                  {(editingUser.fullName || editingUser.name || "U")
                    .split(" ")
                    .map((n: string) => n[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-bold text-[#0f172a] truncate">
                    {editingUser.fullName || editingUser.name}
                  </div>
                  <div className="text-[11px] text-[#64748b] truncate">
                    {editingUser.email || "No Email"} • NIK: {editingUser.nik || "-"}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-[#475569] mb-1.5">
                  Pilih Role Akses Baru
                </label>
                <select
                  value={selectedNewRole}
                  onChange={(e) => setSelectedNewRole(e.target.value)}
                  className="w-full h-10 px-3 border border-[#e2e8f0] rounded-xl text-[13px] font-bold text-[#1e3a8a] bg-[#f8fafc] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/20 cursor-pointer"
                >
                  <option value="Administrator">Administrator (Akses Penuh Sistem)</option>
                  <option value="GA">GA (General Affairs / Admin Operasional)</option>
                  <option value="Driver Coordinator">Driver Coordinator (Alokasi & Kelola Armada)</option>
                  <option value="Approver">Approver (Penyetuju Request Departemen)</option>
                  <option value="Driver">Driver (Pengemudi Operasional)</option>
                  <option value="Security">Security (Petugas Keamanan / Pos)</option>
                  <option value="Employee">Employee (Karyawan Pemohon)</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="h-10 px-4 border border-[#e2e8f0] bg-white rounded-xl text-[12px] font-bold text-[#475569] hover:bg-[#f8fafc] transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={updatingRole}
                  className="h-10 px-5 bg-[#1e3a8a] hover:bg-[#1e40af] text-white rounded-xl text-[12px] font-bold shadow-sm transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {updatingRole ? "Menyimpan..." : "Simpan Penetapan Peran"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PER-USER DIRECT PERMISSIONS MODAL (Opsi C ala CMMS) */}
      <UserPermissionsModal
        userId={permModalUserId}
        isOpen={permModalUserId !== null}
        onClose={() => setPermModalUserId(null)}
        onSaved={(message) => {
          setToast({ type: "success", message });
          refetchAudit();
        }}
      />
    </Layout>
  );
}

interface ModuleRowsProps {
  mod: RoleMatrixModule;
  actions: { key: string; label: string }[];
  draftPerms: string[];
  checkedCount: number;
  totalCount: number;
  expanded: boolean;
  locked: boolean;
  onToggleExpand: () => void;
  onToggleModuleAction: (actionKey: string) => void;
  onTogglePermission: (permName: string) => void;
}

function ModuleRows({
  mod,
  actions,
  draftPerms,
  checkedCount,
  totalCount,
  expanded,
  locked,
  onToggleExpand,
  onToggleModuleAction,
  onTogglePermission,
}: ModuleRowsProps) {
  return (
    <>
      {/* Parent Module Row */}
      <tr className="border-t border-[#e2e8f0] bg-[#fafcff] hover:bg-[#f1f5ff] transition-colors">
        <td className="px-4 py-3">
          <button
            type="button"
            onClick={onToggleExpand}
            className="flex items-start gap-2.5 text-left w-full cursor-pointer"
          >
            <Icon
              name={expanded ? "expand_more" : "chevron_right"}
              className="text-[#64748b] text-[18px] mt-0.5 flex-shrink-0"
            />
            <div className="w-8 h-8 rounded-lg bg-[#eff6ff] text-[#1e3a8a] flex items-center justify-center flex-shrink-0">
              <Icon name={mod.icon} className="text-[17px]" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[13px] font-bold text-[#0f172a]">{mod.label}</span>
                <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[9px] font-semibold text-slate-500">
                  {mod.submodules.length} sub-modul
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                    checkedCount > 0
                      ? "bg-[#dbeafe] text-[#1d4ed8]"
                      : "bg-slate-100 text-slate-400"
                  }`}
                >
                  {checkedCount}/{totalCount}
                </span>
              </div>
              <div className="text-[11px] text-[#64748b] truncate max-w-[260px]">
                {mod.description}
              </div>
            </div>
          </button>
        </td>
        {actions.map((action) => {
          const actionPerms = mod.submodules
            .map((s) => s.actions[action.key])
            .filter((p): p is string => Boolean(p));

          if (!actionPerms.length) {
            return (
              <td key={action.key} className="px-2 py-3 text-center">
                <span className="text-[#cbd5e1] text-[12px]">—</span>
              </td>
            );
          }

          const activeCount = actionPerms.filter((p) => draftPerms.includes(p)).length;
          const allChecked = activeCount === actionPerms.length;
          const partial = activeCount > 0 && !allChecked;

          return (
            <td key={action.key} className="px-2 py-3 text-center">
              <button
                type="button"
                disabled={locked}
                onClick={() => onToggleModuleAction(action.key)}
                className={`w-5 h-5 rounded flex items-center justify-center mx-auto transition-all ${
                  locked ? "cursor-not-allowed opacity-70" : "cursor-pointer"
                } ${
                  allChecked
                    ? "bg-[#1e3a8a]"
                    : partial
                    ? "border-2 border-[#1e3a8a] bg-[#eff6ff]"
                    : "border-2 border-[#cbd5e1] hover:border-[#1e3a8a]/50 bg-white"
                }`}
              >
                {allChecked && <Icon name="check" className="text-white text-[12px]" />}
                {partial && <span className="w-2.5 h-0.5 bg-[#1e3a8a] rounded-full" />}
              </button>
            </td>
          );
        })}
      </tr>

      {/* Sub-module Rows */}
      {expanded &&
        mod.submodules.map((sub) => (
          <tr
            key={sub.key}
            className="border-t border-[#f1f5f9] bg-white hover:bg-[#f8fafc] transition-colors"
          >
            <td className="pl-14 pr-4 py-3">
              <div className="text-[12.5px] font-semibold text-[#0f172a]">{sub.label}</div>
              <div className="text-[11px] text-[#64748b] mt-0.5">{sub.description}</div>
            </td>
            {actions.map((action) => {
              const permName = sub.actions[action.key];
              if (!permName) {
                return (
                  <td key={action.key} className="px-2 py-3 text-center">
                    <span className="text-[#e2e8f0] text-[12px]">·</span>
                  </td>
                );
              }
              const checked = draftPerms.includes(permName);
              return (
                <td key={action.key} className="px-2 py-3 text-center">
                  <button
                    type="button"
                    disabled={locked}
                    onClick={() => onTogglePermission(permName)}
                    title={permName}
                    className={`w-5 h-5 rounded flex items-center justify-center mx-auto transition-all ${
                      locked ? "cursor-not-allowed opacity-70" : "cursor-pointer"
                    } ${
                      checked
                        ? "bg-[#1e3a8a]"
                        : "border-2 border-[#cbd5e1] hover:border-[#1e3a8a]/50 bg-white"
                    }`}
                  >
                    {checked && <Icon name="check" className="text-white text-[12px]" />}
                  </button>
                </td>
              );
            })}
          </tr>
        ))}
    </>
  );
}
