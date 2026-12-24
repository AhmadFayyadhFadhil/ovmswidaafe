import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import {
  roleService,
  type RoleMatrixAction,
  type RoleMatrixModule,
  type UserPermissionsResponse,
} from "@/services/modules/roleService";

interface UserPermissionsModalProps {
  userId: number | string | null;
  isOpen: boolean;
  onClose: () => void;
  onSaved?: (message: string) => void;
}

export function UserPermissionsModal({
  userId,
  isOpen,
  onClose,
  onSaved,
}: UserPermissionsModalProps) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [payload, setPayload] = useState<UserPermissionsResponse | null>(null);
  const [draftDirect, setDraftDirect] = useState<string[]>([]);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!isOpen || !userId) return;
    let active = true;
    setLoading(true);
    setError("");
    setPayload(null);

    roleService
      .getUserPermissions(userId)
      .then((res) => {
        if (!active) return;
        const data = res?.data;
        setPayload(data);
        setDraftDirect([...(data?.direct_permissions || [])].sort());
        const initExpanded: Record<string, boolean> = {};
        (data?.modules || []).forEach((m, idx) => {
          initExpanded[m.key] = idx < 2;
        });
        setExpanded(initExpanded);
      })
      .catch((err: any) => {
        if (!active) return;
        setError(err.response?.data?.message || err.message || "Gagal memuat izin pengguna.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, userId]);

  const rolePerms = useMemo(() => new Set(payload?.role_permissions || []), [payload]);
  const originalSorted = useMemo(
    () => [...(payload?.direct_permissions || [])].sort(),
    [payload]
  );

  const isDirty = useMemo(() => {
    if (!payload || payload.user.is_admin) return false;
    const d = [...draftDirect].sort();
    if (d.length !== originalSorted.length) return true;
    return d.some((p, i) => p !== originalSorted[i]);
  }, [draftDirect, originalSorted, payload]);

  const actionLabelMap = useMemo(() => {
    const map: Record<string, string> = {};
    (payload?.actions || []).forEach((a: RoleMatrixAction) => {
      map[a.key] = a.label;
    });
    return map;
  }, [payload]);

  const toggleDirect = (perm: string) => {
    if (!payload || payload.user.is_admin || rolePerms.has(perm)) return;
    setDraftDirect((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const handleToggleAllAccordions = () => {
    const modules = payload?.modules || [];
    const allOpen = modules.length > 0 && modules.every((m) => expanded[m.key]);
    const next: Record<string, boolean> = {};
    modules.forEach((m) => {
      next[m.key] = !allOpen;
    });
    setExpanded(next);
  };

  const handleSave = async () => {
    if (!userId || !payload || payload.user.is_admin) return;
    setSaving(true);
    setError("");
    try {
      const res = await roleService.updateUserPermissions(userId, draftDirect);
      onSaved?.(res?.message || `Izin khusus untuk ${payload.user.name} berhasil disimpan.`);
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || "Gagal menyimpan izin khusus.");
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  const modules: RoleMatrixModule[] = payload?.modules || [];
  const allOpen = modules.length > 0 && modules.every((m) => expanded[m.key]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-sm animate-fadein">
      <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl border border-[#e2e8f0] overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#e2e8f0] flex items-start justify-between gap-3 bg-[#f8fafc]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#eff6ff] text-[#1e3a8a] flex items-center justify-center flex-shrink-0">
              <Icon name="key" className="text-[20px]" />
            </div>
            <div className="min-w-0">
              <h3 className="text-[16px] font-bold text-[#0f172a] truncate">
                Izin Khusus Pengguna
              </h3>
              {payload?.user ? (
                <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] text-[#64748b]">
                  <span className="font-semibold text-[#0f172a]">{payload.user.name}</span>
                  <span>• NIK: {payload.user.nik || "-"}</span>
                  {payload.user.department_name && <span>• {payload.user.department_name}</span>}
                  {payload.user.roles.map((r) => (
                    <span
                      key={r}
                      className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold"
                    >
                      {r}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-[#64748b]">Memuat data pengguna...</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-slate-200/70 flex items-center justify-center text-[#64748b] cursor-pointer flex-shrink-0"
          >
            <Icon name="close" className="text-[19px]" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[12px] font-semibold">
              {error}
            </div>
          )}

          {loading ? (
            <div className="py-12 text-center text-[13px] text-[#64748b]">
              Memuat hak akses pengguna...
            </div>
          ) : payload ? (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-blue-50/70 border border-blue-100">
                <p className="text-[11.5px] text-slate-600 leading-relaxed">
                  {payload.user.is_admin ? (
                    <>Akun <b>Administrator</b> memiliki akses penuh permanen.</>
                  ) : (
                    <>
                      Pilih izin tambahan di luar role pengguna. Izin yang sudah termasuk dalam role dikunci (
                      <span className="px-1.5 py-0.5 rounded bg-violet-100 text-violet-700 text-[10px] font-bold">
                        from role
                      </span>
                      ).
                    </>
                  )}
                </p>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                    {draftDirect.length} izin khusus
                  </span>
                  <button
                    type="button"
                    onClick={handleToggleAllAccordions}
                    className="h-7 px-2.5 rounded-lg border border-[#e2e8f0] bg-white hover:bg-slate-50 text-[11px] font-semibold text-[#475569] cursor-pointer"
                  >
                    {allOpen ? "Tutup Semua" : "Buka Semua"}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {modules.map((mod) => {
                  const modPerms = Array.from(
                    new Set(mod.submodules.flatMap((s) => Object.values(s.actions)))
                  );
                  const fromRoleCount = modPerms.filter((p) => rolePerms.has(p)).length;
                  const directCount = modPerms.filter(
                    (p) => !rolePerms.has(p) && draftDirect.includes(p)
                  ).length;
                  const isOpenMod = !!expanded[mod.key];

                  return (
                    <div
                      key={mod.key}
                      className="rounded-xl border border-[#e2e8f0] overflow-hidden bg-white"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setExpanded((prev) => ({ ...prev, [mod.key]: !prev[mod.key] }))
                        }
                        className="w-full px-4 py-3 flex items-center justify-between gap-2 bg-[#fafcff] hover:bg-[#f1f5ff] transition-colors cursor-pointer text-left"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Icon
                            name={isOpenMod ? "expand_more" : "chevron_right"}
                            className="text-[#64748b] text-[18px] flex-shrink-0"
                          />
                          <Icon name={mod.icon} className="text-[#1e3a8a] text-[17px] flex-shrink-0" />
                          <span className="text-[13px] font-bold text-[#0f172a] truncate">
                            {mod.label}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          {fromRoleCount > 0 && (
                            <span className="px-1.5 py-0.5 rounded bg-violet-50 text-violet-700 text-[9.5px] font-bold">
                              {fromRoleCount} role
                            </span>
                          )}
                          {directCount > 0 && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[9.5px] font-bold">
                              +{directCount} khusus
                            </span>
                          )}
                        </div>
                      </button>

                      {isOpenMod && (
                        <div className="divide-y divide-[#f1f5f9] border-t border-[#f1f5f9]">
                          {mod.submodules.map((sub) => (
                            <div key={sub.key} className="px-4 py-3">
                              <div className="text-[12px] font-semibold text-[#0f172a]">
                                {sub.label}
                              </div>
                              <div className="text-[10.5px] text-[#64748b] mb-2">
                                {sub.description}
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                {Object.entries(sub.actions).map(([actionKey, permName]) => {
                                  const fromRole = rolePerms.has(permName);
                                  const isDirect = !fromRole && draftDirect.includes(permName);
                                  const disabled = fromRole || payload.user.is_admin;

                                  return (
                                    <label
                                      key={permName}
                                      className={`flex items-start gap-2 p-2 rounded-lg border text-left transition-all ${
                                        fromRole
                                          ? "bg-slate-50 border-slate-200 cursor-not-allowed opacity-85"
                                          : isDirect
                                          ? "bg-emerald-50/70 border-emerald-300 cursor-pointer"
                                          : "bg-white border-[#e2e8f0] hover:border-[#1e3a8a]/40 cursor-pointer"
                                      }`}
                                    >
                                      <input
                                        type="checkbox"
                                        checked={fromRole || isDirect}
                                        disabled={disabled}
                                        onChange={() => toggleDirect(permName)}
                                        className="mt-0.5 h-4 w-4 rounded accent-[#1e3a8a]"
                                      />
                                      <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-1">
                                          <span className="text-[11px] font-bold text-[#0f172a]">
                                            {actionLabelMap[actionKey] || actionKey}
                                          </span>
                                          {fromRole && (
                                            <span className="px-1.5 py-0.2 rounded bg-violet-100 text-violet-700 text-[9px] font-bold">
                                              from role
                                            </span>
                                          )}
                                          {isDirect && (
                                            <span className="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-700 text-[9px] font-bold">
                                              khusus user
                                            </span>
                                          )}
                                        </div>
                                        <div className="text-[9.5px] font-mono text-[#94a3b8] truncate">
                                          {permName}
                                        </div>
                                      </div>
                                    </label>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          ) : null}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[#e2e8f0] bg-[#f8fafc] flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            disabled={!isDirty || saving}
            onClick={() => setDraftDirect([...originalSorted])}
            className="h-9 px-3 rounded-xl border border-[#e2e8f0] bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-[12px] font-semibold text-[#475569] cursor-pointer"
          >
            Reset
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-xl border border-[#e2e8f0] bg-white hover:bg-slate-50 text-[12px] font-bold text-[#475569] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={!isDirty || saving || !payload || payload.user.is_admin}
              onClick={handleSave}
              className="h-9 px-5 rounded-xl bg-[#1e3a8a] hover:bg-[#1e40af] disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-[12px] font-bold shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Icon name="save" className="text-[16px]" />
              {saving ? "Menyimpan..." : "Simpan Izin Khusus"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
