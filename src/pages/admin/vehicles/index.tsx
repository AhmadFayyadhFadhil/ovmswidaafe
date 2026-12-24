import { useState, useMemo } from "react";
import { Layout, Icon } from "@/components/layout/RoleLayout";
import { useAuthContext } from "@/auth/authContext";
import { useApi } from "@/hooks/useApi";
import { vehicleService } from "@/services/modules/vehicleService";
import { VehicleStatusBadge } from "@/components/ui/VehicleStatusBadge";
import { getVehicleStatusInfo } from "@/utils/vehicleStatusHelper";

const getVehicleImage = (imageType: string) => {
  const map: Record<string, string> = {
    tesla: "https://images.unsplash.com/photo-1555215695-3004980ad54e?w=80&h=60&fit=crop",
    truck: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=80&h=60&fit=crop",
    rav4: "https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?w=80&h=60&fit=crop",
    ranger: "https://images.unsplash.com/photo-1541899481282-d53bffe3c35d?w=80&h=60&fit=crop",
    generic: "https://images.unsplash.com/photo-1552519507-da3b142c6e3d?w=80&h=60&fit=crop",
  };
  return map[imageType] || map.generic;
};

export default function Vehicle({ onNavigate }: { onNavigate?: (p: string) => void }) {
  const { user } = useAuthContext();
  const isDriverCoordinator = !!(user?.is_driver_coordinator || user?.roles?.includes('driver coordinator') || user?.roles?.includes('driver_coordinator') || user?.roles?.includes('coordinator'));
  const hasDynamicPerms = Array.isArray(user?.permissions);
  const canManageVehicles =
    user?.role === "admin" ||
    (hasDynamicPerms
      ? !!(
          user?.permissions?.includes("create-vehicle") ||
          user?.permissions?.includes("update-vehicle") ||
          user?.permissions?.includes("delete-vehicle")
        )
      : user?.role === "gahrd" || isDriverCoordinator);

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All Statuses");
  const [typeFilter, setTypeFilter] = useState("All Types");
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 15;

  const { data: statsData, refetch: refetchStats } = useApi(() => vehicleService.getAll({ per_page: 1000 }));
  const { data: paginatedData, loading, error, refetch: refetchPaginated } = useApi(
    () => vehicleService.getAll({
      page: currentPage,
      per_page: PAGE_SIZE,
      search: search || undefined,
      status: status === "All Statuses" ? undefined : status,
    }),
    true,
    [currentPage, search, status]
  );

  const [deletedIds, setDeletedIds] = useState<string[]>([]);

  const handleDelete = async (id: string) => {
    if (!window.confirm("Apakah Anda yakin ingin menghapus kendaraan ini?")) return;
    setDeletedIds(prev => [...prev, String(id)]);
    try {
      await vehicleService.delete(id);
      refetch();
    } catch (err: any) {
      console.error("Failed to delete vehicle", err);
      setDeletedIds(prev => prev.filter(i => i !== String(id)));
      alert("Gagal menghapus kendaraan: " + (err.response?.data?.message || err.message || "Terjadi kesalahan."));
    }
  };

  const rawList = (paginatedData || []).filter((v: any) => !deletedIds.includes(String(v.id)));
  const list = useMemo(() => {
    if (typeFilter === "All Types" || typeFilter === "Semua Tipe") return rawList;
    return rawList.filter((v: any) => (v.type || "").toLowerCase() === typeFilter.toLowerCase());
  }, [rawList, typeFilter]);

  const handleSearchChange = (val: string) => { setSearch(val); setCurrentPage(1); };
  const handleStatusChange = (val: string) => { setStatus(val); setCurrentPage(1); };

  const refetch = () => {
    refetchStats();
    refetchPaginated();
  };

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    model: "",
    plate: "",
    type: "Sedan",
    capacity: 5,
    status: "Available",
    odometer: 0,
  });
  const [adding, setAdding] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string>("");
  const [stnkFile, setStnkFile] = useState<File | null>(null);
  const [stnkPreview, setStnkPreview] = useState<string>("");
  const [formError, setFormError] = useState("");

  // Edit States
  const [editingVehicle, setEditingVehicle] = useState<any | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editFormData, setEditFormData] = useState({
    model: "",
    plate: "",
    type: "Sedan",
    capacity: 5,
    status: "Available",
    odometer: 0,
  });
  const [editPhotoFile, setEditPhotoFile] = useState<File | null>(null);
  const [editPhotoPreview, setEditPhotoPreview] = useState<string>("");
  const [editStnkFile, setEditStnkFile] = useState<File | null>(null);
  const [editStnkPreview, setEditStnkPreview] = useState<string>("");
  const [editFormError, setEditFormError] = useState("");
  const [updating, setUpdating] = useState(false);

  // Lightbox State
  const [stnkLightbox, setStnkLightbox] = useState<{ url: string; vehicle: any } | null>(null);



  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPhotoFile(file);
      setPhotoPreview(URL.createObjectURL(file));
    }
  };

  const handleStnkChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setStnkFile(file);
      setStnkPreview(URL.createObjectURL(file));
    }
  };

  const handleEditClick = (v: any) => {
    setEditingVehicle(v);
    setEditFormData({
      model: v.model,
      plate: v.plate,
      type: v.type || "Sedan",
      capacity: v.capacity || 5,
      status: v.backendStatus || "Available",
      odometer: v.odometer || 0,
    });
    setEditPhotoFile(null);
    setEditPhotoPreview(v.photoUrl || "");
    setEditStnkFile(null);
    setEditStnkPreview(v.stnkPhotoUrl || "");
    setEditFormError("");
    setIsEditModalOpen(true);
  };

  const handleEditPhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setEditPhotoFile(file);
      setEditPhotoPreview(URL.createObjectURL(file));
    }
  };

  const handleEditStnkChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setEditStnkFile(file);
      setEditStnkPreview(URL.createObjectURL(file));
    }
  };

  const handleEditVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editFormData.model || !editFormData.plate) {
      setEditFormError("Model dan nomor plat kendaraan wajib diisi.");
      return;
    }
    setUpdating(true);
    setEditFormError("");
    try {
      const data = new FormData();
      data.append("name", editFormData.model.trim());
      data.append("plate_number", editFormData.plate.trim());
      data.append("type", editFormData.type);
      data.append("capacity", String(editFormData.capacity));
      data.append("status", editFormData.status);
      data.append("odometer", String(editFormData.odometer || 0));
      if (editPhotoFile) {
        data.append("photo", editPhotoFile);
      }
      if (editStnkFile) {
        data.append("stnk_photo", editStnkFile);
      }

      await vehicleService.update(editingVehicle.id, data);
      setIsEditModalOpen(false);
      refetch();
    } catch (err: any) {
      console.error("Edit vehicle error:", err);
      const serverMsg = err.response?.data?.message || err.response?.data?.error;
      setEditFormError(serverMsg || "Gagal memperbarui kendaraan. Pastikan nomor plat belum digunakan.");
    } finally {
      setUpdating(false);
    }
  };

  const handleAddVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.model || !formData.plate) {
      setFormError("Model dan nomor plat kendaraan wajib diisi.");
      return;
    }
    setAdding(true);
    setFormError("");
    try {
      const data = new FormData();
      data.append("name", formData.model.trim());
      data.append("plate_number", formData.plate.trim());
      data.append("type", formData.type);
      data.append("capacity", String(formData.capacity));
      data.append("status", formData.status);
      data.append("odometer", String(formData.odometer || 0));
      if (photoFile) {
        data.append("photo", photoFile);
      }
      if (stnkFile) {
        data.append("stnk_photo", stnkFile);
      }

      await vehicleService.create(data);
      setIsModalOpen(false);
      setFormData({
        model: "",
        plate: "",
        type: "Sedan",
        capacity: 5,
        status: "Available",
        odometer: 0,
      });
      setPhotoFile(null);
      setPhotoPreview("");
      setStnkFile(null);
      setStnkPreview("");
      refetch();
    } catch (err: any) {
      console.error("Add vehicle error:", err);
      const serverMsg = err.response?.data?.message || err.response?.data?.error;
      setFormError(serverMsg || "Gagal menambahkan kendaraan. Pastikan nomor plat belum pernah terdaftar.");
    } finally {
      setAdding(false);
    }
  };

  const pagination = (paginatedData as any)?.pagination || { total: 0, currentPage: 1, lastPage: 1, from: null, to: null };

  const statsList = statsData || [];
  const totalVehiclesCount = (statsList as any)?.pagination?.total ?? statsList.length;
  const availableCount = statsList.filter(v => getVehicleStatusInfo(v.status).rawStatus === "Available").length;
  const inTransitCount = statsList.filter(v => getVehicleStatusInfo(v.status).rawStatus === "On Trip").length;
  const maintenanceCount = statsList.filter(v => getVehicleStatusInfo(v.status).rawStatus === "Maintenance").length;

  return (
    <Layout
      activeNav={isDriverCoordinator ? "Manajemen Kendaraan" : "Kendaraan"}
      onNavigate={onNavigate}
      topbarTitle="Manajemen Kendaraan"
      searchPlaceholder="Pencarian cepat kendaraan..."
    >
      <div className="p-4 sm:p-6 space-y-5 animate-fadein">
        {/* Page Header */}
        <div data-guide="vehicle-assignment" className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[26px] font-bold text-[#0f172a]">Armada Kendaraan</h2>
            <p className="text-[13px] text-[#64748b] mt-1">Pemantauan langsung dan pengelolaan unit kendaraan operasional.</p>
          </div>
          {canManageVehicles && (
            <button
              onClick={() => setIsModalOpen(true)}
              className="flex items-center gap-2 bg-[#1e3a8a] hover:bg-[#1e40af] text-white px-5 py-2.5 rounded-xl text-[13px] font-bold transition-all shadow-sm hover:shadow-md active:scale-95 cursor-pointer"
            >
              <Icon name="add" className="text-[18px]" />
              Tambah Kendaraan
            </button>
          )}
        </div>

        {/* Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          {[
            { label: "Total Armada", value: totalVehiclesCount, icon: "directions_car" },
            { label: "Tersedia", value: availableCount, icon: "check_circle" },
            { label: "Sedang Berjalan", value: inTransitCount, icon: "commute" },
            { label: "Dalam Perbaikan", value: maintenanceCount, icon: "build" },
          ].map(c => (
            <div key={c.label} className="bg-white rounded-2xl p-4 sm:p-5 border border-[#e2e8f0] shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between mb-2 sm:mb-3">
                <div className="w-9 h-9 sm:w-10 sm:h-10 bg-[#e8edf8] rounded-xl flex items-center justify-center">
                  <Icon name={c.icon} className="text-[#1e3a8a] text-[18px] sm:text-[20px]" />
                </div>
              </div>
              <div className="text-[12px] sm:text-[13px] text-[#64748b] font-medium">{c.label}</div>
              <div className="text-[26px] sm:text-[32px] font-bold text-[#0f172a] leading-tight">{loading ? "..." : c.value}</div>
            </div>
          ))}
        </div>

        {/* Filters */}
        <div className="bg-white rounded-2xl border border-[#e2e8f0] shadow-sm overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#f1f5f9] flex items-center gap-3 flex-wrap">
            <div className="relative w-full sm:flex-1">
              <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94a3b8] text-[16px]" />
              <input
                value={search}
                onChange={e => handleSearchChange(e.target.value)}
                placeholder="Cari armada berdasarkan ID, driver, atau model..."
                className="w-full h-9 pl-9 pr-4 bg-[#f8fafc] border border-[#e2e8f0] rounded-lg text-[13px] focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/20"
              />
            </div>
            <select
              value={status}
              onChange={e => handleStatusChange(e.target.value)}
              className="h-9 px-3 bg-[#f8fafc] border border-[#e2e8f0] rounded-lg text-[12px] font-bold text-[#1e3a8a] focus:outline-none cursor-pointer shadow-2xs"
            >
              {[
                { label: "Semua Status", value: "All Statuses" },
                { label: "Status: Tersedia", value: "Available" },
                { label: "Status: Sedang Berjalan", value: "On Trip" },
                { label: "Status: Dalam Perbaikan", value: "Maintenance" },
                { label: "Status: Tidak Aktif", value: "Decommissioned" },
              ].map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
            <select
              value={typeFilter}
              onChange={e => { setTypeFilter(e.target.value); setCurrentPage(1); }}
              className="h-9 px-3 bg-[#f8fafc] border border-[#e2e8f0] rounded-lg text-[12px] font-bold text-[#1e3a8a] focus:outline-none cursor-pointer shadow-2xs"
            >
              <option value="All Types">Semua Tipe</option>
              {["Sedan", "MPV", "SUV", "Van", "Blind Van", "Truck", "Pick-up", "Bus", "Electric"].map(t => <option key={t} value={t}>{t}</option>)}
            </select>
            <button
              onClick={() => { setSearch(""); setStatus("All Statuses"); setTypeFilter("All Types"); setCurrentPage(1); }}
              className="h-9 px-4 border border-[#e2e8f0] rounded-lg text-[12px] font-bold text-[#475569] hover:bg-[#f1f5f9] transition-colors cursor-pointer"
            >
              Atur Ulang
            </button>
          </div>

          {/* Table */}
          {loading ? (
            <div className="p-8 text-center text-[14px] text-[#64748b]">Memuat data kendaraan...</div>
          ) : error ? (
            <div className="p-8 text-center text-[14px] text-red-500">Gagal memuat data kendaraan.</div>
          ) : (
            <>
              {/* Desktop Table View (Hidden on mobile, visible on medium screens and up) */}
              <div className="hidden md:block">
                <div className="overflow-x-auto max-w-full">
                  <table className="w-full min-w-[900px]">
                  <thead>
                    <tr className="bg-[#f8fafc]">
                      {["INFO KENDARAAN", "TIPE", "STATUS", "ODOMETER", "KAPASITAS", "FOTO STNK", ...(canManageVehicles ? ["AKSI"] : [])].map(h => (
                        <th key={h} className="px-5 py-3 text-left text-[10.5px] font-bold text-[#94a3b8] uppercase tracking-wide">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {list.map(v => (
                      <tr key={v.id} className="border-t border-[#f1f5f9] hover:bg-[#f8fafc] transition-colors group animate-slidein">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <img
                              src={v.photoUrl || getVehicleImage(v.imageType)}
                              alt=""
                              className="w-14 h-10 rounded-lg object-cover border border-[#e2e8f0]"
                              onError={e => { (e.target as HTMLImageElement).src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='56' height='40'%3E%3Crect width='56' height='40' fill='%23e2e8f0'/%3E%3C/svg%3E"; }}
                            />
                            <div>
                              <div className="text-[13px] font-bold text-[#0f172a]">{v.model}</div>
                              <div className="text-[11px] text-[#94a3b8]">{v.plate}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-[13px] text-[#475569]">{v.type}</td>
                        <td className="px-5 py-3.5">
                          <VehicleStatusBadge status={v.status} />
                        </td>
                        <td className="px-5 py-3.5 text-[13px] font-mono font-bold text-blue-900">
                          {v.odometer ? `${Number(v.odometer).toLocaleString('id-ID')} KM` : '-'}
                        </td>
                        <td className="px-5 py-3.5 text-[13px] font-semibold text-[#0f172a]">{v.capacity || 0} orang</td>
                        <td className="px-5 py-3.5">
                          {v.stnkPhotoUrl ? (
                            <button
                              onClick={() => setStnkLightbox({ url: v.stnkPhotoUrl!, vehicle: v })}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#eef2ff] hover:bg-[#dbeafe] text-[#1e3a8a] text-[11.5px] font-bold transition active:scale-95 cursor-pointer shadow-2xs"
                            >
                              <Icon name="visibility" className="text-[14px]" />
                              Lihat STNK
                            </button>
                          ) : (
                            <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-400">
                              Belum Ada
                            </span>
                          )}
                        </td>
                        {canManageVehicles && (
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => handleEditClick(v)}
                                className="w-8 h-8 rounded-lg hover:bg-[#eff6ff] flex items-center justify-center transition-colors"
                              >
                                <Icon name="edit" className="text-[#1e3a8a] text-[17px]" />
                              </button>
                              <button
                                onClick={() => handleDelete(v.id)}
                                className="w-8 h-8 rounded-lg hover:bg-[#fff1f2] flex items-center justify-center transition-colors"
                              >
                                <Icon name="delete" className="text-[#ef4444] text-[17px]" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                  </table>
                </div>
              </div>

              {/* Mobile Card View (Visible on mobile, hidden on desktop) */}
              <div className="block md:hidden divide-y divide-[#f1f5f9]">
                {list.length === 0 ? (
                  <div className="p-8 text-center text-[13px] text-[#64748b]">
                    Tidak ada kendaraan ditemukan.
                  </div>
                ) : (
                  list.map(v => (
                    <div key={v.id} className="p-4 space-y-3.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <img
                            src={v.photoUrl || getVehicleImage(v.imageType)}
                            alt=""
                            className="w-14 h-10 rounded-lg object-cover border border-[#e2e8f0]"
                            onError={e => { (e.target as HTMLImageElement).src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='56' height='40'%3E%3Crect width='56' height='40' fill='%23e2e8f0'/%3E%3C/svg%3E"; }}
                          />
                          <div>
                            <div className="text-[13px] font-bold text-[#0f172a]">{v.model}</div>
                            <div className="text-[11px] text-[#94a3b8]">{v.plate}</div>
                          </div>
                        </div>
                        <VehicleStatusBadge status={v.status} />
                      </div>

                      <div className="grid grid-cols-3 gap-3 pt-1">
                        <div className="min-w-0">
                          <span className="text-[#94a3b8] block text-[10px] uppercase font-bold tracking-wider">Tipe</span>
                          <span className="text-[12.5px] font-semibold text-[#0f172a] break-words">{v.type}</span>
                        </div>
                        <div className="min-w-0">
                          <span className="text-[#94a3b8] block text-[10px] uppercase font-bold tracking-wider">Kapasitas</span>
                          <span className="text-[12.5px] font-semibold text-[#0f172a]">{v.capacity || 0} org</span>
                        </div>
                        <div className="min-w-0">
                          <span className="text-[#94a3b8] block text-[10px] uppercase font-bold tracking-wider">Odometer</span>
                          <span className="text-[12.5px] font-bold font-mono text-blue-900 break-words">{v.odometer ? `${Number(v.odometer).toLocaleString('id-ID')} KM` : '-'}</span>
                        </div>
                      </div>

                      {canManageVehicles && (
                        <div className="flex items-center gap-2 pt-2">
                          <button
                            onClick={() => handleEditClick(v)}
                            className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#eef2ff] text-[#1e3a8a] text-[12px] font-bold hover:bg-[#dbeafe] transition active:scale-95 cursor-pointer"
                          >
                            <Icon name="edit" className="text-[14px]" />Edit
                          </button>
                          <button
                            onClick={() => handleDelete(v.id)}
                            className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#fee2e2] text-[#b91c1c] text-[12px] font-bold hover:bg-[#fecaca] transition active:scale-95 cursor-pointer"
                          >
                            <Icon name="delete" className="text-[14px]" />Hapus
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </>
          )}

          {/* Pagination */}
          {pagination.lastPage > 1 && (
            <div className="px-5 py-3 border-t border-[#f1f5f9] flex items-center justify-between bg-[#fafbfc]">
              <span className="text-[12px] text-[#94a3b8]">Menampilkan <b>{pagination.from ?? 0}–{pagination.to ?? 0}</b> dari <b>{pagination.total}</b> kendaraan</span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  disabled={pagination.currentPage <= 1}
                  className="w-7 h-7 rounded border border-[#e2e8f0] flex items-center justify-center disabled:opacity-40 hover:bg-[#f1f5f9]"
                >
                  <Icon name="chevron_left" className="text-[18px]" />
                </button>
                {Array.from({ length: pagination.lastPage }, (_, i) => i + 1).map(n => (
                  <button
                    key={n}
                    onClick={() => setCurrentPage(n)}
                    className={`w-7 h-7 rounded text-[12px] font-semibold border transition-colors ${
                      n === pagination.currentPage ? "bg-[#1e3a8a] text-white border-[#1e3a8a]" : "border-[#e2e8f0] text-[#475569] hover:bg-[#f1f5f9]"
                    }`}
                  >{n}</button>
                ))}
                <button
                  onClick={() => setCurrentPage(p => Math.min(pagination.lastPage, p + 1))}
                  disabled={pagination.currentPage >= pagination.lastPage}
                  className="w-7 h-7 rounded border border-[#e2e8f0] flex items-center justify-center disabled:opacity-40 hover:bg-[#f1f5f9]"
                >
                  <Icon name="chevron_right" className="text-[18px]" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto animate-fadein">
          <div className="bg-white rounded-2xl w-full max-w-lg overflow-hidden border border-[#e2e8f0] shadow-2xl flex flex-col">
            {/* Header */}
            <div className="px-6 py-4 border-b border-[#f1f5f9] flex justify-between items-center bg-[#f8fafc]">
              <h3 className="text-[16px] font-bold text-[#0f172a]">Tambah Kendaraan Baru</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-[#94a3b8] hover:text-[#64748b]">
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>
            
            <form onSubmit={handleAddVehicle} className="p-6 space-y-4">
              {formError && (
                <div className="p-3 bg-red-50 text-red-600 rounded-xl text-[12px] font-semibold flex items-center gap-2">
                  <Icon name="error" className="text-[16px]" />
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12px] font-semibold text-[#475569] mb-1.5">Model / Nama Kendaraan</label>
                  <input
                    type="text"
                    required
                    value={formData.model}
                    onChange={e => setFormData({ ...formData, model: e.target.value })}
                    placeholder="misal: Toyota Avanza"
                    className="w-full h-10 px-3 border border-[#e2e8f0] rounded-xl text-[13px] text-[#0f172a] bg-[#f8fafc] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/20"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-[#475569] mb-1.5">Nomor Plat</label>
                  <input
                    type="text"
                    required
                    value={formData.plate}
                    onChange={e => setFormData({ ...formData, plate: e.target.value })}
                    placeholder="misal: B 1234 CD"
                    className="w-full h-10 px-3 border border-[#e2e8f0] rounded-xl text-[13px] text-[#0f172a] bg-[#f8fafc] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12px] font-semibold text-[#475569] mb-1.5">Tipe Kendaraan</label>
                  <select
                    value={formData.type}
                    onChange={e => setFormData({ ...formData, type: e.target.value })}
                    className="w-full h-10 px-3 border border-[#e2e8f0] rounded-xl text-[13px] text-[#0f172a] bg-[#f8fafc] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/20"
                  >
                    {["Sedan", "MPV", "SUV", "Van", "Blind Van", "Truck", "Pick-up", "Bus", "Electric"].map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-[#475569] mb-1.5">Kapasitas</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={formData.capacity}
                    onChange={e => setFormData({ ...formData, capacity: parseInt(e.target.value) || 1 })}
                    className="w-full h-10 px-3 border border-[#e2e8f0] rounded-xl text-[13px] text-[#0f172a] bg-[#f8fafc] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12px] font-semibold text-[#475569] mb-1.5">Status Awal</label>
                  <select
                    value={formData.status}
                    onChange={e => setFormData({ ...formData, status: e.target.value })}
                    className="w-full h-10 px-3 border border-[#e2e8f0] rounded-xl text-[13px] text-[#0f172a] bg-[#f8fafc] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/20"
                  >
                    <option value="Available">Tersedia</option>
                    <option value="In Use">Sedang Digunakan</option>
                    <option value="Maintenance">Dalam Perbaikan</option>
                    <option value="Retired">Tidak Aktif</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-[#475569] mb-1.5">Odometer Awal (KM)</label>
                  <input
                    type="number"
                    min={0}
                    value={formData.odometer}
                    onChange={e => setFormData({ ...formData, odometer: parseInt(e.target.value) || 0 })}
                    placeholder="misal: 45000"
                    className="w-full h-10 px-3 border border-[#e2e8f0] rounded-xl text-[13px] text-[#0f172a] bg-[#f8fafc] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/20 font-mono font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12px] font-semibold text-[#475569] mb-1.5">Foto Kendaraan</label>
                  <div className="flex items-center gap-3">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoChange}
                      className="hidden"
                      id="photo-upload"
                    />
                    <label htmlFor="photo-upload" className="cursor-pointer h-10 px-3.5 border border-[#e2e8f0] bg-white rounded-xl text-[12px] font-bold text-[#475569] hover:bg-[#f8fafc] transition-colors flex items-center gap-2 flex-1 justify-center">
                      <Icon name="upload" className="text-[16px]" />
                      Unggah Foto
                    </label>
                    {photoPreview && (
                      <img src={photoPreview} alt="Preview" className="w-12 h-10 rounded-lg object-cover border border-[#e2e8f0] shrink-0" />
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-[#475569] mb-1.5">Foto STNK</label>
                  <div className="flex items-center gap-3">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleStnkChange}
                      className="hidden"
                      id="stnk-upload"
                    />
                    <label htmlFor="stnk-upload" className="cursor-pointer h-10 px-3.5 border border-[#e2e8f0] bg-white rounded-xl text-[12px] font-bold text-[#475569] hover:bg-[#f8fafc] transition-colors flex items-center gap-2 flex-1 justify-center">
                      <Icon name="badge" className="text-[16px] text-[#1e3a8a]" />
                      Unggah STNK
                    </label>
                    {stnkPreview && (
                      <img src={stnkPreview} alt="Preview STNK" className="w-12 h-10 rounded-lg object-cover border border-[#e2e8f0] shrink-0" />
                    )}
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#f1f5f9]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="h-10 px-5 border border-[#e2e8f0] hover:bg-[#f8fafc] rounded-xl text-[13px] font-bold text-[#475569] transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={adding}
                  className="h-10 px-6 bg-[#1e3a8a] hover:bg-[#1e40af] text-white rounded-xl text-[13px] font-bold transition-all disabled:opacity-50"
                >
                  {adding ? "Menambahkan..." : "Tambah Kendaraan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isEditModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto animate-fadein">
          <div className="bg-white rounded-2xl w-full max-w-lg overflow-hidden border border-[#e2e8f0] shadow-2xl flex flex-col">
            {/* Header */}
            <div className="px-6 py-4 border-b border-[#f1f5f9] flex justify-between items-center bg-[#f8fafc]">
              <h3 className="text-[16px] font-bold text-[#0f172a]">Edit Kendaraan</h3>
              <button onClick={() => setIsEditModalOpen(false)} className="text-[#94a3b8] hover:text-[#64748b]">
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>
            
            <form onSubmit={handleEditVehicle} className="p-6 space-y-4">
              {editFormError && (
                <div className="p-3 bg-red-50 text-red-600 rounded-xl text-[12px] font-semibold flex items-center gap-2">
                  <Icon name="error" className="text-[16px]" />
                  {editFormError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12px] font-semibold text-[#475569] mb-1.5">Model / Nama Kendaraan</label>
                  <input
                    type="text"
                    required
                    value={editFormData.model}
                    onChange={e => setEditFormData({ ...editFormData, model: e.target.value })}
                    placeholder="misal: Toyota Avanza"
                    className="w-full h-10 px-3 border border-[#e2e8f0] rounded-xl text-[13px] text-[#0f172a] bg-[#f8fafc] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/20"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-[#475569] mb-1.5">Nomor Plat</label>
                  <input
                    type="text"
                    required
                    value={editFormData.plate}
                    onChange={e => setEditFormData({ ...editFormData, plate: e.target.value })}
                    placeholder="misal: B 1234 CD"
                    className="w-full h-10 px-3 border border-[#e2e8f0] rounded-xl text-[13px] text-[#0f172a] bg-[#f8fafc] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12px] font-semibold text-[#475569] mb-1.5">Tipe Kendaraan</label>
                  <select
                    value={editFormData.type}
                    onChange={e => setEditFormData({ ...editFormData, type: e.target.value })}
                    className="w-full h-10 px-3 border border-[#e2e8f0] rounded-xl text-[13px] text-[#0f172a] bg-[#f8fafc] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/20"
                  >
                    {["Sedan", "MPV", "SUV", "Van", "Blind Van", "Truck", "Pick-up", "Bus", "Electric"].map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-[#475569] mb-1.5">Kapasitas</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={editFormData.capacity}
                    onChange={e => setEditFormData({ ...editFormData, capacity: parseInt(e.target.value) || 1 })}
                    className="w-full h-10 px-3 border border-[#e2e8f0] rounded-xl text-[13px] text-[#0f172a] bg-[#f8fafc] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12px] font-semibold text-[#475569] mb-1.5">Status Kendaraan</label>
                  <select
                    value={editFormData.status}
                    onChange={e => setEditFormData({ ...editFormData, status: e.target.value })}
                    className="w-full h-10 px-3 border border-[#e2e8f0] rounded-xl text-[13px] text-[#0f172a] bg-[#f8fafc] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/20"
                  >
                    <option value="Available">Tersedia</option>
                    <option value="In Use">Sedang Digunakan</option>
                    <option value="Maintenance">Dalam Perbaikan</option>
                    <option value="Retired">Tidak Aktif</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-[#475569] mb-1.5">Odometer Terkini (KM)</label>
                  <input
                    type="number"
                    min={0}
                    value={editFormData.odometer}
                    onChange={e => setEditFormData({ ...editFormData, odometer: parseInt(e.target.value) || 0 })}
                    placeholder="misal: 45200"
                    className="w-full h-10 px-3 border border-[#e2e8f0] rounded-xl text-[13px] text-[#0f172a] bg-[#f8fafc] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/20 font-mono font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12px] font-semibold text-[#475569] mb-1.5">Foto Kendaraan (Opsional)</label>
                  <div className="flex items-center gap-3">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleEditPhotoChange}
                      className="hidden"
                      id="edit-photo-upload"
                    />
                    <label htmlFor="edit-photo-upload" className="cursor-pointer h-10 px-3.5 border border-[#e2e8f0] bg-white rounded-xl text-[12px] font-bold text-[#475569] hover:bg-[#f8fafc] transition-colors flex items-center gap-2 flex-1 justify-center">
                      <Icon name="upload" className="text-[16px]" />
                      Unggah Foto
                    </label>
                    {editPhotoPreview && (
                      <img src={editPhotoPreview} alt="Preview" className="w-12 h-10 rounded-lg object-cover border border-[#e2e8f0] shrink-0" />
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-[#475569] mb-1.5">Foto STNK (Opsional)</label>
                  <div className="flex items-center gap-3">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleEditStnkChange}
                      className="hidden"
                      id="edit-stnk-upload"
                    />
                    <label htmlFor="edit-stnk-upload" className="cursor-pointer h-10 px-3.5 border border-[#e2e8f0] bg-white rounded-xl text-[12px] font-bold text-[#475569] hover:bg-[#f8fafc] transition-colors flex items-center gap-2 flex-1 justify-center">
                      <Icon name="badge" className="text-[16px] text-[#1e3a8a]" />
                      Unggah STNK
                    </label>
                    {editStnkPreview && (
                      <img src={editStnkPreview} alt="Preview STNK" className="w-12 h-10 rounded-lg object-cover border border-[#e2e8f0] shrink-0" />
                    )}
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#f1f5f9]">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="h-10 px-5 border border-[#e2e8f0] hover:bg-[#f8fafc] rounded-xl text-[13px] font-bold text-[#475569] transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={updating}
                  className="h-10 px-6 bg-[#1e3a8a] hover:bg-[#1e40af] text-white rounded-xl text-[13px] font-bold transition-all disabled:opacity-50"
                >
                  {updating ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* STNK Lightbox Modal */}
      {stnkLightbox && (
        <div className="fixed inset-0 bg-black/75 z-[99999] flex items-center justify-center p-4 animate-fadein" onClick={() => setStnkLightbox(null)}>
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl relative animate-fadein" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-800">Foto STNK Kendaraan</h3>
                <p className="text-xs text-slate-400">{stnkLightbox.vehicle.model} • Plat: {stnkLightbox.vehicle.plate}</p>
              </div>
              <button onClick={() => setStnkLightbox(null)} className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 hover:bg-slate-200 cursor-pointer">
                <Icon name="close" className="text-lg" />
              </button>
            </div>

            <div className="bg-slate-900 rounded-2xl overflow-hidden flex items-center justify-center p-2 min-h-[220px]">
              <img
                src={stnkLightbox.url}
                alt={`STNK ${stnkLightbox.vehicle.model}`}
                className="max-h-[380px] w-auto object-contain rounded-lg shadow-md"
              />
            </div>

            <div className="flex justify-between items-center pt-2">
              <span className="text-[11px] text-slate-400 italic">Dokumen resmi STNK armada operasional</span>
              <button
                onClick={() => setStnkLightbox(null)}
                className="px-5 py-2 bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs rounded-xl transition cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}