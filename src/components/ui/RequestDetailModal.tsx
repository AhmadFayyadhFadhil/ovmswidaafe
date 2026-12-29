import { useState } from "react";
import { Icon } from "./Icon";
import { PriorityBadge } from "../layout/PriorityBadge";
import type { FleetRequest } from "../../types";
import { useAuthContext } from "@/auth/authContext";
import { exportRequestPDF } from "@/utils/exportHelper";
import { requestService } from "@/services/modules/requestService";
import { ConfirmModal } from "./ConfirmModal";
import { getNonTodayScheduleWarning } from "@/pages/driver/dasboard/Assignments";
import { buildApproverApprovalLink, buildApproverWaUrl } from "@/utils/whatsappHelper";
import { formatRequestSchedule } from "@/utils/formatDate";

interface RequestDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  request: FleetRequest | any | null;
  onApprove?: (id: string) => Promise<void>;
  onReject?: (id: string, notes: string) => Promise<void>;
}

export function RequestDetailModal({
  isOpen,
  onClose,
  request,
  onApprove,
  onReject,
}: RequestDetailModalProps) {
  const { user } = useAuthContext();
  const [isConfirmRejectOpen, setIsConfirmRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [isConfirmCompleteOpen, setIsConfirmCompleteOpen] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const [completionNotes, setCompletionNotes] = useState("");
  const [previewFile, setPreviewFile] = useState<any | null>(null);
  const [isQrZoomed, setIsQrZoomed] = useState(false);
  const [isApproving, setIsApproving] = useState(false);
  const [localStartKm, setLocalStartKm] = useState<number | null>(null);
  const [startKmInput, setStartKmInput] = useState<string>("");
  const [linkCopied, setLinkCopied] = useState(false);
  const [isSavingStartKm, setIsSavingStartKm] = useState(false);
  const [isEditingStartKm, setIsEditingStartKm] = useState(false);
  const [showResetStart, setShowResetStart] = useState(false);
  const [resetReason, setResetReason] = useState("");
  const [isResettingStart, setIsResettingStart] = useState(false);
  const [nonTodayKmConfirm, setNonTodayKmConfirm] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    kmVal: number;
  }>({
    isOpen: false,
    title: "",
    message: "",
    kmVal: 0,
  });

  const executeSaveStartKm = async (val: number) => {
    try {
      setIsSavingStartKm(true);
      await requestService.recordStartKm(String(request?.id), val);
      setLocalStartKm(val);
      if (request) request.start_km = val;
      setIsEditingStartKm(false);
    } catch (err: any) {
      const errorMsg = err.response?.data?.message || "Gagal menyimpan KM awal.";
      const isLockError = errorMsg.includes("masih aktif") || errorMsg.includes("KM Akhir");
      if (isLockError && request) {
        request.pending_previous_trip = {
          is_locked: true,
          message: errorMsg,
        };
      }
      setAlertModal({
        isOpen: true,
        title: isLockError ? "Kendaraan Masih Bertugas" : "Gagal Menyimpan KM Awal",
        message: errorMsg,
        variant: "warning",
      });
    } finally {
      setIsSavingStartKm(false);
    }
  };
  const [alertModal, setAlertModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    variant: "warning" | "danger" | "success" | "info";
    onDismiss?: () => void;
  }>({
    isOpen: false,
    title: "",
    message: "",
    variant: "warning",
  });

  if (!isOpen || !request) return null;

  const isSplitTrip = request.trip_mode === 'split_drop_pickup';
  const rawStartKm = isSplitTrip
    ? (request.departure_start_km ?? request.start_km)
    : (request.start_km ?? request.operational_trip?.start_km ?? (Array.isArray(request.operational_trips) && request.operational_trips[0]?.start_km) ?? (Array.isArray(request.itineraries) && request.itineraries[0]?.start_km));
  const startKm = localStartKm ?? rawStartKm;
  const endKm = isSplitTrip
    ? (request.return_end_km ?? request.end_km)
    : (request.end_km ?? request.operational_trip?.end_km ?? (Array.isArray(request.operational_trips) && request.operational_trips[0]?.end_km) ?? (Array.isArray(request.itineraries) && request.itineraries[request.itineraries.length - 1]?.end_km));
  const totalKm = isSplitTrip
    ? (((request.departure_total_km ?? 0) + (request.return_total_km ?? 0)) || request.total_km)
    : (request.total_km ?? request.operational_trip?.total_km ?? (Array.isArray(request.operational_trips) && request.operational_trips[0]?.total_km) ?? ((startKm && endKm) ? Math.max(0, Number(endKm) - Number(startKm)) : null));

  const isTripInternal = !request.is_external;
  const isKmRecorded = Boolean(startKm && Number(startKm) > 0);
  const isPdfDisabled = isTripInternal && !isKmRecorded;

  const formatScanTime = (dtStr: string | null | undefined) => {
    if (!dtStr) return "";
    try {
      if (/^\d{2}-\d{2}-\d{4} \d{2}:\d{2}/.test(dtStr)) return dtStr;
      const cleanStr = String(dtStr).replace('Z', '').replace('T', ' ');
      const [datePart, timePart] = cleanStr.split(' ');
      if (datePart && timePart) {
        const [y, m, d] = datePart.split('-');
        const [h, min] = timePart.split(':');
        if (y && m && d && h && min) {
          return `${d}-${m}-${y} ${h}:${min}`;
        }
      }
      return dtStr;
    } catch (e) {
      return dtStr;
    }
  };

  const getStatusStyle = (rawStatus: string | undefined) => {
    switch (rawStatus) {
      case "completed":
        return "bg-green-50 text-green-700 border-green-200";
      case "rejected":
        return "bg-red-50 text-red-700 border-red-200";
      case "on_going":
        return "bg-blue-50 text-blue-700 border-blue-200";
      case "driver_assigned":
        return "bg-purple-50 text-purple-700 border-purple-200";
      case "assigned_by_ga":
        return "bg-[#f5f3ff] text-[#7c3aed] border-[#ddd6fe]";
      default:
        return "bg-amber-50 text-amber-700 border-amber-200";
    }
  };

  const getApprovalRoleLabel = (role: string) => {
    const labels: Record<string, string> = {
      dept_head: "Dep Head",
      hrd_head: "GA & HRD",
      ga_head: "GA & HRD",
      ga_coordinator: "GA & HRD",
      ga_team: "GA Team Backup",
      "GA Team Backup": "GA Team Backup",
    };
    return labels[role] || (role === "ga_team" ? "GA Team Backup" : role);
  };

  const getStageLabel = (rawStatus: string | undefined, mappedStatus: string) => {
    switch (rawStatus) {
      case "submitted":
        return "MENUNGGU PERSETUJUAN DEP HEAD";
      case "approved_department":
        return "MENUNGGU ALOKASI KOORDINATOR DRIVER";
      case "assigned_by_ga":
        return "MENUNGGU REVIEW GA KOORDINATOR";
      case "waiting_driver":
        return "MENUNGGU KONFIRMASI";
      case "driver_assigned":
        return "TERJADWAL / SIAP JALAN";
      case "on_going":
        return "SEDANG PERJALANAN";
      case "completed":
        return "SELESAI";
      case "rejected":
        return "DITOLAK";
      default:
        return mappedStatus;
    }
  };



  const handleConfirmRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectReason.trim() || !onReject) return;
    await onReject(request.id, rejectReason.trim());
    setIsConfirmRejectOpen(false);
    setRejectReason("");
    onClose();
  };

  const isExternalOneWay = !!(request.is_external && (request.external_trip_type === "one_way" || !request.is_return_to_factory));
  const isTripEnRoute = (request.rawStatus === "on_going" || request.status === "on_going" || (!!request.security_checked_out_at && !request.security_checked_in_at)) && !["completed", "rejected", "cancelled"].includes(request.rawStatus || "");
  const isEligibleToComplete = isExternalOneWay && isTripEnRoute;
  const canUserComplete = !!(
    user?.id === request.userId ||
    user?.id === request.user_id ||
    user?.id === request.requestedById ||
    user?.role === "gahrd" ||
    user?.role === "admin" ||
    user?.roles?.some(r => ["GA", "Admin", "HRD", "Superadmin"].includes(r))
  );

  const handleConfirmCompleteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCompleting(true);
    try {
      await requestService.complete(request.id);
      setIsConfirmCompleteOpen(false);
      setAlertModal({
        isOpen: true,
        title: "Perjalanan Selesai",
        message: "Perjalanan sewa eksternal (drop-off) berhasil diselesaikan!",
        variant: "success",
        onDismiss: () => {
          onClose();
          if (typeof window !== 'undefined' && window.location) {
            window.location.reload();
          }
        },
      });
    } catch (err: any) {
      setAlertModal({
        isOpen: true,
        title: "Gagal Menyelesaikan Perjalanan",
        message: err.response?.data?.message || "Gagal menyelesaikan perjalanan.",
        variant: "danger",
      });
    } finally {
      setIsCompleting(false);
    }
  };

  const isAdminUser = Boolean(
    user?.role === "admin" ||
    user?.roles?.some((r: string) => r.toLowerCase().includes("admin"))
  );

  const rawStatus = request.rawStatus || request.status || "";
  const isApproverEligible = Boolean(
    onApprove && (
      (request.canApprove && !["completed", "rejected", "cancelled", "on_going", "driver_assigned", "waiting_driver", "assigned_by_ga", "approved_hrd_ga", "approved_department"].includes(rawStatus)) ||
      (isAdminUser && ["submitted", "approved_department", "assigned_by_ga"].includes(rawStatus))
    )
  );

  let adminStageDescription = "";
  let approveButtonText = "Setujui Permintaan";
  if (isAdminUser) {
    if (rawStatus === "submitted") {
      adminStageDescription = "Tahap 1: Mewakili Kepala Departemen (Kadep)";
      approveButtonText = "Setujui (Mewakili Kadep)";
    } else if (rawStatus === "approved_department") {
      adminStageDescription = "Tahap 2: Mewakili Koordinator Driver / Alokasi Armada";
      approveButtonText = "Setujui (Mewakili Koordinator)";
    } else if (rawStatus === "assigned_by_ga") {
      adminStageDescription = "Tahap 3: Mewakili Persetujuan Akhir GA / HRD";
      approveButtonText = "Setujui Final (Mewakili GA)";
    }
  }

  const passengers = request.passengers || [];
  const approvals = request.approvals || [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-2 sm:p-4 md:p-6 animate-fadein">
      <div className="bg-white w-full max-w-4xl lg:max-w-5xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] border border-slate-100 relative my-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2 flex-wrap min-w-0">
            <span className="text-[16px] sm:text-[18px] font-extrabold text-slate-800">Detail Permintaan</span>
            <span className="text-[11px] sm:text-[12px] font-extrabold text-blue-800 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded-md">
              #REQ-{request.id}
            </span>
            {Array.isArray(request.itineraries) && request.itineraries.length > 0 ? (
              <span className="text-[10px] sm:text-[11px] font-extrabold text-purple-800 bg-purple-50 border border-purple-200 px-2.5 py-0.5 rounded-md flex items-center gap-1">
                <Icon name="event_repeat" className="text-[14px]" /> MULTI-DAY ({request.itineraries.length} HARI)
              </span>
            ) : (
              <span className="text-[10px] sm:text-[11px] font-semibold text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md">
                Reguler (1 Hari)
              </span>
            )}
          </div>
          <div className="flex items-center justify-end gap-1.5 shrink-0 self-end sm:self-auto">
            {/* Direct Official PDF Download */}
            <button
              onClick={() => {
                if (isPdfDisabled) return;
                exportRequestPDF({
                  ...request,
                  start_km: startKm ?? request.start_km,
                });
              }}
              disabled={isPdfDisabled}
              title={
                isPdfDisabled
                  ? "Unduh Surat Tugas terkunci: Driver wajib mengisi KM Awal kendaraan terlebih dahulu."
                  : "Unduh Surat Tugas (PDF Resmi)"
              }
              className={`flex items-center gap-1.5 h-8 px-2.5 sm:px-3 rounded-lg border transition-all text-[11px] font-bold shadow-2xs ${
                isPdfDisabled
                  ? "bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed opacity-60"
                  : "bg-red-50 text-red-700 hover:bg-red-100 border-red-200 cursor-pointer active:scale-95"
              }`}
            >
              <Icon name={isPdfDisabled ? "lock" : "picture_as_pdf"} className={`text-[15px] ${isPdfDisabled ? "text-slate-400" : "text-red-600"}`} />
              <span>Unduh Surat Tugas</span>
            </button>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors flex items-center justify-center cursor-pointer"
            >
              <Icon name="close" className="text-[19px]" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Forward WA Reminder Banner (when waiting Dept Head and viewer is not acting inside Approve modal) */}
          {rawStatus === "submitted" && !isApproverEligible && (
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-emerald-950 shadow-2xs">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#25D366] text-white flex items-center justify-center shrink-0 shadow-xs">
                  <Icon name="chat" className="text-[19px]" />
                </div>
                <div className="text-xs min-w-0">
                  <div className="font-bold text-[13px]">
                    Menunggu ACC Kepala Departemen{request.dept_head_name ? ` (${request.dept_head_name})` : ""}
                  </div>
                  <div className="text-emerald-800/80 font-medium mt-0.5">
                    Butuh respon cepat? Teruskan link persetujuan ini langsung ke WhatsApp pribadi beliau.
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(buildApproverApprovalLink(request.id));
                    setLinkCopied(true);
                    setTimeout(() => setLinkCopied(false), 2000);
                  }}
                  className="h-9 px-3 bg-white hover:bg-slate-50 text-slate-700 border border-emerald-200 rounded-xl text-[12px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <Icon name={linkCopied ? "check" : "content_copy"} className="text-[15px]" />
                  {linkCopied ? "Link Disalin" : "Salin Link"}
                </button>
                <a
                  href={buildApproverWaUrl(request)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-9 px-4 bg-[#25D366] hover:bg-[#20bd5a] text-white rounded-xl text-[12px] font-extrabold flex items-center gap-1.5 shadow-xs transition-all cursor-pointer whitespace-nowrap"
                >
                  <Icon name="chat" className="text-[15px]" />
                  Kirim Link via WA
                </a>
              </div>
            </div>
          )}

          {/* Review Banner for Approver */}
          {isApproverEligible && onApprove && (
            <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-2xl flex items-center gap-3.5 text-blue-900 shadow-2xs">
              <div className="w-10 h-10 rounded-xl bg-[#1e3a8a] text-white flex items-center justify-center flex-shrink-0 shadow-xs">
                <Icon name="fact_check" className="text-[22px]" />
              </div>
              <div className="text-xs">
                <div className="font-bold text-[13.5px] text-[#0f2a5e]">
                  {isAdminUser ? `Pengecekan & Persetujuan Khusus Administrator (${adminStageDescription || 'Multi-Approval'})` : "Pengecekan Ulang Pengajuan Kendaraan"}
                </div>
                <div className="text-blue-700 font-medium mt-0.5 leading-relaxed">
                  {isAdminUser
                    ? "Sebagai Administrator, Anda berwenang melakukan persetujuan independen pada tahap ini atau mewakili pejabat terkait secara langsung."
                    : "Silakan periksa kembali rincian perjalanan, jadwal keberangkatan, dan daftar penumpang di bawah ini sebelum memberikan persetujuan resmi."}
                </div>
              </div>
            </div>
          )}

          {/* Section Rincian Perjalanan Gabungan (Shared Ride) */}
          {(request.is_pooled || request.pool_group_id) && (
            <div className="p-4 sm:p-5 bg-gradient-to-br from-indigo-50/90 to-blue-50/80 border border-indigo-200 rounded-2xl space-y-3.5 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-indigo-100">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-indigo-700 text-white flex items-center justify-center shadow-xs shrink-0">
                    <Icon name="groups" className="text-[20px]" />
                  </div>
                  <div>
                    <div className="text-[14px] font-extrabold text-indigo-950 flex items-center gap-2 flex-wrap">
                      <span>Rincian Perjalanan Gabungan (Shared Ride)</span>
                      <span className="text-[10px] font-bold uppercase tracking-wider bg-indigo-100 text-indigo-700 border border-indigo-300 px-2 py-0.5 rounded-full">
                        {request.pooled_requests?.length || 2} Tiket Tergabung
                      </span>
                    </div>
                    <div className="text-[11px] text-indigo-700 font-medium mt-0.5">
                      Permohonan ini menggunakan 1 armada kendaraan operasional bersama penumpang dari permohonan lain.
                    </div>
                  </div>
                </div>

                {request.master_pool_qr && (
                  <div className="flex items-center gap-1.5 self-start sm:self-auto bg-white border border-indigo-200 px-2.5 py-1 rounded-lg shadow-2xs">
                    <Icon name="qr_code_2" className="text-[16px] text-indigo-600" />
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Master QR:</span>
                    <span className="text-[11px] font-mono font-extrabold text-indigo-900">{request.master_pool_qr}</span>
                  </div>
                )}
              </div>

              {/* Daftar Rombongan Permohonan */}
              {Array.isArray(request.pooled_requests) && request.pooled_requests.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {request.pooled_requests.map((pr: any) => {
                    const isCurrent = String(pr.id) === String(request.id);
                    return (
                      <div
                        key={pr.id}
                        className={`p-3.5 rounded-xl border transition-all ${
                          isCurrent
                            ? "bg-white border-indigo-300 shadow-sm ring-1 ring-indigo-200"
                            : "bg-white/80 border-indigo-100 hover:border-indigo-200"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-2 pb-2 border-b border-slate-100">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-[12px] font-extrabold text-slate-900 truncate">
                              #{pr.id} {pr.user_name || pr.employee || "Pemohon"}
                            </span>
                            {isCurrent && (
                              <span className="text-[9px] font-extrabold uppercase bg-blue-100 text-blue-800 px-1.5 py-0.5 rounded">
                                Tiket Ini
                              </span>
                            )}
                          </div>
                          <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                            {pr.department_name || "-"}
                          </span>
                        </div>

                        <div className="space-y-1.5 text-[11.5px]">
                          <div className="flex items-start gap-1.5">
                            <Icon name="location_on" className="text-[13px] text-blue-600 shrink-0 mt-0.5" />
                            <span className="text-slate-500 shrink-0 font-medium">Tujuan:</span>
                            <span className="font-bold text-slate-800 truncate" title={pr.destination_place || pr.destination_city || "-"}>
                              {pr.destination_place || pr.destination_city || "-"}
                            </span>
                          </div>

                          <div className="flex items-start gap-1.5">
                            <Icon name="assignment" className="text-[13px] text-slate-400 shrink-0 mt-0.5" />
                            <span className="text-slate-500 shrink-0 font-medium">Keperluan:</span>
                            <span className="font-semibold text-slate-700 truncate" title={pr.purpose || "-"}>
                              {pr.purpose || "-"}
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <Icon name="schedule" className="text-[13px] text-slate-400 shrink-0" />
                            <span className="text-slate-500 shrink-0 font-medium">Jadwal:</span>
                            <span className="font-semibold text-slate-800">
                              {formatRequestSchedule(pr)}
                            </span>
                          </div>

                          <div className="flex items-start gap-1.5">
                            <Icon name="group" className="text-[13px] text-slate-400 shrink-0 mt-0.5" />
                            <span className="text-slate-500 shrink-0 font-medium">Penumpang:</span>
                            <span className="font-bold text-slate-800">
                              {pr.passenger_count || 1} Orang
                              {Array.isArray(pr.passengers) && pr.passengers.length > 0 && (
                                <span className="font-normal text-slate-500 text-[10.5px] ml-1">
                                  ({pr.passengers.map((p: any) => p.name).join(", ")})
                                </span>
                              )}
                            </span>
                          </div>

                          {/* Sesi Penjemputan jika split trip */}
                          {pr.trip_mode === "split_drop_pickup" && (
                            <div className="mt-2 pt-2 border-t border-dashed border-slate-200 text-[10.5px] bg-slate-50 p-2 rounded-lg space-y-1">
                              <div className="font-bold text-slate-700 flex items-center gap-1">
                                <Icon name="sync" className="text-[12px] text-amber-600" />
                                <span>Alokasi Sesi Penjemputan (Sesi 2):</span>
                              </div>
                              <div className="text-slate-600 pl-4 space-y-0.5">
                                <div>Supir: <span className="font-bold text-slate-800">{pr.return_driver_name || "Belum Ditugaskan"}</span></div>
                                <div>Armada: <span className="font-bold text-slate-800">{pr.return_vehicle_name || "-"}</span></div>
                                {pr.return_departure_time && (
                                  <div>Waktu Jemput: <span className="font-bold text-slate-800">{pr.return_departure_time}</span></div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-3 bg-white/70 rounded-xl border border-indigo-100 text-xs text-indigo-900 font-medium">
                  Rombongan penugasan gabungan telah terdaftar di bawah Master QR yang sama.
                </div>
              )}

              {/* Driver Operational Note */}
              <div className="text-[11px] text-slate-600 bg-white/70 border border-indigo-100 rounded-xl p-2.5 flex items-start gap-2">
                <Icon name="info" className="text-[14px] text-indigo-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Instruksi Operasional Driver:</strong> Supir bertugas melayani seluruh permohonan dalam rombongan di atas. Pastikan seluruh penumpang telah berada di armada sebelum keberangkatan dan antarkan sesuai titik tujuan masing-masing.
                </span>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Left Column: Requester & Trip Details (Span 2) */}
            <div className="md:col-span-2 space-y-5">
              {/* Rejection / Cancellation Alert Banner */}
              {(request.rawStatus === "rejected" || request.rawStatus === "cancelled" || request.rejected_reason || request.rejectedReason) && (() => {
                const isCancelled = request.rawStatus === "cancelled";
                let actorName = "";
                let reasonText = request.rejected_reason || request.rejectedReason || "";

                if (isCancelled) {
                  let rawActor = request.cancelled_by_name || request.cancelledByName || request.cancelled_by?.name || "";
                  const rejApproval = request.approvals?.find((a: any) => a.status === "rejected" || a.status === "cancelled");
                  
                  if (rejApproval && rejApproval.approver?.name) {
                    actorName = `${rejApproval.approver.name} (${getApprovalRoleLabel(rejApproval.role)})`;
                    if (!reasonText && rejApproval.notes) reasonText = rejApproval.notes;
                  } else if (rawActor) {
                    const reqName = request.employee || request.requested_by?.name || "";
                    if (reqName && rawActor.toLowerCase().trim() === reqName.toLowerCase().trim()) {
                      actorName = `${rawActor} (Pemohon)`;
                    } else {
                      actorName = rawActor;
                    }
                  } else {
                    actorName = request.employee || request.requested_by?.name || "Pemohon";
                  }
                } else {
                  let rawActor = request.cancelled_by_name || request.cancelledByName || request.cancelled_by?.name || "";
                  const rejApproval = request.approvals?.find((a: any) => a.status === "rejected" || a.status === "cancelled");
                  const rejAssignment = request.assignments?.find((a: any) => a.status === "rejected");

                  if (rejApproval && rejApproval.approver?.name) {
                    actorName = `${rejApproval.approver.name} (${getApprovalRoleLabel(rejApproval.role)})`;
                    if (!reasonText && rejApproval.notes) reasonText = rejApproval.notes;
                  } else if (rejAssignment && rejAssignment.driver_name) {
                    actorName = `${rejAssignment.driver_name} (Driver)`;
                    if (!reasonText && rejAssignment.reject_reason) reasonText = rejAssignment.reject_reason;
                  } else if (rawActor) {
                    actorName = rawActor;
                  } else {
                    actorName = "Dep Head / GA";
                  }
                }

                if (!reasonText) {
                  reasonText = request.notes || "Tidak ada catatan alasan tertulis.";
                }

                return (
                  <div className="p-4 bg-red-50 border-2 border-red-200 rounded-xl mb-2 shadow-xs">
                    <div className="flex items-center gap-2 text-red-800 font-bold text-[14px] mb-1.5">
                      <Icon name="cancel" className="text-[20px] text-red-600" />
                      <span>{isCancelled ? "Permintaan Dibatalkan" : "Permintaan Ditolak"}</span>
                    </div>
                    <div className="text-[12.5px] text-red-800 font-medium leading-relaxed pl-7 space-y-0.5">
                      <div>
                        <span className="font-bold">Di{isCancelled ? "batalkan" : "tolak"} Oleh: </span>
                        <span className="font-semibold text-red-950">{actorName}</span>
                      </div>
                      <div>
                        <span className="font-bold">Alasan: </span>
                        <span className="italic font-semibold text-red-900">"{reasonText}"</span>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Requester Profile */}
              <div>
                <h4 className="text-[11px] font-extrabold tracking-wider text-slate-400 uppercase mb-2">
                  Informasi Pemohon
                </h4>
                <div className="flex items-center gap-3 p-3 bg-slate-50 border border-slate-100 rounded-xl">
                  <div className="w-10 h-10 rounded-full bg-blue-800 text-white flex items-center justify-center font-bold text-[16px]">
                    {request.employee ? request.employee[0].toUpperCase() : "E"}
                  </div>
                  <div>
                    <div className="text-[14px] font-bold text-slate-800">{request.employee}</div>
                    <div className="text-[12px] text-slate-500">{request.email || "No Email"}</div>
                    <div className="text-[11px] font-semibold text-slate-400 mt-0.5">
                      Departemen: {request.department}
                    </div>
                    {(() => {
                      const reqPhone = request.userPhone || request.requested_by?.phone || request.user_phone || request.phone || '';
                      const cleanReqPhone = reqPhone ? String(reqPhone).replace(/[^0-9]/g, '') : '';
                      return (
                        <a
                          href={cleanReqPhone ? `https://wa.me/${cleanReqPhone}` : '#'}
                          target="_blank"
                          rel="noreferrer"
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all mt-1.5 cursor-pointer ${
                            cleanReqPhone
                              ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs'
                              : 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                          }`}
                          onClick={(e) => { if (!cleanReqPhone) e.preventDefault(); }}
                        >
                          <Icon name="chat" className="text-xs" />
                          <span>Hubungi WA Pemohon {cleanReqPhone ? `(${reqPhone})` : '(No HP tidak ada)'}</span>
                        </a>
                      );
                    })()}
                  </div>
                </div>
              </div>

              {/* Trip details */}
              <div>
                <h4 className="text-[11px] font-extrabold tracking-wider text-slate-400 uppercase mb-2">
                  Detail Perjalanan
                </h4>
                <div className="space-y-3 p-4 bg-slate-50/50 border border-slate-100 rounded-xl">
                  <div>
                    <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Tujuan</div>
                    <div className="text-[14px] font-semibold text-slate-800 flex items-start gap-1 mt-0.5">
                      <Icon name="location_on" className="text-[16px] text-blue-800 mt-0.5 flex-shrink-0" />
                      {request.destination}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                    <div>
                      <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Jadwal Perjalanan</div>
                      <div className="text-[13px] font-semibold text-slate-800 mt-0.5 flex items-start gap-1">
                        <Icon name="calendar_month" className="text-[15px] text-slate-500 mt-0.5 shrink-0" />
                        <div>
                          <div>{formatRequestSchedule(request)}</div>
                          {request.trip_mode === "split_drop_pickup" && request.return_departure_time && (
                            <div className="text-[11px] font-bold text-amber-700 mt-0.5">
                              Sesi Jemput: {String(request.return_departure_time).slice(11, 16) || String(request.return_departure_time)} WIB
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div>
                      <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Penyedia Fleet / Tipe</div>
                      <div className="text-[13px] font-semibold text-slate-800 mt-0.5">
                        {Array.isArray(request.itineraries) && request.itineraries.length > 0 
                          ? `Multi-Day Itinerary (${request.itineraries.length} Hari)`
                          : (request.is_external ? "Pihak Ketiga (Sewa)" : "Armada Internal")
                        }
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                    <div>
                      <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Keperluan</div>
                      <div className="text-[13px] font-semibold text-slate-700 mt-0.5">
                        {request.purpose || "-"}
                      </div>
                    </div>

                    <div>
                      <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                        {user?.role === "driver" ? "Catatan Penugasan (GA Notes)" : "Catatan Tambahan (Notes)"}
                      </div>
                      <div className="text-[13px] font-semibold text-slate-700 mt-0.5">
                        {(() => {
                          if (user?.role === "driver" && request.assignments) {
                            const myAsg = request.assignments.find((a: any) => String(a.driver_id) === String(user.id));
                            if (myAsg) return myAsg.notes || "-";
                          }
                          return request.notes || "-";
                        })()}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2 pt-2 border-t border-slate-100/50 mt-2">
                    <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Dokumen Terlampir</div>
                    <div className="flex flex-wrap gap-2 mt-0.5">
                      {(() => {
                        const stored = localStorage.getItem(`request_attachments_${request.id}`);
                        const files = stored ? JSON.parse(stored) : [];
                        if (files.length === 0) {
                          return (
                            <span className="text-[11.5px] text-slate-400 italic">Tidak ada dokumen dilampirkan.</span>
                          );
                        }
                        return files.map((f: any, fi: number) => (
                          <div 
                            key={fi} 
                            onClick={() => setPreviewFile(f)}
                            className="flex items-center gap-1.5 text-[11px] text-[#00236f] bg-[#e5eeff] px-2.5 py-1.5 rounded-lg border border-[#e2e8f0] cursor-pointer hover:bg-[#d4e4ff] transition-colors"
                            title="Klik untuk pratinjau dokumen"
                          >
                            <Icon name="attach_file" className="text-[13px] text-[#00236f]" />
                            <span className="font-semibold">{f.name}</span>
                            <span className="text-[9px] text-[#64748b]">({(f.size / 1024 / 1024).toFixed(2)} MB)</span>
                          </div>
                        ));
                      })()}

                      {request.itinerary_file_url && (
                        <a
                          href={request.itinerary_file_url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1.5 text-[11px] text-blue-700 bg-blue-50 px-2.5 py-1.5 rounded-lg border border-blue-200 hover:bg-blue-100 transition-colors font-bold"
                        >
                          <Icon name="assignment" className="text-[14px]" />
                          <span>Lihat Form Physical Itinerary</span>
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Overtime Badge if present */}
                  {request.is_overtime && (
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between text-amber-900 text-[12px]">
                      <div className="flex items-center gap-2 font-bold">
                        <Icon name="more_time" className="text-amber-600 text-lg" />
                        <span>Perjalanan Ini Memiliki Jam Lembur (Terhitung Setelah 16:30 WIB)</span>
                      </div>
                      <span className="bg-amber-600 text-white px-2.5 py-1 rounded-lg text-[11px] font-extrabold uppercase">
                        {request.overtime_formatted}
                      </span>
                    </div>
                  )}

                  {/* Odometer Section if recorded (internal fleet only) */}
                  {(startKm || endKm) && !request.is_external && (
                    <div className="p-3.5 bg-blue-50/70 border border-blue-200/80 rounded-2xl space-y-2.5">
                      <div className="flex items-center justify-between border-b border-blue-200/70 pb-2">
                        <div className="text-[11px] font-extrabold text-[#00236f] uppercase tracking-wider flex items-center gap-1.5">
                          <Icon name="speed" className="text-base text-blue-600" />
                          <span>Rincian Odometer & Jarak Tempuh</span>
                        </div>
                        {totalKm ? (
                          <span className="bg-emerald-600 text-white px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase">
                            Total: {Number(totalKm).toLocaleString('id-ID')} KM
                          </span>
                        ) : null}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-center">
                        <div className="bg-white p-2.5 rounded-xl border border-blue-100 shadow-2xs">
                          <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">KM Keluar (Awal)</div>
                          <div className="text-sm font-extrabold text-slate-800 mt-0.5">
                            {startKm ? `${Number(startKm).toLocaleString('id-ID')} km` : "-"}
                          </div>
                        </div>

                        <div className="bg-white p-2.5 rounded-xl border border-blue-100 shadow-2xs">
                          <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">KM Masuk (Akhir)</div>
                          <div className="text-sm font-extrabold text-slate-800 mt-0.5">
                            {endKm ? `${Number(endKm).toLocaleString('id-ID')} km` : "-"}
                          </div>
                        </div>

                        <div className="bg-white p-2.5 rounded-xl border border-blue-100 shadow-2xs">
                          <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Total Jarak Tempuh</div>
                          <div className="text-sm font-extrabold text-blue-700 mt-0.5">
                            {totalKm ? `${Number(totalKm).toLocaleString('id-ID')} km` : "-"}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Multi-Day Itinerary List Breakdown */}
                  {Array.isArray(request.itineraries) && request.itineraries.length > 0 && (
                    <div className="pt-2 border-t border-slate-100 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="text-[11px] text-blue-900 font-extrabold uppercase tracking-wider flex items-center gap-1.5">
                          <Icon name="calendar_month" className="text-base text-blue-600" /> Rincian Itinerary Multi-Hari ({request.itineraries.length} Hari)
                        </div>
                      </div>
                      <div className="space-y-2">
                        {request.itineraries.map((it: any, idx: number) => {
                          const isOverallCompleted = request.rawStatus === 'completed' || request.status === 'completed';
                          const mStatus = isOverallCompleted ? 'completed' : (it.morning_status || (it.status === 'completed' ? 'completed' : 'scheduled'));
                          const aStatus = isOverallCompleted ? 'completed' : (it.afternoon_status || (it.status === 'completed' ? 'completed' : 'scheduled'));

                          return (
                          <div key={it.id || idx} className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-[12px]">
                            <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
                              <span className="font-extrabold text-[#00236f] flex items-center gap-1.5">
                                <Icon name="calendar_today" className="text-xs text-[#00236f]" />
                                <span>Hari ke-{idx + 1}: {it.date ? new Date(it.date).toLocaleDateString("id-ID", { weekday: 'long', day: '2-digit', month: 'short', year: 'numeric' }) : `Hari ${idx+1}`}</span>
                              </span>
                              {it.is_overtime && (
                                <span className="text-[10px] bg-red-600 text-white font-extrabold px-2 py-0.5 rounded-full uppercase flex items-center gap-1">
                                  <Icon name="schedule" className="text-[11px]" /> Lembur {it.overtime_formatted}
                                </span>
                              )}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {/* Schedule 1 */}
                              <div className="p-2 bg-white rounded-lg border border-slate-100 space-y-1">
                                <div className="flex items-center justify-between">
                                  <div className="text-[10px] text-slate-400 font-bold uppercase">Jadwal / Sesi 1 (Pagi)</div>
                                  <span className={`text-[9px] font-extrabold px-1.5 py-0.2 rounded ${
                                    mStatus === 'completed' ? 'bg-emerald-100 text-emerald-800' :
                                    mStatus === 'on_going' ? 'bg-amber-100 text-amber-800 animate-pulse' :
                                    'bg-slate-100 text-slate-500'
                                  }`}>
                                    {mStatus === 'completed' ? 'Selesai' : mStatus === 'on_going' ? 'Sedang Berjalan' : 'Terjadwal'}
                                  </span>
                                </div>
                                <div className="font-semibold text-slate-700">{it.morning_time || "N.A"} - {it.morning_destination || "N.A"}</div>
                              </div>
                              {/* Schedule 2 */}
                              <div className="p-2 bg-white rounded-lg border border-slate-100 space-y-1">
                                <div className="flex items-center justify-between">
                                  <div className="text-[10px] text-slate-400 font-bold uppercase">Jadwal / Sesi 2 (Sore)</div>
                                  {it.afternoon_destination ? (
                                    <span className={`text-[9px] font-extrabold px-1.5 py-0.2 rounded ${
                                      aStatus === 'completed' ? 'bg-emerald-100 text-emerald-800' :
                                      aStatus === 'on_going' ? 'bg-amber-100 text-amber-800 animate-pulse' :
                                      'bg-slate-100 text-slate-500'
                                    }`}>
                                      {aStatus === 'completed' ? 'Selesai' : aStatus === 'on_going' ? 'Sedang Berjalan' : 'Terjadwal'}
                                    </span>
                                  ) : (
                                    <span className="text-[9px] text-slate-400 italic">N/A</span>
                                  )}
                                </div>
                                <div className="font-semibold text-slate-700">{it.afternoon_time || "N.A"} - {it.afternoon_destination || "-"}</div>
                              </div>
                            </div>

                            <div className="pt-2 text-[11.5px] border-t border-slate-100 flex justify-between items-center text-slate-600">
                              <div>
                                <span className="font-bold text-slate-500 uppercase text-[10px]">Armada: </span>
                                {it.is_external ? (
                                  <span className="font-bold text-purple-700">Pihak Ke-3 ({it.external_driver_name || "Sewa"}{it.external_license_plate ? ` - ${it.external_license_plate}` : ""})</span>
                                ) : it.driver_name ? (
                                  <span className="font-bold text-blue-900">
                                    {it.driver_name} {it.vehicle_name && it.vehicle_name.replace(/\s*\(\s*\)/g, '').trim() ? `• ${it.vehicle_name.replace(/\s*\(\s*\)/g, '').trim()}` : ""}
                                  </span>
                                ) : (
                                  <span className="italic text-slate-400">Belum Ditugaskan GA</span>
                                )}
                              </div>
                            </div>
                          </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {(!Array.isArray(request.itineraries) || request.itineraries.length === 0) && (
                    <div className="grid grid-cols-1 gap-4 pt-1 border-t border-slate-100 pt-3">
                      <div>
                        <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-2">Kendaraan & Driver</div>
                        {request.is_external ? (
                          <div className="space-y-3">
                            <div className="text-[12px] font-bold text-slate-700">
                              Penyedia Pihak Ketiga (Sewa) - {request.external_provider || "Provider Tidak Diketahui"}
                            </div>
                            
                            {request.external_trip_type === "round_trip" ? (
                              /* PP: Round Trip vehicles list */
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12px]">
                                {/* Mobil 1 */}
                                <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl space-y-1.5">
                                  <div className="font-extrabold text-blue-900">Mobil 1 (Cost: Rp {Number(request.third_party_cost || 0).toLocaleString('id-ID')})</div>
                                  <div className="font-semibold text-slate-600 space-y-0.5 pl-1.5">
                                    {request.external_driver_name && <div>Driver: {request.external_driver_name}</div>}
                                    {request.external_license_plate && <div>Plat: {request.external_license_plate}</div>}
                                    {request.external_fleet_info && <div className="text-slate-500 font-medium">Detail: {request.external_fleet_info}</div>}
                                  </div>
                                  {request.external_photo_url && (
                                    <a href={request.external_photo_url} target="_blank" rel="noreferrer" className="text-[11px] text-blue-700 hover:underline font-bold inline-flex items-center gap-1 pl-1.5 mt-1">
                                      <Icon name="image" className="text-sm" /> Lihat Foto
                                    </a>
                                  )}
                                </div>
                                
                                {/* Mobil 2 if passengerCount > 6 */}
                                {request.passengerCount > 6 && (
                                  <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl space-y-1.5">
                                    <div className="font-extrabold text-blue-900">Mobil 2 (Cost: Rp {Number(request.third_party_cost_2 || 0).toLocaleString('id-ID')})</div>
                                    <div className="font-semibold text-slate-600 space-y-0.5 pl-1.5">
                                      {request.external_driver_name_2 && <div>Driver: {request.external_driver_name_2}</div>}
                                      {request.external_license_plate_2 && <div>Plat: {request.external_license_plate_2}</div>}
                                      {request.external_fleet_info_2 && <div className="text-slate-500 font-medium">Detail: {request.external_fleet_info_2}</div>}
                                      {!request.external_driver_name_2 && !request.external_license_plate_2 && !request.external_fleet_info_2 && <div className="text-slate-400 italic">Belum ditugaskan.</div>}
                                    </div>
                                    {request.external_photo_url_2 && (
                                      <a href={request.external_photo_url_2} target="_blank" rel="noreferrer" className="text-[11px] text-blue-700 hover:underline font-bold inline-flex items-center gap-1 pl-1.5 mt-1">
                                        <Icon name="image" className="text-sm" /> Lihat Foto
                                      </a>
                                    )}
                                  </div>
                                )}
                              </div>
                            ) : (
                              /* Sekali Jalan: Departure & Return fleets */
                              <div className="space-y-3">
                                {/* Keberangkatan */}
                                <div className="p-3 bg-white border border-blue-100 rounded-xl space-y-2">
                                  <div className="font-extrabold text-blue-900 text-[12px] border-b border-blue-50 pb-1 flex items-center gap-1.5">
                                    <Icon name="directions_car" className="text-sm text-blue-700" />
                                    <span>Keberangkatan</span>
                                  </div>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12px]">
                                    <div className="p-2.5 bg-slate-50/50 border border-slate-100 rounded-lg space-y-1">
                                      <div className="font-extrabold text-blue-900 text-[11px]">Mobil 1 (Cost: Rp {Number(request.external_departure_cost || 0).toLocaleString('id-ID')})</div>
                                      <div className="font-semibold text-slate-600 space-y-0.5 pl-1">
                                        {request.external_driver_name && <div>Driver: {request.external_driver_name}</div>}
                                        {request.external_license_plate && <div>Plat: {request.external_license_plate}</div>}
                                        {request.external_fleet_info && <div className="text-slate-500 font-medium">Detail: {request.external_fleet_info}</div>}
                                      </div>
                                      {request.external_photo_url && (
                                        <a href={request.external_photo_url} target="_blank" rel="noreferrer" className="text-[10px] text-blue-600 hover:underline font-bold inline-flex items-center gap-1 mt-0.5">
                                          <Icon name="image" className="text-xs" /> Lihat Foto
                                        </a>
                                      )}
                                    </div>
                                    
                                    {request.passengerCount > 6 && (
                                      <div className="p-2.5 bg-slate-50/50 border border-slate-100 rounded-lg space-y-1">
                                        <div className="font-extrabold text-blue-900 text-[11px]">Mobil 2 (Cost: Rp {Number(request.external_departure_cost_2 || 0).toLocaleString('id-ID')})</div>
                                        <div className="font-semibold text-slate-600 space-y-0.5 pl-1">
                                          {request.external_driver_name_2 && <div>Driver: {request.external_driver_name_2}</div>}
                                          {request.external_license_plate_2 && <div>Plat: {request.external_license_plate_2}</div>}
                                          {request.external_fleet_info_2 && <div className="text-slate-500 font-medium">Detail: {request.external_fleet_info_2}</div>}
                                          {!request.external_driver_name_2 && !request.external_license_plate_2 && !request.external_fleet_info_2 && <div className="text-slate-400 italic">Belum ditugaskan.</div>}
                                        </div>
                                        {request.external_photo_url_2 && (
                                          <a href={request.external_photo_url_2} target="_blank" rel="noreferrer" className="text-[10px] text-blue-600 hover:underline font-bold inline-flex items-center gap-1 mt-0.5">
                                            <Icon name="image" className="text-xs" /> Lihat Foto
                                          </a>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                </div>
                                
                                {/* Penjemputan / Pulang */}
                                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                                  <div className="font-extrabold text-slate-700 text-[12px] border-b border-slate-200 pb-1 flex items-center gap-1.5">
                                    <Icon name="sync" className="text-sm text-slate-600" />
                                    <span>Penjemputan / Pulang</span>
                                  </div>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12px]">
                                    <div className="p-2.5 bg-white border border-slate-100 rounded-lg space-y-1">
                                      <div className="font-extrabold text-slate-700 text-[11px]">Mobil 1 (Cost: Rp {Number(request.external_return_cost || 0).toLocaleString('id-ID')})</div>
                                      <div className="font-semibold text-slate-600 space-y-0.5 pl-1">
                                        {request.external_return_driver_name && <div>Driver: {request.external_return_driver_name}</div>}
                                        {request.external_return_license_plate && <div>Plat: {request.external_return_license_plate}</div>}
                                        {request.external_return_fleet_info && <div className="text-slate-500 font-medium">Detail: {request.external_return_fleet_info}</div>}
                                        {!request.external_return_driver_name && !request.external_return_license_plate && !request.external_return_fleet_info && <div className="text-slate-400 italic">Belum ditugaskan.</div>}
                                      </div>
                                      {request.external_return_photo_url && (
                                        <a href={request.external_return_photo_url} target="_blank" rel="noreferrer" className="text-[10px] text-slate-600 hover:underline font-bold inline-flex items-center gap-1 mt-0.5">
                                          <Icon name="image" className="text-xs" /> Lihat Foto
                                        </a>
                                      )}
                                    </div>
                                    
                                    {request.passengerCount > 6 && (
                                      <div className="p-2.5 bg-white border border-slate-100 rounded-lg space-y-1">
                                        <div className="font-extrabold text-slate-700 text-[11px]">Mobil 2 (Cost: Rp {Number(request.external_return_cost_2 || 0).toLocaleString('id-ID')})</div>
                                        <div className="font-semibold text-slate-600 space-y-0.5 pl-1">
                                          {request.external_return_driver_name_2 && <div>Driver: {request.external_return_driver_name_2}</div>}
                                          {request.external_return_license_plate_2 && <div>Plat: {request.external_return_license_plate_2}</div>}
                                          {request.external_return_fleet_info_2 && <div className="text-slate-500 font-medium">Detail: {request.external_return_fleet_info_2}</div>}
                                          {!request.external_return_driver_name_2 && !request.external_license_plate_2 && !request.external_return_fleet_info_2 && <div className="text-slate-400 italic">Belum ditugaskan.</div>}
                                        </div>
                                        {request.external_return_photo_url_2 && (
                                          <a href={request.external_return_photo_url_2} target="_blank" rel="noreferrer" className="text-[10px] text-slate-600 hover:underline font-bold inline-flex items-center gap-1 mt-0.5">
                                            <Icon name="image" className="text-xs" /> Lihat Foto
                                          </a>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>
                            )}
                            
                            <div className="text-[11px] font-extrabold text-blue-900 border-t border-slate-100 pt-2 flex justify-between">
                              <span>Total Biaya Sewa:</span>
                              <span>Rp {(Number(request.third_party_cost || 0) + Number(request.third_party_cost_2 || 0)).toLocaleString('id-ID')}</span>
                            </div>
                          </div>
                        ) : isSplitTrip ? (
                          <div className="space-y-3 mt-1">
                            {(() => {
                              const depOut = request.departure_checked_out_at || (isSplitTrip ? request.security_checked_out_at : null);
                              const depIn = request.departure_checked_in_at || (isSplitTrip ? (request.return_checked_out_at ? null : request.security_checked_in_at) : null);
                              const isDepDone = Boolean(depIn);
                              const isDepOngoing = Boolean(depOut && !depIn);

                              const retOut = request.return_checked_out_at;
                              const retIn = request.return_checked_in_at;
                              const isRetDone = Boolean(retIn);
                              const isRetOngoing = Boolean(retOut && !retIn);

                              return (
                                <>
                                  {/* Sesi 1: Antar */}
                                  <div className="p-3.5 bg-blue-50/70 border border-blue-200/80 rounded-2xl space-y-2.5 shadow-2xs">
                                    <div className="flex items-center justify-between pb-2 border-b border-blue-200/50">
                                      <span className="text-xs font-black text-blue-900 flex items-center gap-1.5">
                                        <Icon name="directions_car" className="text-[15px] text-blue-600" />
                                        <span>Sesi 1: Antar (Keberangkatan)</span>
                                      </span>
                                      <span className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border ${
                                        isDepDone 
                                          ? "bg-emerald-100 text-emerald-800 border-emerald-200" 
                                          : isDepOngoing 
                                            ? "bg-blue-100 text-blue-800 border-blue-200 animate-pulse" 
                                            : "bg-slate-100 text-slate-700 border-slate-200"
                                      }`}>
                                        {isDepDone ? "Selesai (Kembali ke Pabrik / Tersedia)" : isDepOngoing ? "Sedang Mengantar" : "Menunggu Keberangkatan"}
                                      </span>
                                    </div>
                                    <div className="grid grid-cols-2 gap-2 text-xs">
                                      <div>
                                        <span className="text-[10px] text-slate-400 font-bold block uppercase">Driver Antar</span>
                                        <span className="font-extrabold text-slate-800">{request.driverName || "Belum Ditugaskan"}</span>
                                      </div>
                                      <div>
                                        <span className="text-[10px] text-slate-400 font-bold block uppercase">Kendaraan</span>
                                        <span className="font-extrabold text-slate-800">{request.vehicleModel || "Belum Dipilih"}</span>
                                      </div>
                                      <div>
                                        <span className="text-[10px] text-slate-400 font-bold block uppercase">Keluar Gate</span>
                                        <span className="font-semibold text-slate-700">{formatScanTime(depOut) || "-"}</span>
                                      </div>
                                      <div>
                                        <span className="text-[10px] text-slate-400 font-bold block uppercase">Masuk Kembali</span>
                                        <span className="font-semibold text-slate-700">{formatScanTime(depIn) || "-"}</span>
                                      </div>
                                    </div>
                                    {request.departure_total_km !== null && request.departure_total_km !== undefined && (
                                      <div className="text-[11px] font-bold text-blue-800 bg-white/90 px-2.5 py-1.5 rounded-xl border border-blue-200 flex items-center justify-between">
                                        <span className="flex items-center gap-1">
                                          <Icon name="speed" className="text-xs text-blue-600" />
                                          <span>Odometer Sesi Antar:</span>
                                        </span>
                                        <span className="font-mono">{request.departure_start_km ?? 0} KM ➔ {request.departure_end_km ?? 0} KM ({request.departure_total_km} KM)</span>
                                      </div>
                                    )}
                                  </div>

                                  {/* Sesi 2: Jemput */}
                                  <div className="p-3.5 bg-amber-50/70 border border-amber-200/80 rounded-2xl space-y-2.5 shadow-2xs">
                                    <div className="flex items-center justify-between pb-2 border-b border-amber-200/50">
                                      <span className="text-xs font-black text-amber-900 flex items-center gap-1.5">
                                        <Icon name="sync" className="text-[15px] text-amber-600" />
                                        <span>Sesi 2: Jemput (Penjemputan)</span>
                                      </span>
                                      <span className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border ${
                                        isRetDone 
                                          ? "bg-emerald-100 text-emerald-800 border-emerald-200" 
                                          : isRetOngoing 
                                            ? "bg-amber-100 text-amber-800 border-amber-200 animate-pulse" 
                                            : isDepDone
                                              ? "bg-blue-100 text-blue-800 border-blue-200"
                                              : "bg-slate-100 text-slate-600 border-slate-200"
                                      }`}>
                                        {isRetDone ? "Selesai Sempurna" : isRetOngoing ? "Sedang Menjemput" : isDepDone ? "Terjadwal Jemput" : "Menunggu Sesi Antar"}
                                      </span>
                                    </div>
                                    <div className="grid grid-cols-2 gap-2 text-xs">
                                      <div>
                                        <span className="text-[10px] text-slate-400 font-bold block uppercase">Driver Jemput</span>
                                        <span className="font-extrabold text-slate-800">{request.return_driver?.name || request.driverName || "Belum Ditugaskan"}</span>
                                      </div>
                                      <div>
                                        <span className="text-[10px] text-slate-400 font-bold block uppercase">Kendaraan Jemput</span>
                                        <span className="font-extrabold text-slate-800">
                                          {request.return_vehicle ? `${request.return_vehicle.name} (${request.return_vehicle.plate_number})` : request.vehicleModel}
                                        </span>
                                      </div>
                                      <div>
                                        <span className="text-[10px] text-slate-400 font-bold block uppercase">Rencana Berangkat Jemput</span>
                                        <span className="font-semibold text-slate-700">{formatScanTime(request.return_departure_time) || "-"}</span>
                                      </div>
                                      <div>
                                        <span className="text-[10px] text-slate-400 font-bold block uppercase">Keluar Gate Jemput</span>
                                        <span className="font-semibold text-slate-700">{formatScanTime(retOut) || "-"}</span>
                                      </div>
                                      <div>
                                        <span className="text-[10px] text-slate-400 font-bold block uppercase">Masuk Gate Selesai</span>
                                        <span className="font-semibold text-slate-700">{formatScanTime(retIn) || "-"}</span>
                                      </div>
                                      <div>
                                        <span className="text-[10px] text-slate-400 font-bold block uppercase">Status Penjemputan</span>
                                        <span className="font-semibold text-slate-700">{isRetDone ? "Kembali Lengkap" : isRetOngoing ? "Di Perjalanan" : "Standby"}</span>
                                      </div>
                                    </div>
                                    {request.return_total_km !== null && request.return_total_km !== undefined && (
                                      <div className="text-[11px] font-bold text-amber-900 bg-white/90 px-2.5 py-1.5 rounded-xl border border-amber-200 flex items-center justify-between">
                                        <span className="flex items-center gap-1">
                                          <Icon name="speed" className="text-xs text-amber-600" />
                                          <span>Odometer Sesi Jemput:</span>
                                        </span>
                                        <span className="font-mono">{request.return_start_km ?? 0} KM ➔ {request.return_end_km ?? 0} KM ({request.return_total_km} KM)</span>
                                      </div>
                                    )}
                                    {request.return_reassigned_at && (
                                      <div className="text-[10px] text-amber-800 bg-amber-100/80 p-2 rounded-xl border border-amber-300/80 flex items-center gap-1.5">
                                        <Icon name="sync" className="text-xs text-amber-700" />
                                        <span>Supir penjemputan disesuaikan oleh <strong>{request.return_reassigned_by_name || 'Koordinator'}</strong> ({formatScanTime(request.return_reassigned_at)})</span>
                                      </div>
                                    )}
                                  </div>

                                  {/* Combined Total KM Box */}
                                  {((request.departure_total_km !== null && request.departure_total_km !== undefined) || (request.return_total_km !== null && request.return_total_km !== undefined) || request.total_km) && (
                                    <div className="p-3 bg-slate-900 text-white rounded-2xl flex items-center justify-between text-xs font-bold shadow-xs">
                                      <span className="flex items-center gap-1.5">
                                        <Icon name="straighten" className="text-sm text-blue-300" />
                                        <span>Total Akumulasi Tempuh (Sesi 1 + Sesi 2):</span>
                                      </span>
                                      <span className="font-mono text-sm font-extrabold text-amber-300">
                                        {request.total_km ? `${request.total_km} KM` : `${((request.departure_total_km || 0) + (request.return_total_km || 0))} KM`}
                                      </span>
                                    </div>
                                  )}
                                </>
                              );
                            })()}
                          </div>
                        ) : (
                          <div className="space-y-2 mt-1">
                            {(() => {
                              const rawDriverName = request.driverName || "Belum Ditugaskan";
                              const driverNames = rawDriverName.includes(',') ? rawDriverName.split(',').map((s: string) => s.trim()) : [rawDriverName];
                              
                              const rawVehicleModel = request.vehicleModel || "Armada Belum Dipilih";
                              const vehicleModels = rawVehicleModel.includes(',') ? rawVehicleModel.split(',').map((s: string) => s.trim()) : [rawVehicleModel];

                              return driverNames.map((dName: string, dIdx: number) => {
                                const isAssigned = dName !== "Not Assigned" && dName !== "Belum Ditugaskan" && dName.trim() !== "";
                                const displayName = isAssigned ? dName : "Belum Ditugaskan";
                                const dInitials = isAssigned ? dName.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase() : "GA";
                                const currentVehicle = (vehicleModels[dIdx] || vehicleModels[0] || (isAssigned ? "Armada Terdaftar" : "Belum Dipilih")).replace(/\s*\(\s*\)/g, '').trim();

                                return (
                                  <div key={dIdx} className="p-3.5 bg-slate-50/90 border border-slate-200/80 rounded-2xl space-y-2.5 shadow-2xs">
                                    {/* Top Header: Avatar + Driver Name on Left, Status Badge on Right */}
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/60 pb-2.5">
                                      <div className="flex items-center gap-2.5 min-w-0">
                                        <div className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-black shrink-0 shadow-xs border ${
                                          isAssigned ? "bg-[#1e3a8a] text-white border-blue-900" : "bg-slate-200 text-slate-600 border-slate-300"
                                        }`}>
                                          {dInitials}
                                        </div>
                                        <div className="min-w-0">
                                          <div className="text-[13.5px] font-extrabold text-slate-800 leading-tight">
                                            {displayName}
                                          </div>
                                          <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">
                                            {isAssigned ? "Driver Terdaftar" : "Menunggu Alokasi GA"}
                                          </div>
                                        </div>
                                      </div>

                                      <span className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full self-start sm:self-center shrink-0 ${
                                        isAssigned 
                                          ? "bg-blue-100 text-blue-900 border border-blue-200" 
                                          : "bg-amber-100 text-amber-900 border border-amber-200"
                                      }`}>
                                        {isAssigned ? "Driver Internal" : "Menunggu Penugasan"}
                                      </span>
                                    </div>

                                    {/* Vehicle Info Row */}
                                    <div className="flex items-center gap-2.5 px-3 py-2 bg-white border border-slate-200/60 rounded-xl text-xs">
                                      <span className="w-7 h-7 bg-slate-100 rounded-lg flex items-center justify-center text-slate-600 shrink-0 text-sm">
                                        <Icon name="directions_car" className="text-sm text-slate-700" />
                                      </span>
                                      <div className="min-w-0 flex-1">
                                        <div className="text-[9.5px] text-slate-400 font-bold uppercase tracking-wider">Armada / Kendaraan</div>
                                        <div className="text-[12.5px] font-extrabold text-slate-800 leading-snug break-words">
                                          {currentVehicle}
                                        </div>
                                      </div>
                                    </div>

                                    {/* WhatsApp Button Row */}
                                    {request.driverPhone && isAssigned && (
                                      <a
                                        href={`https://wa.me/${request.driverPhone.replace(/[^0-9]/g, '')}`}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200/90 rounded-xl text-[11.5px] font-extrabold transition-all shadow-2xs cursor-pointer active:scale-98"
                                        title="Hubungi WhatsApp Driver"
                                      >
                                        <Icon name="chat" className="text-sm text-emerald-600" />
                                        <span>Hubungi WA ({request.driverPhone})</span>
                                      </a>
                                    )}
                                  </div>
                                );
                              });
                            })()}
                          </div>
                        )}
                      </div>

                      <div className="pt-3 border-t border-slate-100">
                        <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Estimasi Kembali (Durasi)</div>
                        <div className="text-[13px] font-semibold text-slate-800 mt-0.5 flex items-center gap-1">
                          <Icon name="timer" className="text-[15px] text-slate-500" />
                          {request.estimated_duration ? `${request.estimated_duration} Jam` : "-"}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Rating & Review Driver section if rated */}
              {request.rating && (
                <div className="p-3 bg-amber-50/80 border border-amber-200 rounded-xl space-y-1">
                  <div className="text-[10px] font-extrabold text-amber-800 uppercase tracking-wider flex items-center justify-between">
                    <span>Evaluasi & Rating Driver</span>
                    {request.ratedAt && (
                      <span className="text-[10px] text-amber-600 font-semibold">{new Date(request.ratedAt).toLocaleDateString('id-ID')}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 text-amber-500 font-extrabold text-base">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <span key={star} className={star <= request.rating ? "text-amber-500" : "text-slate-300"}>★</span>
                    ))}
                    <span className="text-amber-900 text-xs font-bold ml-1.5">{request.rating} / 5.0</span>
                  </div>
                  {request.ratingNotes && (
                    <p className="text-[12px] text-slate-700 italic font-medium pt-0.5">"{request.ratingNotes}"</p>
                  )}
                </div>
              )}

              {/* Passengers */}
              <div>
                <h4 className="text-[11px] font-extrabold tracking-wider text-slate-400 uppercase mb-2">
                  {passengers.some((p: any) => (p.name || '').toLowerCase().includes("tanpa penumpang"))
                    ? "Daftar Muatan / Logistik (Pengiriman Dokumen / Barang)"
                    : `Daftar Penumpang (${passengers.length > 0 ? passengers.length : (request.passengerCount || 1)} Orang)`}
                </h4>
                {passengers.length === 0 ? (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3.5 bg-slate-50 border border-slate-200/80 rounded-xl text-[13px]">
                    <div className="font-semibold text-slate-700 flex flex-col sm:flex-row sm:items-center gap-2 flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-900 flex items-center justify-center text-[11px] font-extrabold flex-shrink-0 border border-blue-200">
                          1
                        </span>
                        <span className="font-bold text-slate-900 text-[13.5px]">{request.employee || 'Pemohon'}</span>
                        <span className="bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-black px-2.5 py-0.5 rounded-full flex items-center gap-1 flex-shrink-0">
                          <Icon name="stars" className="text-xs text-amber-600" />
                          <span>PIC Penumpang (Pemohon Sendiri)</span>
                        </span>
                      </div>
                      {(request.userPhone || request.phone) && (
                        <a
                          href={`https://wa.me/${String(request.userPhone || request.phone).replace(/[^0-9]/g, '')}`}
                          target="_blank"
                          rel="noreferrer"
                          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-all flex-shrink-0 shadow-2xs active:scale-95"
                          title={`Hubungi WhatsApp ${request.employee}`}
                        >
                          <Icon name="chat" className="text-xs" />
                          <span>Hubungi WA PIC ({request.userPhone || request.phone})</span>
                        </a>
                      )}
                    </div>
                    <span className="text-[10.5px] font-extrabold text-slate-500 bg-white px-2.5 py-1 rounded-md border border-slate-200 uppercase self-start sm:self-center shrink-0">
                      {request.department || 'General'}
                    </span>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                    {(() => {
                      const firstPicIndex = passengers.findIndex((px: any) => px.is_pic === true || px.is_pic === 1 || px.is_pic === '1');
                      const activePicIndex = firstPicIndex !== -1 ? firstPicIndex : 0;

                      return passengers.map((p: any, idx: number) => {
                        const isPicPassenger = idx === activePicIndex;
                        const rawPhone = p.phone || (isPicPassenger ? (request.userPhone || request.requested_by?.phone || request.user_phone || request.phone || '') : null);
                        const cleanPhone = rawPhone ? String(rawPhone).replace(/[^0-9]/g, '') : '';

                        return (
                          <div key={p.id || idx} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3.5 bg-slate-50 hover:bg-slate-100/80 border border-slate-200/80 rounded-xl text-[13px] transition-all">
                            <div className="font-semibold text-slate-700 flex flex-col sm:flex-row sm:items-center gap-2 flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-900 flex items-center justify-center text-[11px] font-extrabold flex-shrink-0 border border-blue-200">
                                  {idx + 1}
                                </span>
                                <span className="font-bold text-slate-900 text-[13.5px]">{p.name}</span>
                                {(p.name || '').toLowerCase().includes("tanpa penumpang") ? (
                                  <span className="bg-purple-100 text-purple-900 border border-purple-300 text-[10px] font-black px-2.5 py-0.5 rounded-full flex items-center gap-1 flex-shrink-0">
                                    Pengiriman Dokumen / Barang Saja
                                  </span>
                                ) : isPicPassenger ? (
                                  <span className="bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-black px-2.5 py-0.5 rounded-full flex items-center gap-1 flex-shrink-0">
                                    <Icon name="stars" className="text-xs text-amber-600" />
                                    <span>PIC Penumpang</span>
                                  </span>
                                ) : null}
                              </div>
                              {(isPicPassenger || cleanPhone) && !(p.name || '').toLowerCase().includes("tanpa penumpang") && (
                                <a
                                  href={cleanPhone ? `https://wa.me/${cleanPhone}` : '#'}
                                  target="_blank"
                                  rel="noreferrer"
                                  className={`w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all flex-shrink-0 shadow-2xs cursor-pointer ${
                                    cleanPhone
                                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white active:scale-95'
                                      : 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                                  }`}
                                  onClick={(e) => { if (!cleanPhone) e.preventDefault(); }}
                                  title={`Hubungi WhatsApp ${p.name}`}
                                >
                                  <Icon name="chat" className="text-xs" />
                                  <span>Hubungi WA {isPicPassenger ? 'PIC' : ''} {cleanPhone ? `(${rawPhone})` : ''}</span>
                                </a>
                              )}
                            </div>
                            <span className="text-[10.5px] font-extrabold text-slate-500 bg-white px-2.5 py-1 rounded-md border border-slate-200 uppercase self-start sm:self-center shrink-0">
                              {p.department_name || p.department_id || request.department}
                            </span>
                          </div>
                        );
                      });
                    })()}
                  </div>
                )}

                {/* Poin 4: Catatan Penumpang Tambahan Hari-H di Pos Security */}
                {(request.additional_passengers || request.additionalPassengers) && (
                  <div className="mt-3 p-3 bg-amber-50/70 border border-amber-200/80 rounded-xl space-y-1">
                    <div className="text-[10.5px] font-extrabold text-amber-900 uppercase tracking-wider flex items-center gap-1.5">
                      <Icon name="person_add" className="text-sm text-amber-700" />
                      <span>Catatan Penumpang Tambahan (Hari-H / Pos Security)</span>
                    </div>
                    <p className="text-xs font-semibold text-amber-800 whitespace-pre-wrap pl-5">
                      {request.additional_passengers || request.additionalPassengers}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Status, Priority, QR Ticket & Security logs */}
            <div className="space-y-5">
              {/* Status and Priority */}
              <div className="flex flex-col gap-3.5 p-4 bg-slate-50 border border-slate-100 rounded-xl">
                <div>
                  <span className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-1.5">Prioritas</span>
                  <PriorityBadge priority={((request.priority === "HIGH" || request.priority === "URGENT" || request.priority === "Urgent") ? "URGENT" : (request.priority === "CRITICAL" || request.priority === "Critical" ? "CRITICAL" : "NORMAL")) as any} size="sm" />
                </div>
                <div>
                  <span className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-1.5">Status</span>
                  <span className={`inline-flex px-2.5 py-1.5 rounded-lg text-[10.5px] font-extrabold border leading-none ${getStatusStyle(request.rawStatus)}`}>
                    {getStageLabel(request.rawStatus, request.status)}
                  </span>
                </div>
                {(startKm || endKm) && !request.is_external && (
                  <div className="pt-3 border-t border-slate-200/80">
                    <span className="block text-[10px] font-extrabold text-blue-900 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                      <Icon name="speed" className="text-[14px] text-blue-600" /> Data Odometer Kendaraan
                    </span>
                    <div className="bg-white p-3 rounded-xl border border-blue-100 shadow-2xs space-y-2">
                      <div className="flex justify-between items-center text-[11.5px]">
                        <span className="text-slate-500 font-medium">KM Keluar (Awal):</span>
                        <span className="font-extrabold font-mono text-slate-800">
                          {startKm ? `${Number(startKm).toLocaleString('id-ID')} km` : '-'}
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-[11.5px]">
                        <span className="text-slate-500 font-medium">KM Masuk (Akhir):</span>
                        <span className="font-extrabold font-mono text-slate-800">
                          {endKm ? `${Number(endKm).toLocaleString('id-ID')} km` : '-'}
                        </span>
                      </div>
                      {totalKm ? (
                        <div className="flex justify-between items-center text-[11.5px] pt-1.5 border-t border-slate-100 font-bold text-blue-800">
                          <span className="flex items-center gap-1">
                            <Icon name="straighten" className="text-[13px] text-blue-600" />
                            Total Tempuh:
                          </span>
                          <span className="font-extrabold font-mono text-[12px] text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200/60">
                            {Number(totalKm).toLocaleString('id-ID')} km
                          </span>
                        </div>
                      ) : null}
                    </div>
                  </div>
                )}
                {(() => {
                  const userRoles = Array.isArray(user?.roles)
                    ? user.roles.map((r: any) => String(r?.name || r).toLowerCase())
                    : [];
                  const isAdminOrGa = Boolean(
                    user && (
                      user.role === 'admin' ||
                      user.role === 'gahrd' ||
                      userRoles.includes('admin') ||
                      userRoles.includes('ga')
                    )
                  );
                  const rawSt = String(request.rawStatus || request.status || '').toLowerCase();
                  const hasStarted =
                    rawSt === 'on_going' ||
                    Boolean(startKm && Number(startKm) > 0) ||
                    Boolean(request.security_checked_out_at) ||
                    Boolean(request.departure_checked_out_at);
                  const canResetStart = isAdminOrGa && !request.is_external && !['completed', 'cancelled', 'rejected'].includes(rawSt) && hasStarted;
                  if (!canResetStart) return null;

                  const handleConfirmReset = async () => {
                    const reason = resetReason.trim();
                    if (reason.length < 3) {
                      setAlertModal({
                        isOpen: true,
                        title: "Alasan Wajib Diisi",
                        message: "Tuliskan alasan singkat (minimal 3 karakter) mengapa perjalanan ini direset ke Terjadwal.",
                        variant: "warning",
                      });
                      return;
                    }
                    setIsResettingStart(true);
                    try {
                      await requestService.resetStart(request.id, reason);
                      setLocalStartKm(null);
                      setStartKmInput("");
                      setShowResetStart(false);
                      setResetReason("");
                      setAlertModal({
                        isOpen: true,
                        title: "Berhasil Direset",
                        message: "Status dikembalikan ke Terjadwal & KM Awal telah dibersihkan. Halaman akan dimuat ulang.",
                        variant: "success",
                        onDismiss: () => {
                          onClose();
                          window.location.reload();
                        },
                      });
                    } catch (err: any) {
                      setAlertModal({
                        isOpen: true,
                        title: "Gagal Mereset Status",
                        message: err?.response?.data?.message || err?.message || "Terjadi kesalahan saat mereset status perjalanan.",
                        variant: "danger",
                      });
                    } finally {
                      setIsResettingStart(false);
                    }
                  };

                  return (
                    <div className="pt-3 border-t border-slate-200/80">
                      {!showResetStart ? (
                        <button
                          type="button"
                          onClick={() => setShowResetStart(true)}
                          className="w-full py-2 px-3 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11.5px] font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Icon name="restart_alt" className="text-[16px]" />
                          Reset ke Terjadwal (Salah Mulai)
                        </button>
                      ) : (
                        <div className="bg-rose-50/80 border border-rose-200 rounded-xl p-3 space-y-2">
                          <div className="text-[11px] font-extrabold text-rose-800 flex items-center gap-1.5">
                            <Icon name="warning" className="text-[15px]" />
                            Reset Status & KM Awal
                          </div>
                          <p className="text-[10.5px] text-rose-700 leading-snug">
                            Status akan kembali ke <strong>Terjadwal</strong> dan KM Awal / scan berangkat dibersihkan agar trip lain tidak terkunci.
                          </p>
                          <textarea
                            rows={2}
                            value={resetReason}
                            onChange={(e) => setResetReason(e.target.value)}
                            placeholder="Contoh: Driver salah klik mulai di tiket besok..."
                            className="w-full px-2.5 py-1.5 text-[11.5px] border border-rose-200 rounded-lg bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-300"
                          />
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              disabled={isResettingStart}
                              onClick={() => {
                                setShowResetStart(false);
                                setResetReason("");
                              }}
                              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 text-[11px] font-bold hover:bg-slate-50 cursor-pointer"
                            >
                              Batal
                            </button>
                            <button
                              type="button"
                              disabled={isResettingStart}
                              onClick={handleConfirmReset}
                              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-60"
                            >
                              {isResettingStart ? "Mereset..." : "Ya, Reset"}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
              {/* QR Code Gate Pass & Odometer KM Gating */}
              {(() => {
                const canShowQrStructure = request.qr_code_token && (
                  ["driver_assigned", "on_going", "pending"].includes(request.rawStatus) ||
                  (request.is_external && request.rawStatus === "assigned_by_ga")
                );

                if (!canShowQrStructure) return null;

                const isTripInternal = !request.is_external;
                const hasRecordedStartKm = Boolean(startKm && Number(startKm) > 0);
                const isDriverOrAdmin = Boolean(user && (
                  user.role === 'admin' ||
                  user.role === 'gahrd' ||
                  user.id === request.driver_id ||
                  request.driver?.id === user.id ||
                  (Array.isArray(request.operational_trips) && request.operational_trips.some((ot: any) => String(ot.driver?.id) === String(user.id))) ||
                  (Array.isArray(request.itineraries) && request.itineraries.some((it: any) => String(it.driver_id) === String(user.id)))
                ));

                const vehicleOdometer = request.vehicle?.odometer ?? 
                  request.operational_trip?.vehicle?.odometer ?? 
                  (Array.isArray(request.operational_trips) && request.operational_trips[0]?.vehicle?.odometer) ?? 
                  (Array.isArray(request.itineraries) && request.itineraries[0]?.vehicle?.odometer) ?? 
                  null;

                if (isTripInternal && (!hasRecordedStartKm || isEditingStartKm)) {
                  const isLockedByPrev = Boolean(request.pending_previous_trip?.is_locked);
                  if (isLockedByPrev && !hasRecordedStartKm) {
                    return (
                      <div className="bg-amber-50/90 border-2 border-amber-300 rounded-xl p-4 flex flex-col items-center justify-center text-center shadow-xs animate-fadein max-w-[320px] mx-auto">
                        <div className="w-11 h-11 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center mb-2 shadow-2xs animate-pulse">
                          <Icon name="hourglass_top" className="text-[22px]" />
                        </div>
                        <div className="text-[12.5px] font-extrabold text-amber-900 leading-tight">
                          Menunggu KM Akhir Trip Sebelumnya
                        </div>
                        <p className="text-[11px] text-amber-800 mt-1.5 leading-relaxed font-medium">
                          {request.pending_previous_trip?.message}
                        </p>
                        <div className="mt-3 px-3 py-1.5 bg-amber-100/90 border border-amber-300 text-amber-900 rounded-lg text-[10.5px] font-bold flex items-center justify-center gap-1.5">
                          <Icon name="lock" className="text-[13px]" />
                          <span>Form KM Awal akan aktif setelah perjalanan sebelumnya selesai.</span>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div className="bg-amber-50/70 border border-amber-200/90 rounded-xl p-4 flex flex-col items-center justify-center text-center shadow-xs animate-fadein">
                      <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center mb-2 shadow-2xs">
                        <Icon name="lock" className="text-[20px]" />
                      </div>
                      <div className="text-[12px] font-extrabold text-amber-900 uppercase tracking-wide">
                        {isEditingStartKm ? "Ubah Kilometer Awal" : "QR Code Tiket Terkunci"}
                      </div>
                      <p className="text-[11px] text-amber-700 mt-1 max-w-[260px] leading-snug">
                        {isEditingStartKm 
                          ? "Perbarui angka spidometer awal kendaraan:" 
                          : "Driver wajib mengisi KM Awal kendaraan sebelum QR Code Gate Pass dapat digunakan di pos keamanan."}
                      </p>

                      {isDriverOrAdmin ? (
                        <div className="w-full max-w-[240px] mt-3 space-y-2">
                          <div className="flex items-center gap-1.5 w-full">
                            <input
                              type="number"
                              min={vehicleOdometer ? Number(vehicleOdometer) : 0}
                              value={startKmInput}
                              onChange={(e) => setStartKmInput(e.target.value)}
                              placeholder={vehicleOdometer ? `Min: ${Number(vehicleOdometer).toLocaleString('id-ID')}` : "Contoh: 45210"}
                              className="w-full h-8 px-3 bg-white text-slate-800 rounded-lg text-[12px] font-bold text-center border border-amber-300 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                            />
                            <span className="text-[11px] font-extrabold text-amber-800">KM</span>
                          </div>

                          {vehicleOdometer ? (
                            <button
                              type="button"
                              onClick={() => setStartKmInput(String(vehicleOdometer))}
                              className="w-full flex items-center justify-center gap-1.5 py-1 px-2 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-md text-[10.5px] font-bold transition-all cursor-pointer shadow-2xs active:scale-98"
                              title="Klik untuk langsung mengisi dengan Odometer mobil saat ini"
                            >
                              <Icon name="history" className="text-[12px]" />
                              <span>Pakai KM Terakhir: {Number(vehicleOdometer).toLocaleString('id-ID')} KM</span>
                            </button>
                          ) : (
                            <div className="text-[10px] text-slate-400 text-left px-1 italic">
                              *Odometer mobil belum diset di Master Kendaraan
                            </div>
                          )}

                          {(() => {
                            const minKm = vehicleOdometer ? Number(vehicleOdometer) : 0;
                            const cleaned = startKmInput.replace(/[^\d]/g, '');
                            const curVal = cleaned ? parseInt(cleaned, 10) : NaN;
                            if (!isNaN(curVal) && minKm > 0 && curVal < minKm) {
                              return (
                                <div className="text-[10px] text-red-600 font-bold flex items-center justify-center gap-1 px-1">
                                  <Icon name="error" className="text-[12px] shrink-0" />
                                  <span>Minimal KM Awal: {Number(vehicleOdometer).toLocaleString('id-ID')} KM</span>
                                </div>
                              );
                            }
                            if (!isNaN(curVal) && (minKm === 0 || curVal >= minKm) && curVal > 0) {
                              return (
                                <div className="text-[10px] text-emerald-600 font-bold flex items-center justify-center gap-1 px-1">
                                  <Icon name="check_circle" className="text-[12px] shrink-0" />
                                  <span>KM Awal valid ({curVal.toLocaleString('id-ID')} KM)</span>
                                </div>
                              );
                            }
                            return null;
                          })()}

                          <div className="flex items-center gap-2 pt-1">
                            {isEditingStartKm && (
                              <button
                                type="button"
                                onClick={() => {
                                  setIsEditingStartKm(false);
                                  setStartKmInput("");
                                }}
                                className="flex-1 h-7 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg text-[11px] font-bold transition-all cursor-pointer"
                              >
                                Batal
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={(() => {
                                if (isSavingStartKm) return true;
                                const minKm = vehicleOdometer ? Number(vehicleOdometer) : 0;
                                const cleaned = startKmInput.replace(/[^\d]/g, '');
                                const curVal = cleaned ? parseInt(cleaned, 10) : NaN;
                                return isNaN(curVal) || (minKm > 0 && curVal < minKm);
                              })()}
                              onClick={async () => {
                                const minKm = vehicleOdometer ? Number(vehicleOdometer) : 0;
                                const cleaned = startKmInput.replace(/[^\d]/g, '');
                                const val = cleaned ? parseInt(cleaned, 10) : NaN;
                                if (isNaN(val) || val < 0) return;
                                if (minKm > 0 && val < minKm) {
                                  setAlertModal({
                                    isOpen: true,
                                    title: "Kilometer Awal Kurang",
                                    message: `KM Awal (${val.toLocaleString('id-ID')} KM) tidak boleh lebih kecil dari Odometer kendaraan (${minKm.toLocaleString('id-ID')} KM)!`,
                                    variant: "warning",
                                  });
                                  return;
                                }
                                if (!isEditingStartKm) {
                                  const warning = getNonTodayScheduleWarning(request, val);
                                  if (warning) {
                                    setNonTodayKmConfirm({
                                      isOpen: true,
                                      title: warning.title,
                                      message: warning.message,
                                      kmVal: val,
                                    });
                                    return;
                                  }
                                }
                                await executeSaveStartKm(val);
                              }}
                              className="flex-1 h-7 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-[11px] font-bold transition-all disabled:opacity-50 cursor-pointer flex items-center justify-center gap-1 shadow-2xs active:scale-95"
                            >
                              <Icon name="check" className="text-xs" />
                              <span>{isSavingStartKm ? "Menyimpan..." : (isEditingStartKm ? "Simpan" : "Buka QR Code")}</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="mt-2.5 px-3 py-1.5 bg-amber-100/70 border border-amber-200 text-amber-800 rounded-lg text-[10.5px] font-semibold">
                          Menunggu driver mencatat KM awal kendaraan
                        </div>
                      )}
                    </div>
                  );
                }

                return (
                  <div className="bg-white border-2 border-dashed border-slate-200 rounded-xl p-4 flex flex-col items-center justify-center text-center shadow-xs">
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">QR Code Tiket</div>

                    {isTripInternal && (
                      <div className="flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200/80 rounded-lg text-[11px] font-bold mb-2.5 shadow-2xs">
                        <Icon name="check_circle" className="text-[13px] text-emerald-600" />
                        <span>KM Awal: {Number(startKm).toLocaleString('id-ID')} KM</span>
                        {isDriverOrAdmin && !request.security_checked_out_at && (
                          <button
                            type="button"
                            onClick={() => {
                              setStartKmInput(String(startKm));
                              setIsEditingStartKm(true);
                            }}
                            className="text-[10px] font-bold text-blue-600 hover:text-blue-800 underline cursor-pointer ml-1"
                            title="Ubah KM awal jika ada koreksi"
                          >
                            Ubah
                          </button>
                        )}
                      </div>
                    )}

                    <div 
                      onClick={() => setIsQrZoomed(true)}
                      className="bg-slate-50 p-2 rounded-lg border border-slate-100 cursor-zoom-in hover:scale-105 hover:bg-slate-100 transition-all group relative"
                      title="Klik untuk memperbesar"
                    >
                      <img
                        src={`https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=${encodeURIComponent(`${window.location.origin}/security/dashboard?token=${request.qr_code_token}`)}`}
                        alt="Ticket QR Code"
                        className="w-28 h-28 object-contain"
                      />
                      <div className="absolute inset-0 bg-black/5 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center">
                        <Icon name="zoom_in" className="text-slate-700 text-lg drop-shadow-sm bg-white/80 p-1.5 rounded-full" />
                      </div>
                    </div>
                    <span className="text-[10px] font-mono font-semibold text-slate-400 mt-2">
                      {request.qr_code_token}
                    </span>
                  </div>
                );
              })()}

              {/* Security Logs checkin/out if checked */}
              {(() => {
                const isMultiDay = Array.isArray(request.itineraries) && request.itineraries.length > 0;
                
                if (isMultiDay) {
                  return (
                    <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100 space-y-2.5">
                      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1">
                        <Icon name="verified" className="text-sm text-emerald-600" />
                        Log Keamanan Security ({request.itineraries.length} Hari)
                      </div>
                      
                      <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                        {request.itineraries.map((it: any, idx: number) => {
                          const dateFormatted = it.date ? new Date(it.date).toLocaleDateString("id-ID", { day: '2-digit', month: 'short', year: 'numeric' }) : '';
                          const dayLabel = `Hari ke-${idx + 1}${dateFormatted ? ` (${dateFormatted})` : ''}`;
                          
                          const isDone = it.status === 'completed' || (it.morning_status === 'completed' && (!it.afternoon_destination || it.afternoon_status === 'completed'));
                          const isOngoing = it.morning_status === 'on_going' || it.afternoon_status === 'on_going';
                          
                          const logs: any[] = [];
                          if (it.morning_checked_out_at) {
                            logs.push({
                              type: 'checkout',
                              title: 'Scan Berangkat Sesi 1 (Pagi)',
                              time: it.morning_checked_out_at,
                              by: it.morning_checkout_by || request.security_checkout_by,
                              notes: it.morning_checkout_notes || request.security_checkout_notes,
                              km: it.start_km ?? startKm,
                            });
                          }
                          if (it.morning_checked_in_at || it.morning_status === 'completed') {
                            const isMorningSecCheckin = Boolean(it.morning_checked_in_at);
                            logs.push({
                              type: 'checkin',
                              title: 'Scan Kembali Sesi 1 (Pagi)',
                              time: it.morning_checked_in_at || it.updated_at,
                              by: it.morning_checkin_by || (isMorningSecCheckin ? (request.security_checkin_by || "Petugas Security Pos Gerbang") : `${request.employee || 'Pemohon'} (Pemohon / Requestor)`),
                              notes: it.morning_checkin_notes || (isMorningSecCheckin ? null : (it.is_external ? 'Diselesaikan secara mandiri (Sewa Eksternal)' : null)),
                              km: it.end_km ?? endKm,
                              total_km: it.total_km ?? totalKm,
                            });
                          }
                          if (it.afternoon_checked_out_at) {
                            logs.push({
                              type: 'checkout',
                              title: 'Scan Berangkat Sesi 2 (Sore)',
                              time: it.afternoon_checked_out_at,
                              by: it.afternoon_checkout_by || request.security_checkout_by,
                              notes: it.afternoon_checkout_notes || request.security_checkout_notes,
                              km: it.start_km ?? startKm,
                            });
                          }
                          if (it.afternoon_checked_in_at || it.afternoon_status === 'completed') {
                            const isAfternoonSecCheckin = Boolean(it.afternoon_checked_in_at);
                            logs.push({
                              type: 'checkin',
                              title: 'Scan Kembali Sesi 2 (Sore)',
                              time: it.afternoon_checked_in_at || it.updated_at,
                              by: it.afternoon_checkin_by || (isAfternoonSecCheckin ? (request.security_checkin_by || "Petugas Security Pos Gerbang") : `${request.employee || 'Pemohon'} (Pemohon / Requestor)`),
                              notes: it.afternoon_checkin_notes || (isAfternoonSecCheckin ? null : (it.is_external ? 'Diselesaikan secara mandiri (Sewa Eksternal)' : null)),
                              km: it.end_km ?? endKm,
                              total_km: it.total_km ?? totalKm,
                            });
                          }

                          return (
                            <div key={it.id || idx} className="p-3 bg-white border border-slate-200 rounded-xl space-y-2">
                              <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                                <span className="font-extrabold text-[#00236f] text-[12px]">{dayLabel}</span>
                                <span className={`text-[9.5px] font-black px-2 py-0.5 rounded-full uppercase flex items-center gap-1 ${
                                  isDone ? 'bg-emerald-100 text-emerald-800' :
                                  isOngoing ? 'bg-amber-100 text-amber-800 animate-pulse' :
                                  'bg-slate-100 text-slate-600'
                                }`}>
                                  {isDone ? (
                                    <>
                                      <Icon name="check" className="text-[11px]" />
                                      <span>Selesai</span>
                                    </>
                                  ) : isOngoing ? (
                                    <>
                                      <span className="w-1.5 h-1.5 rounded-full bg-amber-600 animate-ping"></span>
                                      <span>Sedang Berjalan</span>
                                    </>
                                  ) : 'Terjadwal'}
                                </span>
                              </div>
                              
                              <div className="space-y-1.5">
                                {logs.length > 0 ? (
                                  logs.map((log: any, li: number) => (
                                    <div key={li} className="p-2 bg-slate-50/80 border border-slate-100 rounded-lg space-y-0.5">
                                      <div className="flex justify-between items-start gap-2">
                                        <div className={`font-bold text-[11.5px] flex items-center gap-1.5 ${log.type === 'checkout' ? 'text-amber-700' : 'text-emerald-700'}`}>
                                          <Icon name={log.type === 'checkout' ? 'output' : 'input'} className="text-[13px]" />
                                          <span>{log.title}</span>
                                        </div>
                                        <span className="text-[10px] text-slate-500 font-bold font-mono whitespace-nowrap shrink-0">
                                          {formatScanTime(log.time)}
                                        </span>
                                      </div>
                                      {log.by && (
                                        <div className="text-[10.5px] text-slate-600 font-medium pl-4">
                                          Petugas: <span className="font-bold text-slate-700">{log.by}</span>
                                        </div>
                                      )}
                                      {log.km !== undefined && log.km !== null && (
                                        <div className="text-[10.5px] text-slate-700 font-medium pl-4 flex items-center gap-1">
                                          <Icon name="speed" className="text-[13px] text-blue-600" />
                                          <span>KM {log.type === 'checkout' ? 'Berangkat' : 'Kembali'}:</span>
                                          <span className="font-extrabold font-mono text-slate-900 bg-white px-1.5 py-0.2 rounded border border-slate-200">
                                            {Number(log.km).toLocaleString('id-ID')} km
                                          </span>
                                          {log.total_km ? (
                                            <span className="text-blue-700 font-bold font-mono text-[10px]">
                                              (Total: {Number(log.total_km).toLocaleString('id-ID')} km)
                                            </span>
                                          ) : null}
                                        </div>
                                      )}
                                      {log.notes && (
                                        <div className="text-[10px] text-slate-500 italic pl-4">"{log.notes}"</div>
                                      )}
                                    </div>
                                  ))
                                ) : (
                                  <div className="py-2 text-center text-[10.5px] text-slate-400 italic">
                                    Belum ada aktivitas scan security
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                }

                if (isSplitTrip) {
                  const s1CheckoutTime = request.departure_checked_out_at || request.security_checked_out_at;
                  const s1CheckinTime = request.departure_checked_in_at || (request.return_checked_out_at ? null : request.security_checked_in_at);
                  const s2CheckoutTime = request.return_checked_out_at;
                  const s2CheckinTime = request.return_checked_in_at;

                  if (!s1CheckoutTime && !s1CheckinTime && !s2CheckoutTime && !s2CheckinTime) return null;

                  const s1StartKm = request.departure_start_km || request.start_km;
                  const s1EndKm = request.departure_end_km || (s1CheckinTime ? request.end_km : null);
                  const s1Diff = (s1StartKm && s1EndKm) ? Number(s1EndKm) - Number(s1StartKm) : null;

                  const s2StartKm = request.return_start_km;
                  const s2EndKm = request.return_end_km;
                  const s2Diff = (s2StartKm && s2EndKm) ? Number(s2EndKm) - Number(s2StartKm) : null;

                  const totalSplitKm = (s1Diff && s1Diff > 0 ? s1Diff : 0) + (s2Diff && s2Diff > 0 ? s2Diff : 0);

                  return (
                    <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100 space-y-3">
                      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center justify-between">
                        <span className="flex items-center gap-1">
                          <Icon name="verified" className="text-sm text-emerald-600" />
                          Log Keamanan Security (Split Trip)
                        </span>
                        {totalSplitKm > 0 && (
                          <span className="text-blue-800 font-extrabold font-mono text-[11px] bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                            Total: {totalSplitKm.toLocaleString('id-ID')} km
                          </span>
                        )}
                      </div>

                      {/* Sesi 1 Log */}
                      <div className="bg-white p-3 rounded-xl border border-blue-100 shadow-2xs space-y-2">
                        <div className="flex items-center justify-between border-b border-blue-50 pb-1.5">
                          <span className="font-extrabold text-blue-900 text-[12px] flex items-center gap-1.5">
                            <Icon name="directions_car" className="text-blue-700 text-sm" />
                            <span>Sesi 1: Antar (Keberangkatan)</span>
                          </span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            s1CheckinTime ? 'bg-emerald-100 text-emerald-800' :
                            s1CheckoutTime ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-500'
                          }`}>
                            {s1CheckinTime ? 'Selesai Kembali' : s1CheckoutTime ? 'Dalam Perjalanan' : 'Menunggu'}
                          </span>
                        </div>

                        {s1CheckoutTime ? (
                          <div className="space-y-1.5 text-xs">
                            <div className="flex justify-between items-start gap-2">
                              <span className="font-bold text-amber-800 flex items-center gap-1 text-[11.5px]">
                                <Icon name="output" className="text-[13px] text-amber-700" />
                                <span>Scan Keluar Gate:</span>
                              </span>
                              <span className="text-[10.5px] text-slate-400 font-bold font-mono">
                                {formatScanTime(s1CheckoutTime)}
                              </span>
                            </div>
                            <div className="text-slate-600 text-[11px]">
                              Petugas: <span className="font-bold text-slate-800">{request.departure_checkout_by || request.security_checkout_by || "Security Pos Gerbang"}</span>
                            </div>
                            {s1StartKm && (
                              <div className="flex justify-between items-center text-[11px] pt-1 border-t border-slate-50">
                                <span className="text-slate-600">KM Keluar:</span>
                                <span className="font-extrabold font-mono text-amber-950 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                                  {Number(s1StartKm).toLocaleString('id-ID')} km
                                </span>
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="text-[11px] text-slate-400 italic">Belum checkout keluar gerbang.</div>
                        )}

                        {s1CheckinTime && (
                          <div className="mt-2 pt-2 border-t border-slate-100 space-y-1.5 text-xs">
                            <div className="flex justify-between items-start gap-2">
                              <span className="font-bold text-emerald-800 flex items-center gap-1 text-[11.5px]">
                                <Icon name="input" className="text-[13px] text-emerald-700" />
                                <span>Scan Masuk Kembali (Gate):</span>
                              </span>
                              <span className="text-[10.5px] text-slate-400 font-bold font-mono">
                                {formatScanTime(s1CheckinTime)}
                              </span>
                            </div>
                            <div className="text-slate-600 text-[11px]">
                              Petugas: <span className="font-bold text-slate-800">{request.departure_checkin_by || request.security_checkin_by || "Security Pos Gerbang"}</span>
                            </div>
                            {s1EndKm && (
                              <div className="flex justify-between items-center text-[11px] pt-1 border-t border-slate-50">
                                <span className="text-slate-600">KM Masuk:</span>
                                <span className="font-extrabold font-mono text-emerald-950 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                                  {Number(s1EndKm).toLocaleString('id-ID')} km
                                </span>
                              </div>
                            )}
                            {s1Diff !== null && s1Diff > 0 && (
                              <div className="flex justify-between items-center text-[11px] text-blue-900 font-bold">
                                <span>Jarak Tempuh Sesi 1:</span>
                                <span className="font-mono bg-blue-50 px-2 py-0.5 rounded border border-blue-200 text-blue-800">
                                  {s1Diff.toLocaleString('id-ID')} km
                                </span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Sesi 2 Log */}
                      <div className="bg-white p-3 rounded-xl border border-amber-100 shadow-2xs space-y-2">
                        <div className="flex items-center justify-between border-b border-amber-50 pb-1.5">
                          <span className="font-extrabold text-amber-900 text-[12px] flex items-center gap-1.5">
                            <Icon name="sync" className="text-amber-700 text-sm" />
                            <span>Sesi 2: Jemput (Penjemputan)</span>
                          </span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            s2CheckinTime ? 'bg-emerald-100 text-emerald-800' :
                            s2CheckoutTime ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-500'
                          }`}>
                            {s2CheckinTime ? 'Selesai Kembali' : s2CheckoutTime ? 'Dalam Penjemputan' : 'Menunggu Jadwal'}
                          </span>
                        </div>

                        {s2CheckoutTime ? (
                          <div className="space-y-1.5 text-xs">
                            <div className="flex justify-between items-start gap-2">
                              <span className="font-bold text-amber-800 flex items-center gap-1 text-[11.5px]">
                                <Icon name="output" className="text-[13px] text-amber-700" />
                                <span>Scan Berangkat Jemput (Gate):</span>
                              </span>
                              <span className="text-[10.5px] text-slate-400 font-bold font-mono">
                                {formatScanTime(s2CheckoutTime)}
                              </span>
                            </div>
                            <div className="text-slate-600 text-[11px]">
                              Petugas: <span className="font-bold text-slate-800">{request.return_checkout_by || "Security Pos Gerbang"}</span>
                            </div>
                            {s2StartKm && (
                              <div className="flex justify-between items-center text-[11px] pt-1 border-t border-slate-50">
                                <span className="text-slate-600">KM Keluar Jemput:</span>
                                <span className="font-extrabold font-mono text-amber-950 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                                  {Number(s2StartKm).toLocaleString('id-ID')} km
                                </span>
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="text-[11px] text-slate-500 italic">
                            {request.return_departure_time ? `Rencana jemput: ${request.return_departure_time}` : 'Menunggu driver jemput berangkat.'}
                          </div>
                        )}

                        {s2CheckinTime && (
                          <div className="mt-2 pt-2 border-t border-slate-100 space-y-1.5 text-xs">
                            <div className="flex justify-between items-start gap-2">
                              <span className="font-bold text-emerald-800 flex items-center gap-1 text-[11.5px]">
                                <Icon name="input" className="text-[13px] text-emerald-700" />
                                <span>Scan Masuk Kembali Selesai (Gate):</span>
                              </span>
                              <span className="text-[10.5px] text-slate-400 font-bold font-mono">
                                {formatScanTime(s2CheckinTime)}
                              </span>
                            </div>
                            <div className="text-slate-600 text-[11px]">
                              Petugas: <span className="font-bold text-slate-800">{request.return_checkin_by || "Security Pos Gerbang"}</span>
                            </div>
                            {s2EndKm && (
                              <div className="flex justify-between items-center text-[11px] pt-1 border-t border-slate-50">
                                <span className="text-slate-600">KM Masuk Akhir:</span>
                                <span className="font-extrabold font-mono text-emerald-950 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                                  {Number(s2EndKm).toLocaleString('id-ID')} km
                                </span>
                              </div>
                            )}
                            {s2Diff !== null && s2Diff > 0 && (
                              <div className="flex justify-between items-center text-[11px] text-blue-900 font-bold">
                                <span>Jarak Tempuh Sesi 2:</span>
                                <span className="font-mono bg-blue-50 px-2 py-0.5 rounded border border-blue-200 text-blue-800">
                                  {s2Diff.toLocaleString('id-ID')} km
                                </span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                }

                const isCompleted = request.rawStatus === 'completed' || request.status === 'completed';
                const hasSecurityCheckin = Boolean(request.security_checked_in_at);

                const checkinTime = request.security_checked_in_at || (isCompleted ? (request.completed_at || request.updated_at) : null);
                const checkinBy = request.security_checkin_by || (hasSecurityCheckin ? "Petugas Security Pos Gerbang" : (isCompleted ? `${request.employee || 'Pemohon'} (Pemohon / Requestor)` : null));
                
                // Catatan hanya menampilkan catatan asli security, atau jika benar-benar diselesaikan mandiri di lokasi tujuan
                const checkinNotes = request.security_checkin_notes || (!hasSecurityCheckin && isCompleted && request.is_external ? 'Diselesaikan secara mandiri oleh pemohon di lokasi tujuan (Sewa Eksternal / Drop-Off Only)' : null);

                if (!request.security_checked_out_at && !checkinTime) return null;

                const isSelfCompleted = !hasSecurityCheckin && (String(checkinBy || '').includes('Pemohon') || String(checkinBy || '').includes('Requestor') || String(checkinBy || '').includes('GA') || String(checkinBy || '').includes('Admin'));

                return (
                  <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100 space-y-2">
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1">
                      <Icon name="verified" className="text-sm text-emerald-600" />
                      Log Keamanan Security
                    </div>
                    <div className="text-xs space-y-2">
                      {request.security_checked_out_at && (
                        <div className="bg-white p-2.5 border border-slate-100 rounded-xl shadow-2xs">
                          <div className="flex justify-between items-start gap-2">
                            <div className="font-extrabold text-amber-800 text-[12px] flex items-center gap-1.5">
                              <Icon name="output" className="text-[13px] text-amber-700" />
                              <span>Scan Berangkat (Checkout)</span>
                            </div>
                            <span className="text-[10.5px] text-slate-400 font-bold font-mono whitespace-nowrap flex-shrink-0">
                              {formatScanTime(request.security_checked_out_at)}
                            </span>
                          </div>
                          <div className="text-slate-600 font-semibold text-[11.5px] mt-1">Petugas: <span className="font-bold text-slate-800">{request.security_checkout_by || "Security Pos Gerbang"}</span></div>
                          {startKm && (
                            <div className="mt-2 pt-2 border-t border-amber-100 flex items-center justify-between text-[11.5px]">
                              <span className="text-amber-800 font-semibold flex items-center gap-1">
                                <Icon name="speed" className="text-[14px] text-amber-600" />
                                KM Berangkat:
                              </span>
                              <span className="font-extrabold font-mono text-amber-950 bg-amber-50 px-2.5 py-0.5 rounded-lg border border-amber-200">
                                {Number(startKm).toLocaleString('id-ID')} km
                              </span>
                            </div>
                          )}
                          {request.security_checkout_notes && (
                            <div className="mt-1 text-[11px] text-slate-500 italic bg-amber-50/50 p-1.5 rounded-lg border border-amber-100/60">" {request.security_checkout_notes} "</div>
                          )}
                        </div>
                      )}

                      {checkinTime && (
                        <div className={`p-2.5 border rounded-xl shadow-2xs ${
                          isSelfCompleted ? 'bg-emerald-50/60 border-emerald-200' : 'bg-white border-slate-100'
                        }`}>
                          <div className="flex justify-between items-start gap-2">
                            <div className={`font-extrabold text-[12px] flex items-center gap-1.5 ${
                              isSelfCompleted ? 'text-emerald-900' : 'text-emerald-700'
                            }`}>
                              <Icon name={isSelfCompleted ? "flag" : "input"} className="text-[13px]" />
                              <span>{isSelfCompleted ? 'Penyelesaian Perjalanan (Checkin / Drop-Off)' : 'Scan Kembali (Checkin)'}</span>
                            </div>
                            <span className="text-[10.5px] text-slate-400 font-bold font-mono whitespace-nowrap flex-shrink-0">
                              {formatScanTime(checkinTime)}
                            </span>
                          </div>
                          <div className="text-slate-700 font-semibold text-[11.5px] mt-1">
                            Petugas / Oleh: <span className="font-extrabold text-slate-900">{checkinBy}</span>
                          </div>
                          {(endKm || totalKm) && (
                            <div className="mt-2 pt-2 border-t border-emerald-100 space-y-1.5 text-[11.5px]">
                              {endKm && (
                                <div className="flex justify-between items-center">
                                  <span className="text-emerald-800 font-semibold flex items-center gap-1">
                                    <Icon name="speed" className="text-[14px] text-emerald-600" />
                                    KM Kembali:
                                  </span>
                                  <span className="font-extrabold font-mono text-emerald-950 bg-emerald-50 px-2.5 py-0.5 rounded-lg border border-emerald-200">
                                    {Number(endKm).toLocaleString('id-ID')} km
                                  </span>
                                </div>
                              )}
                              {totalKm && (
                                <div className="flex justify-between items-center font-bold text-blue-900">
                                  <span className="flex items-center gap-1">
                                    <Icon name="straighten" className="text-[14px] text-blue-600" />
                                    Total Tempuh:
                                  </span>
                                  <span className="font-extrabold font-mono bg-blue-50 px-2.5 py-0.5 rounded-lg border border-blue-200 text-blue-800">
                                    {Number(totalKm).toLocaleString('id-ID')} km
                                  </span>
                                </div>
                              )}
                            </div>
                          )}
                          {checkinNotes && (
                            <div className="mt-1 text-[11px] text-emerald-800 italic bg-white/80 p-2 rounded-lg border border-emerald-200/60 font-medium">
                              " {checkinNotes} "
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* Approval Workflow timeline */}
              <div>
                <h4 className="text-[11px] font-extrabold tracking-wider text-slate-400 uppercase mb-3">
                  Workflow Persetujuan
                </h4>
                {approvals.length === 0 ? (
                  <div className="text-[12px] text-slate-500 italic p-3 bg-slate-50 border border-slate-100 rounded-xl text-center">
                    Belum ada riwayat approval.
                  </div>
                ) : (
                  <div className="relative border-l-2 border-slate-100 pl-4 ml-3 space-y-4">
                    {approvals.map((app: any, idx: number) => {
                      const isApproved = app.status === "approved";
                      const isGaTeamStep =
                        app.role === "ga_team" ||
                        app.role === "GA Team Backup" ||
                        (app.role === "hrd_head" && request.ga_approval_source === "ga_team") ||
                        (app.approver?.name && app.approver.name.toLowerCase().includes("gateam"));

                      let roleTitle = getApprovalRoleLabel(app.role);
                      if (isGaTeamStep) {
                        roleTitle = "GA Team Backup";
                      }

                      let approverNameStr = app.approver?.name || "System";
                      if (isGaTeamStep) {
                        const specifiedName = request.ga_approved_by_name || request.ga_approved_name;
                        if (specifiedName) {
                          approverNameStr = `GA Team oleh ${specifiedName}`;
                        } else if (approverNameStr.startsWith("GA Team oleh ")) {
                          // Already formatted
                        } else if (app.notes && app.notes.includes("oleh ")) {
                          const extracted = app.notes.split("oleh ")[1];
                          approverNameStr = `GA Team oleh ${extracted}`;
                        } else {
                          approverNameStr = "GA Team (Backup Account)";
                        }
                      }

                      const isAdminApproved = Boolean(
                        app.is_admin ||
                        app.approver?.role === "admin" ||
                        (app.notes && app.notes.includes("Disetujui oleh Admin"))
                      );

                      return (
                        <div key={app.id || idx} className="relative">
                          <div className={`absolute -left-[23px] top-0 w-3.5 h-3.5 rounded-full border-2 border-white flex items-center justify-center ${
                            isApproved ? "bg-green-500" : "bg-red-500"
                          }`} />

                          <div>
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-[11.5px] font-bold text-slate-700">
                                  {roleTitle}
                                </span>
                                {isAdminApproved && (
                                  <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 border border-blue-200">
                                    Disetujui oleh Admin
                                  </span>
                                )}
                              </div>
                              <span className={`text-[9px] font-bold uppercase px-1 py-0.2 rounded ${
                                isApproved ? "text-green-700 bg-green-50" : "text-red-700 bg-red-50"
                              }`}>
                                {app.status === 'approved' ? 'Disetujui' : app.status === 'rejected' ? 'Ditolak' : app.status}
                              </span>
                            </div>
                            <div className="text-[10.5px] text-slate-500 font-medium mt-0.5">
                              Oleh: <span className="font-bold text-slate-800">{approverNameStr}</span>
                            </div>
                            {app.notes && (
                              <div className="mt-1 text-[11px] text-slate-600 bg-white p-1.5 border border-slate-100 rounded italic">
                                "{app.notes}"
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Confirm Reject Overlay dialog */}
        {isConfirmRejectOpen && (
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-xs z-20 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl p-6 max-w-sm w-full border border-slate-100 shadow-2xl animate-fadein space-y-4">
              <div className="text-center">
                <div className="w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-3">
                  <Icon name="warning" className="text-2xl" />
                </div>
                <h4 className="text-base font-bold text-slate-800">Tolak Permintaan Kendaraan?</h4>
                <p className="text-xs text-slate-500 mt-1">
                  Harap masukkan alasan penolakan secara jelas. Tindakan ini tidak dapat dibatalkan.
                </p>
              </div>

              <form onSubmit={handleConfirmRejectSubmit} className="space-y-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Alasan Penolakan (Wajib)</label>
                  <textarea
                    required
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="Contoh: Jadwal bertabrakan dengan maintenance armada..."
                    rows={3}
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500/20"
                  />
                </div>

                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setIsConfirmRejectOpen(false);
                      setRejectReason("");
                    }}
                    className="flex-1 py-2 text-xs font-bold text-slate-500 border border-slate-200 hover:bg-slate-50 rounded-xl cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl cursor-pointer"
                  >
                    Tolak Permintaan
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Confirm Complete Overlay dialog */}
        {isConfirmCompleteOpen && (
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-xs z-20 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl p-6 max-w-sm w-full border border-slate-100 shadow-2xl animate-fadein space-y-4">
              <div className="text-center">
                <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-3">
                  <Icon name="check_circle" className="text-2xl" />
                </div>
                <h4 className="text-base font-bold text-slate-800">Selesaikan Perjalanan External?</h4>
                <p className="text-xs text-slate-500 mt-1">
                  Perjalanan sewa eksternal ini tidak kembali ke pabrik (*Drop-off Only*). Menandai selesai akan memperbarui status permintaan menjadi <b>COMPLETED</b>.
                </p>
              </div>

              <form onSubmit={handleConfirmCompleteSubmit} className="space-y-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Catatan Penyelesaian (Opsional)</label>
                  <textarea
                    value={completionNotes}
                    onChange={(e) => setCompletionNotes(e.target.value)}
                    placeholder="Contoh: Penumpang telah diantar sampai Bandara Juanda jam 14:00..."
                    rows={3}
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsConfirmCompleteOpen(false)}
                    className="flex-1 py-2 text-xs font-bold text-slate-500 border border-slate-200 hover:bg-slate-50 rounded-xl cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isCompleting}
                    className="flex-1 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl cursor-pointer flex items-center justify-center gap-1"
                  >
                    <Icon name={isCompleting ? "sync" : "check"} className={`text-sm ${isCompleting ? "animate-spin" : ""}`} />
                    <span>{isCompleting ? "Memproses..." : "Selesaikan"}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/50 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2">
          {isEligibleToComplete && canUserComplete && (
            <button
              type="button"
              disabled={isCompleting}
              onClick={() => setIsConfirmCompleteOpen(true)}
              className="w-full sm:w-auto h-10 px-5 bg-emerald-600 text-white rounded-xl text-[13px] font-bold hover:bg-emerald-700 active:scale-95 transition-all cursor-pointer shadow-sm flex items-center justify-center gap-1.5"
            >
              <Icon name="check_circle" className="text-[17px]" />
              <span>Selesaikan Perjalanan (Drop-Off)</span>
            </button>
          )}

          {isApproverEligible && onApprove && onReject ? (
            <>
              <button
                type="button"
                disabled={isApproving}
                onClick={onClose}
                className="w-full sm:w-auto h-10 px-4 border border-[#e2e8f0] text-[#475569] rounded-xl text-[13px] font-bold bg-white hover:bg-slate-50 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isApproving}
                onClick={() => setIsConfirmRejectOpen(true)}
                className="w-full sm:w-auto h-10 px-4 bg-red-50 text-red-600 border border-red-200 rounded-xl text-[13px] font-bold hover:bg-red-100 hover:border-red-300 active:scale-95 transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
              >
                <Icon name="close" className="text-[16px]" />
                Tolak Permintaan
              </button>
              <button
                type="button"
                disabled={isApproving}
                onClick={async () => {
                  setIsApproving(true);
                  try {
                    await onApprove(request.id);
                    onClose();
                  } finally {
                    setIsApproving(false);
                  }
                }}
                className="w-full sm:w-auto h-10 px-6 bg-[#1e3a8a] text-white rounded-xl text-[13px] font-bold hover:bg-[#1e40af] active:scale-95 transition-all cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50 shadow-sm"
              >
                <Icon name={isApproving ? "sync" : "check_circle"} className={`text-[16px] ${isApproving ? "animate-spin" : ""}`} />
                {isApproving ? "Menyetujui..." : approveButtonText}
              </button>
            </>
          ) : (
            <button
              onClick={onClose}
              className="w-full sm:w-auto h-10 px-5 bg-slate-800 text-white rounded-xl text-[13px] font-bold hover:bg-slate-900 active:scale-95 transition-all cursor-pointer"
            >
              Tutup
            </button>
          )}
        </div>
      </div>

      {previewFile && (
        <div 
          className="fixed inset-0 bg-black/80 z-[99999] flex flex-col items-center justify-center p-4 cursor-pointer animate-fadein"
          onClick={() => setPreviewFile(null)}
        >
          <div 
            className="bg-white rounded-3xl p-6 border border-slate-100 flex flex-col items-center max-w-2xl w-full shadow-2xl relative max-h-[85vh]" 
            onClick={(e) => e.stopPropagation()}
          >
            <button 
              onClick={() => setPreviewFile(null)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <Icon name="close" className="text-2xl" />
            </button>
            <div className="text-[14px] font-bold text-slate-800 mb-4 truncate max-w-[80%] text-center mt-1">
              Pratinjau Dokumen: {previewFile.name}
            </div>
            
            <div className="bg-slate-50 rounded-2xl border border-slate-200 w-full flex-1 overflow-auto flex items-center justify-center p-2 min-h-[300px] max-h-[60vh]">
              {previewFile.dataUrl ? (
                previewFile.type?.startsWith("image/") ? (
                  <img
                    src={previewFile.dataUrl}
                    alt={previewFile.name}
                    className="max-w-full max-h-full object-contain rounded-lg"
                  />
                ) : (
                  <iframe
                    src={previewFile.dataUrl}
                    title={previewFile.name}
                    className="w-full h-full border-0 min-h-[450px]"
                  />
                )
              ) : (
                <div className="text-center p-8 space-y-4 max-w-md">
                  <Icon name="description" className="text-5xl text-[#00236f] animate-pulse" />
                  <div className="font-bold text-slate-700 text-sm">Dokumen Simulasi Terlampir</div>
                  <div className="text-xs text-slate-400 font-semibold leading-relaxed">
                    Dokumen ini adalah simulasi lampiran surat tugas PT Widatra Bhakti dengan nama file <span className="font-mono text-slate-600">{previewFile.name}</span> ({(previewFile.size / 1024 / 1024).toFixed(2)} MB).
                  </div>
                  <button
                    onClick={() => {
                      setAlertModal({
                        isOpen: true,
                        title: "Unduh Berkas",
                        message: `Mengunduh berkas simulasi: ${previewFile.name}`,
                        variant: "info",
                        onDismiss: () => setPreviewFile(null),
                      });
                    }}
                    className="px-5 py-2 bg-[#00236f] text-white font-bold rounded-xl text-xs hover:bg-blue-900 transition-colors shadow-sm cursor-pointer"
                  >
                    Unduh Berkas
                  </button>
                </div>
              )}
            </div>
            
            <div className="text-[11px] text-slate-400 font-semibold mt-4 text-center">
              Klik tombol silang atau di luar area untuk menutup pratinjau.
            </div>
          </div>
        </div>
      )}

      {isQrZoomed && (
        <div 
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-xs animate-fadein p-4"
          onClick={() => setIsQrZoomed(false)}
        >
          <div 
            className="bg-white rounded-3xl p-6 sm:p-8 w-full max-w-sm shadow-2xl relative animate-scaleup flex flex-col items-center justify-center"
            onClick={e => e.stopPropagation()}
          >
            <button
              onClick={() => setIsQrZoomed(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <Icon name="close" className="text-xl" />
            </button>
            <div className="text-center mb-4">
              <h3 className="text-sm font-extrabold text-slate-800 uppercase tracking-widest">QR Code Tiket</h3>
              <p className="text-[11px] text-slate-400 font-semibold mt-1">Pindai kode ini pada pos keamanan</p>
            </div>
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100/80 shadow-inner">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(`${window.location.origin}/security/dashboard?token=${request.qr_code_token}`)}`}
                alt="Ticket QR Code Zoomed"
                className="w-56 h-56 object-contain"
              />
            </div>
            <span className="text-xs font-mono font-bold text-[#1e3a8a] bg-blue-50/80 border border-blue-100/60 px-3 py-1.5 rounded-lg mt-5 tracking-wider select-all">
              {request.qr_code_token}
            </span>
          </div>
        </div>
      )}

      {/* Alert / Notification Modal */}
      <ConfirmModal
        isOpen={alertModal.isOpen}
        onClose={() => {
          const cb = alertModal.onDismiss;
          setAlertModal(prev => ({ ...prev, isOpen: false, onDismiss: undefined }));
          if (cb) cb();
        }}
        title={alertModal.title}
        message={alertModal.message}
        confirmText="Mengerti"
        variant={alertModal.variant}
        isAlertOnly={true}
      />

      {/* Non-Today Schedule Confirmation Modal */}
      <ConfirmModal
        isOpen={nonTodayKmConfirm.isOpen}
        onClose={() => setNonTodayKmConfirm(prev => ({ ...prev, isOpen: false }))}
        onConfirm={async () => {
          const val = nonTodayKmConfirm.kmVal;
          setNonTodayKmConfirm(prev => ({ ...prev, isOpen: false }));
          await executeSaveStartKm(val);
        }}
        title={nonTodayKmConfirm.title}
        message={nonTodayKmConfirm.message}
        confirmText="Ya, Lanjutkan"
        cancelText="Batal"
        variant="warning"
      />
    </div>
  );
}

