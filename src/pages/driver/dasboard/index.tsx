import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Layout, Icon } from "@/components/layout/RoleLayout";
import { useAuthContext } from "@/auth/authContext";
import { assignmentService } from "@/services/modules/assignmentService";
import { requestService } from "@/services/modules/requestService";
import { vehicleService } from "@/services/modules/vehicleService";
import { driverService } from "@/services/modules/driverService";
import { apiClient } from "@/services/api/api";
import { RequestDetailModal } from "@/components/ui/RequestDetailModal";
import { ConfirmModal } from "@/components/ui/ConfirmModal";

import MyAssignmentsPage, { getScheduleDayBadge, getNonTodayScheduleWarning } from "./Assignments";
import type { Assignment } from "./Assignments";
import TripSchedulePage from "./scheldules";
import type { TripHistory } from "./scheldules";
import VehiclePage from "./vahicle";
import type { Vehicle } from "./vahicle";
import CalendarView from "./CalendarView";
import type { CalendarEvent } from "./CalendarView";

function getMonthNameIndo(monthStr: string): string {
  const months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];
  const idx = parseInt(monthStr, 10) - 1;
  return months[idx] || monthStr;
}

function PriBadge({ p }: { p: string }) {
  const map: Record<string, string> = {
    URGENT:   "bg-[#fff7ed] text-[#c2410c] border border-[#fed7aa]",
    NORMAL:   "bg-[#f1f5f9] text-[#475569] border border-[#e2e8f0]",
    CRITICAL: "bg-[#fef2f2] text-[#dc2626] border border-[#fecaca]",
  };
  const hasDot = p !== "NORMAL";
  return (
    <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full ${map[p] ?? map.NORMAL}`}>
      {hasDot && <span className="w-1.5 h-1.5 rounded-full bg-current" />}
      {p}
    </span>
  );
}

function RequestCard({
  req, onApprove: _onApprove, onReject: _onReject, onViewDetail,
}: { req: Assignment; onApprove: (id: string) => void; onReject: (id: string) => void; onViewDetail: (reqId: string) => void }) {
  const dayBadge = getScheduleDayBadge(req.date);
  return (
    <div className="bg-white border border-[#e2e8f0] rounded-2xl p-5 flex flex-col gap-4 hover:border-[#c7d7f7] hover:shadow-sm transition-all">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <img
            src={req.avatar} alt={req.requesterName}
            className="w-10 h-10 rounded-full object-cover border-2 border-[#e2e8f0]"
            onError={(e) => { (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(req.requesterName)}&background=1e3a8a&color=fff`; }}
          />
          <div>
            <div className="text-[14px] font-bold text-[#0f172a]">
              {req.requesterName}
            </div>
            <div className="text-[11px] text-[#94a3b8]">{req.department} • {req.reqId}</div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap justify-end">
          {dayBadge && (
            <span className={`inline-flex items-center text-[10px] font-extrabold px-2 py-0.5 rounded-full whitespace-nowrap ${dayBadge.className}`}>
              {dayBadge.label}
            </span>
          )}
          <PriBadge p={req.priority} />
        </div>
      </div>

      {/* Destination */}
      <div className="bg-[#f8faff] border border-[#e5eeff] rounded-xl px-3 py-2.5 flex items-center gap-2">
        <div className="w-7 h-7 bg-[#eff4ff] rounded-lg flex items-center justify-center flex-shrink-0">
          <Icon name="location_on" className="text-[16px] text-[#1e3a8a]" />
        </div>
        <div>
          <div className="text-[10px] text-[#94a3b8] font-semibold uppercase tracking-wider">Lokasi Tujuan</div>
          <div className="text-[13px] font-bold text-[#0f172a]">{req.destination}</div>
        </div>
      </div>

      {/* Details */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-3 gap-x-4 text-[12px]">
        <div>
          <div className="text-[10px] font-semibold text-[#94a3b8] uppercase tracking-wider mb-0.5">Tanggal</div>
          <div className="font-semibold text-[#334155]">{req.date}</div>
        </div>
        <div>
          <div className="text-[10px] font-semibold text-[#94a3b8] uppercase tracking-wider mb-0.5">Waktu</div>
          <div className="font-semibold text-[#334155]">{req.time}</div>
        </div>
        <div>
          <div className="text-[10px] font-semibold text-[#94a3b8] uppercase tracking-wider mb-0.5">Tipe Kendaraan</div>
          <div className="font-semibold text-[#334155]">{req.vehicleType}</div>
        </div>
        <div>
          <div className="text-[10px] font-semibold text-[#94a3b8] uppercase tracking-wider mb-0.5">Keperluan</div>
          <div className="font-semibold text-[#334155]">{req.purpose}</div>
        </div>
      </div>

      {req.pooledLabel && (
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200/80 text-[11px] font-bold self-start">
          <Icon name="groups" className="text-[14px]" />
          <span>{req.pooledLabel}</span>
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center justify-between pt-2 border-t border-[#f1f5f9]">
        {req.tripStatus === "on_going" ? (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-50 text-amber-700 border border-amber-200 text-[11.5px] font-bold rounded-lg">
            <Icon name="sync" className="text-[14px] animate-spin" />
            Sedang Berjalan
          </span>
        ) : req.tripStatus === "completed" ? (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11.5px] font-bold rounded-lg">
            <Icon name="check_circle" className="text-[14px]" />
            Selesai
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-green-50 text-green-700 border border-green-200 text-[11.5px] font-bold rounded-lg">
            <Icon name="check_circle" className="text-[14px]" />
            Terjadwal
          </span>
        )}
        <button
          onClick={() => onViewDetail(req.reqId.replace('#REQ-', ''))}
          className="h-9 px-4 bg-[#2563eb] text-white text-[12px] font-bold rounded-xl hover:bg-[#1d4ed8] active:scale-95 transition-all cursor-pointer flex items-center gap-1.5"
        >
          <Icon name="visibility" className="text-[15px]" />
          Lihat Detail
        </button>
      </div>
    </div>
  );
}

export default function DriverDashboard() {
  const navigate = useNavigate();
  const { user, updateUser } = useAuthContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get("tab");

  const [activeNav, setActiveNav] = useState(() => {
    if (tabParam === "vehicle") return "My Vehicle";
    if (tabParam === "schedule") return "History";
    if (tabParam === "calendar") return "Calendar";
    if (tabParam === "assignments" || tabParam === "tasks") return "My Tasks";
    return "Dashboard";
  });

  useEffect(() => {
    if (tabParam === "vehicle") {
      setActiveNav("My Vehicle");
    } else if (tabParam === "schedule") {
      setActiveNav("History");
    } else if (tabParam === "calendar") {
      setActiveNav("Calendar");
    } else if (tabParam === "assignments" || tabParam === "tasks") {
      setActiveNav("My Tasks");
    } else {
      setActiveNav("Dashboard");
    }
  }, [tabParam]);

  const [rawAssignments, setRawAssignments] = useState<any[]>([]);
  const [rawRequests, setRawRequests] = useState<any[]>([]);
  const [rawVehicles, setRawVehicles] = useState<any[]>([]);
  const [rawDrivers, setRawDrivers] = useState<any[]>([]);
  const [driverProfile, setDriverProfile] = useState<any | null>(null);

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedAssignmentForAccept, setSelectedAssignmentForAccept] = useState<Assignment | null>(null);
  
  const [selectedRequestForDetail, setSelectedRequestForDetail] = useState<any | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [zoomedQrUrl, setZoomedQrUrl] = useState<string | null>(null);
  const [showAllReviews, setShowAllReviews] = useState(false);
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

  const handleViewDetail = async (reqId: string) => {
    setDetailLoading(true);
    try {
      const res = await requestService.getById(reqId);
      if (res.data) {
        const detailData = { ...res.data };
        if ((detailData.is_pooled || detailData.pool_group_id) && (!detailData.pooled_requests || detailData.pooled_requests.length === 0)) {
          const pooledFromLocal = rawRequests.filter(r => r.pool_group_id && r.pool_group_id === detailData.pool_group_id);
          if (pooledFromLocal.length > 0) {
            detailData.pooled_requests = pooledFromLocal;
          }
        }
        setSelectedRequestForDetail(detailData);
        setDetailLoading(false);
        return;
      }
    } catch (err: any) {
      console.warn("Gagal memuat detail via API, menggunakan fallback data lokal", err);
    }

    const found = rawRequests.find((r) => String(r.id) === String(reqId));
    if (found) {
      const detailData = { ...found };
      if ((detailData.is_pooled || detailData.pool_group_id) && (!detailData.pooled_requests || detailData.pooled_requests.length === 0)) {
        detailData.pooled_requests = rawRequests.filter(r => r.pool_group_id && r.pool_group_id === detailData.pool_group_id);
      }
      setSelectedRequestForDetail(detailData);
    } else {
      setAlertModal({
        isOpen: true,
        title: "Gagal Memuat Detail",
        message: "Data detail permintaan tidak dapat ditemukan atau gagal dimuat.",
        variant: "danger",
      });
    }
    setDetailLoading(false);
  };

  // Driver Odometer KM States
  const [startKmInput, setStartKmInput] = useState<string>("");
  const [isEditingStartKm, setIsEditingStartKm] = useState(false);
  const [isSavingStartKm, setIsSavingStartKm] = useState(false);
  const [endKmInput, setEndKmInput] = useState<string>("");
  const [isEditingEndKm, setIsEditingEndKm] = useState(false);
  const [isSavingEndKm, setIsSavingEndKm] = useState(false);

  const [nonTodayKmConfirm, setNonTodayKmConfirm] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    reqId: string | number;
    kmStr: string;
    minKm?: number | null;
  }>({
    isOpen: false,
    title: "",
    message: "",
    reqId: "",
    kmStr: "",
  });

  const handleSaveStartKm = async (
    reqId: string | number,
    kmStr: string,
    minKm?: number | null,
    skipScheduleWarning = false
  ) => {
    const cleaned = kmStr.replace(/[^\d]/g, '');
    const kmNum = cleaned ? parseInt(cleaned, 10) : NaN;
    if (isNaN(kmNum) || kmNum < 0) {
      setAlertModal({
        isOpen: true,
        title: "Input Tidak Valid",
        message: "Masukkan angka kilometer awal yang valid!",
        variant: "warning",
      });
      return;
    }
    if (minKm !== undefined && minKm !== null && minKm > 0 && kmNum < minKm) {
      setAlertModal({
        isOpen: true,
        title: "Kilometer Awal Kurang",
        message: `KM Awal (${kmNum.toLocaleString('id-ID')} KM) tidak boleh lebih kecil dari Odometer kendaraan (${minKm.toLocaleString('id-ID')} KM)!`,
        variant: "warning",
      });
      return;
    }
    if (!isEditingStartKm && !skipScheduleWarning) {
      const targetTrip = rawRequests.find((r) => String(r.id) === String(reqId));
      const warning = getNonTodayScheduleWarning(targetTrip, kmNum);
      if (warning) {
        setNonTodayKmConfirm({
          isOpen: true,
          title: warning.title,
          message: warning.message,
          reqId,
          kmStr,
          minKm,
        });
        return;
      }
    }
    setIsSavingStartKm(true);
    try {
      await requestService.recordStartKm(String(reqId), kmNum);
      setIsEditingStartKm(false);
      setStartKmInput("");
      await fetchData(true);
    } catch (err: any) {
      const errorMsg = err.response?.data?.message || "Gagal menyimpan kilometer awal.";
      const isLockError = errorMsg.includes("masih aktif") || errorMsg.includes("KM Akhir");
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

  const [kmAnomalyModal, setKmAnomalyModal] = useState<{
    isOpen: boolean;
    reqId: string | number;
    kmNum: number;
    diffKm: number;
    isCompleteAction?: boolean;
  }>({
    isOpen: false,
    reqId: "",
    kmNum: 0,
    diffKm: 0,
    isCompleteAction: false,
  });

  const executeSaveEndKm = async (reqId: string | number, kmNum: number, forceConfirm = false) => {
    setIsSavingEndKm(true);
    try {
      await requestService.recordEndKm(String(reqId), kmNum, forceConfirm);
      setIsEditingEndKm(false);
      setEndKmInput("");
      await fetchData(true);
      setAlertModal({
        isOpen: true,
        title: "Berhasil",
        message: "Kilometer akhir berhasil disimpan!",
        variant: "success",
      });
    } catch (err: any) {
      if (err.response?.data?.require_confirmation) {
        setKmAnomalyModal({
          isOpen: true,
          reqId,
          kmNum,
          diffKm: err.response.data.diff_km || 1000,
          isCompleteAction: false,
        });
        return;
      }
      setAlertModal({
        isOpen: true,
        title: "Gagal Menyimpan KM Akhir",
        message: err.response?.data?.message || "Gagal menyimpan kilometer akhir.",
        variant: "danger",
      });
    } finally {
      setIsSavingEndKm(false);
    }
  };

  const handleSaveEndKm = async (reqId: string | number, kmStr: string, minKm?: number | null) => {
    const cleaned = kmStr.replace(/[^\d]/g, '');
    const kmNum = cleaned ? parseInt(cleaned, 10) : NaN;
    if (isNaN(kmNum) || kmNum < 0) {
      setAlertModal({
        isOpen: true,
        title: "Input Tidak Valid",
        message: "Masukkan angka kilometer akhir yang valid!",
        variant: "warning",
      });
      return;
    }
    if (minKm !== undefined && minKm !== null && minKm > 0 && kmNum < minKm) {
      setAlertModal({
        isOpen: true,
        title: "Kilometer Akhir Kurang",
        message: `KM Akhir (${kmNum.toLocaleString('id-ID')} KM) tidak boleh lebih kecil dari KM Awal (${minKm.toLocaleString('id-ID')} KM)!`,
        variant: "warning",
      });
      return;
    }
    if (minKm !== undefined && minKm !== null && minKm > 0 && (kmNum - minKm > 1000)) {
      setKmAnomalyModal({
        isOpen: true,
        reqId,
        kmNum,
        diffKm: kmNum - minKm,
        isCompleteAction: false,
      });
      return;
    }
    await executeSaveEndKm(reqId, kmNum, false);
  };
  
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    type: "start" | "complete" | "reject";
    targetId: string;
    rejectReason?: string;
  }>({
    isOpen: false,
    type: "start",
    targetId: "",
  });

  const fetchData = async (clearCacheFirst = true) => {
    if (clearCacheFirst) {
      requestService.clearCache();
      assignmentService.clearCache();
      driverService.clearCache();
    }
    setLoading(true);
    setError(null);
    try {
      const [assignRes, requestRes, vehicleRes, profileRes, driversRes] = await Promise.all([
        assignmentService.getAll({ per_page: 500 }),
        requestService.getAll({ per_page: 500 }),
        vehicleService.getAll({ per_page: 500 }),
        import.meta.env.VITE_ENABLE_MOCK !== "true" ? apiClient.get("/profile").catch(() => null) : Promise.resolve(null),
        (user?.is_driver_coordinator || user?.roles?.includes('Driver Coordinator') || user?.role === 'gahrd') 
          ? driverService.getAll().catch(() => ({ data: [] }))
          : Promise.resolve({ data: [] }),
      ]);

      setRawAssignments(assignRes.data || []);
      setRawRequests(requestRes.data || []);
      setRawVehicles(vehicleRes.data || []);
      setRawDrivers(driversRes.data || []);

      if (profileRes?.data?.status === "success" && profileRes.data.data) {
        const pData = profileRes.data.data;
        setDriverProfile(pData);
        updateUser({
          availability_status: pData.availability_status,
          sim_number: pData.sim_number,
          sim_type: pData.sim_type,
          sim_expiry_date: pData.sim_expiry_date,
          sim_status: pData.sim_status,
          sim_expiry_days_left: pData.sim_expiry_days_left,
        });
      }
    } catch (err: any) {
      console.error(err);
      setError("Gagal memuat data dari server. Silakan coba kembali.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Auto-open request detail if ?open_request=X or ?req_id=X is present in URL
  useEffect(() => {
    const openReq = searchParams.get("open_request") || searchParams.get("req_id") || searchParams.get("id");
    if (openReq && (rawRequests.length > 0 || !loading)) {
      handleViewDetail(String(openReq));
      setSearchParams(prev => {
        const next = new URLSearchParams(prev);
        next.delete("open_request");
        next.delete("req_id");
        next.delete("id");
        return next;
      }, { replace: true });
    }
  }, [searchParams, rawRequests.length, loading]);

  const handleReject = (assignmentId: string) => {
    setConfirmModal({
      isOpen: true,
      type: "reject",
      targetId: assignmentId,
      rejectReason: "",
    });
  };

  const handleApproveClick = async (id: string) => {
    setActionLoading(true);
    try {
      await assignmentService.respond(id, {
        response: "accepted",
      });
      await fetchData();
    } catch (err: any) {
      setAlertModal({
        isOpen: true,
        title: "Gagal Menyetujui Tugas",
        message: err.response?.data?.message || "Gagal menyetujui tugas.",
        variant: "danger",
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleSelectVehicle = async (vehicleId: string) => {
    if (!selectedAssignmentForAccept) return;
    setActionLoading(true);
    try {
      await assignmentService.respond(selectedAssignmentForAccept.id, {
        response: "accepted",
        vehicle_id: vehicleId,
      });
      setSelectedAssignmentForAccept(null);
      setSearchParams({});
      await fetchData();
    } catch (err: any) {
      setAlertModal({
        isOpen: true,
        title: "Gagal Menyetujui Tugas",
        message: err.response?.data?.message || "Gagal menyetujui tugas.",
        variant: "danger",
      });
    } finally {
      setActionLoading(false);
    }
  };

  // Mappers
  const mapAssignment = (a: any): Assignment => {
    const req = a.request || {};
    const name = req.requested_by?.name || "Staff";
    const avatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=1e3a8a&color=fff`;
    const priority = (req.priority || "NORMAL").toUpperCase() as "URGENT" | "NORMAL" | "CRITICAL";
    
    let dateStr = "Today";
    let timeStr = "09:00";
    if (req.start_time) {
      const parts = req.start_time.includes('T') ? req.start_time.split('T') : req.start_time.split(" ");
      if (parts[0]) {
        const dateSubparts = parts[0].split('-');
        dateStr = dateSubparts.length === 3 ? `${dateSubparts[2]}-${dateSubparts[1]}-${dateSubparts[0]}` : parts[0];
      }
      if (parts[1]) timeStr = parts[1].substring(0, 5);
    }
    
    return {
      id: a.id,
      avatar,
      requesterName: name,
      department: req.department_name || req.department_id || "IT Department",
      priority,
      reqId: `#REQ-${req.id || a.request_id}`,
      destination: req.destination_city && req.destination_place ? `${req.destination_city} - ${req.destination_place}` : req.destination_city || "",
      date: dateStr,
      time: timeStr,
      vehicleType: req.vehicle_model || "Unassigned",
      purpose: req.purpose || "Operational Trip",
    };
  };

  const mapTripHistory = (r: any): TripHistory => {
    const name = r.employee || "Staff";
    const avatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=1e3a8a&color=fff`;
    
    let dateStr = "Today";
    if (r.date) {
      dateStr = `${r.date} ${r.time || '09:00'}`;
    }
    
    return {
      id: r.id,
      tripId: `#REQ-${r.id}`,
      datetime: dateStr,
      rawDate: r.start_time || r.startTime || r.date || "",
      passenger: name,
      passengerAvatar: avatar,
      vehicleType: r.vehicleModel || "Unassigned",
      route: `${r.destination_city || ""} - ${r.destination_place || ""}`,
      status: r.rawStatus === "completed" ? "Completed" : r.rawStatus === "rejected" ? "Rejected" : r.rawStatus === "cancelled" ? "Cancelled" : r.status,
    };
  };

  const mapVehicle = (v: any): Vehicle => {
    const statusMap: Record<string, string> = {
      AVAILABLE: "Available",
      "IN TRANSIT": "On Trip",
      "IN USE": "In Use",
      MAINTENANCE: "In Use",
    };
    const status = (statusMap[v.status?.toUpperCase()] || v.status || "Available") as any;
    
    return {
      id: v.id,
      name: v.model || "Operational Car",
      plate: v.plate || "Unknown Plate",
      transmission: v.transmission || "Automatic",
      seats: v.capacity || 4,
      fuel: v.fuel_level || 100,
      image: v.photoUrl || (v.imageType === 'truck' ? "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&h=160&fit=crop" : v.imageType === 'tesla' ? "https://images.unsplash.com/photo-1555215695-3004980ad54e?w=400&h=160&fit=crop" : "https://images.unsplash.com/photo-1552519507-da3b142c6e3d?w=400&h=160&fit=crop"),
      status,
      location: v.location || "Pool A",
    };
  };

  // Filtered lists
  const pendingAssignments = rawAssignments
    .filter((a) => {
      if (a.status !== "pending_driver") return false;
      return String(a.driver_id || a.driver?.id) === String(user?.id);
    })
    .map(mapAssignment);

  const activeTrips = rawRequests.filter(
    (r) => {
      if (r.rawStatus === "rejected" || r.rawStatus === "cancelled") return false;

      const isDeptDriver = Boolean(
        (r.driverId && String(r.driverId) === String(user?.id)) ||
        (r.driver_id && String(r.driver_id) === String(user?.id)) ||
        (r.driver?.id && String(r.driver?.id) === String(user?.id)) ||
        (r.operational_trip?.driver_id && String(r.operational_trip?.driver_id) === String(user?.id)) ||
        (r.operational_trip?.driver?.id && String(r.operational_trip?.driver?.id) === String(user?.id)) ||
        (Array.isArray(r.operational_trips) && r.operational_trips.some((ot: any) => String(ot.driver_id || ot.driver?.id) === String(user?.id))) ||
        (Array.isArray(r.assignments) && r.assignments.some((asg: any) => String(asg.driver_id || asg.driver?.id) === String(user?.id)))
      );
      const isRetDriver = Boolean(
        (r.return_driver_id && String(r.return_driver_id) === String(user?.id)) ||
        (r.return_driver?.id && String(r.return_driver?.id) === String(user?.id))
      );
      const isItineraryDriver = Boolean(
        Array.isArray(r.itineraries) && r.itineraries.some((it: any) => String(it.driver_id) === String(user?.id))
      );

      // Determine if assigned to current user:
      let isAssignedToUser = false;
      if (r.trip_mode === 'split_drop_pickup') {
        // In split drop & pickup, driver MUST be either departure driver or return driver
        isAssignedToUser = isDeptDriver || isRetDriver;
      } else if (Array.isArray(r.itineraries) && r.itineraries.length > 0) {
        isAssignedToUser = isItineraryDriver || isDeptDriver;
      } else if (r.driver_id || r.driverId) {
        isAssignedToUser = isDeptDriver;
      } else {
        const asg = rawAssignments.find(
          (a) => String(a.request?.id) === String(r.id) && String(a.driver?.id) === String(user?.id)
        );
        isAssignedToUser = Boolean(asg && asg.status === "accepted");
      }

      if (!isAssignedToUser) return false;

      // Handle split trip session completion per driver:
      if (r.trip_mode === 'split_drop_pickup') {
        const hasDepEndKm = Boolean(r.departure_end_km && Number(r.departure_end_km) > 0);
        const hasRetEndKm = Boolean(r.return_end_km && Number(r.return_end_km) > 0);

        if (isDeptDriver && !isRetDriver) {
          // Departure driver finishes Sesi 1 only when departure_end_km is recorded
          return !hasDepEndKm;
        }
        if (isRetDriver && !isDeptDriver) {
          // Return driver finishes Sesi 2 only when return_end_km is recorded
          return !hasRetEndKm;
        }
        if (isDeptDriver && isRetDriver) {
          // Both sessions finished only when return_end_km is recorded
          return !hasRetEndKm;
        }
        return false;
      }

      // For multi-day trips with itineraries:
      if (Array.isArray(r.itineraries) && r.itineraries.length > 0) {
        const myItineraries = r.itineraries.filter((it: any) => 
          String(it.driver_id) === String(user?.id) || isDeptDriver
        );
        if (myItineraries.length > 0) {
          const hasIncompleteOrPendingEndKm = myItineraries.some((it: any) => {
            const isCompleted = it.status === 'completed' || it.morning_status === 'completed' || it.afternoon_status === 'completed' || it.assignment?.status === 'completed';
            const hasEndKm = Boolean(it.end_km && Number(it.end_km) > 0);
            const hasGateCheckin = Boolean(it.morning_checked_in_at || it.afternoon_checked_in_at || it.security_checked_in_at);
            if (isCompleted && hasEndKm) return false;
            if (isCompleted && !hasEndKm && hasGateCheckin) return true;
            if (!isCompleted) return true;
            return false;
          });
          if (!hasIncompleteOrPendingEndKm) {
            return false;
          }
        }
      }

      // For standard single trips:
      const hasEndKm = Boolean(
        (r.end_km && Number(r.end_km) > 0) ||
        (r.operational_trip?.end_km && Number(r.operational_trip?.end_km) > 0)
      );

      // If status is completed but end_km is not yet entered (e.g. security gate check-in done), driver still needs to input KM Akhir
      if (r.rawStatus === "completed") {
        return !r.is_external && !hasEndKm;
      }

      const isMatchedStatus = 
        r.rawStatus === "driver_assigned" || 
        r.rawStatus === "on_going" ||
        r.rawStatus === "waiting_driver" ||
        r.rawStatus === "assigned_by_ga" ||
        r.rawStatus === "approved_hrd_ga";

      return isMatchedStatus;
    }
  );
  
  const historyTrips = rawRequests
    .filter((r) => {
      if (r.rawStatus === "rejected" || r.rawStatus === "cancelled") {
        return true;
      }
      if (r.trip_mode === 'split_drop_pickup') {
        const isDeptDriver = String(r.driverId) === String(user?.id) || String(r.driver_id) === String(user?.id);
        const isRetDriver = String(r.return_driver_id) === String(user?.id) || String(r.return_driver?.id) === String(user?.id);
        const hasDepEndKm = Boolean(r.departure_end_km && Number(r.departure_end_km) > 0);
        const hasRetEndKm = Boolean(r.return_end_km && Number(r.return_end_km) > 0);

        if (isDeptDriver && !isRetDriver && hasDepEndKm) {
          return true;
        }
        if (isRetDriver && !isDeptDriver && hasRetEndKm) {
          return true;
        }
        if (isDeptDriver && isRetDriver && hasRetEndKm) {
          return true;
        }
        return false;
      }
      if (r.rawStatus === "completed") {
        // If internal trip with no end_km recorded yet, not yet completed in driver history
        if (!r.is_external && (!r.end_km || Number(r.end_km) === 0)) {
          return false;
        }
        return true;
      }
      return false;
    })
    .map(mapTripHistory);

  const mappedVehicles = rawVehicles.map(mapVehicle);

  const calendarEvents: CalendarEvent[] = [];

  rawRequests.forEach(r => {
    if (r.rawStatus === "rejected" || r.rawStatus === "cancelled") return;

    if (Array.isArray(r.itineraries) && r.itineraries.length > 0) {
      r.itineraries.forEach((it: any, idx: number) => {
        const isMyDay = String(it.driver_id) === String(user?.id) || String(r.driverId) === String(user?.id);
        if (!isMyDay) return;

        let status = "Scheduled";
        if (it.morning_status === "completed" && (it.afternoon_status === "completed" || !it.afternoon_destination)) {
          status = "Completed";
        } else if (it.morning_status === "on_going" || it.afternoon_status === "on_going") {
          status = "On Going";
        } else if (r.rawStatus === "completed" || it.status === "completed") {
          status = "Completed";
        }

        const sessionTexts = [];
        if (it.morning_destination) sessionTexts.push(`Pagi: ${it.morning_time || '08:00'} (${it.morning_destination})`);
        if (it.afternoon_destination) sessionTexts.push(`Sore: ${it.afternoon_time || '16:00'} (${it.afternoon_destination})`);
        const sessionInfo = sessionTexts.length > 0 ? sessionTexts.join(" | ") : undefined;

        calendarEvents.push({
          id: String(r.id),
          tripId: `#REQ-${r.id} (Hari ${idx + 1})`,
          title: `Trip to ${it.morning_destination || it.afternoon_destination || r.destination}`,
          datetime: `${it.date} (${it.morning_time || it.afternoon_time || '08:00'})`,
          dateStr: it.date,
          route: `${r.destination} - Hari ${idx + 1}`,
          passenger: r.employee || "Staff",
          status: status,
          driverName: user?.name || "Saya",
          sessionDetails: sessionInfo,
        });
      });
    } else {
      const isMyTrip = 
        String(r.driverId) === String(user?.id) || 
        String(r.return_driver_id) === String(user?.id) || 
        String(r.return_driver?.id) === String(user?.id);
      if (!isMyTrip) return;

      let dateStr = "";
      if (r.startTime) {
        dateStr = r.startTime.includes('T') ? r.startTime.split('T')[0] : r.startTime.split(" ")[0];
      } else if (r.date) {
        dateStr = r.date;
      }

      let status = "Scheduled";
      if (r.rawStatus === "on_going") {
        status = "On Going";
      } else if (r.rawStatus === "completed") {
        status = "Completed";
      }

      calendarEvents.push({
        id: String(r.id),
        tripId: `#REQ-${r.id}`,
        title: `Trip to ${r.destination}`,
        datetime: r.startTime ? r.startTime.substring(0, 16).replace('T', ' ') : `${r.date} ${r.time}`,
        dateStr: dateStr,
        route: r.destination,
        passenger: r.employee || "Staff",
        status: status,
        driverName: user?.name || "Saya",
      });
    }
  });

  const getTripSortTime = (t: any): number => {
    const isSpecialSplit = t.trip_mode === 'split_drop_pickup';
    const hasItineraries = Array.isArray(t.itineraries) && t.itineraries.length > 0;

    // Prioritize raw ISO/SQL startTime for normal single-day trips so Indonesian display strings in t.date don't yield NaN
    if (!isSpecialSplit && !hasItineraries) {
      const rawStart = t.startTime || t.rawStartTime || t.start_time;
      if (rawStart) {
        const normalized = String(rawStart).trim().replace(" ", "T");
        const parsed = Date.parse(normalized);
        if (!isNaN(parsed)) return parsed;
      }
    }

    let dateStr = t.date || "";
    let timeStr = t.time || "00:00";

    if (isSpecialSplit) {
      const rawStart = t.startTime || t.rawStartTime || t.start_time;
      if (rawStart && /^\d{4}-\d{2}-\d{2}/.test(String(rawStart).trim())) {
        dateStr = String(rawStart).trim().slice(0, 10);
      }
      const isRet = String(t.return_driver_id) === String(user?.id) || String(t.return_driver?.id) === String(user?.id);
      const isDep = String(t.driverId) === String(user?.id) || String(t.driver_id) === String(user?.id);

      if (isRet && (!isDep || Boolean(t.departure_checked_in_at))) {
        timeStr = t.return_departure_time || t.return_time || t.time || "00:00";
      } else {
        timeStr = t.time || "00:00";
      }
    } else if (hasItineraries) {
      const myIt = t.itineraries.find((it: any) => String(it.driver_id) === String(user?.id) && it.status !== 'completed')
        || t.itineraries.find((it: any) => String(it.driver_id) === String(user?.id));
      if (myIt) {
        if (myIt.date) dateStr = myIt.date;
        if (myIt.departure_time || myIt.time) timeStr = myIt.departure_time || myIt.time;
      }
    }

    let isoDate = dateStr;
    if (dateStr.includes('/')) {
      const parts = dateStr.split('/');
      if (parts.length === 3) {
        if (parts[0].length === 4) {
          isoDate = `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
        } else {
          isoDate = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
        }
      }
    }

    const cleanTime = (timeStr || "00:00").substring(0, 5);
    const parsed = Date.parse(`${isoDate}T${cleanTime}:00`);
    return isNaN(parsed) ? Number.MAX_SAFE_INTEGER : parsed;
  };

  const sortedActiveTrips = [...activeTrips].sort((a, b) => {
    return getTripSortTime(a) - getTripSortTime(b);
  });

  const activeAssignments = sortedActiveTrips.map(r => {
    const asg = rawAssignments.find(
      (a) => String(a.request?.id) === String(r.id) && String(a.driver?.id) === String(user?.id)
    );
    const name = r.employee || "Staff";
    const avatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=1e3a8a&color=fff`;
    
    let dateVal = r.date || "";
    let timeVal = r.time || "";
    let destinationVal = r.destination || "";
    let vehicleVal = r.vehicleModel || "Unassigned";
    let tripStatusVal = r.rawStatus;

    if (Array.isArray(r.itineraries) && r.itineraries.length > 0) {
      let myIt = r.itineraries.find((it: any) => String(it.driver_id) === String(user?.id) && it.status !== 'completed');
      if (!myIt) {
        myIt = r.itineraries.find((it: any) => String(it.driver_id) === String(user?.id));
      }

      if (myIt) {
        if (myIt.date) {
          const dateParts = myIt.date.split('-');
          dateVal = dateParts.length === 3 ? `${parseInt(dateParts[2], 10)} ${getMonthNameIndo(dateParts[1])} ${dateParts[0]}` : myIt.date;
        }
        
        const timeParts = [];
        const destParts = [];
        if (myIt.morning_destination) {
          timeParts.push(myIt.morning_time || "08:00");
          destParts.push(myIt.morning_destination);
        }
        if (myIt.afternoon_destination) {
          timeParts.push(myIt.afternoon_time || "16:00");
          destParts.push(myIt.afternoon_destination);
        }
        timeVal = timeParts.join(" & ");
        destinationVal = destParts.join(" & ") || r.destination || "";

        vehicleVal = myIt.vehicle_name || myIt.vehicle_model || r.vehicleModel || "Unassigned";

        if (myIt.status === 'completed' || (myIt.morning_status === 'completed' && (myIt.afternoon_status === 'completed' || !myIt.afternoon_destination))) {
          tripStatusVal = 'completed';
        } else if (myIt.status === 'on_going' || myIt.morning_status === 'on_going' || myIt.afternoon_status === 'on_going') {
          tripStatusVal = 'on_going';
        } else {
          tripStatusVal = 'driver_assigned';
        }
      }
    }

    if (r.trip_mode === 'split_drop_pickup') {
      const isRet = String(r.return_driver_id) === String(user?.id) || String(r.return_driver?.id) === String(user?.id);
      const isDep = String(r.driverId) === String(user?.id) || String(r.driver_id) === String(user?.id) || String(r.driver?.id) === String(user?.id);
      const isRetLeg = isRet && (!isDep || Boolean(r.departure_checked_in_at));
      
      if (isRetLeg) {
        destinationVal = `Jemput dari: ${r.destination || "Lokasi Penjemputan"}`;
        if (r.return_departure_time) {
          const retTime = r.return_departure_time;
          timeVal = retTime.includes(' ') ? retTime.split(' ')[1].substring(0, 5) : (retTime.includes('T') ? retTime.split('T')[1].substring(0, 5) : retTime.substring(0, 5));
        }
        const retVeh = r.return_vehicle || rawVehicles.find(v => String(v.id) === String(r.return_vehicle_id));
        if (retVeh) {
          vehicleVal = `${retVeh.name || retVeh.model || "Kendaraan"} (${retVeh.plate_number || retVeh.plate || "-"})`;
        }
        if (r.return_checked_in_at && (!r.return_end_km || Number(r.return_end_km) === 0)) {
          tripStatusVal = 'on_going';
        }
      } else {
        destinationVal = `Antar ke: ${r.destination || "Lokasi Tujuan"}`;
        const depVeh = r.vehicle || rawVehicles.find(v => String(v.id) === String(r.vehicleId || r.vehicle_id));
        if (depVeh) {
          vehicleVal = `${depVeh.name || depVeh.model || "Kendaraan"} (${depVeh.plate_number || depVeh.plate || "-"})`;
        }
        if (r.departure_checked_in_at && (!r.departure_end_km || Number(r.departure_end_km) === 0)) {
          tripStatusVal = 'on_going';
        }
      }
    }

    const poolGroupId = r.pool_group_id ? String(r.pool_group_id) : undefined;
    let pooledLabel: string | undefined;
    if (poolGroupId) {
      const members = sortedActiveTrips.filter((t) => t.pool_group_id && String(t.pool_group_id) === poolGroupId);
      if (members.length > 1) {
        const ids = members.map((m) => `#${m.id}`).sort().join(", ");
        pooledLabel = `Gabungan (${members.length}): ${ids}`;
        if (members.some((m) => String(m.rawStatus || "").toLowerCase() === "on_going")) {
          tripStatusVal = "on_going";
        }
      }
    }

    return {
      id: asg?.id || String(r.id),
      avatar,
      requesterName: name,
      department: r.department_name || r.department || "IT Department",
      priority: (r.priority === "URGENT" || r.priority === "HIGH" ? "URGENT" : "NORMAL") as "URGENT" | "NORMAL" | "CRITICAL",
      reqId: `#REQ-${r.id}`,
      destination: destinationVal,
      date: dateVal,
      time: timeVal,
      vehicleType: vehicleVal,
      purpose: r.purpose || "Operational Trip",
      tripStatus: tripStatusVal,
      requestId: String(r.id),
      poolGroupId,
      pooledLabel,
    };
  });

  // Current active trip hero:
  // 1. Prioritize trip requiring KM Akhir input (checked in by gate security, awaiting driver closing KM)
  // 2. Prioritize ongoing trip (in progress)
  // 3. Earliest scheduled trip (chronologically sorted by date & departure/pickup time ascending)
  const currentTrip = 
    sortedActiveTrips.find(t => {
      if (t.trip_mode === 'split_drop_pickup') {
        const isRet = String(t.return_driver_id) === String(user?.id) || String(t.return_driver?.id) === String(user?.id);
        const isDep = String(t.driverId) === String(user?.id) || String(t.driver_id) === String(user?.id);
        if (isRet && t.return_checked_in_at && (!t.return_end_km || Number(t.return_end_km) === 0)) return true;
        if (isDep && !isRet && t.departure_checked_in_at && (!t.departure_end_km || Number(t.departure_end_km) === 0)) return true;
      }
      if (Array.isArray(t.itineraries) && t.itineraries.length > 0) {
        const activeIt = t.itineraries.find((it: any) => 
          String(it.driver_id) === String(user?.id) || String(t.driverId || t.driver_id) === String(user?.id)
        );
        if (activeIt) {
          const itGateCheckin = Boolean(activeIt.morning_checked_in_at || activeIt.afternoon_checked_in_at || activeIt.security_checked_in_at);
          const itEndKm = Boolean(activeIt.end_km && Number(activeIt.end_km) > 0);
          if (itGateCheckin && !itEndKm) return true;
        }
      }
      if (t.security_checked_in_at && (!t.end_km || Number(t.end_km) === 0)) return true;
      return false;
    }) ||
    sortedActiveTrips.find(t => t.rawStatus === "on_going") || 
    sortedActiveTrips.find(t => t.rawStatus === "driver_assigned") ||
    sortedActiveTrips.find(t => t.rawStatus === "assigned_by_ga") ||
    sortedActiveTrips.find(t => t.rawStatus === "waiting_driver") ||
    sortedActiveTrips.find(t => t.rawStatus === "approved_hrd_ga") ||
    (sortedActiveTrips.length > 0 ? sortedActiveTrips[0] : undefined);

  const totalCompletedCount = rawRequests.filter(r => r.rawStatus === "completed").length;
  const upcomingCount = activeTrips.length;

  const isDriverCoordinator = Boolean(
    user?.is_driver_coordinator ||
    user?.roles?.includes('driver coordinator') ||
    user?.roles?.includes('driver_coordinator') ||
    user?.roles?.includes('coordinator') ||
    user?.role === 'gahrd'
  );

  const pendingAllocationRequests = rawRequests.filter((r) => {
    const s = r.rawStatus || r.status;
    return s === "approved_department" || (s === "pending" && (r.priority === "Urgent" || r.priority === "Critical" || r.rawPriority === "Urgent" || r.rawPriority === "Critical"));
  });

  const urgentPendingCount = pendingAllocationRequests.filter(
    (r) => r.priority === "Urgent" || r.priority === "Critical" || r.rawPriority === "Urgent" || r.rawPriority === "Critical"
  ).length;

  const availableDriversCount = rawDrivers.filter((d: any) => d.status === "AVAILABLE" || d.availability_status === "available").length;
  const availableVehiclesCount = rawVehicles.filter((v: any) => (v.status || "").toUpperCase() === "AVAILABLE").length;

  // Calculate Driver Average Rating & Rating Reviews List
  const ratedTrips = rawRequests.filter(r => r.rating && r.rating > 0);
  const totalRatingSum = ratedTrips.reduce((acc: number, r: any) => acc + Number(r.rating || 0), 0);
  const driverAvgRating = ratedTrips.length > 0 ? (totalRatingSum / ratedTrips.length).toFixed(1) : "5.0";
  const ratedCount = ratedTrips.length;

  const renderActiveTabContent = () => {
    if (loading) {
      return (
        <div className="flex flex-col items-center justify-center py-20 space-y-3">
          <div className="w-10 h-10 border-4 border-t-blue-600 border-blue-200 rounded-full animate-spin" />
          <p className="text-[13px] text-[#64748b] font-semibold">Memuat data...</p>
        </div>
      );
    }

    if (error) {
      return (
        <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl text-[13px] flex items-center gap-2">
          <Icon name="error" className="text-[18px]" />
          {error}
        </div>
      );
    }

    switch (activeNav) {
      case "Dashboard": {
         const getHeroStatusConfig = (status: string) => {
          switch (status) {
            case "on_going":
              return { label: "Berjalan", color: "bg-green-400 animate-pulse" };
            case "completed":
              return { label: "Selesai", color: "bg-emerald-500" };
            case "driver_assigned":
            case "scheduled":
            case "pending":
              return { label: "Terjadwal (Siap Jalan)", color: "bg-[#7c3aed]" };
            case "assigned_by_ga":
              return { label: "Menunggu Review GA", color: "bg-purple-400 animate-pulse" };
            case "waiting_driver":
              return { label: "Menunggu Konfirmasi Driver", color: "bg-amber-400 animate-pulse" };
            default:
              return { label: "Terjadwal", color: "bg-gray-400" };
          }
        };

        const activeItineraryForDriver = (() => {
          if (!currentTrip || !Array.isArray(currentTrip.itineraries) || currentTrip.itineraries.length === 0) return null;
          return currentTrip.itineraries.find((it: any) => String(it.driver_id) === String(user?.id) && it.status !== 'completed')
            || currentTrip.itineraries.find((it: any) => String(it.driver_id) === String(user?.id));
        })();

        const isSplitTrip = Boolean(currentTrip?.trip_mode === 'split_drop_pickup');

        const isReturnDriver = Boolean(
          isSplitTrip &&
          (String(currentTrip?.return_driver_id) === String(user?.id) || String(currentTrip?.return_driver?.id) === String(user?.id))
        );

        const isDepartureDriver = Boolean(
          currentTrip &&
          (String(currentTrip?.driverId) === String(user?.id) ||
          String(currentTrip?.driver_id) === String(user?.id))
        );

        const isReturnLeg = Boolean(
          isSplitTrip &&
          isReturnDriver &&
          (!isDepartureDriver || Boolean(currentTrip?.departure_checked_in_at))
        );

        // Sesi-aware pooled requests: Only consider requests that share the SAME driver in the CURRENT session
        const effectivePooledRequests = (() => {
          if (!currentTrip?.is_pooled && !currentTrip?.pool_group_id) return [];

          const poolList: any[] = (currentTrip.pooled_requests && currentTrip.pooled_requests.length > 0)
            ? currentTrip.pooled_requests
            : rawRequests.filter((r: any) => r.pool_group_id && r.pool_group_id === currentTrip.pool_group_id);

          if (poolList.length === 0) return [];

          if (isSplitTrip) {
            if (isReturnLeg) {
              // Sesi 2 (Jemput): hanya sertakan permohonan yang supir jemputnya adalah supir saat ini
              const currentRetDriverId = String(currentTrip.return_driver_id || user?.id);
              return poolList.filter((pr: any) => {
                const prRetDriverId = String(pr.return_driver_id || pr.return_driver?.id || "");
                return prRetDriverId === currentRetDriverId;
              });
            } else {
              // Sesi 1 (Antar): hanya sertakan permohonan yang supir antarnya adalah supir saat ini
              const currentDepDriverId = String(currentTrip.driver_id || currentTrip.driverId || user?.id);
              return poolList.filter((pr: any) => {
                const prDepDriverId = String(pr.driver_id || pr.driverId || pr.driver?.id || "");
                return prDepDriverId === currentDepDriverId;
              });
            }
          }

          return poolList;
        })();

        const isSessionPooled = effectivePooledRequests.length > 1;

        const driverTripStatus = (() => {
          if (!currentTrip) return null;
          if (activeItineraryForDriver) {
            if (activeItineraryForDriver.status === 'completed' || (activeItineraryForDriver.morning_status === 'completed' && (activeItineraryForDriver.afternoon_status === 'completed' || !activeItineraryForDriver.afternoon_destination))) {
              return 'completed';
            } else if (activeItineraryForDriver.status === 'on_going' || activeItineraryForDriver.morning_status === 'on_going' || activeItineraryForDriver.afternoon_status === 'on_going') {
              return 'on_going';
            } else {
              return 'driver_assigned';
            }
          }

          if (isSplitTrip) {
            const hasDepEndKm = Boolean(currentTrip.departure_end_km && Number(currentTrip.departure_end_km) > 0);
            const hasRetEndKm = Boolean(currentTrip.return_end_km && Number(currentTrip.return_end_km) > 0);

            if (isReturnLeg) {
              if (currentTrip.return_checked_in_at) {
                return hasRetEndKm ? 'completed' : 'on_going';
              } else if (currentTrip.return_checked_out_at) {
                return 'on_going';
              } else {
                return 'driver_assigned';
              }
            } else {
              if (currentTrip.departure_checked_in_at) {
                return hasDepEndKm ? 'completed' : 'on_going';
              } else if (currentTrip.departure_checked_out_at) {
                return 'on_going';
              } else {
                return 'driver_assigned';
              }
            }
          }

          if (currentTrip.is_external) {
            return currentTrip.rawStatus;
          }
          const myTripDetails = currentTrip.operational_trips?.find(
            (ot: any) => String(ot.driver?.id) === String(user?.id) || String(ot.driver_id) === String(user?.id)
          );
          if (myTripDetails) {
            if (myTripDetails.status === 'completed' && (!myTripDetails.end_km || Number(myTripDetails.end_km) === 0)) {
              return 'on_going';
            }
            return myTripDetails.status;
          }
          if (currentTrip.security_checked_in_at && (!currentTrip.end_km || Number(currentTrip.end_km) === 0)) {
            return 'on_going';
          }
          return currentTrip.rawStatus;
        })();

        const isWaitingForSesi1 = Boolean(isSplitTrip && isReturnLeg && !currentTrip?.departure_checked_in_at);
        const heroStatus = currentTrip 
          ? (isWaitingForSesi1 
              ? { label: "Menunggu Sesi Antar Selesai", color: "bg-amber-400" } 
              : getHeroStatusConfig(driverTripStatus || currentTrip.rawStatus))
          : null;

        const displayDestination = (() => {
          if (!currentTrip) return "";
          if (activeItineraryForDriver) {
            const dests = [];
            if (activeItineraryForDriver.morning_destination) dests.push(activeItineraryForDriver.morning_destination);
            if (activeItineraryForDriver.afternoon_destination) dests.push(activeItineraryForDriver.afternoon_destination);
            return dests.join(" & ") || currentTrip.destination;
          }
          if (isSplitTrip) {
            return isReturnLeg 
              ? `Jemput dari: ${currentTrip?.destination || "Lokasi Penjemputan"}`
              : `Antar ke: ${currentTrip?.destination || "Lokasi Tujuan"}`;
          }
          return currentTrip?.destination || "";
        })();

        const displayTime = (() => {
          if (!currentTrip) return "";
          if (activeItineraryForDriver) {
            const times = [];
            if (activeItineraryForDriver.morning_destination) times.push(activeItineraryForDriver.morning_time || "08:00");
            if (activeItineraryForDriver.afternoon_destination) times.push(activeItineraryForDriver.afternoon_time || "16:00");
            return times.join(" & ") || currentTrip.time || "09:00";
          }
          if (isReturnLeg && currentTrip?.return_departure_time) {
            const retTime = currentTrip.return_departure_time;
            if (retTime.includes(' ')) {
              const [dPart, tPart] = retTime.split(' ');
              return `${dPart} ${tPart.substring(0, 5)}`;
            } else if (retTime.includes('T')) {
              const [dPart, tPart] = retTime.split('T');
              return `${dPart} ${tPart.substring(0, 5)}`;
            }
            return retTime.substring(0, 5);
          }
          return currentTrip?.time || "09:00";
        })();

        const assignedVehicleObj = currentTrip
          ? (isSplitTrip
              ? (isReturnLeg
                  ? (currentTrip.return_vehicle || rawVehicles.find(v => String(v.id) === String(currentTrip.return_vehicle_id)) || currentTrip.vehicle)
                  : (currentTrip.vehicle || rawVehicles.find(v => String(v.id) === String(currentTrip.vehicleId || currentTrip.vehicle_id))))
              : (currentTrip.vehicle || rawVehicles.find(v => String(v.id) === String(currentTrip.vehicleId || currentTrip.vehicle_id))))
          : null;

        const assignedVehicleName = assignedVehicleObj 
          ? `${assignedVehicleObj.name || assignedVehicleObj.model || "Kendaraan"} (${assignedVehicleObj.plate_number || assignedVehicleObj.plate || "-"})`
          : (currentTrip?.vehicleModel || "Unassigned");

        const partnerDriverName = currentTrip
          ? (isReturnLeg
              ? (currentTrip.driver?.name || currentTrip.driver_name || null)
              : (currentTrip.return_driver?.name || null))
          : null;

        const partnerVehicleObj = currentTrip
          ? (isReturnLeg
              ? (currentTrip.vehicle || rawVehicles.find(v => String(v.id) === String(currentTrip.vehicleId || currentTrip.vehicle_id)))
              : (currentTrip.return_vehicle || rawVehicles.find(v => String(v.id) === String(currentTrip.return_vehicle_id))))
          : null;

        const partnerVehicleName = partnerVehicleObj
          ? `${partnerVehicleObj.name || partnerVehicleObj.model || "Kendaraan"} (${partnerVehicleObj.plate_number || partnerVehicleObj.plate || "-"})`
          : null;

        return (
          <div data-guide="driver-dashboard-overview" className="p-4 sm:p-8 space-y-6">
            {/* SIM Status Alert Banner (H-30 Warning / Expired Alert) */}
            {(() => {
              const profile = driverProfile || user;
              const simStatus = profile?.sim_status || (profile?.sim_expiry_date ? "valid" : "not_set");
              const daysLeft = profile?.sim_expiry_days_left;
              const expiryDate = profile?.sim_expiry_date;
              const simNo = profile?.sim_number;
              const simType = profile?.sim_type || "SIM A";

              if (simStatus === "expired") {
                return (
                  <div className="p-4 bg-red-50 border-2 border-red-400 rounded-2xl flex items-start gap-3 shadow-sm animate-fadein">
                    <div className="w-10 h-10 rounded-xl bg-red-600 text-white flex items-center justify-center flex-shrink-0">
                      <Icon name="error" className="text-[24px]" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-[14px] font-extrabold text-red-900">
                          PERINGATAN: MASA BERLAKU SIM TELAH HABIS!
                        </h4>
                        <span className="text-[10px] font-bold bg-red-600 text-white px-2.5 py-0.5 rounded-full">
                          EXPIRED
                        </span>
                      </div>
                      <p className="text-[12px] text-red-800 mt-1 font-medium leading-relaxed">
                        Dokumen <strong>{simType}</strong> {simNo ? `(${simNo})` : ""} Anda telah kedaluwarsa pada <strong>{expiryDate || "tanggal yang ditentukan"}</strong>. Mohon segera lakukan perpanjangan SIM dan hubungi admin atau GA/HRD untuk memperbarui data lisensi Anda.
                      </p>
                    </div>
                  </div>
                );
              }

              if (simStatus === "expiring_soon") {
                return (
                  <div className="p-4 bg-amber-50 border-2 border-amber-400 rounded-2xl flex items-start gap-3 shadow-sm animate-fadein">
                    <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center flex-shrink-0 animate-pulse">
                      <Icon name="warning" className="text-[24px]" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-[14px] font-extrabold text-amber-900">
                          PERINGATAN MASA BERLAKU SIM (H-30)
                        </h4>
                        <span className="text-[10px] font-bold bg-amber-500 text-white px-2.5 py-0.5 rounded-full">
                          {daysLeft !== null && daysLeft !== undefined ? `${daysLeft} Hari Tersisa` : "Segera Habis"}
                        </span>
                      </div>
                      <p className="text-[12px] text-amber-800 mt-1 font-medium leading-relaxed">
                        Masa berlaku <strong>{simType}</strong> {simNo ? `(No: ${simNo})` : ""} Anda akan segera berakhir pada <strong>{expiryDate}</strong> ({daysLeft !== null && daysLeft !== undefined ? `${daysLeft} hari lagi` : "kurang dari 30 hari"}). Harap segera persiapkan proses perpanjangan SIM.
                      </p>
                    </div>
                  </div>
                );
              }

              return null;
            })()}

            {/* Peringatan: Mobil Telah Masuk Gerbang Namun Belum Input KM Akhir */}
            {(() => {
              if (!currentTrip || currentTrip.is_external) return null;
              const isSplit = currentTrip.trip_mode === "split_drop_pickup";
              const isMultiDay = Array.isArray(currentTrip.itineraries) && currentTrip.itineraries.length > 0;
              const isReturn = isSplit && String(currentTrip.return_driver_id) === String(user?.id);
              
              let isGateCheckedIn = false;
              let hasEndKm = false;

              if (isMultiDay) {
                const activeIt = currentTrip.itineraries.find((it: any) => 
                  String(it.driver_id) === String(user?.id) || String(currentTrip.driverId || currentTrip.driver_id) === String(user?.id)
                );
                if (activeIt) {
                  isGateCheckedIn = Boolean(activeIt.morning_checked_in_at || activeIt.afternoon_checked_in_at || activeIt.security_checked_in_at);
                  hasEndKm = Boolean(activeIt.end_km && Number(activeIt.end_km) > 0);
                }
              } else if (isSplit) {
                isGateCheckedIn = isReturn ? Boolean(currentTrip.return_checked_in_at) : Boolean(currentTrip.departure_checked_in_at);
                hasEndKm = isReturn ? Boolean(currentTrip.return_end_km && Number(currentTrip.return_end_km) > 0) : Boolean(currentTrip.departure_end_km && Number(currentTrip.departure_end_km) > 0);
              } else {
                isGateCheckedIn = Boolean(currentTrip.security_checked_in_at);
                hasEndKm = Boolean(currentTrip.end_km && Number(currentTrip.end_km) > 0);
              }

              if (isGateCheckedIn && !hasEndKm) {
                return (
                  <div className="p-4 sm:p-4.5 bg-gradient-to-r from-amber-500/15 via-amber-500/10 to-orange-500/10 border-2 border-amber-500/80 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 shadow-sm animate-fadein">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center flex-shrink-0 animate-bounce">
                        <Icon name="speed" className="text-[22px]" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-[13.5px] font-black text-amber-950 uppercase tracking-tight">
                            Peringatan: KM Akhir Belum Dilengkapi!
                          </h4>
                          <span className="text-[10px] font-extrabold bg-amber-500 text-white px-2 py-0.5 rounded-full uppercase shrink-0 whitespace-nowrap">
                            Wajib Isi
                          </span>
                        </div>
                        <p className="text-[12px] text-amber-900 mt-0.5 font-medium leading-relaxed">
                          Kendaraan telah diverifikasi masuk gerbang pabrik oleh Security. Harap segera catat KM Akhir spidometer untuk menutup penugasan <strong>#{currentTrip.reqId || `REQ-${currentTrip.id}`}</strong>.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmModal({
                          isOpen: true,
                          type: "complete",
                          targetId: currentTrip.id,
                        });
                      }}
                      className="self-start sm:self-auto px-4 py-2.5 bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white font-extrabold text-xs rounded-xl shadow transition-all flex items-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer"
                    >
                      <Icon name="check_circle" className="text-sm" />
                      <span>Isi KM Akhir Sekarang</span>
                    </button>
                  </div>
                );
              }
              return null;
            })()}

            {/* Hero current assignment */}
            {currentTrip ? (
              <div data-guide="driver-task-card" className="relative bg-[#0f1f3d] rounded-2xl p-6 sm:p-7 overflow-hidden text-white shadow-lg">
                <div className="absolute right-0 top-0 w-64 h-64 bg-[#1e3a8a]/30 rounded-full -translate-y-1/3 translate-x-1/3 pointer-events-none" />
                <div className="absolute right-20 bottom-0 w-40 h-40 bg-[#1e3a8a]/20 rounded-full translate-y-1/2 pointer-events-none" />

                <div className="relative z-10 flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-4 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="inline-flex items-center gap-2 bg-[#1a2d4f] border border-[#2a4a7f] text-white text-[11px] font-bold px-3 py-1.5 rounded-full">
                        <span className={`w-2 h-2 rounded-full ${heroStatus?.color}`} />
                        {heroStatus?.label}
                      </div>

                      {isSplitTrip && (
                        <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-extrabold uppercase tracking-wide border shadow-sm ${
                          isReturnLeg 
                            ? 'bg-amber-500/25 text-amber-300 border-amber-400/50' 
                            : 'bg-blue-500/25 text-blue-300 border-blue-400/50'
                        }`}>
                          <Icon name={isReturnLeg ? "sync" : "directions_car"} className="text-[14px]" />
                          <span>{isReturnLeg ? "Sesi 2: Jemput" : "Sesi 1: Antar"}</span>
                        </div>
                      )}

                      {isSessionPooled && (
                        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-extrabold uppercase tracking-wide bg-indigo-500/25 text-indigo-300 border border-indigo-400/50 shadow-sm">
                          <Icon name="groups" className="text-[14px]" />
                          <span>Perjalanan Gabungan ({effectivePooledRequests.length} Rombongan)</span>
                        </div>
                      )}

                      {(() => {
                        const heroDayBadge = getScheduleDayBadge(
                          currentTrip.startTime || currentTrip.rawStartTime || currentTrip.start_time || currentTrip.date
                        );
                        if (!heroDayBadge) return null;
                        return (
                          <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-extrabold uppercase tracking-wide shadow-sm ${heroDayBadge.className}`}>
                            <Icon name="calendar_today" className="text-[13px]" />
                            <span>{heroDayBadge.label}</span>
                          </div>
                        );
                      })()}
                    </div>

                    <div>
                      <h2 className="text-[28px] font-extrabold leading-tight">
                        {isSessionPooled
                          ? `Rombongan: ${currentTrip.employee || "Staff"} + ${effectivePooledRequests.length - 1} Lainnya`
                          : (currentTrip.employee || "Staff")
                        }
                      </h2>
                      <div className="text-[11px] font-bold text-[#8ca3c4] uppercase tracking-widest mt-0.5">
                        {currentTrip.department || "Internal Staff"}
                      </div>

                      {/* Pooled Passenger List Summary */}
                      {isSessionPooled && (
                        <div className="mt-2.5 p-3 bg-indigo-950/70 border border-indigo-500/30 rounded-xl space-y-1.5">
                          <div className="text-[10px] font-bold text-indigo-300 uppercase tracking-wider flex items-center gap-1.5">
                            <Icon name="groups" className="text-[13px]" />
                            <span>Daftar Permohonan Rombongan Gabungan:</span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            {effectivePooledRequests.map((pr: any) => (
                              <div key={pr.id} className="text-[11px] font-medium text-slate-200 bg-indigo-900/50 px-2.5 py-1 rounded-lg border border-indigo-400/20 flex items-center justify-between">
                                <span className="font-bold text-white">#{pr.id} {pr.user_name || pr.employee || pr.user?.name}</span>
                                <span className="text-[10px] text-indigo-300">{pr.destination_city || pr.destination_place || pr.destination || "-"}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="bg-[#1a2d4f]/60 border border-[#2a4a7f] rounded-xl p-3 sm:p-4 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#8ca3c4] uppercase tracking-wider mb-1 truncate">
                          <Icon name="location_on" className="text-[14px] shrink-0" />
                          <span>Destination</span>
                        </div>
                        <div className="text-[13px] font-bold truncate" title={
                          isSessionPooled
                            ? effectivePooledRequests.map((pr: any) => pr.destination_place || pr.destination_city || pr.destination || "-").join(" & ")
                            : displayDestination
                        }>
                          {isSessionPooled
                            ? effectivePooledRequests.map((pr: any) => pr.destination_place || pr.destination_city || pr.destination || "-").join(" & ")
                            : displayDestination}
                        </div>
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#8ca3c4] uppercase tracking-wider mb-1 truncate">
                          <Icon name="schedule" className="text-[14px] shrink-0" />
                          <span>Departure</span>
                        </div>
                        {(() => {
                          const rawDt = String(currentTrip.startTime || currentTrip.rawStartTime || currentTrip.start_time || "").trim();
                          let shortDate = "";
                          if (/^\d{4}-\d{2}-\d{2}/.test(rawDt)) {
                            const [, m, d] = rawDt.slice(0, 10).split("-").map(Number);
                            const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
                            if (m >= 1 && m <= 12) shortDate = `${d} ${months[m - 1]}`;
                          }
                          const label = shortDate ? `${shortDate} • ${displayTime}` : displayTime;
                          return <div className="text-[13px] font-bold truncate" title={label}>{label}</div>;
                        })()}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#8ca3c4] uppercase tracking-wider mb-1 truncate">
                          <Icon name="directions_car" className="text-[14px] shrink-0" />
                          <span>Armada Mobil</span>
                        </div>
                        <div className="text-[13px] font-bold truncate text-blue-200" title={assignedVehicleName}>
                          {assignedVehicleName}
                        </div>
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#8ca3c4] uppercase tracking-wider mb-1 truncate">
                          <Icon name="group" className="text-[14px] shrink-0" />
                          <span>Passengers</span>
                        </div>
                        <div className="text-[13px] font-bold truncate">
                          {isSessionPooled
                            ? `${effectivePooledRequests.reduce((acc: number, pr: any) => acc + (Number(pr.passenger_count || pr.passengerCount) || 1), 0)} Orang (${effectivePooledRequests.length} Rombongan)`
                            : `${currentTrip.passengerCount || 1} Person`}
                        </div>
                      </div>
                    </div>

                    {/* Multi-Trip Info Banner */}
                    {isSplitTrip && (
                      <div className={`rounded-xl p-3 border flex items-start gap-2.5 text-[11px] leading-relaxed animate-fadein ${
                        isReturnLeg 
                          ? 'bg-amber-950/40 border-amber-500/40 text-amber-200' 
                          : 'bg-blue-950/40 border-blue-500/40 text-blue-200'
                      }`}>
                        <Icon name={isReturnLeg ? "sync" : "directions_car"} className={`text-[18px] shrink-0 mt-0.5 ${isReturnLeg ? 'text-amber-400' : 'text-blue-400'}`} />
                        <div className="flex-1">
                          <div className="font-bold uppercase tracking-wider text-[10px] mb-0.5 opacity-90 flex items-center justify-between">
                            <span>{isReturnLeg ? "Tugas: Sesi 2 - Penjemputan" : "Tugas: Sesi 1 - Pengantaran"}</span>
                            {isDepartureDriver && currentTrip.departure_checked_in_at && (
                              <span className="text-[9.5px] bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 px-2 py-0.5 rounded-full font-bold">
                                Sesi Antar Selesai (Kembali ke Pabrik)
                              </span>
                            )}
                          </div>
                          <div>
                            {isReturnLeg ? (
                              <div className="space-y-1.5">
                                {isWaitingForSesi1 && (
                                  <div className="text-[10.5px] text-amber-200 bg-amber-900/50 p-2.5 rounded-lg border border-amber-500/30 flex items-start gap-2 shadow-xs mb-2">
                                    <Icon name="hourglass_top" className="text-[14px] mt-0.5 text-amber-300 shrink-0 animate-pulse" />
                                    <span>
                                      <strong>Sesi Penjemputan Belum Dibuka:</strong> Menunggu Sesi Pengantaran (Sesi 1) yang sedang dilakukan oleh <strong>{partnerDriverName || "Driver Antar"}</strong> selesai diperiksa check-in kembali di pos security pabrik.
                                    </span>
                                  </div>
                                )}
                                <div>
                                  Anda ditugaskan untuk <strong>Sesi Penjemputan</strong> menggunakan kendaraan <strong>{assignedVehicleName}</strong>
                                  {currentTrip.return_departure_time ? ` pada pukul ${currentTrip.return_departure_time.split(" ")[1] || currentTrip.return_departure_time}` : ''}.
                                  {!isWaitingForSesi1 && partnerDriverName ? ` Sesi Pengantaran telah diselesaikan oleh ${partnerDriverName}${partnerVehicleName ? ` (${partnerVehicleName})` : ''}.` : ''}
                                </div>
                                <div className="text-[10.5px] text-amber-200/90 bg-amber-900/30 p-2 rounded-lg border border-amber-500/20 flex items-start gap-1.5">
                                  <Icon name="info" className="text-xs mt-0.5 text-amber-400 shrink-0" />
                                  <span>
                                    Catatan: Jadwal penjemputan ini bersifat tentatif dan dapat dialihkan atau disesuaikan oleh Koordinator Driver sebelum Anda berangkat jemput.
                                  </span>
                                </div>
                              </div>
                            ) : (
                              <div className="space-y-1">
                                {currentTrip.departure_checked_in_at ? (
                                  <div>
                                    <div>
                                      Sesi Pengantaran telah selesai dan armada telah kembali ke pabrik (status kendaraan <strong>Tersedia</strong>).
                                    </div>
                                    <div className="mt-1.5 text-[10.5px] text-blue-200 bg-blue-900/30 p-2 rounded-lg border border-blue-400/20 flex items-start gap-1.5">
                                      <Icon name="info" className="text-xs mt-0.5 text-blue-400 shrink-0" />
                                      <span>
                                        Sesi penjemputan terjadwal oleh <strong>{partnerDriverName || "Driver Jemput"}</strong>{partnerVehicleName ? ` (${partnerVehicleName})` : ''}{currentTrip.return_departure_time ? ` pada pukul ${currentTrip.return_departure_time.split(" ")[1] || currentTrip.return_departure_time}` : ''}. Silakan klik <button type="button" onClick={() => handleViewDetail(String(currentTrip.id))} className="underline font-bold text-white cursor-pointer hover:text-blue-200">Lihat Detail</button> untuk meninjau atau edit jadwal.
                                      </span>
                                    </div>
                                  </div>
                                ) : (
                                  <div>
                                    Anda ditugaskan untuk <strong>Sesi Pengantaran</strong> menggunakan kendaraan <strong>{assignedVehicleName}</strong>. 
                                    {partnerDriverName ? ` Sesi Penjemputan selanjutnya akan dilakukan oleh ${partnerDriverName}${partnerVehicleName ? ` (${partnerVehicleName})` : ''}.` : ''}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col items-start md:items-end justify-between h-full gap-4 flex-shrink-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[12px] text-[#8ca3c4] font-bold">
                        {isSessionPooled
                          ? `Ref: ${effectivePooledRequests.map((pr: any) => `#REQ-${pr.id}`).join(" & ")}`
                          : `Ref: #REQ-${currentTrip.id}`}
                      </span>
                      <button
                        onClick={() => handleViewDetail(String(currentTrip.id))}
                        className="text-[11px] font-bold text-white bg-white/10 hover:bg-white/20 px-2.5 py-1 rounded-lg cursor-pointer transition-all hover:underline"
                      >
                        View Detail
                      </button>
                    </div>

                    {/* Gated QR Code & Odometer KM Awal */}
                    {(() => {
                      const recordedStartKm = 
                        (activeItineraryForDriver && activeItineraryForDriver.start_km) ??
                        (isSplitTrip
                          ? (isReturnLeg ? currentTrip.return_start_km : (currentTrip.departure_start_km ?? currentTrip.start_km))
                          : (currentTrip.start_km ?? currentTrip.operational_trip?.start_km ?? (Array.isArray(currentTrip.operational_trips) && currentTrip.operational_trips.find((ot: any) => String(ot.driver?.id) === String(user?.id) || String(ot.driver_id) === String(user?.id))?.start_km))
                        ) ?? null;

                      const targetVehicleId = isReturnLeg
                        ? (currentTrip.return_vehicle_id || currentTrip.return_vehicle?.id)
                        : (currentTrip.vehicleId || currentTrip.vehicle?.id);
                      const matchedVehicle = rawVehicles.find(v => String(v.id) === String(targetVehicleId)) || assignedVehicleObj;
                      const lastOdometerNum = matchedVehicle?.odometer || null;
                      const hasRecordedStartKm = Boolean(recordedStartKm && Number(recordedStartKm) > 0);
                      const isTripInternal = !currentTrip.is_external;

                      if (isTripInternal && ["driver_assigned", "scheduled", "pending", "on_going"].includes(driverTripStatus || "")) {
                        if (isWaitingForSesi1) {
                          return (
                            <div className="bg-[#102447] border-2 border-amber-400/60 p-4 rounded-2xl flex flex-col items-center gap-2.5 w-full max-w-[280px] text-center shadow-lg animate-fadein">
                              <div className="w-10 h-10 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center animate-pulse">
                                <Icon name="hourglass_top" className="text-[22px]" />
                              </div>
                              <div>
                                <div className="text-[13px] font-extrabold text-amber-300">
                                  Menunggu Pengantaran Selesai
                                </div>
                                <p className="text-[11px] text-slate-300 mt-1 leading-snug">
                                  {partnerDriverName ? `Sesi 1 (Pengantaran) saat ini masih berjalan oleh ${partnerDriverName}.` : "Sesi 1 (Pengantaran) saat ini masih berjalan."}
                                </p>
                              </div>
                              <div className="text-[10px] text-amber-200 bg-amber-950/60 px-2.5 py-1.5 rounded-lg border border-amber-500/30 font-semibold flex items-start gap-1.5 text-left">
                                <Icon name="lock" className="text-[13px] text-amber-300 shrink-0 mt-0.5" />
                                <span>Form KM Awal dan QR Code penjemputan akan otomatis aktif setelah kendaraan kembali ke pabrik (Sesi 1 check-in).</span>
                              </div>
                            </div>
                          );
                        }

                        const isLockedByPrev = Boolean(currentTrip.pending_previous_trip?.is_locked);
                        if (isLockedByPrev && !hasRecordedStartKm) {
                          return (
                            <div className="bg-[#102447] border-2 border-amber-400/60 p-4 rounded-2xl flex flex-col items-center gap-2.5 w-full max-w-[280px] text-center shadow-lg animate-fadein">
                              <div className="w-10 h-10 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center animate-pulse">
                                <Icon name="hourglass_top" className="text-[22px]" />
                              </div>
                              <div>
                                <div className="text-[13px] font-extrabold text-amber-300">
                                  Menunggu KM Akhir
                                </div>
                                <p className="text-[11px] text-slate-300 mt-1 leading-snug">
                                  {currentTrip.pending_previous_trip?.message}
                                </p>
                              </div>
                              <div className="text-[10.5px] text-amber-200 bg-amber-950/60 px-2.5 py-1.5 rounded-lg border border-amber-500/30 font-semibold flex items-center gap-1.5">
                                <Icon name="lock" className="text-[13px] text-amber-300" />
                                <span>Form KM Awal akan aktif setelah perjalanan sebelumnya selesai.</span>
                              </div>
                            </div>
                          );
                        }

                        if (!hasRecordedStartKm || isEditingStartKm) {
                          return (
                            <div className="bg-[#102447] border border-blue-400/40 p-4 rounded-2xl flex flex-col items-center gap-2.5 w-full max-w-[280px] text-center shadow-lg animate-fadein">
                              <div className="w-10 h-10 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center">
                                <Icon name="lock" className="text-[20px]" />
                              </div>
                              <div>
                                <div className="text-[12.5px] font-bold text-amber-300">
                                  {isEditingStartKm ? "Ubah Kilometer Awal" : "QR Gerbang Terkunci"}
                                </div>
                                <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                                  {isEditingStartKm 
                                    ? "Perbarui angka spidometer awal kendaraan:" 
                                    : "Masukkan KM awal kendaraan untuk mengaktifkan QR Code Security:"}
                                </p>
                              </div>
                              <div className="w-full space-y-1.5">
                                <div className="flex items-center gap-1.5 w-full">
                                  <input
                                    type="number"
                                    min={lastOdometerNum ? Number(lastOdometerNum) : 0}
                                    value={startKmInput}
                                    onChange={(e) => setStartKmInput(e.target.value)}
                                    placeholder={lastOdometerNum ? `Min: ${Number(lastOdometerNum).toLocaleString('id-ID')}` : "Contoh: 45210"}
                                    className="w-full h-9 px-3 bg-white text-slate-900 rounded-xl text-[13px] font-bold text-center focus:outline-none focus:ring-2 focus:ring-blue-400"
                                  />
                                  <span className="text-[11px] font-bold text-slate-300">KM</span>
                                </div>

                                {currentTrip.chained_from_end_km && (
                                  <button
                                    type="button"
                                    onClick={() => setStartKmInput(String(currentTrip.chained_from_end_km))}
                                    className="w-full flex items-center justify-center gap-1.5 py-1 px-2 bg-indigo-900/70 hover:bg-indigo-800 text-indigo-200 border border-indigo-400/50 rounded-lg text-[10.5px] font-bold transition-all cursor-pointer shadow-xs active:scale-98"
                                    title="Klik untuk mengisi otomatis dari KM Akhir perjalanan sebelumnya"
                                  >
                                    <Icon name="link" className="text-[12px]" />
                                    <span>Auto-Chained: {Number(currentTrip.chained_from_end_km).toLocaleString('id-ID')} KM</span>
                                  </button>
                                )}

                                {lastOdometerNum && (
                                  <button
                                    type="button"
                                    onClick={() => setStartKmInput(String(lastOdometerNum))}
                                    className="w-full flex items-center justify-center gap-1.5 py-1 px-2 bg-blue-900/60 hover:bg-blue-800/80 text-blue-200 border border-blue-400/40 rounded-lg text-[10.5px] font-bold transition-all cursor-pointer shadow-xs active:scale-98"
                                    title="Klik untuk langsung mengisi dengan Odometer mobil saat ini"
                                  >
                                    <Icon name="history" className="text-[12px]" />
                                    <span>Pakai KM Terakhir: {Number(lastOdometerNum).toLocaleString('id-ID')} KM</span>
                                  </button>
                                )}

                                {(() => {
                                  const minKm = lastOdometerNum ? Number(lastOdometerNum) : 0;
                                  const cleaned = startKmInput.replace(/[^\d]/g, '');
                                  const curVal = cleaned ? parseInt(cleaned, 10) : NaN;
                                  if (!isNaN(curVal) && minKm > 0 && curVal < minKm) {
                                    return (
                                      <div className="text-[10px] text-red-400 font-bold flex items-center justify-center gap-1 px-1">
                                        <Icon name="error" className="text-[12px] shrink-0" />
                                        <span>Minimal KM Awal: {Number(lastOdometerNum).toLocaleString('id-ID')} KM</span>
                                      </div>
                                    );
                                  }
                                  if (!isNaN(curVal) && (minKm === 0 || curVal >= minKm) && curVal > 0) {
                                    return (
                                      <div className="text-[10px] text-emerald-400 font-bold flex items-center justify-center gap-1 px-1">
                                        <Icon name="check_circle" className="text-[12px] shrink-0" />
                                        <span>KM Awal valid ({curVal.toLocaleString('id-ID')} KM)</span>
                                      </div>
                                    );
                                  }
                                  return null;
                                })()}
                              </div>
                              <div className="flex items-center gap-2 w-full pt-1">
                                {isEditingStartKm && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setIsEditingStartKm(false);
                                      setStartKmInput("");
                                    }}
                                    className="flex-1 h-8 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded-xl text-[11px] font-bold transition-all cursor-pointer"
                                  >
                                    Batal
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={(() => {
                                    if (isSavingStartKm) return true;
                                    const minKm = lastOdometerNum ? Number(lastOdometerNum) : 0;
                                    const cleaned = startKmInput.replace(/[^\d]/g, '');
                                    const curVal = cleaned ? parseInt(cleaned, 10) : NaN;
                                    return isNaN(curVal) || (minKm > 0 && curVal < minKm);
                                  })()}
                                  onClick={() => {
                                    const minKm = lastOdometerNum ? Number(lastOdometerNum) : 0;
                                    handleSaveStartKm(currentTrip.id, startKmInput, minKm);
                                  }}
                                  className="flex-1 h-8 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-[11px] font-bold transition-all disabled:opacity-50 cursor-pointer flex items-center justify-center gap-1.5 shadow-sm active:scale-95"
                                >
                                  <Icon name="check" className="text-[14px]" />
                                  <span>{isSavingStartKm ? "Menyimpan..." : (isEditingStartKm ? "Simpan" : "Buka QR Code")}</span>
                                </button>
                              </div>
                            </div>
                          );
                        }

                        const recordedEndKm = 
                          (activeItineraryForDriver && activeItineraryForDriver.end_km) ??
                          (isSplitTrip
                            ? (isReturnLeg ? currentTrip.return_end_km : (currentTrip.departure_end_km ?? currentTrip.end_km))
                            : (currentTrip.end_km ?? currentTrip.operational_trip?.end_km ?? (Array.isArray(currentTrip.operational_trips) && currentTrip.operational_trips.find((ot: any) => String(ot.driver?.id) === String(user?.id) || String(ot.driver_id) === String(user?.id))?.end_km))
                          ) ?? null;
                        const hasRecordedEndKm = Boolean(recordedEndKm && Number(recordedEndKm) > 0);
                        const isCheckedInBySecurity = isSplitTrip
                          ? (isReturnLeg ? Boolean(currentTrip.return_checked_in_at) : Boolean(currentTrip.departure_checked_in_at))
                          : Boolean(currentTrip.security_checked_in_at);

                        // Opsi B Flow 1: If security already scanned check-in at gate, driver MUST input KM Akhir to complete
                        if (!currentTrip.is_external && driverTripStatus === "on_going" && isCheckedInBySecurity && (!hasRecordedEndKm || isEditingEndKm)) {
                          return (
                            <div className="bg-[#102447] border border-emerald-400/60 p-4 rounded-2xl flex flex-col items-center gap-2.5 w-full max-w-[280px] text-center shadow-lg animate-fadein">
                              <div className="w-10 h-10 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                                <Icon name="check_circle" className="text-[20px]" />
                              </div>
                              <div>
                                <div className="text-[12.5px] font-bold text-emerald-300">
                                  Kendaraan Telah Masuk Gate
                                </div>
                                <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                                  Masukkan KM akhir spidometer untuk menyelesaikan perjalanan:
                                </p>
                              </div>
                              <div className="w-full space-y-1.5">
                                <div className="flex items-center gap-1.5 w-full">
                                  <input
                                    type="number"
                                    min={recordedStartKm ? Number(recordedStartKm) : 0}
                                    value={endKmInput}
                                    onChange={(e) => setEndKmInput(e.target.value)}
                                    placeholder={recordedStartKm ? `Min: ${Number(recordedStartKm).toLocaleString('id-ID')}` : "Contoh: 45315"}
                                    className="w-full h-9 px-3 bg-white text-slate-900 rounded-xl text-[13px] font-bold text-center focus:outline-none focus:ring-2 focus:ring-emerald-400"
                                  />
                                  <span className="text-[11px] font-bold text-slate-300">KM</span>
                                </div>

                                {(() => {
                                  const minKm = recordedStartKm ? Number(recordedStartKm) : 0;
                                  const cleaned = endKmInput.replace(/[^\d]/g, '');
                                  const curVal = cleaned ? parseInt(cleaned, 10) : NaN;
                                  if (!isNaN(curVal) && minKm > 0 && curVal < minKm) {
                                    return (
                                      <div className="text-[10px] text-red-400 font-bold flex items-center justify-center gap-1 px-1">
                                        <Icon name="error" className="text-[12px] shrink-0" />
                                        <span>Minimal KM Akhir: {Number(recordedStartKm).toLocaleString('id-ID')} KM</span>
                                      </div>
                                    );
                                  }
                                  if (!isNaN(curVal) && curVal >= minKm && curVal > 0) {
                                    return (
                                      <div className="text-[10px] text-emerald-400 font-bold flex items-center justify-center gap-1 px-1">
                                        <Icon name="check_circle" className="text-[12px] shrink-0" />
                                        <span>Jarak: {(curVal - minKm).toLocaleString('id-ID')} KM</span>
                                      </div>
                                    );
                                  }
                                  return null;
                                })()}
                              </div>
                              <button
                                type="button"
                                disabled={(() => {
                                  if (isSavingEndKm) return true;
                                  const minKm = recordedStartKm ? Number(recordedStartKm) : 0;
                                  const cleaned = endKmInput.replace(/[^\d]/g, '');
                                  const curVal = cleaned ? parseInt(cleaned, 10) : NaN;
                                  return isNaN(curVal) || (minKm > 0 && curVal < minKm);
                                })()}
                                onClick={() => {
                                  const minKm = recordedStartKm ? Number(recordedStartKm) : 0;
                                  handleSaveEndKm(currentTrip.id, endKmInput, minKm);
                                }}
                                className="w-full h-9 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-[11px] font-bold transition-all disabled:opacity-50 cursor-pointer flex items-center justify-center gap-1.5 shadow-sm active:scale-95"
                              >
                                <Icon name="flag" className="text-[14px]" />
                                <span>{isSavingEndKm ? "Menyelesaikan..." : "Selesaikan Perjalanan"}</span>
                              </button>
                            </div>
                          );
                        }

                        // Otherwise show normal Gate QR Code with KM Awal & optional pre-fill KM Akhir
                        return (
                          <div className="flex flex-col items-center gap-2 animate-fadein">
                            <div className="flex flex-col gap-1 w-full px-1">
                              <div className="flex items-center justify-between w-full">
                                <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-400 bg-emerald-950/70 border border-emerald-500/40 px-2.5 py-1 rounded-xl shadow-xs">
                                  <Icon name="check_circle" className="text-[13px]" />
                                  <span>KM Awal: {Number(recordedStartKm).toLocaleString('id-ID')} KM</span>
                                </div>
                                {!currentTrip.security_checked_out_at && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setStartKmInput(String(recordedStartKm));
                                      setIsEditingStartKm(true);
                                    }}
                                    className="text-[11px] font-bold text-blue-300 hover:text-white underline cursor-pointer ml-2"
                                    title="Klik untuk mengubah KM awal jika ada kesalahan ketik"
                                  >
                                    Ubah
                                  </button>
                                )}
                              </div>

                              {/* If driver pre-filled end_km before reaching gate */}
                              {driverTripStatus === "on_going" && hasRecordedEndKm && !isEditingEndKm && (
                                <div className="flex items-center justify-between w-full mt-1">
                                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-cyan-300 bg-cyan-950/70 border border-cyan-500/40 px-2.5 py-1 rounded-xl shadow-xs">
                                    <Icon name="speed" className="text-[13px]" />
                                    <span>KM Akhir: {Number(recordedEndKm).toLocaleString('id-ID')} KM</span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEndKmInput(String(recordedEndKm));
                                      setIsEditingEndKm(true);
                                    }}
                                    className="text-[11px] font-bold text-cyan-300 hover:text-white underline cursor-pointer ml-2"
                                    title="Klik untuk mengubah KM akhir"
                                  >
                                    Ubah
                                  </button>
                                </div>
                              )}
                            </div>

                            {/* Pre-gate End KM Input form if driver toggles it */}
                            {driverTripStatus === "on_going" && !isCheckedInBySecurity && isEditingEndKm && (
                              <div className="w-full bg-[#102447] border border-cyan-400/50 p-2.5 rounded-xl space-y-2 mt-1 shadow-md">
                                <div className="text-[11px] font-bold text-cyan-300">Catat KM Akhir Sekarang:</div>
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="number"
                                    min={recordedStartKm ? Number(recordedStartKm) : 0}
                                    value={endKmInput}
                                    onChange={(e) => setEndKmInput(e.target.value)}
                                    placeholder={recordedStartKm ? `Min: ${Number(recordedStartKm).toLocaleString('id-ID')}` : "KM"}
                                    className="w-full h-8 px-2 bg-white text-slate-900 rounded-lg text-xs font-bold text-center focus:outline-none"
                                  />
                                  <span className="text-[10px] text-slate-300 font-bold">KM</span>
                                </div>
                                <div className="flex gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setIsEditingEndKm(false)}
                                    className="flex-1 h-7 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded-lg text-[10px] font-bold cursor-pointer"
                                  >
                                    Batal
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isSavingEndKm || !endKmInput.trim() || Number(endKmInput) < (Number(recordedStartKm) || 0)}
                                    onClick={() => handleSaveEndKm(currentTrip.id, endKmInput, recordedStartKm)}
                                    className="flex-1 h-7 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg text-[10px] font-bold disabled:opacity-50 cursor-pointer"
                                  >
                                    {isSavingEndKm ? "Menyimpan..." : "Simpan KM"}
                                  </button>
                                </div>
                              </div>
                            )}

                            {((isSessionPooled && currentTrip.master_pool_qr) || currentTrip.qr_code_token) && (
                              <div 
                                onClick={() => {
                                  const tokenToUse = (isSessionPooled && currentTrip.master_pool_qr) ? currentTrip.master_pool_qr : currentTrip.qr_code_token;
                                  setZoomedQrUrl(`https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(`${window.location.origin}/security/dashboard?token=${tokenToUse}`)}`);
                                }}
                                className="bg-white p-2.5 rounded-xl border border-slate-700 shadow-sm flex flex-col items-center cursor-zoom-in hover:border-blue-500 transition-all hover:scale-105"
                                title="Klik untuk memperbesar QR Satpam"
                              >
                                <img
                                  src={`https://api.qrserver.com/v1/create-qr-code/?size=90x90&data=${encodeURIComponent(`${window.location.origin}/security/dashboard?token=${(isSessionPooled && currentTrip.master_pool_qr) ? currentTrip.master_pool_qr : currentTrip.qr_code_token}`)}`}
                                  alt="Security Scan QR"
                                  className="w-[80px] h-[80px] object-contain"
                                />
                                <span className={`text-[8px] font-mono font-bold mt-1 px-1.5 py-0.5 rounded text-center ${
                                  isSessionPooled && currentTrip.master_pool_qr ? "text-indigo-800 bg-indigo-100 font-extrabold" : "text-slate-500"
                                }`}>
                                  {isSessionPooled && currentTrip.master_pool_qr ? `MASTER QR: ${currentTrip.master_pool_qr}` : currentTrip.qr_code_token}
                                </span>
                              </div>
                            )}

                            {driverTripStatus === "on_going" && !isCheckedInBySecurity && !hasRecordedEndKm && !isEditingEndKm && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEndKmInput("");
                                  setIsEditingEndKm(true);
                                }}
                                className="text-[10.5px] font-semibold text-cyan-300 hover:text-white underline cursor-pointer mt-0.5"
                              >
                                + Catat KM Akhir Sekarang (Opsional)
                              </button>
                            )}
                          </div>
                        );
                      }

                      if (currentTrip.is_external && ["driver_assigned", "scheduled", "pending", "on_going"].includes(driverTripStatus || "") && currentTrip.qr_code_token) {
                        return (
                          <div 
                            onClick={() => setZoomedQrUrl(`https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(`${window.location.origin}/security/dashboard?token=${currentTrip.qr_code_token}`)}`)}
                            className="bg-white p-2.5 rounded-xl border border-slate-700 shadow-sm flex flex-col items-center cursor-zoom-in hover:border-blue-500 transition-all hover:scale-105"
                            title="Klik untuk memperbesar"
                          >
                            <img
                              src={`https://api.qrserver.com/v1/create-qr-code/?size=90x90&data=${encodeURIComponent(`${window.location.origin}/security/dashboard?token=${currentTrip.qr_code_token}`)}`}
                              alt="Security Scan QR"
                              className="w-[80px] h-[80px] object-contain"
                            />
                            <span className="text-[8px] font-mono font-bold text-slate-500 mt-1">
                              {currentTrip.qr_code_token}
                            </span>
                          </div>
                        );
                      }

                      return null;
                    })()}

                    {(() => {
                      const recordedStartKm = 
                        (activeItineraryForDriver && activeItineraryForDriver.start_km) ??
                        (isSplitTrip
                          ? (isReturnLeg ? currentTrip.return_start_km : (currentTrip.departure_start_km ?? currentTrip.start_km))
                          : (currentTrip.start_km ?? currentTrip.operational_trip?.start_km ?? (Array.isArray(currentTrip.operational_trips) && currentTrip.operational_trips.find((ot: any) => String(ot.driver?.id) === String(user?.id) || String(ot.driver_id) === String(user?.id))?.start_km))
                        ) ?? null;
                      const hasRecordedStartKm = Boolean(recordedStartKm && Number(recordedStartKm) > 0);
                      const isTripInternal = !currentTrip.is_external;

                      if (isTripInternal && (!hasRecordedStartKm || isEditingStartKm) && ["driver_assigned", "scheduled", "pending"].includes(driverTripStatus || "")) {
                        return (
                          <div className="flex items-center gap-2 text-[#e2e8f0] text-[12px] bg-[#1a2d4f]/60 border border-amber-500/40 px-3.5 py-2 rounded-xl max-w-xs">
                            <Icon name="lock" className="text-[15px] text-amber-400 shrink-0" />
                            <span className="font-semibold text-amber-200">Isi KM Awal terlebih dahulu untuk membuka QR Code pemeriksaan security</span>
                          </div>
                        );
                      }

                      if ((!isTripInternal || hasRecordedStartKm) && ["driver_assigned", "scheduled", "pending"].includes(driverTripStatus || "")) {
                        return (
                          <div className="flex items-center gap-2 text-[#e2e8f0] text-[12px] bg-[#1a2d4f]/60 border border-[#2a4a7f] px-3.5 py-2 rounded-xl max-w-xs">
                            <Icon name="info" className="text-[15px] text-blue-400 shrink-0" />
                            <span className="font-semibold text-blue-300">Tunjukkan QR Code di samping ke Security saat berangkat</span>
                          </div>
                        );
                      }

                      if ((!isTripInternal || hasRecordedStartKm) && driverTripStatus === "on_going") {
                        const isLegCheckedIn = isSplitTrip
                          ? (isReturnLeg ? Boolean(currentTrip.return_checked_in_at) : Boolean(currentTrip.departure_checked_in_at))
                          : Boolean(currentTrip.security_checked_in_at);

                        if (isLegCheckedIn) {
                          return (
                            <div className="flex items-center gap-2 text-[#e2e8f0] text-[12px] bg-[#102447] border border-emerald-500/50 px-3.5 py-2 rounded-xl max-w-xs">
                              <Icon name="check_circle" className="text-[15px] text-emerald-400 shrink-0" />
                              <span className="font-semibold text-emerald-300">Mobil telah masuk gerbang. Lengkapi KM Akhir spidometer di atas untuk menyelesaikan penugasan.</span>
                            </div>
                          );
                        }
                        return (
                          <div className="flex items-center gap-2 text-[#e2e8f0] text-[12px] bg-[#1a2d4f]/60 border border-[#2a4a7f] px-3.5 py-2 rounded-xl max-w-xs">
                            <Icon name="info" className="text-[15px] text-green-400 animate-pulse shrink-0" />
                            <span className="font-semibold text-green-300">Tunjukkan QR Code di samping ke Security saat kembali di gerbang</span>
                          </div>
                        );
                      }

                      return null;
                    })()}

                    {driverTripStatus === "completed" && (
                      <div className="flex items-center gap-2 text-[#e2e8f0] text-[12px] bg-emerald-950/60 border border-emerald-500/50 px-3.5 py-2 rounded-xl max-w-xs">
                        <Icon name="check_circle" className="text-[15px] text-emerald-400 animate-bounce" />
                        <span className="font-semibold text-emerald-300">Perjalanan Anda telah selesai</span>
                      </div>
                    )}

                    {currentTrip.rawStatus === "waiting_driver" && (
                      <div className="flex items-center gap-2 text-[#e2e8f0] text-[12px] bg-[#1a2d4f]/60 border border-[#2a4a7f] px-3.5 py-2 rounded-xl">
                        <Icon name="hourglass_empty" className="text-[15px] text-amber-400 animate-spin" />
                        <span className="font-semibold text-amber-300">Menunggu konfirmasi tugas driver</span>
                      </div>
                    )}

                    {currentTrip.rawStatus === "assigned_by_ga" && (
                      <div className="flex items-center gap-2 text-[#e2e8f0] text-[12px] bg-[#1a2d4f]/60 border border-[#2a4a7f] px-3.5 py-2 rounded-xl">
                        <Icon name="hourglass_empty" className="text-[15px] text-blue-400 animate-pulse" />
                        <span className="font-semibold text-blue-300">Menunggu persetujuan akhir Head HRD & GA</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-[#0f1f3d] rounded-2xl p-6 sm:p-7 text-white text-center shadow-lg relative overflow-hidden">
                <Icon name="commute" className="text-[48px] text-white/30 mb-2" />
                <h3 className="text-[16px] font-bold">Tidak ada Perjalanan Aktif</h3>
                <p className="text-[12.5px] text-white/60 mt-1 max-w-sm mx-auto">
                  Belum ada penugasan perjalanan aktif atau terjadwal untuk Anda saat ini.
                </p>
              </div>
            )}

            {/* Stat Cards */}
            {isDriverCoordinator ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-[#e2e8f0] rounded-2xl p-5 flex items-center justify-between shadow-xs">
                  <div>
                    <div className="text-[12px] text-[#64748b] font-medium mb-1">Menunggu Alokasi Armada</div>
                    <div className="text-2xl font-bold text-[#0f172a] flex items-center gap-2">
                      {String(pendingAllocationRequests.length).padStart(2, "0")}
                      {urgentPendingCount > 0 && (
                        <span className="text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300 px-2 py-0.5 rounded-full">
                          {urgentPendingCount} Urgent
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#1e3a8a] flex items-center justify-center">
                    <Icon name="assignment" className="text-[20px]" />
                  </div>
                </div>

                <div className="bg-white border border-[#e2e8f0] rounded-2xl p-5 flex items-center justify-between shadow-xs">
                  <div>
                    <div className="text-[12px] text-[#64748b] font-medium mb-1">Driver Standby / Siap</div>
                    <div className="text-2xl font-bold text-[#0f172a]">{String(availableDriversCount).padStart(2, "0")} Driver</div>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-[#f0fdf4] text-[#16a34a] flex items-center justify-center">
                    <Icon name="person" className="text-[20px]" />
                  </div>
                </div>

                <div className="bg-white border border-[#e2e8f0] rounded-2xl p-5 flex items-center justify-between shadow-xs">
                  <div>
                    <div className="text-[12px] text-[#64748b] font-medium mb-1">Kendaraan Tersedia</div>
                    <div className="text-2xl font-bold text-[#0f172a]">{String(availableVehiclesCount).padStart(2, "0")} Unit</div>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-[#eff6ff] text-[#2563eb] flex items-center justify-center">
                    <Icon name="directions_car" className="text-[20px]" />
                  </div>
                </div>

                <div className="bg-white border border-[#e2e8f0] rounded-2xl p-5 flex items-center justify-between shadow-xs">
                  <div>
                    <div className="text-[12px] text-[#64748b] font-medium mb-1">Tugas Menyetir Saya</div>
                    <div className="text-2xl font-bold text-[#0f172a]">{String(upcomingCount).padStart(2, "0")} Trip</div>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center">
                    <Icon name="calendar_month" className="text-[20px]" />
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white border border-[#e2e8f0] rounded-2xl p-5 flex items-center justify-between shadow-xs">
                  <div>
                    <div className="text-[12px] text-[#64748b] font-medium mb-1">Rating Rata-rata Saya</div>
                    <div className="text-2xl font-bold text-[#0f172a]">{driverAvgRating} / 5.0</div>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                    <Icon name="star" className="text-[20px]" />
                  </div>
                </div>

                <div className="bg-white border border-[#e2e8f0] rounded-2xl p-5 flex items-center justify-between shadow-xs">
                  <div>
                    <div className="text-[12px] text-[#64748b] font-medium mb-1">Trip Selesai (Total)</div>
                    <div className="text-2xl font-bold text-[#0f172a]">{String(totalCompletedCount).padStart(2, "0")}</div>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-[#f0fdf4] text-[#16a34a] flex items-center justify-center">
                    <Icon name="task_alt" className="text-[20px]" />
                  </div>
                </div>

                <div className="bg-white border border-[#e2e8f0] rounded-2xl p-5 flex items-center justify-between shadow-xs">
                  <div>
                    <div className="text-[12px] text-[#64748b] font-medium mb-1">Jadwal Mendatang</div>
                    <div className="text-2xl font-bold text-[#0f172a]">{String(upcomingCount).padStart(2, "0")}</div>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-[#eff6ff] text-[#2563eb] flex items-center justify-center">
                    <Icon name="calendar_month" className="text-[20px]" />
                  </div>
                </div>
              </div>
            )}

            {/* Coordinator Section: Permintaan Masuk Menunggu Alokasi */}
            {isDriverCoordinator && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-[17px] font-bold text-[#0f172a]">Permintaan Masuk Menunggu Alokasi Armada</h3>
                      {pendingAllocationRequests.length > 0 && (
                        <span className="text-xs font-bold bg-blue-100 text-blue-800 px-2.5 py-0.5 rounded-full">
                          {pendingAllocationRequests.length} Pengajuan
                        </span>
                      )}
                    </div>
                    <p className="text-[13px] text-[#64748b] mt-0.5">
                      Pengajuan kendaraan operasional dari karyawan yang telah disetujui departemen dan siap dialokasikan.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap self-start sm:self-auto">
                    <button
                      onClick={() => navigate("/employee/createrequest")}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0f2a5e] hover:bg-[#1e3a8a] text-white rounded-xl text-[12px] font-bold shadow-xs transition-all active:scale-95 cursor-pointer"
                    >
                      <Icon name="add" className="text-[16px]" /> Buat Permohonan
                    </button>
                    <button
                      onClick={() => navigate("/employee/myrequests")}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-[12px] font-bold shadow-xs transition-all active:scale-95 cursor-pointer"
                    >
                      <Icon name="list_alt" className="text-[16px]" /> Permohonan Saya
                    </button>
                    <button
                      onClick={() => navigate("/gahrd/requests")}
                      className="text-[12.5px] font-bold text-[#1e3a8a] hover:underline flex items-center gap-1 cursor-pointer ml-1"
                    >
                      <span>Buka Halaman Alokasi</span>
                      <Icon name="arrow_forward" className="text-[15px]" />
                    </button>
                  </div>
                </div>

                {pendingAllocationRequests.length === 0 ? (
                  <div className="bg-white border border-[#e2e8f0] rounded-2xl py-10 flex flex-col items-center justify-center text-center p-4 shadow-2xs">
                    <Icon name="check_circle" className="text-[36px] text-green-500 mb-2" />
                    <p className="font-bold text-[#0f172a] text-[14px]">Semua Permintaan Telah Dialokasikan</p>
                    <p className="text-[12px] text-[#64748b] mt-0.5">Tidak ada pengajuan kendaraan yang sedang menunggu alokasi armada.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {pendingAllocationRequests.slice(0, 4).map((req: any) => {
                      const requesterName = req.requested_by?.name || req.employee || "Karyawan";
                      const dept = req.department_name || req.department || "Internal";
                      const priority = (req.priority || req.rawPriority || "NORMAL").toUpperCase();
                      const dest = req.destination_city && req.destination_place ? `${req.destination_city} - ${req.destination_place}` : req.destination || "-";
                      
                      let dateStr = req.date || "-";
                      let timeStr = req.time || "08:00";
                      if (req.start_time) {
                        const parts = req.start_time.includes('T') ? req.start_time.split('T') : req.start_time.split(" ");
                        if (parts[0]) dateStr = parts[0];
                        if (parts[1]) timeStr = parts[1].substring(0, 5);
                      }

                      return (
                        <div key={req.id} className="bg-white border border-[#e2e8f0] rounded-2xl p-5 flex flex-col gap-3.5 hover:border-blue-300 hover:shadow-xs transition-all">
                          {/* Header */}
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                              <div className="w-9 h-9 rounded-full bg-blue-50 text-blue-900 border border-blue-100 flex items-center justify-center font-bold text-xs shrink-0">
                                {requesterName.substring(0, 2).toUpperCase()}
                              </div>
                              <div>
                                <div className="text-[13.5px] font-bold text-[#0f172a]">{requesterName}</div>
                                <div className="text-[11px] text-[#64748b]">{dept}</div>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[11px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                                #REQ-{req.id}
                              </span>
                              <PriBadge p={priority} />
                            </div>
                          </div>

                          {/* Destination */}
                          <div className="bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2 text-xs">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">Tujuan Perjalanan</span>
                            <span className="font-bold text-slate-900 truncate block">{dest}</span>
                          </div>

                          {/* Details */}
                          <div className="grid grid-cols-2 gap-2 text-xs">
                            <div>
                              <span className="text-[10.5px] text-slate-400 block font-medium">Jadwal Berangkat</span>
                              <span className="font-semibold text-slate-800">{dateStr} ({timeStr})</span>
                            </div>
                            <div>
                              <span className="text-[10.5px] text-slate-400 block font-medium">Penumpang</span>
                              <span className="font-semibold text-slate-800">{req.passengerCount || req.passengers?.length || 1} Orang</span>
                            </div>
                          </div>

                          {req.purpose && (
                            <div className="text-xs text-slate-600 line-clamp-1 italic bg-slate-50/50 p-2 rounded-lg border border-slate-100">
                              "{req.purpose}"
                            </div>
                          )}

                          {/* Actions */}
                          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                            <button
                              type="button"
                              onClick={() => handleViewDetail(String(req.id))}
                              className="h-9 px-3.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[12px] font-bold rounded-xl transition-all cursor-pointer"
                            >
                              Lihat Detail
                            </button>
                            <button
                              type="button"
                              onClick={() => navigate(`/gahrd/requests?assign=${req.id}`)}
                              className="h-9 px-4 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-[12px] font-bold rounded-xl active:scale-95 transition-all cursor-pointer"
                            >
                              Tugaskan Driver & Mobil
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Personal Driver Tasks Section */}
            <div data-guide="driver-assignment" className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[17px] font-bold text-[#0f172a]">
                    Tugas Menyetir Saya
                  </div>
                  <div className="text-[13px] text-[#64748b]">
                    Daftar penugasan perjalanan operasional yang dialokasikan ke jadwal Anda
                  </div>
                </div>
                {activeAssignments.length > 0 && (
                  <button
                    onClick={() => setActiveNav("My Assignments")}
                    className="text-[13px] font-semibold text-[#1e3a8a] hover:underline flex items-center gap-0.5 cursor-pointer"
                  >
                    Lihat Semua
                    <Icon name="arrow_forward" className="text-[16px]" />
                  </button>
                )}
              </div>

              {activeAssignments.length === 0 ? (
                <div className="bg-white border border-[#e2e8f0] rounded-2xl py-8 flex flex-col items-center justify-center text-center shadow-2xs">
                  <p className="font-bold text-[#0f172a] text-[13.5px]">Tidak ada tugas menyetir aktif</p>
                  <p className="text-xs text-slate-500 mt-0.5">Belum ada jadwal penugasan operasional untuk Anda saat ini.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {activeAssignments.slice(0, 2).map((req) => (
                    <RequestCard
                      key={req.id} req={req}
                      onApprove={handleApproveClick}
                      onReject={handleReject}
                      onViewDetail={handleViewDetail}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Rating & Anonymous Reviews Section */}
            <div className="bg-white border border-[#e2e8f0] rounded-2xl p-5 space-y-4 shadow-2xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-base font-bold text-[#0f172a]">Performa & Ulasan Pelayanan</h3>
                  <p className="text-xs text-slate-500">Evaluasi dari perjalanan dinas (Identitas pemohon dirahasiakan)</p>
                </div>
                <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-xl self-start sm:self-auto">
                  <span className="text-amber-500 font-black text-sm">{"★".repeat(Math.min(5, Math.max(1, Math.round(Number(driverAvgRating)))))}</span>
                  <span className="text-xs font-black text-amber-900">{driverAvgRating} / 5.0 ({ratedCount} Ulasan)</span>
                </div>
              </div>

              {ratedTrips.length === 0 ? (
                <div className="py-8 text-center text-slate-400 text-xs font-semibold border border-dashed rounded-xl border-slate-200">
                  Belum ada ulasan yang masuk dari perjalanan dinas.
                </div>
              ) : (
                <div className="space-y-3">
                  <div className={`grid grid-cols-1 md:grid-cols-2 gap-3 ${showAllReviews ? 'max-h-96 overflow-y-auto pr-1 scrollbar-none' : ''}`}>
                    {(showAllReviews ? ratedTrips : ratedTrips.slice(0, 2)).map((r: any, idx: number) => (
                      <div key={r.id || idx} className="bg-slate-50/80 border border-slate-200/80 rounded-xl p-3.5 space-y-2 hover:bg-slate-50 transition-colors">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1 text-amber-500 font-extrabold text-sm">
                            {"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}
                            <span className="text-xs text-slate-700 font-bold ml-1">({r.rating}/5)</span>
                          </div>
                          <span className="text-[10px] font-bold text-slate-400">
                            {r.rated_at ? new Date(r.rated_at).toLocaleDateString('id-ID') : r.date || 'Tugas Perjalanan'}
                          </span>
                        </div>
                        {r.rating_notes || r.ratingNotes ? (
                          <p className="text-xs text-slate-700 font-medium italic bg-white p-2.5 rounded-lg border border-slate-200/60">
                            "{r.rating_notes || r.ratingNotes}"
                          </p>
                        ) : (
                          <p className="text-xs text-slate-400 italic">"Tidak ada catatan ulasan tambahan."</p>
                        )}
                        <div className="flex items-center justify-between text-[10px] text-slate-400 font-bold uppercase tracking-wider pt-1 border-t border-slate-200/40">
                          <span className="truncate max-w-[180px]">Tujuan: {r.destination}</span>
                          <span className="text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md font-extrabold shrink-0">Anonim (Penumpang)</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {ratedTrips.length > 2 && (
                    <button
                      type="button"
                      onClick={() => setShowAllReviews(!showAllReviews)}
                      className="w-full py-2.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-xs font-bold text-[#1e3a8a] flex items-center justify-center gap-1 transition-all cursor-pointer shadow-2xs active:scale-98"
                    >
                      <span>{showAllReviews ? "Sembunyikan Ulasan" : `Lihat Semua Ulasan (${ratedTrips.length})`}</span>
                      <Icon name={showAllReviews ? "expand_less" : "expand_more"} className="text-base" />
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      }

      case "My Tasks":
      case "My Assignments":
      case "Pending Requests":
        return (
          <MyAssignmentsPage
            pendingAssignments={pendingAssignments}
            activeAssignments={activeAssignments}
            onApprove={handleApproveClick}
            onReject={handleReject}
            onViewDetail={handleViewDetail}
            onStartTrip={(reqId) => {
              setConfirmModal({
                isOpen: true,
                type: "start",
                targetId: reqId,
              });
            }}
            onCompleteTrip={(reqId) => {
              setConfirmModal({
                isOpen: true,
                type: "complete",
                targetId: reqId,
              });
            }}
          />
        );

      case "My Vehicle":
        return (
          <VehiclePage
            vehicles={mappedVehicles}
            onSelectVehicle={handleSelectVehicle}
            selectedAssignmentId={selectedAssignmentForAccept?.id}
            selectedAssignmentRef={selectedAssignmentForAccept?.reqId}
          />
        );

      case "History":
      case "Riwayat":
      case "Riwayat Perjalanan":
      case "My Schedule":
      case "Schedule":
        return <TripSchedulePage trips={historyTrips} onViewDetail={handleViewDetail} />;

      case "Calendar":
      case "Kalender":
      case "Kalender Jadwal":
      case "Jadwal & Kalender":
        return <CalendarView events={calendarEvents} onViewDetail={handleViewDetail} />;

      default:
        return null;
    }
  };

  const getTitle = () => {
    switch (activeNav) {
      case "My Vehicle":
      case "Kendaraan Saya":
        return "Kendaraan Saya";
      case "History":
      case "Riwayat":
      case "Riwayat Perjalanan":
      case "My Schedule":
      case "Schedule":
        return "Riwayat Perjalanan";
      case "My Tasks":
      case "Tugas Saya":
      case "Tugas Menyetir":
      case "Tugas Menyetir Saya":
      case "My Assignments":
      case "Pending Requests":
        return "Tugas Saya";
      case "Calendar":
      case "Kalender":
      case "Kalender Jadwal":
      case "Jadwal & Kalender":
        return "Kalender Jadwal";
      default:
        return "Portal Driver";
    }
  };

  return (
    <Layout
      activeNav={activeNav}
      onNavigate={(nav) => {
        if (nav === "Dashboard") setSearchParams({});
        else if (nav === "Buat Permohonan" || nav === "Create Request") navigate("/employee/createrequest");
        else if (nav === "Permohonan Saya" || nav === "My Requests") navigate("/employee/myrequests");
        else if (nav === "My Vehicle" || nav === "Kendaraan Saya") setSearchParams({ tab: "vehicle" });
        else if (nav === "History" || nav === "Riwayat" || nav === "Riwayat Perjalanan" || nav === "My Schedule") setSearchParams({ tab: "schedule" });
        else if (nav === "Calendar" || nav === "Kalender" || nav === "Kalender Jadwal" || nav === "Jadwal & Kalender") setSearchParams({ tab: "calendar" });
        else if (nav === "My Tasks" || nav === "Tugas Saya" || nav === "Tugas Menyetir Saya" || nav === "Tugas Menyetir" || nav === "My Assignments" || nav === "Pending Requests") setSearchParams({ tab: "assignments" });
        else setActiveNav(nav);
      }}
      topbarTitle={getTitle()}
      userName={user?.name || "Driver"}
      userRole={user?.is_driver_coordinator ? "Koordinator Driver" : "Driver"}
    >
      <div className="min-h-full bg-[#f8f9ff]">
        {renderActiveTabContent()}
      </div>

      {confirmModal.isOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto animate-fadein">
          <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden border border-[#e2e8f0] shadow-2xl flex flex-col">
            {/* Header */}
            <div className="px-6 py-4 border-b border-[#f1f5f9] flex justify-between items-center bg-[#f8fafc] flex-shrink-0">
              <h3 className="text-[15px] font-bold text-[#0f172a]">
                {confirmModal.type === "start" && "Mulai Perjalanan"}
                {confirmModal.type === "complete" && "Selesaikan Perjalanan"}
                {confirmModal.type === "reject" && "Tolak Penugasan"}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setEndKmInput("");
                  setConfirmModal({ isOpen: false, type: "start", targetId: "" });
                }}
                className="text-[#94a3b8] hover:text-[#64748b] cursor-pointer"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {(() => {
                const targetReq = rawRequests.find((r) => String(r.id) === String(confirmModal.targetId)) || currentTrip;
                const isReturnLeg = targetReq?.trip_mode === "split_drop_pickup" && String(targetReq?.return_driver_id) === String(user?.id);
                const targetStartKm = isReturnLeg
                  ? (targetReq?.return_start_km ?? targetReq?.return_vehicle?.odometer ?? targetReq?.start_km ?? null)
                  : (targetReq?.start_km ?? targetReq?.operational_trip?.start_km ?? (Array.isArray(targetReq?.operational_trips) && targetReq?.operational_trips[0]?.start_km) ?? null);
                const isTripInternal = !targetReq?.is_external;

                return (
                  <>
                    <p className="text-[13px] text-[#475569]">
                      {confirmModal.type === "start" && "Apakah Anda yakin ingin memulai perjalanan operasional ini?"}
                      {confirmModal.type === "complete" && "Apakah Anda yakin telah menyelesaikan perjalanan operasional ini?"}
                      {confirmModal.type === "reject" && "Silakan masukkan alasan penolakan tugas berikut:"}
                    </p>

                    {confirmModal.type === "complete" && isTripInternal && (
                      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                        <div className="flex items-center justify-between text-xs pb-2 border-b border-slate-200">
                          <span className="text-slate-500 font-medium">KM Awal Tercatat:</span>
                          <span className="font-extrabold text-blue-900 font-mono text-[13px] bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-lg">
                            {targetStartKm ? `${Number(targetStartKm).toLocaleString('id-ID')} KM` : "Belum tercatat"}
                          </span>
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Masukkan KM Akhir (Spidometer):
                          </label>
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min={targetStartKm ? Number(targetStartKm) : 0}
                              value={endKmInput}
                              onChange={(e) => setEndKmInput(e.target.value)}
                              placeholder={targetStartKm ? `Min: ${targetStartKm}` : "Contoh: 45350"}
                              className="w-full h-10 px-3 bg-white border border-slate-300 rounded-xl text-[13px] font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                            <span className="text-[12px] font-bold text-slate-500">KM</span>
                          </div>
                        </div>

                        {endKmInput && targetStartKm && Number(endKmInput) >= Number(targetStartKm) && (
                          <div className="text-[12px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 p-2.5 rounded-xl flex items-center justify-between shadow-2xs">
                            <span>Total Jarak Ditempuh:</span>
                            <span className="font-mono text-[14px]">
                              {(Number(endKmInput) - Number(targetStartKm)).toLocaleString('id-ID')} KM
                            </span>
                          </div>
                        )}

                        {endKmInput && targetStartKm && Number(endKmInput) < Number(targetStartKm) && (
                          <div className="text-[11px] font-bold text-red-600 bg-red-50 border border-red-200 p-2.5 rounded-xl flex items-center gap-1.5">
                            <Icon name="error" className="text-base shrink-0" />
                            <span>KM Akhir tidak boleh lebih kecil dari KM Awal ({Number(targetStartKm).toLocaleString('id-ID')} KM)!</span>
                          </div>
                        )}
                      </div>
                    )}

                    {confirmModal.type === "reject" && (
                      <div>
                        <textarea
                          required
                          value={confirmModal.rejectReason || ""}
                          onChange={(e) => setConfirmModal(prev => ({ ...prev, rejectReason: e.target.value }))}
                          placeholder="Contoh: Kendaraan sedang diservis / sakit..."
                          rows={3}
                          className="w-full px-3 py-2 border border-[#e2e8f0] rounded-xl text-[13px] text-[#0f172a] bg-[#f8fafc] focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 resize-none"
                        />
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row justify-end gap-3 pt-4 border-t border-[#f1f5f9]">
                      <button
                        type="button"
                        onClick={() => {
                          setEndKmInput("");
                          setConfirmModal({ isOpen: false, type: "start", targetId: "" });
                        }}
                        className="w-full sm:w-auto h-10 px-5 border border-[#e2e8f0] hover:bg-[#f8fafc] rounded-xl text-[12.5px] font-bold text-[#475569] transition-colors cursor-pointer"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={
                          actionLoading ||
                          (confirmModal.type === "reject" && !confirmModal.rejectReason?.trim()) ||
                          (confirmModal.type === "complete" && isTripInternal && targetStartKm && (!endKmInput.trim() || Number(endKmInput) < Number(targetStartKm)))
                        }
                        onClick={async () => {
                          const id = confirmModal.targetId;
                          setActionLoading(true);
                          try {
                            if (confirmModal.type === "start") {
                              await requestService.start(id);
                              setRawRequests(prev => prev.map(r => String(r.id) === String(id) ? { ...r, rawStatus: "on_going", status: "On Going" } : r));
                            } else if (confirmModal.type === "complete") {
                              const endKmNum = endKmInput.trim() ? parseInt(endKmInput.trim(), 10) : undefined;
                              if (endKmNum !== undefined && targetStartKm && (endKmNum - Number(targetStartKm) > 1000)) {
                                setKmAnomalyModal({
                                  isOpen: true,
                                  reqId: id,
                                  kmNum: endKmNum,
                                  diffKm: endKmNum - Number(targetStartKm),
                                  isCompleteAction: true,
                                });
                                setActionLoading(false);
                                return;
                              }
                              await requestService.complete(id, endKmNum);
                              setEndKmInput("");
                              setRawRequests(prev => prev.map(r => String(r.id) === String(id) ? { ...r, rawStatus: "completed", status: "Completed", end_km: endKmNum } : r));
                            } else if (confirmModal.type === "reject") {
                              await assignmentService.respond(id, {
                                response: "rejected",
                                reject_reason: confirmModal.rejectReason,
                              });
                              
                              try {
                                const matchedAsg = rawAssignments.find((a: any) => String(a.id) === String(id));
                                const reqId = matchedAsg?.request?.id || matchedAsg?.request_id || "1";
                                
                                const GAHRD_NOTIFS_KEY = 'ovms_gahrd_notifications';
                                const stored = localStorage.getItem(GAHRD_NOTIFS_KEY);
                                let notifs: any[] = [];
                                if (stored) {
                                  try { notifs = JSON.parse(stored); } catch {}
                                }
                                const newNotif = {
                                  id: 'NTF-' + Date.now(),
                                  category: 'assignment',
                                  priority: 'CRITICAL',
                                  title: 'Penugasan Ditolak oleh Pengemudi',
                                  description: `Driver ${user?.name || 'Driver'} menolak penugasan untuk Request #${reqId}. Alasan: "${confirmModal.rejectReason}"`,
                                  time: 'Baru saja',
                                  unread: true,
                                  requestId: String(reqId),
                                };
                                notifs.unshift(newNotif);
                                localStorage.setItem(GAHRD_NOTIFS_KEY, JSON.stringify(notifs));
                              } catch (notifErr) {
                                console.error("Gagal menyimpan notifikasi penolakan driver:", notifErr);
                              }
                            }
                            setConfirmModal({ isOpen: false, type: "start", targetId: "" });
                            await fetchData();
                          } catch (err: any) {
                            console.error(err);
                            if (err.response?.data?.require_confirmation && confirmModal.type === "complete") {
                              const endKmNum = endKmInput.trim() ? parseInt(endKmInput.trim(), 10) : 0;
                              setKmAnomalyModal({
                                isOpen: true,
                                reqId: id,
                                kmNum: endKmNum,
                                diffKm: err.response.data.diff_km || 1000,
                                isCompleteAction: true,
                              });
                              setActionLoading(false);
                              return;
                            }
                            const errorMsg = err.response?.data?.message || "Terjadi kesalahan saat memproses aksi.";
                            const isLockError = errorMsg.includes("masih aktif") || errorMsg.includes("KM Akhir");
                            setAlertModal({
                              isOpen: true,
                              title: isLockError ? "Kendaraan Masih Bertugas" : "Gagal Memproses Aksi",
                              message: errorMsg,
                              variant: isLockError ? "warning" : "danger",
                            });
                          } finally {
                            setActionLoading(false);
                          }
                        }}
                        className={`w-full sm:w-auto h-10 px-6 text-white rounded-xl text-[12.5px] font-bold transition-all disabled:opacity-50 cursor-pointer ${
                          confirmModal.type === "reject" ? "bg-red-600 hover:bg-red-700" : "bg-[#1e3a8a] hover:bg-[#1e40af]"
                        }`}
                      >
                        {actionLoading ? "Memproses..." : (
                          confirmModal.type === "start" ? "Mulai" : (
                            confirmModal.type === "complete" ? "Selesaikan" : "Tolak Tugas"
                          )
                        )}
                      </button>
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {selectedRequestForDetail && (
        <RequestDetailModal
          isOpen={!!selectedRequestForDetail}
          onClose={() => setSelectedRequestForDetail(null)}
          request={selectedRequestForDetail}
        />
      )}

      {detailLoading && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-sm z-[9999] flex items-center justify-center">
          <div className="bg-white p-6 rounded-2xl flex flex-col items-center gap-3 shadow-lg">
            <div className="w-10 h-10 border-4 border-t-blue-600 border-blue-200 rounded-full animate-spin" />
            <p className="text-[13px] text-[#64748b] font-semibold">Memuat detail...</p>
          </div>
        </div>
      )}

      {zoomedQrUrl && (
        <div 
          className="fixed inset-0 bg-black/85 z-[99999] flex flex-col items-center justify-center p-4 cursor-pointer animate-fadein"
          onClick={() => setZoomedQrUrl(null)}
        >
          <div 
            className="bg-white p-6 rounded-3xl border border-slate-100 flex flex-col items-center max-w-sm w-full shadow-2xl relative" 
            onClick={(e) => e.stopPropagation()}
          >
            <button 
              onClick={() => setZoomedQrUrl(null)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <Icon name="close" className="text-2xl" />
            </button>
            <div className="text-[13px] font-extrabold text-[#1e3a8a] mb-4 uppercase tracking-widest text-center mt-2">Pindai QR Code Tiket</div>
            <div className="bg-slate-50 p-4 rounded-2xl border border-[#e2e8f0]">
              <img
                src={zoomedQrUrl}
                alt="Zoomed Ticket QR Code"
                className="w-64 h-64 object-contain"
              />
            </div>
            <div className="text-xs text-slate-400 font-semibold mt-4 text-center">
              Tunjukkan QR Code ini ke Security untuk dipindai saat berangkat/kembali.
            </div>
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
          const { reqId, kmStr, minKm } = nonTodayKmConfirm;
          setNonTodayKmConfirm(prev => ({ ...prev, isOpen: false }));
          await handleSaveStartKm(reqId, kmStr, minKm, true);
        }}
        title={nonTodayKmConfirm.title}
        message={nonTodayKmConfirm.message}
        confirmText="Ya, Lanjutkan"
        cancelText="Batal"
        variant="warning"
      />

      {/* KM Anomaly Warning Modal */}
      <ConfirmModal
        isOpen={kmAnomalyModal.isOpen}
        onClose={() => setKmAnomalyModal(prev => ({ ...prev, isOpen: false }))}
        onConfirm={async () => {
          const { reqId, kmNum, isCompleteAction } = kmAnomalyModal;
          setKmAnomalyModal(prev => ({ ...prev, isOpen: false }));
          if (isCompleteAction) {
            setActionLoading(true);
            try {
              await requestService.complete(String(reqId), kmNum, true);
              setEndKmInput("");
              setRawRequests(prev => prev.map(r => String(r.id) === String(reqId) ? { ...r, rawStatus: "completed", status: "Completed", end_km: kmNum } : r));
              setConfirmModal({ isOpen: false, type: "start", targetId: "" });
              await fetchData(true);
              setAlertModal({
                isOpen: true,
                title: "Perjalanan Selesai",
                message: "Perjalanan berhasil diselesaikan dengan konfirmasi jarak tempuh.",
                variant: "success",
              });
            } catch (err: any) {
              setAlertModal({
                isOpen: true,
                title: "Gagal Menyelesaikan Perjalanan",
                message: err.response?.data?.message || "Terjadi kesalahan saat menyelesaikan perjalanan.",
                variant: "danger",
              });
            } finally {
              setActionLoading(false);
            }
          } else {
            await executeSaveEndKm(reqId, kmNum, true);
          }
        }}
        title="Peringatan Jarak Tempuh Tidak Wajar"
        message={`Jarak tempuh perjalanan tercatat sebesar +${kmAnomalyModal.diffKm.toLocaleString('id-ID')} KM (KM Akhir: ${kmAnomalyModal.kmNum.toLocaleString('id-ID')} KM). Apakah Anda yakin angka spidometer ini sudah benar dan bukan salah ketik?`}
        confirmText="Ya, Angka Sudah Benar"
        cancelText="Periksa Kembali"
        variant="warning"
      />
    </Layout>
  );
}
