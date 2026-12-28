import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Layout, Icon } from "@/components/layout/RoleLayout";
import { requestService, mapRequestFromBackend } from "@/services/modules/requestService";
import { driverService } from "@/services/modules/driverService";
import { vehicleService } from "@/services/modules/vehicleService";
import { assignmentService } from "@/services/modules/assignmentService";
import { gaTeamApproverService } from "@/services/modules/gaTeamApproverService";
import { useAuthContext } from "@/auth/authContext";
import { RequestDetailModal } from "@/components/ui/RequestDetailModal";
import { GaTeamApproverMasterModal } from "@/components/ui/GaTeamApproverMasterModal";
import { TimeInput24 } from "@/components/ui/TimeInput24";
import {
  buildApproverApprovalLink,
  buildApproverWaUrl,
  buildDriverPortalLink,
  buildDriverWaUrl,
} from "@/utils/whatsappHelper";
import { formatRequestTimeRange } from "@/utils/formatDate";
import { apiClient } from "@/services/api/api";

const formatNumberIndonesian = (value: string | number) => {
  if (value === undefined || value === null) return "";
  const clean = String(value).replace(/\D/g, "");
  if (!clean) return "";
  return new Intl.NumberFormat("id-ID").format(Number(clean));
};

const cleanNumber = (val: string | number) => {
  if (val === undefined || val === null || val === "") return 0;
  return Number(String(val).replace(/\D/g, ""));
};

const formatToDatetimeLocal = (dateStr?: string | null): string => {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, '0');
  const YYYY = d.getFullYear();
  const MM = pad(d.getMonth() + 1);
  const DD = pad(d.getDate());
  const hh = pad(d.getHours());
  const mm = pad(d.getMinutes());
  return `${YYYY}-${MM}-${DD}T${hh}:${mm}`;
};

export type Priority = "URGENT" | "NORMAL" | "CRITICAL";

export interface Driver {
  id: string;
  name: string;
  email?: string;
  status: "AVAILABLE" | "ON TRIP" | "OFF DUTY" | "ASSIGNED";
  avatar?: string;
  simNumber?: string;
  simType?: string;
  simExpiryDate?: string;
  simStatus?: "valid" | "expiring_soon" | "expired" | "not_set";
  simExpiryDaysLeft?: number | null;
}

type TabFilter = "All" | "Normal" | "Urgent" | "Critical";

function PriBadge({ p }: { p: string }) {
  const map: Record<string, string> = {
    URGENT:   "bg-[#fff7ed] text-[#c2410c] border border-[#fed7aa]",
    CRITICAL: "bg-[#fef2f2] text-[#dc2626] border border-[#fecaca]",
    HIGH:     "bg-[#fff7ed] text-[#c2410c] border border-[#fed7aa]",
    NORMAL:   "bg-[#f1f5f9] text-[#475569] border border-[#e2e8f0]",
    LOW:      "bg-[#f0fdf4] text-[#16a34a] border border-[#dcfce7]",
  };
  const display = p.toUpperCase();
  const badgeClass = map[display] || "bg-gray-100 text-gray-700 border border-gray-200";
  return (
    <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${badgeClass}`}>{display}</span>
  );
}

function getStatusBadgeClass(status: string) {
  switch (status) {
    case "APPROVED":
      return "bg-[#dcfce7] text-[#16a34a] border border-[#bbf7d0]";
    case "ONGOING":
      return "bg-[#dbeafe] text-[#1d4ed8] border border-[#bfdbfe]";
    case "PENDING":
      return "bg-[#fef3c7] text-[#d97706] border border-[#fde68a]";
    case "COMPLETED":
      return "bg-[#dcfce7] text-[#15803d] border border-[#bbf7d0]";
    case "REJECTED":
      return "bg-[#fee2e2] text-[#991b1b] border border-[#fecaca]";
    default:
      return "bg-[#f1f5f9] text-[#64748b] border border-[#cbd5e1]";
  }
}

export default function GAHRDRequestsPage() {
  const navigate = useNavigate();
  const { user } = useAuthContext();
  const [tab, setTab] = useState<TabFilter>("All");
  const [search, setSearch] = useState("");
  const [requests, setRequests] = useState<any[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadingVehicles, setLoadingVehicles] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [detailRequest, setDetailRequest] = useState<any | null>(null);

  // Assignment Modal States
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<any | null>(null);
  const [selectedDriverId, setSelectedDriverId] = useState("");
  const [selectedVehicleId, setSelectedVehicleId] = useState("");
  const [selectedDriverId2, setSelectedDriverId2] = useState("");
  const [selectedVehicleId2, setSelectedVehicleId2] = useState("");
  const [isExternal, setIsExternal] = useState(false);
  const [thirdPartyCost, setThirdPartyCost] = useState("0");
  const [estimatedDuration, setEstimatedDuration] = useState("3");
  const [assignStartTime, setAssignStartTime] = useState("");
  const [assignEndTime, setAssignEndTime] = useState("");
  const [assignDuration, setAssignDuration] = useState("3");
  const [selectedPriority, setSelectedPriority] = useState("Normal");
  const [assignNotes, setAssignNotes] = useState("");
  const [externalFleetInfo, setExternalFleetInfo] = useState("");
  const [externalPhoto, setExternalPhoto] = useState<File | null>(null);
  const [externalTripType, setExternalTripType] = useState("round_trip");
  const [externalDepartureCost, setExternalDepartureCost] = useState("0");
  const [externalReturnCost, setExternalReturnCost] = useState("0");
  const [externalReturnFleetInfo, setExternalReturnFleetInfo] = useState("");
  const [externalReturnPhoto, setExternalReturnPhoto] = useState<File | null>(null);
  const [externalDriverName, setExternalDriverName] = useState("");
  const [externalLicensePlate, setExternalLicensePlate] = useState("");
  const [externalReturnDriverName, setExternalReturnDriverName] = useState("");
  const [externalReturnLicensePlate, setExternalReturnLicensePlate] = useState("");
  const [externalProvider, setExternalProvider] = useState("");
  
  // Second external vehicle states:
  const [externalDriverName2, setExternalDriverName2] = useState("");
  const [externalLicensePlate2, setExternalLicensePlate2] = useState("");
  const [externalFleetInfo2, setExternalFleetInfo2] = useState("");
  const [externalPhoto2, setExternalPhoto2] = useState<File | null>(null);
  const [externalDepartureCost2, setExternalDepartureCost2] = useState("0");
  const [externalReturnCost2, setExternalReturnCost2] = useState("0");
  const [externalReturnDriverName2, setExternalReturnDriverName2] = useState("");
  const [externalReturnLicensePlate2, setExternalReturnLicensePlate2] = useState("");
  const [externalReturnFleetInfo2, setExternalReturnFleetInfo2] = useState("");
  const [externalReturnPhoto2, setExternalReturnPhoto2] = useState<File | null>(null);
  const [thirdPartyCost2, setThirdPartyCost2] = useState("0");

  // Split Drop & Pickup (Antar & Jemput Terpisah) States:
  const [assignTripMode, setAssignTripMode] = useState<"standby" | "split_drop_pickup">("standby");
  const [returnDriverId, setReturnDriverId] = useState("");
  const [returnVehicleId, setReturnVehicleId] = useState("");
  const [returnDepartureTime, setReturnDepartureTime] = useState("");
  const [returnNotes, setReturnNotes] = useState("");

  // Re-assign Return Driver Quick Modal States:
  const [isReassignReturnModalOpen, setIsReassignReturnModalOpen] = useState(false);
  const [reassignTargetRequest, setReassignTargetRequest] = useState<any | null>(null);
  const [reassignDriverId, setReassignDriverId] = useState("");
  const [reassignVehicleId, setReassignVehicleId] = useState("");
  const [reassignNotes, setReassignNotes] = useState("");
  const [reassignLoading, setReassignLoading] = useState(false);
  const [reassignError, setReassignError] = useState("");

  // Multi-Request Pooling / Shared Ride States:
  const [selectedPoolReqIds, setSelectedPoolReqIds] = useState<string[]>([]);
  const [isPoolModalOpen, setIsPoolModalOpen] = useState(false);
  const [poolDriverId, setPoolDriverId] = useState("");
  const [poolVehicleId, setPoolVehicleId] = useState("");
  const [poolTripMode, setPoolTripMode] = useState<"standby" | "split_drop_pickup">("standby");
  const [poolReturnDriverId, setPoolReturnDriverId] = useState("");
  const [poolReturnVehicleId, setPoolReturnVehicleId] = useState("");
  const [poolNotes, setPoolNotes] = useState("");
  const [poolLoading, setPoolLoading] = useState(false);
  const [poolError, setPoolError] = useState("");

  const [assignError, setAssignError] = useState("");
  const [cancelConfirmRequestId, setCancelConfirmRequestId] = useState<string | null>(null);
  const [deleteConfirmRequestId, setDeleteConfirmRequestId] = useState<string | null>(null);
  const [deleteReason, setDeleteReason] = useState("");
  const [dailyAssignments, setDailyAssignments] = useState<any[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [copiedDriverReqId, setCopiedDriverReqId] = useState<string | number | null>(null);

  const isGaTeamAccount = !!(
    user?.nik?.toLowerCase() === "gateam" ||
    user?.email?.toLowerCase() === "gateam@widatra.com" ||
    user?.name?.toLowerCase().includes("gateam") ||
    user?.name?.toLowerCase().includes("ga team")
  );

  const isMelodiOrAdmin = !!(
    user?.role?.toLowerCase() === "admin" ||
    user?.name?.toLowerCase().includes("melodi") ||
    user?.email?.toLowerCase().includes("melodi")
  );

  // Approve Review Modal States (Pengecekan Alokasi Sebelum Persetujuan GA)
  const [isApproveReviewModalOpen, setIsApproveReviewModalOpen] = useState(false);
  const [approveReviewRequest, setApproveReviewRequest] = useState<any | null>(null);
  const [approvalNotes, setApprovalNotes] = useState("Disetujui oleh GA Koordinator");
  const [selectedApproverName, setSelectedApproverName] = useState("Pak Agus");
  const [customApproverName, setCustomApproverName] = useState("");
  const [gaStaffList, setGaStaffList] = useState<string[]>([
    "Pak Agus",
    "Melodi Bella Astria",
    "Tim GA Operasional",
    "Staff GA Standby"
  ]);

  const isEdit = !!(selectedRequest && (
    selectedRequest.driverName !== "Not Assigned" ||
    selectedRequest.vehicleModel !== "Not Assigned" ||
    selectedRequest.is_external
  ));

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  };

  const [isMasterModalOpen, setIsMasterModalOpen] = useState(false);

  const fetchGaApproversMaster = async () => {
    try {
      const res = await gaTeamApproverService.getAll({ active_only: true });
      if (Array.isArray(res.data) && res.data.length > 0) {
        const names = res.data.map((item: any) => 
          item.position ? `${item.name} (${item.position})` : item.name
        );
        setGaStaffList(names);
      } else {
        setGaStaffList(["Pak Agus (GA Supervisor)", "Melodi Bella Astria (GA Head)", "Tim GA Operasional", "Staff GA Standby"]);
      }
    } catch (err) {
      console.error("Gagal memuat master penyetujui GA Team:", err);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      requestService.clearCache();
      const [reqRes, driverRes, vehicleRes] = await Promise.all([
        requestService.getAll({ per_page: 1000 }),
        driverService.getAll(),
        vehicleService.getAll({ per_page: 1000 }),
      ]);

      setRequests(reqRes.data || []);

      const mappedDrivers: Driver[] = (driverRes.data || []).map((d: any) => ({
        ...d,
        id: String(d.id),
        name: d.name,
        email: d.email,
        simNumber: d.simNumber || d.sim_number || "",
        simType: d.simType || d.sim_type || "SIM A",
        simExpiryDate: d.simExpiryDate || d.sim_expiry_date || d.licenseExpiry || "",
        simStatus: d.simStatus || d.sim_status || (d.sim_expiry_date ? "valid" : "not_set"),
        simExpiryDaysLeft: d.simExpiryDaysLeft ?? d.sim_expiry_days_left ?? null,
        status: d.status === "AVAILABLE" ? "AVAILABLE" : (d.status === "ON DUTY" ? "ON TRIP" : (d.status === "ASSIGNED" ? "ASSIGNED" : "OFF DUTY")),
      } as Driver));
      setDrivers(mappedDrivers);

      setVehicles(vehicleRes.data || []);

      await fetchGaApproversMaster();
    } catch (err: any) {
      console.error(err);
      setError("Gagal memuat data dari server.");
    } finally {
      setLoading(false);
    }
  };

  const handleReject = async (requestId: string, reason: string) => {
    setActionLoading(true);
    try {
      requestService.clearCache();
      await apiClient.post(`/requests/${requestId}/reject`, {
        notes: reason,
        role: "hrd_head"
      });
      // Update local list
      setRequests(prev => prev.map(r => {
        if (String(r.id) === String(requestId)) {
          return {
            ...r,
            status: "REJECTED",
            rawStatus: "rejected",
            canReject: false,
            canApprove: false
          };
        }
        return r;
      }));
      setIsDetailModalOpen(false);
      setDetailRequest(null);
      showToast("Permintaan perjalanan berhasil ditolak!");
      requestService.clearCache();
      await fetchData();
    } catch (err: any) {
      console.error(err);
      alert(err.response?.data?.message || "Gagal menolak permintaan.");
    } finally {
      setActionLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const idParam = params.get("id") || params.get("open_request") || params.get("req_id");
    const assignParam = params.get("assign");
    if (assignParam && requests.length > 0) {
      const found = requests.find(r => String(r.id) === String(assignParam));
      if (found) {
        handleOpenAssignModal(found);
      }
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (idParam && requests.length > 0) {
      setSearch(idParam);
      const found = requests.find(r => String(r.id) === String(idParam));
      if (found) {
        setDetailRequest(found);
        setIsDetailModalOpen(true);
      }
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, [requests]);

  const handleOpenAssignModal = async (req: any) => {
    setSelectedRequest(req);
    setSelectedDriverId("");
    setSelectedVehicleId("");
    setSelectedDriverId2("");
    setSelectedVehicleId2("");
    setIsExternal(req.is_external || false);
    setThirdPartyCost(req.third_party_cost ? formatNumberIndonesian(String(Math.round(Number(req.third_party_cost)))) : "0");
    
    // Dynamically calculate estimated duration based on filled itinerary sessions (e.g. Sesi 1 + Sesi 2) or single-day active hours
    const durationHours = (() => {
      if (Array.isArray(req.itineraries) && req.itineraries.length > 0) {
        let totalSessionHours = 0;
        req.itineraries.forEach((it: any) => {
          if (it.morning_destination || it.morning_time) totalSessionHours += 2;
          if (it.afternoon_destination || it.afternoon_time) totalSessionHours += 2;
        });
        if (totalSessionHours > 0) return String(totalSessionHours);
      }

      if (req.startTime && req.rawEndTime) {
        const start = new Date(req.startTime);
        const end = new Date(req.rawEndTime);
        if (!isNaN(start.getTime()) && !isNaN(end.getTime())) {
          const diffMs = end.getTime() - start.getTime();
          const diffHours = Math.ceil(diffMs / (1000 * 60 * 60));
          return String(Math.min(diffHours > 0 ? diffHours : 3, 9));
        }
      }
      return req.estimated_duration ? String(req.estimated_duration) : "3";
    })();
    setEstimatedDuration(durationHours);
    setAssignDuration(durationHours);

    const initStart = formatToDatetimeLocal(req.startTime || req.rawStartTime || req.start_time);
    setAssignStartTime(initStart);
    if (initStart) {
      const sDate = new Date(initStart);
      if (!isNaN(sDate.getTime())) {
        sDate.setHours(sDate.getHours() + Number(durationHours || 3));
        setAssignEndTime(formatToDatetimeLocal(sDate.toISOString()));
      } else {
        setAssignEndTime(formatToDatetimeLocal(req.rawEndTime || req.end_time));
      }
    } else {
      setAssignEndTime(formatToDatetimeLocal(req.rawEndTime || req.end_time));
    }
    
    setSelectedPriority(req.rawPriority || "Normal");
    setAssignNotes("");
    setExternalFleetInfo(req.external_fleet_info || "");
    setExternalPhoto(null);
    setExternalTripType(req.external_trip_type || "round_trip");
    setExternalDepartureCost(req.external_departure_cost ? formatNumberIndonesian(String(Math.round(Number(req.external_departure_cost)))) : "0");
    setExternalReturnCost(req.external_return_cost ? formatNumberIndonesian(String(Math.round(Number(req.external_return_cost)))) : "0");
    setExternalReturnFleetInfo(req.external_return_fleet_info || "");
    setExternalReturnPhoto(null);
    setExternalDriverName(req.external_driver_name || "");
    setExternalLicensePlate(req.external_license_plate || "");
    setExternalReturnDriverName(req.external_return_driver_name || "");
    setExternalReturnLicensePlate(req.external_return_license_plate || "");

    if (Array.isArray(req.itineraries) && req.itineraries.length > 0) {
      setDailyAssignments(req.itineraries.map((it: any) => ({
        itinerary_id: it.id,
        date: it.date,
        morning_time: it.morning_time ? String(it.morning_time).substring(0, 5) : "08:00",
        afternoon_time: it.afternoon_time ? String(it.afternoon_time).substring(0, 5) : "14:00",
        driver_id: it.driver_id ? String(it.driver_id) : "",
        vehicle_id: it.vehicle_id ? String(it.vehicle_id) : "",
        is_external: !!it.is_external,
        external_driver_name: it.external_driver_name || "",
        external_license_plate: it.external_license_plate || "",
        external_fleet_info: it.external_fleet_info || "",
        third_party_cost: it.third_party_cost ? formatNumberIndonesian(String(Math.round(Number(it.third_party_cost)))) : "0",
      })));
    } else {
      setDailyAssignments([]);
    }
    setExternalProvider(req.external_provider || "");
 
    // Prefill second external vehicle states:
    setExternalDriverName2(req.external_driver_name_2 || "");
    setExternalLicensePlate2(req.external_license_plate_2 || "");
    setExternalFleetInfo2(req.external_fleet_info_2 || "");
    setExternalPhoto2(null);
    setExternalDepartureCost2(req.external_departure_cost_2 ? formatNumberIndonesian(String(Math.round(Number(req.external_departure_cost_2)))) : "0");
    setExternalReturnCost2(req.external_return_cost_2 ? formatNumberIndonesian(String(Math.round(Number(req.external_return_cost_2)))) : "0");
    setExternalReturnDriverName2(req.external_return_driver_name_2 || "");
    setExternalReturnLicensePlate2(req.external_return_license_plate_2 || "");
    setExternalReturnFleetInfo2(req.external_return_fleet_info_2 || "");
    setExternalReturnPhoto2(null);
    setThirdPartyCost2(req.third_party_cost_2 ? formatNumberIndonesian(String(Math.round(Number(req.third_party_cost_2)))) : "0");

    // Prefill split drop & pickup states:
    setAssignTripMode(req.trip_mode === "split_drop_pickup" ? "split_drop_pickup" : "standby");
    setReturnDriverId(req.return_driver_id ? String(req.return_driver_id) : (req.driver?.id ? String(req.driver.id) : ""));
    setReturnVehicleId(req.return_vehicle_id ? String(req.return_vehicle_id) : (req.vehicle?.id ? String(req.vehicle.id) : ""));
    if (req.return_departure_time) {
      const match = String(req.return_departure_time).match(/(\d{2}:\d{2})/);
      setReturnDepartureTime(match ? match[1] : "16:00");
    } else if (req.endTime) {
      setReturnDepartureTime(req.endTime);
    } else {
      setReturnDepartureTime("16:00");
    }
    setReturnNotes(req.return_notes || "");

    setAssignError("");
    setIsAssignModalOpen(true);

    // Fetch existing assignments if the request is already assigned to prefill the dropdowns
    if (req.driverName !== "Not Assigned" || req.vehicleModel !== "Not Assigned") {
      if (req.driver?.id) setSelectedDriverId(String(req.driver.id));
      if (req.vehicle?.id) setSelectedVehicleId(String(req.vehicle.id));

      try {
        const res = await apiClient.get(`/assignments?request_id=${req.id}`);
        const asgs = res.data?.data || [];
        if (asgs.length > 0) {
          // Prefill first driver and vehicle
          if (asgs[0]?.driver) setSelectedDriverId(String(asgs[0].driver.id));
          if (asgs[0]?.vehicle) setSelectedVehicleId(String(asgs[0].vehicle.id));
          
          // Prefill second driver and vehicle
          if (asgs[1]?.driver) setSelectedDriverId2(String(asgs[1].driver.id));
          if (asgs[1]?.vehicle) setSelectedVehicleId2(String(asgs[1].vehicle.id));
        }
      } catch (err) {
        console.error("Gagal memuat detail penugasan sebelumnya:", err);
      }
    }

    setLoadingVehicles(true);
    try {
      vehicleService.clearCache();
      driverService.clearCache();
      const [vRes, dRes] = await Promise.all([
        vehicleService.getAll({ per_page: 1000, exclude_busy_for_request_id: req.id }),
        driverService.getAll({ per_page: 1000 }),
      ]);
      const vList = vRes.data || [];
      setVehicles(vList);

      const mappedDrivers: Driver[] = (dRes.data || []).map((d: any) => ({
        ...d,
        id: String(d.id),
        name: d.name,
        email: d.email,
        simNumber: d.simNumber || d.sim_number || "",
        simType: d.simType || d.sim_type || "SIM A",
        simExpiryDate: d.simExpiryDate || d.sim_expiry_date || d.licenseExpiry || "",
        simStatus: d.simStatus || d.sim_status || (d.sim_expiry_date ? "valid" : "not_set"),
        simExpiryDaysLeft: d.simExpiryDaysLeft ?? d.sim_expiry_days_left ?? null,
        status: d.status === "AVAILABLE" ? "AVAILABLE" : (d.status === "ON DUTY" ? "ON TRIP" : (d.status === "ASSIGNED" ? "ASSIGNED" : "OFF DUTY")),
      } as Driver));
      setDrivers(mappedDrivers);
    } catch (err) {
      console.error("Gagal memuat kendaraan atau driver:", err);
    } finally {
      setLoadingVehicles(false);
    }
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRequest) return;

    setActionLoading(true);
    setAssignError("");
    try {
      if (selectedRequest?.itineraries && selectedRequest.itineraries.length > 0 && dailyAssignments.length > 0) {
        const payload = dailyAssignments.map(asg => ({
          itinerary_id: asg.itinerary_id,
          driver_id: asg.is_external ? null : (asg.driver_id || null),
          vehicle_id: asg.is_external ? null : (asg.vehicle_id || null),
          morning_time: asg.morning_time ? (asg.morning_time.length === 5 ? asg.morning_time + ":00" : asg.morning_time) : undefined,
          afternoon_time: asg.afternoon_time ? (asg.afternoon_time.length === 5 ? asg.afternoon_time + ":00" : asg.afternoon_time) : undefined,
          is_external: asg.is_external,
          external_driver_name: asg.is_external ? (asg.external_driver_name || null) : null,
          external_license_plate: asg.is_external ? (asg.external_license_plate || null) : null,
          external_fleet_info: asg.is_external ? (asg.external_fleet_info || null) : null,
          third_party_cost: asg.is_external ? cleanNumber(asg.third_party_cost) : 0,
        }));
        await requestService.storeDailyAssignments(selectedRequest.id, payload);
        setIsAssignModalOpen(false);
        showToast("Penugasan harian berhasil disimpan!");
        requestService.clearCache();
        await fetchData();
        return;
      }

      if (isExternal) {
        const formData = new FormData();
        formData.append("request_id", selectedRequest.id);
        formData.append("is_external", "1");
        
        let depCost = 0;
        let retCost = 0;
        let totalCost = 0;
        
        if (externalTripType === "round_trip") {
          totalCost = cleanNumber(thirdPartyCost);
          depCost = 0;
          retCost = 0;
        } else {
          depCost = cleanNumber(externalDepartureCost);
          retCost = cleanNumber(externalReturnCost);
          totalCost = depCost + retCost;
        }
        
        formData.append("third_party_cost", String(totalCost));
        formData.append("external_departure_cost", String(depCost));
        formData.append("external_return_cost", String(retCost));
        formData.append("external_trip_type", externalTripType);
        formData.append("priority", selectedPriority);
        if (assignStartTime) {
          formData.append("start_time", assignStartTime.replace("T", " ") + (assignStartTime.length === 16 ? ":00" : ""));
        }
        if (assignEndTime) {
          formData.append("end_time", assignEndTime.replace("T", " ") + (assignEndTime.length === 16 ? ":00" : ""));
        }
        formData.append("estimated_duration", String(assignDuration || estimatedDuration || "3"));
        if (assignNotes) formData.append("notes", assignNotes);
        if (externalFleetInfo) formData.append("external_fleet_info", externalFleetInfo);
        if (externalPhoto) formData.append("external_photo", externalPhoto);
        if (externalDriverName) formData.append("external_driver_name", externalDriverName);
        if (externalLicensePlate) formData.append("external_license_plate", externalLicensePlate);
        if (externalProvider) formData.append("external_provider", externalProvider);
        
        if (externalTripType === "one_way") {
          if (externalReturnFleetInfo) formData.append("external_return_fleet_info", externalReturnFleetInfo);
          if (externalReturnPhoto) formData.append("external_return_photo", externalReturnPhoto);
          if (externalReturnDriverName) formData.append("external_return_driver_name", externalReturnDriverName);
          if (externalReturnLicensePlate) formData.append("external_return_license_plate", externalReturnLicensePlate);
        }

        // Add second external vehicle fields if passenger count > 6
        if (selectedRequest.passengerCount > 6) {
          let depCost2 = 0;
          let retCost2 = 0;
          let totalCost2 = 0;
          
          if (externalTripType === "round_trip") {
            totalCost2 = cleanNumber(thirdPartyCost2);
          } else {
            depCost2 = cleanNumber(externalDepartureCost2);
            retCost2 = cleanNumber(externalReturnCost2);
            totalCost2 = depCost2 + retCost2;
          }
          
          formData.append("third_party_cost_2", String(totalCost2));
          formData.append("external_departure_cost_2", String(depCost2));
          formData.append("external_return_cost_2", String(retCost2));
          
          if (externalDriverName2) formData.append("external_driver_name_2", externalDriverName2);
          if (externalLicensePlate2) formData.append("external_license_plate_2", externalLicensePlate2);
          if (externalFleetInfo2) formData.append("external_fleet_info_2", externalFleetInfo2);
          if (externalPhoto2) formData.append("external_photo_2", externalPhoto2);
          
          if (externalTripType === "one_way") {
            if (externalReturnDriverName2) formData.append("external_return_driver_name_2", externalReturnDriverName2);
            if (externalReturnLicensePlate2) formData.append("external_return_license_plate_2", externalReturnLicensePlate2);
            if (externalReturnFleetInfo2) formData.append("external_return_fleet_info_2", externalReturnFleetInfo2);
            if (externalReturnPhoto2) formData.append("external_return_photo_2", externalReturnPhoto2);
          }
        }

        await assignmentService.create(formData);
      } else {
        if (!selectedDriverId || !selectedVehicleId) {
          setAssignError("WAJIB memilih Driver 1 dan Mobil 1.");
          setActionLoading(false);
          return;
        }

        const payload: any = {
          request_id: selectedRequest.id,
          is_external: false,
          start_time: assignStartTime ? assignStartTime.replace("T", " ") + (assignStartTime.length === 16 ? ":00" : "") : undefined,
          end_time: assignEndTime ? assignEndTime.replace("T", " ") + (assignEndTime.length === 16 ? ":00" : "") : undefined,
          estimated_duration: Number(assignDuration || estimatedDuration || "3"),
          priority: selectedPriority,
          notes: assignNotes || undefined,
          driver_id: selectedDriverId,
          vehicle_id: selectedVehicleId,
          trip_mode: assignTripMode,
        };

        if (assignTripMode === 'split_drop_pickup') {
          payload.return_driver_id = returnDriverId ? Number(returnDriverId) : Number(selectedDriverId);
          payload.return_vehicle_id = returnVehicleId ? Number(returnVehicleId) : Number(selectedVehicleId);
          if (returnDepartureTime) {
            const baseDate = (assignEndTime || assignStartTime || selectedRequest.start_time || new Date().toISOString()).substring(0, 10);
            payload.return_departure_time = `${baseDate} ${returnDepartureTime}:00`;
          }
          payload.return_notes = returnNotes || undefined;
        }

        if (selectedDriverId2 && selectedVehicleId2) {
          if (selectedDriverId === selectedDriverId2) {
            setAssignError("Driver 1 dan Driver 2 tidak boleh orang yang sama.");
            setActionLoading(false);
            return;
          }
          if (selectedVehicleId === selectedVehicleId2) {
            setAssignError("Kendaraan 1 dan Kendaraan 2 tidak boleh unit mobil yang sama.");
            setActionLoading(false);
            return;
          }
          payload.driver_ids = [selectedDriverId, selectedDriverId2];
          payload.vehicle_ids = [selectedVehicleId, selectedVehicleId2];
        }

        const assignRes = await assignmentService.create(payload);
        const isEditAction = selectedRequest?.driverName !== "Not Assigned" || selectedRequest?.vehicleModel !== "Not Assigned" || selectedRequest?.is_external;
        setIsAssignModalOpen(false);
        const hasNotice = assignRes?.message && (assignRes.message.includes("dialihkan") || assignRes.message.includes("Catatan Antrean"));
        showToast(hasNotice ? assignRes.message! : (isEditAction ? "Perubahan penugasan berhasil disimpan!" : "Driver & Kendaraan berhasil ditugaskan!"));
        await fetchData();
        return;
      }

      const isEditAction = selectedRequest?.driverName !== "Not Assigned" || selectedRequest?.vehicleModel !== "Not Assigned" || selectedRequest?.is_external;
      setIsAssignModalOpen(false);
      showToast(isEditAction ? "Perubahan penugasan berhasil disimpan!" : "Driver & Kendaraan berhasil ditugaskan!");
      await fetchData();
    } catch (err: any) {
      console.error("Assign error full object:", err);
      console.error("Assign error response data:", err.response?.data);
      let serverMsg = "";
      const validationErrors = err.response?.data?.errors;
      if (validationErrors && typeof validationErrors === "object") {
        const firstKey = Object.keys(validationErrors)[0];
        if (firstKey && Array.isArray(validationErrors[firstKey]) && validationErrors[firstKey][0]) {
          serverMsg = validationErrors[firstKey][0];
        }
      }
      if (!serverMsg) {
        serverMsg = err.response?.data?.message || err.response?.data?.error || (typeof err.response?.data === 'string' ? err.response?.data : null) || err.message;
      }
      setAssignError(serverMsg ? `Error Server: ${serverMsg}` : "Gagal menugaskan driver.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenReassignReturnModal = (req: any) => {
    setReassignTargetRequest(req);
    setReassignDriverId(req.return_driver_id ? String(req.return_driver_id) : (req.driver?.id ? String(req.driver.id) : ""));
    setReassignVehicleId(req.return_vehicle_id ? String(req.return_vehicle_id) : (req.vehicle?.id ? String(req.vehicle.id) : ""));
    setReassignNotes(req.return_notes || "");
    setReassignError("");
    setIsReassignReturnModalOpen(true);
  };

  const handleReassignReturnSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reassignTargetRequest || !reassignDriverId) {
      setReassignError("Pilih supir untuk sesi penjemputan.");
      return;
    }

    setReassignLoading(true);
    setReassignError("");
    try {
      await requestService.reassignReturnDriver(reassignTargetRequest.id, {
        return_driver_id: Number(reassignDriverId),
        return_vehicle_id: reassignVehicleId ? Number(reassignVehicleId) : undefined,
        notes: reassignNotes || undefined,
      });

      setIsReassignReturnModalOpen(false);
      showToast("Supir & armada penjemputan berhasil diperbarui!");
      await fetchData();
    } catch (err: any) {
      console.error("Reassign return error:", err);
      setReassignError(err.response?.data?.message || "Gagal mengubah supir penjemputan.");
    } finally {
      setReassignLoading(false);
    }
  };

  const selectedPoolRequests = useMemo(() => {
    return requests.filter(r => selectedPoolReqIds.includes(String(r.id)));
  }, [requests, selectedPoolReqIds]);

  const handlePoolSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedPoolReqIds.length < 2) {
      setPoolError("Minimal 2 permohonan harus dipilih untuk membuat perjalanan gabungan.");
      return;
    }
    if (!poolDriverId || !poolVehicleId) {
      setPoolError("Silakan pilih driver dan kendaraan rombongan.");
      return;
    }

    setPoolLoading(true);
    setPoolError("");

    try {
      await assignmentService.createPool({
        request_ids: selectedPoolReqIds,
        driver_id: Number(poolDriverId),
        vehicle_id: Number(poolVehicleId),
        trip_mode: poolTripMode,
        return_driver_id: poolReturnDriverId ? Number(poolReturnDriverId) : undefined,
        return_vehicle_id: poolReturnVehicleId ? Number(poolReturnVehicleId) : undefined,
        notes: poolNotes || "Perjalanan Gabungan (Shared Ride)",
      });

      setIsPoolModalOpen(false);
      setSelectedPoolReqIds([]);
      showToast("Perjalanan gabungan berhasil dialokasikan! Seluruh tiket kini tergabung dengan 1 Master QR.");
      await fetchData();
    } catch (err: any) {
      console.error("Pool assignment error:", err);
      setPoolError(err?.response?.data?.message || err?.message || "Gagal mengalokasikan perjalanan gabungan.");
    } finally {
      setPoolLoading(false);
    }
  };

  const handleCancelAssignment = async (requestId: string) => {
    setActionLoading(true);
    try {
      requestService.clearCache();
      const res = await assignmentService.getAll({ per_page: 1000, request_id: requestId });
      const asgs = res.data || [];
      const assignment = asgs.find(
        (a: any) => String(a.request?.id || a.request_id) === String(requestId) && !['completed', 'cancelled', 'rejected'].includes(a.status)
      ) || asgs.find((a: any) => String(a.request?.id || a.request_id) === String(requestId));
      if (assignment) {
        await assignmentService.cancel(assignment.id);
        showToast("Penugasan driver berhasil dibatalkan!");
        requestService.clearCache();
        await fetchData();
      } else {
        alert("Data penugasan tidak ditemukan pada server.");
      }
    } catch (err: any) {
      console.error(err);
      alert(err.response?.data?.message || "Gagal membatalkan penugasan.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenApproveModal = (req: any) => {
    setApproveReviewRequest(req);
    setApprovalNotes(isGaTeamAccount ? "Disetujui oleh GA Team" : "Disetujui oleh GA Koordinator");
    setSelectedApproverName("Pak Agus");
    setCustomApproverName("");
    setIsApproveReviewModalOpen(true);
  };

  const handleConfirmApprove = async () => {
    if (!approveReviewRequest) return;
    const targetId = String(approveReviewRequest.id);
    setActionLoading(true);

    const finalApprovedName = isGaTeamAccount
      ? (selectedApproverName === "Lainnya (Ketik Manual)"
          ? (customApproverName.trim() || "Pak Agus")
          : (selectedApproverName.includes(" (") ? selectedApproverName.split(" (")[0] : selectedApproverName))
      : "Melodi Bella Astria";

    const finalApprovalNotes = isGaTeamAccount
      ? (approvalNotes || `Disetujui oleh GA Team oleh ${finalApprovedName}`)
      : (approvalNotes || "Disetujui oleh GA Koordinator");

    const displayApprovalText = isGaTeamAccount
      ? `Disetujui oleh GA Team oleh ${finalApprovedName}`
      : `Disetujui oleh GA Coordinator (${finalApprovedName})`;

    try {
      requestService.clearCache();
      const res = await apiClient.post(`/requests/${targetId}/approve`, {
        role: "hrd_head",
        notes: finalApprovalNotes,
        approved_by_name: finalApprovedName,
      });

      if (res.data?.status === "success") {
        showToast("Alokasi armada disetujui & jadwal resmi berhasil diterbitkan!");
        setIsApproveReviewModalOpen(false);
        setApproveReviewRequest(null);

        const backendData = res.data?.data;
        const mappedApproved = backendData ? mapRequestFromBackend(backendData) : null;

        // Immediate reactive local state update (0ms transition to approved card)
        setRequests((prev) =>
          prev.map((r) => {
            if (String(r.id) === targetId) {
              if (mappedApproved) {
                return {
                  ...mappedApproved,
                  ga_approval_source: isGaTeamAccount ? "ga_team" : "primary",
                  ga_approved_by_name: finalApprovedName,
                  ga_approval_display_text: displayApprovalText,
                  driverName: mappedApproved.driverName !== "Not Assigned" ? mappedApproved.driverName : r.driverName,
                  vehicleModel: mappedApproved.vehicleModel !== "Not Assigned" ? mappedApproved.vehicleModel : r.vehicleModel,
                };
              }
              return {
                ...r,
                rawStatus: "driver_assigned",
                status: "APPROVED",
                ga_approval_source: isGaTeamAccount ? "ga_team" : "primary",
                ga_approved_by_name: finalApprovedName,
                ga_approval_display_text: displayApprovalText,
                qr_code_token: backendData?.qr_code_token || backendData?.ticket_number || r.qr_code_token || `REQ-${r.id}`,
                canApprove: false,
                canReject: false,
              };
            }
            return r;
          })
        );

        // Immediate reactive update on detailRequest if open
        setDetailRequest((prev: any) => {
          if (prev && String(prev.id) === targetId) {
            if (mappedApproved) {
              return {
                ...mappedApproved,
                ga_approval_source: isGaTeamAccount ? "ga_team" : "primary",
                ga_approved_by_name: finalApprovedName,
                ga_approval_display_text: displayApprovalText,
              };
            }
            return {
              ...prev,
              rawStatus: "driver_assigned",
              status: "APPROVED",
              ga_approval_source: isGaTeamAccount ? "ga_team" : "primary",
              ga_approved_by_name: finalApprovedName,
              ga_approval_display_text: displayApprovalText,
              qr_code_token: backendData?.qr_code_token || backendData?.ticket_number || prev.qr_code_token || `REQ-${prev.id}`,
              canApprove: false,
              canReject: false,
            };
          }
          return prev;
        });

        // Trigger notification refresh
        window.dispatchEvent(new CustomEvent("ovms-notif-read"));

        requestService.clearCache();
        await fetchData();
      } else {
        alert(res.data?.message || "Gagal menyetujui alokasi.");
      }
    } catch (err: any) {
      console.error(err);
      alert(err.response?.data?.message || "Gagal menyetujui alokasi.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteRequest = async (requestId: string, reason: string) => {
    setActionLoading(true);
    try {
      requestService.clearCache();
      await requestService.delete(requestId, reason);
      showToast("Permintaan kendaraan berhasil dibatalkan!");
      setRequests((prev) => prev.filter((r) => String(r.id) !== String(requestId)));
      requestService.clearCache();
      await fetchData();
    } catch (err: any) {
      console.error(err);
      alert(err.response?.data?.message || err.response?.data?.errors?.rejected_reason?.[0] || "Gagal membatalkan permintaan.");
    } finally {
      setActionLoading(false);
    }
  };

  const readyDrivers = drivers.filter((d) => d.status === "AVAILABLE");

  // Check if a driver has a schedule conflict with target request
  const isDriverConflictForRequest = (driverId: string, targetReq: any) => {
    if (!targetReq || !driverId) return false;
    const targetStart = new Date(targetReq.startTime || targetReq.start_time).getTime();
    const targetEnd = new Date(targetReq.rawEndTime || targetReq.end_time || (targetStart + 3 * 3600000)).getTime();
    if (isNaN(targetStart)) return false;

    return requests.some((r) => {
      if (String(r.id) === String(targetReq.id)) return false;
      if (["completed", "rejected", "cancelled"].includes(r.rawStatus)) return false;

      const isAssigned =
        String(r.driverId || r.driver_id || r.driver?.id || "") === String(driverId) ||
        (Array.isArray(r.assignments) && r.assignments.some((a: any) => String(a.driver_id || a.driver?.id) === String(driverId))) ||
        (Array.isArray(r.itineraries) && r.itineraries.some((it: any) => String(it.driver_id || it.driver?.id) === String(driverId)));

      if (!isAssigned) return false;

      const rStart = new Date(r.startTime || r.start_time).getTime();
      const rEnd = new Date(r.rawEndTime || r.end_time || (rStart + 3 * 3600000)).getTime();
      if (isNaN(rStart)) return false;

      return rStart < targetEnd && rEnd > targetStart;
    });
  };

  // Check if a vehicle has a schedule conflict with target request
  const isVehicleConflictForRequest = (vehicleId: string, targetReq: any) => {
    if (!targetReq || !vehicleId) return false;
    const targetStart = new Date(targetReq.startTime || targetReq.start_time).getTime();
    const targetEnd = new Date(targetReq.rawEndTime || targetReq.end_time || (targetStart + 3 * 3600000)).getTime();
    if (isNaN(targetStart)) return false;

    return requests.some((r) => {
      if (String(r.id) === String(targetReq.id)) return false;
      if (["completed", "rejected", "cancelled"].includes(r.rawStatus)) return false;

      const isAssigned =
        String(r.vehicleId || r.vehicle_id || r.vehicle?.id || "") === String(vehicleId) ||
        (Array.isArray(r.assignments) && r.assignments.some((a: any) => String(a.vehicle_id || a.vehicle?.id) === String(vehicleId))) ||
        (Array.isArray(r.itineraries) && r.itineraries.some((it: any) => String(it.vehicle_id || it.vehicle?.id) === String(vehicleId)));

      if (!isAssigned) return false;

      const rStart = new Date(r.startTime || r.start_time).getTime();
      const rEnd = new Date(r.rawEndTime || r.end_time || (rStart + 3 * 3600000)).getTime();
      if (isNaN(rStart)) return false;

      return rStart < targetEnd && rEnd > targetStart;
    });
  };

  const getDriverSimValidation = (driver: Driver, targetDateStr?: string | null) => {
    if (driver.simStatus === "expired") {
      return {
        isDisabled: true,
        badgeText: `⛔ (SIM Kedaluwarsa: ${driver.simExpiryDate || "-"})`,
      };
    }

    if (targetDateStr && driver.simExpiryDate && driver.simExpiryDate !== "-") {
      const targetDateOnly = targetDateStr.substring(0, 10);
      const expiryDateOnly = driver.simExpiryDate.substring(0, 10);

      if (targetDateOnly > expiryDateOnly) {
        return {
          isDisabled: true,
          badgeText: `⛔ (SIM Berakhir ${driver.simExpiryDate} sebelum jadwal trip)`,
        };
      }
    }

    if (driver.simStatus === "expiring_soon") {
      return {
        isDisabled: false,
        badgeText: `⚠️ (SIM H-30: Berakhir ${driver.simExpiryDate})`,
      };
    }

    return {
      isDisabled: false,
      badgeText: "",
    };
  };

  const getAvailableDriversForRequest = (req: any) => {
    return drivers.filter((d) => {
      // If currently selected or already assigned to this request, always allow
      if (String(d.id) === String(selectedDriverId) || String(d.id) === String(selectedDriverId2)) return true;
      if (req && (String(d.id) === String(req.driverId) || String(d.id) === String(req.driver_id))) return true;

      // Exclude if driver is completely off duty / deactivated
      if (d.status === "OFF DUTY") return false;

      // Check schedule conflict with target request
      if (req && isDriverConflictForRequest(d.id, req)) {
        return false;
      }

      return true;
    });
  };

  const availableDrivers = getAvailableDriversForRequest(selectedRequest);

  const getAvailableVehiclesForRequest = (req: any) => {
    if (!Array.isArray(vehicles)) return [];
    return vehicles.filter((v) => {
      // If currently selected or already assigned to this request, always allow
      if (String(v.id) === String(selectedVehicleId) || String(v.id) === String(selectedVehicleId2)) return true;
      if (req && (String(v.id) === String(req.vehicleId) || String(v.id) === String(req.vehicle_id))) return true;

      const s = String(v.status || 'Available').toUpperCase();
      // Exclude if vehicle is in maintenance or retired
      if (s === "MAINTENANCE" || s === "RETIRED") return false;

      // Check schedule conflict with target request
      if (req && isVehicleConflictForRequest(v.id, req)) {
        return false;
      }

      return true;
    });
  };

  const availableVehicles = getAvailableVehiclesForRequest(selectedRequest);

  // Filter requests
  const filtered = useMemo(() => requests.filter((r) => {
    if (r.rawStatus === "completed" || r.rawStatus === "rejected" || r.rawStatus === "cancelled") {
      return false;
    }
    const priorityUpper = (r.priority || "NORMAL").toUpperCase();
    const matchTab =
      tab === "All" ||
      (tab === "Normal"   && priorityUpper === "NORMAL") ||
      (tab === "Urgent"   && (priorityUpper === "URGENT" || priorityUpper === "HIGH")) ||
      (tab === "Critical" && (priorityUpper === "CRITICAL" || priorityUpper === "URGENT"));

    const q = search.toLowerCase();
    const matchQ =
      (r.employee || "").toLowerCase().includes(q) ||
      (r.destination || "").toLowerCase().includes(q) ||
      (r.id || "").toLowerCase().includes(q) ||
      (r.purpose || "").toLowerCase().includes(q);

    return matchTab && matchQ;
  }), [requests, tab, search]);

  // Calculate statistics
  // Pending assignment: requests in APPROVED state (driver not assigned yet)
  const pendingAssignCount = useMemo(() => requests.filter(
    (r) => {
      const isUrgent = (r.priority || "").toUpperCase() === "URGENT" || (r.priority || "").toUpperCase() === "CRITICAL";
      return (
        r.rawStatus === "approved_department" ||
        r.rawStatus === "assigned_by_ga" ||
        (isUrgent && r.rawStatus === "submitted") ||
        (r.rawStatus === "driver_assigned" && r.driverName === "Not Assigned")
      );
    }
  ).length, [requests]);

  const activeTripCount = useMemo(() => requests.filter((r) => r.rawStatus === "on_going").length, [requests]);

  const criticalCount = useMemo(() => requests.filter(
    (r) => (r.priority || "").toUpperCase() === "CRITICAL" || (r.priority || "").toUpperCase() === "URGENT"
  ).length, [requests]);

  const urgentCount = useMemo(() => requests.filter(
    (r) => (r.priority || "").toUpperCase() === "URGENT" || (r.priority || "").toUpperCase() === "HIGH"
  ).length, [requests]);

  const isApprover = user?.role === "approver";
  const isCoordinator = !!(user?.is_driver_coordinator || user?.roles?.includes('driver coordinator') || user?.roles?.includes('driver_coordinator') || user?.roles?.includes('coordinator'));
  const isGAOrAdmin = user?.role === 'gahrd' || user?.role === 'admin' || user?.roles?.includes('ga') || user?.roles?.includes('admin');

  const tabList: { key: TabFilter; label: string }[] = [
    { key: "All", label: "Semua" },
    { key: "Normal", label: "Normal" },
    { key: "Urgent", label: "Mendesak" },
    { key: "Critical", label: "Kritis" },
  ];

  return (
    <Layout
      activeNav={isCoordinator ? "Alokasi Armada" : (isApprover ? "Penugasan Driver" : "Permohonan")}
      topbarTitle={isCoordinator ? "Alokasi Armada & Driver" : (isApprover ? "Penugasan Driver" : "Penugasan Driver GA / HRD")}
      userName={user?.name || (isCoordinator ? "Koordinator Driver" : "Pengguna GAHRD")}
      userRole={isCoordinator ? "Koordinator Driver" : (isApprover ? "Manager Approver" : "GA/HRD")}
      searchPlaceholder="Cari permohonan..."
      searchValue={search}
      onSearchChange={setSearch}
    >
      <div className="flex-1 overflow-y-auto bg-[#f8f9ff] p-4 sm:p-8">

        <div data-guide="gahrd-requests" className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <div className="text-[18px] font-bold text-[#0f172a] mb-1">Pusat Penugasan Driver</div>
            <div className="text-[13px] text-[#64748b] max-w-2xl">
              Tugaskan driver yang tersedia ke permohonan perjalanan operasional yang sudah disetujui, dan kelola koordinasi transportasi di seluruh organisasi.
            </div>
          </div>
          {!isApprover && !isCoordinator && (
            <div className="flex items-center gap-2">
              {isMelodiOrAdmin && (
                <button
                  onClick={() => setIsMasterModalOpen(true)}
                  className="flex items-center gap-2 h-10 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[13px] font-bold shadow-sm transition-all active:scale-95 cursor-pointer whitespace-nowrap"
                >
                  <Icon name="badge" className="text-[17px]" /> Kelola Master Penyetujui
                </button>
              )}
              <button
                onClick={() => navigate("/gahrd/requests/urgent")}
                className="flex items-center gap-2 h-10 px-5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-[13px] font-bold shadow-sm transition-all active:scale-95 cursor-pointer whitespace-nowrap"
              >
                <Icon name="add_alert" className="text-[17px]" /> Permohonan Mendesak
              </button>
            </div>
          )}
        </div>

        {/* Stat cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          {/* Pending */}
          <div className="bg-white border border-[#e2e8f0] rounded-2xl p-5 flex items-center gap-4 shadow-sm">
            <div className="w-11 h-11 rounded-xl bg-[#eff6ff] flex items-center justify-center flex-shrink-0">
              <Icon name="pending_actions" className="text-[22px] text-[#3b82f6]" />
            </div>
            <div>
              <div className="text-[12px] text-[#64748b] font-medium">Menunggu Driver</div>
              <div className="text-[22px] font-bold text-[#0f172a]">{pendingAssignCount}</div>
            </div>
          </div>
          {/* Available drivers */}
          <div className="bg-white border border-[#e2e8f0] rounded-2xl p-5 flex items-center gap-4 shadow-sm">
            <div className="w-11 h-11 rounded-xl bg-[#f0fdf4] flex items-center justify-center flex-shrink-0">
              <Icon name="commute" className="text-[22px] text-[#16a34a]" />
            </div>
            <div>
              <div className="text-[12px] text-[#64748b] font-medium">Driver Tersedia</div>
              <div className="text-[22px] font-bold text-[#0f172a]">{readyDrivers.length}</div>
            </div>
          </div>
          {/* Active trips */}
          <div className="bg-white border border-[#e2e8f0] rounded-2xl p-5 flex items-center gap-4 shadow-sm">
            <div className="w-11 h-11 rounded-xl bg-[#1e3a8a] flex items-center justify-center flex-shrink-0">
              <Icon name="route" className="text-[22px] text-white" />
            </div>
            <div>
              <div className="text-[12px] text-[#64748b] font-medium">Perjalanan Aktif</div>
              <div className="text-[22px] font-bold text-[#0f172a]">{activeTripCount}</div>
            </div>
          </div>
          {/* Critical */}
          <div className="bg-[#fef2f2] border border-[#fecaca] rounded-2xl p-5 flex items-center gap-4 shadow-sm">
            <div className="w-11 h-11 rounded-xl bg-[#fecaca] flex items-center justify-center flex-shrink-0">
              <Icon name="error" className="text-[22px] text-[#dc2626]" />
            </div>
            <div>
              <div className="text-[12px] text-[#dc2626] font-semibold">Tingkat Kritis</div>
              <div className="text-[22px] font-bold text-[#dc2626]">{criticalCount}</div>
            </div>
          </div>
        </div>

        {/* Content grid */}
        <div className="w-full space-y-5">
          {/* Tab filter */}
          <div className="overflow-x-auto max-w-full mb-5">
            <div className="flex gap-1 bg-white border border-[#e2e8f0] rounded-xl p-1 w-fit shadow-sm">
              {tabList.map((t) => (
                <button
                  key={t.key}
                  onClick={() => setTab(t.key)}
                  className={`px-5 h-9 rounded-lg text-[13px] font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                    tab === t.key ? "bg-[#1e3a8a] text-white shadow-sm" : "text-[#64748b] hover:text-[#334155]"
                  }`}
                >
                  {t.label}
                  {t.key === "Urgent" && urgentCount > 0 && (
                    <span className={`w-2 h-2 rounded-full ${tab === "Urgent" ? "bg-white" : "bg-[#f97316]"}`} />
                  )}
                  {t.key === "Critical" && criticalCount > 0 && (
                    <span className={`w-2 h-2 rounded-full ${tab === "Critical" ? "bg-white" : "bg-[#dc2626]"}`} />
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Request list */}
          {loading ? (
            <div className="bg-white border border-[#e2e8f0] rounded-2xl py-20 flex flex-col items-center justify-center">
              <div className="w-8 h-8 border-4 border-t-blue-600 border-blue-200 rounded-full animate-spin mb-3" />
              <p className="text-[13px] text-[#64748b] font-medium">Memuat data permintaan...</p>
            </div>
          ) : error ? (
            <div className="bg-white border border-[#e2e8f0] rounded-2xl p-6 flex items-center gap-3 text-red-600 text-[13.5px] font-semibold">
              <Icon name="error" className="text-[20px]" />
              {error}
            </div>
          ) : filtered.length === 0 ? (
            <div className="bg-white border border-[#e2e8f0] rounded-2xl py-20 flex flex-col items-center justify-center text-center p-6">
              <div className="w-14 h-14 bg-slate-100 rounded-full flex items-center justify-center mb-3">
                <Icon name="inbox" className="text-3xl text-slate-400" />
              </div>
              <h3 className="text-base font-bold text-slate-700 mb-1">Belum Ada Permintaan</h3>
              <p className="text-xs text-slate-400 max-w-sm">
                Tidak ada data permintaan kendaraan yang sesuai dengan filter atau pencarian Anda.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Sticky Pooling Action Bar */}
              {selectedPoolReqIds.length >= 2 && (
                <div className="bg-indigo-900 text-white px-5 py-3.5 rounded-2xl shadow-lg border border-indigo-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sticky top-4 z-30 transition-all">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-indigo-700/80 border border-indigo-500 flex items-center justify-center font-bold text-sm text-indigo-100">
                      {selectedPoolReqIds.length}
                    </div>
                    <div>
                      <div className="text-[13px] font-bold tracking-wide flex items-center gap-2">
                        Perjalanan Gabungan (Shared Ride)
                        <span className="bg-indigo-700 text-indigo-200 text-[10px] font-semibold px-2 py-0.5 rounded-full">
                          {selectedPoolReqIds.length} Tiket Terpilih
                        </span>
                      </div>
                      <div className="text-[11px] text-indigo-200">
                        Gabungkan permohonan ke dalam 1 mobil dan 1 supir dengan 1 Master QR untuk satpam gerbang.
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 self-end sm:self-auto">
                    <button
                      type="button"
                      onClick={() => setSelectedPoolReqIds([])}
                      className="px-3.5 py-1.5 rounded-xl border border-indigo-500/50 hover:bg-indigo-800 text-[11.5px] font-semibold text-indigo-200 hover:text-white transition-colors cursor-pointer"
                    >
                      Reset Pilihan
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPoolDriverId("");
                        setPoolVehicleId("");
                        setPoolTripMode("standby");
                        setPoolReturnDriverId("");
                        setPoolReturnVehicleId("");
                        setPoolNotes("");
                        setPoolError("");
                        setIsPoolModalOpen(true);
                      }}
                      className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-[12px] font-bold shadow-md hover:shadow-lg transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                      <Icon name="groups" className="text-[16px]" />
                      Gabungkan Jadwal (Shared Ride)
                    </button>
                  </div>
                </div>
              )}

              {filtered.map((req) => {
                const isUrgentReq = (req.priority || "").toUpperCase() === "URGENT" || (req.priority || "").toUpperCase() === "CRITICAL";

                const isPendingDeptHead = req.rawStatus === "submitted" && !isUrgentReq;
                const isApprovedDept = req.rawStatus === "approved_department";
                const isAllocatedByCoordinator = req.rawStatus === "assigned_by_ga";

                const showAssign =
                  isApprovedDept ||
                  (isUrgentReq && req.rawStatus === "submitted") ||
                  (req.rawStatus === "driver_assigned" && req.driverName === "Not Assigned");

                const isMultiDayOngoing = Boolean(
                  Array.isArray(req.itineraries) &&
                  req.itineraries.length > 0 &&
                  req.rawStatus === "on_going" &&
                  req.itineraries.some((it: any) => it.status !== "completed" && it.morning_status !== "completed")
                );

                const showApproveAllocation = isGAOrAdmin && isAllocatedByCoordinator;

                const showEdit =
                  (isAllocatedByCoordinator && (isCoordinator || isGAOrAdmin)) ||
                  (req.rawStatus === "waiting_driver" && !req.all_drivers_approved) ||
                  (req.is_external && ["assigned_by_ga", "on_going", "completed"].includes(req.rawStatus)) ||
                  (isGAOrAdmin && req.rawStatus === "driver_assigned") ||
                  ((isCoordinator || isGAOrAdmin) && isMultiDayOngoing);

                const showCancel = req.rawStatus === "waiting_driver" || isAllocatedByCoordinator;
                const canCancelRequest = ["submitted", "approved_department", "waiting_driver", "driver_assigned", "assigned_by_ga"].includes(req.rawStatus);

                return (
                  <div
                    key={req.id}
                    onClick={() => {
                      setDetailRequest(req);
                      setIsDetailModalOpen(true);
                    }}
                    className={`bg-white border rounded-2xl overflow-hidden hover:border-[#1e3a8a] hover:shadow-md transition-all cursor-pointer ${
                      selectedPoolReqIds.includes(String(req.id)) ? "border-indigo-500 ring-2 ring-indigo-200" : "border-[#e2e8f0]"
                    }`}
                  >
                    {/* Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 pt-5 pb-4 border-b border-[#f8fafc] bg-[#fafbfc]">
                      <div className="flex items-center gap-3">
                        {["submitted", "approved_department", "approved_hrd", "approved_hrd_ga", "waiting_driver", "assigned_by_ga", "driver_assigned"].includes(req.rawStatus) && !req.is_external && (
                          <div 
                            className="flex items-center justify-center p-1 cursor-pointer"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedPoolReqIds(prev => 
                                prev.includes(String(req.id)) 
                                  ? prev.filter(id => id !== String(req.id))
                                  : [...prev, String(req.id)]
                              );
                            }}
                            title="Centang untuk gabungkan rombongan (Shared Ride)"
                          >
                            <input
                              type="checkbox"
                              checked={selectedPoolReqIds.includes(String(req.id))}
                              onChange={() => {}}
                              className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                            />
                          </div>
                        )}
                        <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-[#1e3a8a] font-bold text-[14px]">
                          {req.employee ? req.employee.charAt(0).toUpperCase() : "E"}
                        </div>
                        <div>
                          <div className="text-[13.5px] font-bold text-[#0f172a] tracking-wide">{req.employee}</div>
                          <div className="text-[10px] text-[#94a3b8] font-bold uppercase tracking-wider">
                            REQUEST #{req.id} • {req.department}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {(req.is_pooled || req.pool_group_id) && (
                          <span className="px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center gap-1">
                            <Icon name="groups" className="text-[12px]" />
                            Perjalanan Gabungan
                          </span>
                        )}
                        <PriBadge p={req.priority} />
                        <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${getStatusBadgeClass(req.status)}`}>
                          {req.status}
                        </span>
                      </div>
                    </div>

                    {/* Body */}
                    <div className="px-6 py-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <div className="text-[10px] font-bold text-[#94a3b8] uppercase tracking-wider mb-1">Tujuan Perjalanan</div>
                        <div className="flex items-center gap-1 text-[13.5px] font-semibold text-[#0f172a]">
                          <Icon name="location_on" className="text-[16px] text-blue-500" />
                          {req.destination}
                        </div>
                      </div>

                      <div>
                        <div className="text-[10px] font-bold text-[#94a3b8] uppercase tracking-wider mb-1">Jadwal Keberangkatan</div>
                        <div className="text-[13px] font-semibold text-[#334155]">{req.date || "-"}</div>
                        <div className="text-[11px] text-[#64748b] font-semibold">{formatRequestTimeRange(req)}</div>
                      </div>

                      <div>
                        <div className="text-[10px] font-bold text-[#94a3b8] uppercase tracking-wider mb-1">Keperluan & Penumpang</div>
                        <div className="text-[12.5px] text-[#475569] italic">"{req.purpose}"</div>
                        <div className="text-[11px] font-medium text-[#64748b] mt-1">
                          {req.passengerCount} Penumpang
                        </div>
                      </div>
                    </div>

                    {/* Info on Assigned Driver/Vehicle & Ticket QR */}
                    {(req.driverName !== "Not Assigned" || req.vehicleModel !== "Not Assigned" || req.qr_code_token) && (
                      <div className="px-6 py-2.5 bg-[#f8fafc] border-t border-[#f1f5f9] flex flex-wrap items-center justify-between gap-4 text-[12px]">
                        <div className="flex items-center gap-6">
                          {req.driverName !== "Not Assigned" && (
                            <span className="text-[#475569]">
                              <strong>Driver:</strong> {req.driverName}
                            </span>
                          )}
                          {req.vehicleModel !== "Not Assigned" && (
                            <span className="text-[#475569]">
                              <strong>Kendaraan:</strong> {req.vehicleModel}
                            </span>
                          )}
                        </div>
                        {req.qr_code_token && (
                          ["driver_assigned", "on_going"].includes(req.rawStatus) ||
                          (req.is_external && req.rawStatus === "assigned_by_ga")
                        ) && (
                          <div className="flex items-center gap-2 bg-white px-2.5 py-1 rounded-lg border border-slate-200 shadow-3xs">
                            <img
                              src={`https://api.qrserver.com/v1/create-qr-code/?size=40x40&data=${encodeURIComponent(`${window.location.origin}/security/dashboard?token=${req.qr_code_token}`)}`}
                              alt="Ticket QR Code"
                              className="w-6 h-6 object-contain"
                            />
                            <span className="text-[10px] font-mono font-bold text-slate-500">
                              {req.qr_code_token}
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Actions */}
                    <div className="px-6 pb-5 pt-3 border-t border-[#f8fafc] flex flex-wrap items-center justify-end gap-2">
                      {isPendingDeptHead && (
                        <>
                          <span className="px-3 py-1.5 bg-amber-50 text-amber-700 border border-amber-200 text-[11.5px] font-bold rounded-xl flex items-center gap-1.5">
                            <Icon name="hourglass_empty" className="text-[15px]" />
                            Menunggu Persetujuan Dep Head
                          </span>
                          <a
                            href={buildApproverWaUrl(req)}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="px-3.5 h-9 bg-[#25D366] hover:bg-[#20bd5a] text-white text-[12px] font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap"
                            title="Forward link persetujuan ke WhatsApp Kepala Departemen"
                          >
                            <Icon name="chat" className="text-[15px]" />
                            Ingatkan Kadep (WA)
                          </a>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigator.clipboard?.writeText(buildApproverApprovalLink(req.id));
                              alert(`Link persetujuan untuk #REQ-${req.id} berhasil disalin!`);
                            }}
                            className="px-3 h-9 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-[12px] font-bold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                            title="Salin link persetujuan Kadep"
                          >
                            <Icon name="content_copy" className="text-[14px]" />
                            Salin Link
                          </button>
                        </>
                      )}

                      {isApprovedDept && !isCoordinator && isGAOrAdmin && (
                        <span className="px-3 py-1.5 bg-blue-50 text-blue-700 border border-blue-200 text-[11.5px] font-bold rounded-xl flex items-center gap-1.5">
                          <Icon name="schedule" className="text-[15px]" />
                          Menunggu Alokasi Koor Driver
                        </span>
                      )}

                      {isAllocatedByCoordinator && isCoordinator && !isGAOrAdmin && (
                        <span className="px-3 py-1.5 bg-purple-50 text-purple-700 border border-purple-200 text-[11.5px] font-bold rounded-xl flex items-center gap-1.5">
                          <Icon name="hourglass_top" className="text-[15px]" />
                          Menunggu Review GA
                        </span>
                      )}

                      {showApproveAllocation && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenApproveModal(req);
                          }}
                          disabled={actionLoading}
                          className="px-5 h-9 bg-emerald-600 text-white text-[12.5px] font-bold rounded-xl hover:bg-emerald-700 active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-sm"
                        >
                          <Icon name="check_circle" className="text-[16px]" />
                          Setujui Alokasi & Jadwalkan
                        </button>
                      )}

                      {showAssign && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenAssignModal(req);
                          }}
                          disabled={actionLoading}
                          className="px-5 h-9 bg-green-600 text-white text-[12.5px] font-bold rounded-xl hover:bg-green-700 active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <Icon name="person_add" className="text-[16px]" />
                          {isCoordinator ? "Alokasikan Armada & Driver" : (isApprovedDept ? "Alokasi Langsung (Bypass)" : "Tugaskan Driver")}
                        </button>
                      )}

                      {showEdit && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenAssignModal(req);
                          }}
                          disabled={actionLoading}
                          className="px-5 h-9 bg-[#1e3a8a] text-white text-[12.5px] font-bold rounded-xl hover:bg-[#1d4ed8] active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <Icon name="edit" className="text-[16px]" />
                          {isAllocatedByCoordinator ? "Ubah Alokasi" : "Edit Penugasan"}
                        </button>
                      )}

                      {req.trip_mode === 'split_drop_pickup' && !req.return_checked_out_at && req.status !== 'CANCELLED' && req.status !== 'REJECTED' && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenReassignReturnModal(req);
                          }}
                          disabled={actionLoading}
                          className="px-4 h-9 bg-amber-500 hover:bg-amber-600 text-white text-[12px] font-bold rounded-xl active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
                          title="Ganti Supir & Armada untuk Sesi Penjemputan"
                        >
                          <Icon name="sync" className="text-[15px]" />
                          Ubah Supir Jemput
                        </button>
                      )}

                      {(() => {
                        const resolvedDriverName =
                          req.driver?.name ||
                          (req.driverName && req.driverName !== "Not Assigned" ? req.driverName : "");
                        const resolvedDriverId = req.driver?.id || req.driverId || req.driver_id;
                        const statusKey = String(req.rawStatus || req.status || "").toLowerCase();
                        const canRemindDriver =
                          !!resolvedDriverName &&
                          !req.is_external &&
                          (statusKey === "driver_assigned" ||
                            statusKey === "scheduled" ||
                            statusKey === "on_going" ||
                            statusKey === "approved");
                        if (!canRemindDriver) return null;

                        const isOnGoing = statusKey === "on_going";
                        const matchedDriver =
                          drivers.find((d) => resolvedDriverId && String(d.id) === String(resolvedDriverId)) ||
                          drivers.find((d) => d.name?.toLowerCase() === resolvedDriverName.toLowerCase());
                        const driverPhone = req.driver?.phone || req.driverPhone || matchedDriver?.phone || null;
                        const unitLabel = [
                          req.vehicle?.name || req.vehicleModel,
                          req.vehicle?.plate_number || req.vehiclePlate,
                        ]
                          .filter((x) => x && x !== "Not Assigned")
                          .join(" - ");
                        const driverWaUrl = buildDriverWaUrl({
                          name: resolvedDriverName,
                          phone: driverPhone,
                          requestId: req.id,
                          requester: req.employee || req.requester,
                          destination: req.destination,
                          schedule: [req.date, req.time ? `${req.time} WIB` : ""].filter(Boolean).join(", "),
                          vehicleLabel: unitLabel || undefined,
                          mode: isOnGoing ? "end_km" : "reminder",
                        });
                        return (
                          <>
                            <a
                              href={driverWaUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="px-4 h-9 bg-emerald-600 hover:bg-emerald-700 text-white text-[12px] font-bold rounded-xl active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
                              title={isOnGoing ? "Ingatkan driver via WA untuk mengisi KM Akhir" : "Ingatkan jadwal penugasan ke driver via WA"}
                            >
                              <Icon name="chat" className="text-[15px]" />
                              {isOnGoing ? "Ingatkan KM Akhir (WA)" : "Ingatkan Driver (WA)"}
                            </a>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                const link = buildDriverPortalLink(req.id);
                                navigator.clipboard?.writeText(link).catch(() => {});
                                setCopiedDriverReqId(req.id);
                                showToast("Link Portal Driver berhasil disalin!");
                                setTimeout(() => {
                                  setCopiedDriverReqId((prev) => (prev === req.id ? null : prev));
                                }, 2000);
                              }}
                              className={`px-3 h-9 border text-[12px] font-bold rounded-xl active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer ${
                                copiedDriverReqId === req.id
                                  ? "bg-emerald-600 border-emerald-600 text-white"
                                  : "bg-white hover:bg-emerald-50 border-emerald-200 text-emerald-700"
                              }`}
                              title="Salin tautan langsung ke Portal Driver"
                            >
                              <Icon name={copiedDriverReqId === req.id ? "check" : "content_copy"} className="text-[14px]" />
                              {copiedDriverReqId === req.id ? "Disalin" : "Salin Link Driver"}
                            </button>
                          </>
                        );
                      })()}

                      {showCancel && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setCancelConfirmRequestId(req.id);
                          }}
                          disabled={actionLoading}
                          className="px-5 h-9 bg-white border border-red-200 text-red-600 text-[12.5px] font-bold rounded-xl hover:bg-red-50 active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <Icon name="cancel" className="text-[16px]" />
                          Batalkan Penugasan
                        </button>
                      )}

                      {canCancelRequest && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteReason("");
                            setDeleteConfirmRequestId(req.id);
                          }}
                          disabled={actionLoading}
                          className="px-5 h-9 bg-white border border-red-200 text-red-600 text-[12.5px] font-bold rounded-xl hover:bg-red-50 active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <Icon name="delete" className="text-[16px]" />
                          Batalkan Pengajuan
                        </button>
                      )}

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setDetailRequest(req);
                          setIsDetailModalOpen(true);
                        }}
                        className="w-9 h-9 bg-white border border-[#e2e8f0] rounded-xl flex items-center justify-center hover:bg-[#f1f5f9] transition-colors cursor-pointer"
                      >
                        <Icon name="info" className="text-[18px] text-[#64748b]" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Assignment Modal */}
      {isAssignModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto animate-fadein">
          <div className="bg-white rounded-2xl w-full max-w-lg overflow-hidden border border-[#e2e8f0] shadow-2xl flex flex-col">
            {/* Header */}
            <div className="px-6 py-4 border-b border-[#f1f5f9] flex justify-between items-center bg-[#f8fafc] flex-shrink-0">
              <h3 className="text-[15px] font-bold text-[#0f172a]">
                {isCoordinator && !isGAOrAdmin
                  ? (selectedRequest?.driverName !== "Not Assigned" || selectedRequest?.vehicleModel !== "Not Assigned"
                      ? `Ubah Alokasi Driver & Armada (Koordinator) #${selectedRequest?.id}`
                      : `Alokasikan Driver & Armada (Koordinator) #${selectedRequest?.id}`
                    )
                  : (selectedRequest?.driverName !== "Not Assigned" || selectedRequest?.vehicleModel !== "Not Assigned"
                      ? `Edit Penugasan Driver & Kendaraan ke Request #${selectedRequest?.id}`
                      : `Tugaskan Driver & Kendaraan ke Request #${selectedRequest?.id}`
                    )
                }
              </h3>
              <button onClick={() => setIsAssignModalOpen(false)} className="text-[#94a3b8] hover:text-[#64748b] cursor-pointer">
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>

            <form onSubmit={handleAssignSubmit} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">

              {assignError && (
                <div className="p-3 bg-red-50 text-red-600 border border-red-200 rounded-xl text-[12px] font-semibold flex items-center gap-2">
                  <Icon name="error" className="text-[16px]" />
                  {assignError}
                </div>
              )}

              {selectedRequest?.passengerCount > 6 && !isExternal && (availableVehicles.length < 2 || availableDrivers.length < 2) && (
                <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between gap-3 text-amber-900 text-[12px]">
                  <div className="flex items-center gap-2 font-bold min-w-0">
                    <Icon name="warning" className="text-amber-600 text-lg flex-shrink-0" />
                    <span>Perhatian: Stok armada/driver internal yang tersedia ({availableVehicles.length} mobil & {availableDrivers.length} driver) kurang untuk 2 mobil.</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsExternal(true)}
                    className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[11px] font-bold shrink-0 cursor-pointer shadow-xs transition-all"
                  >
                    Ganti ke Sewa Pihak Ke-3
                  </button>
                </div>
              )}

              {/* Penyesuaian Jadwal & Waktu Operasional */}
              <div className="p-4 bg-slate-50 border border-slate-200/90 rounded-2xl space-y-3">
                <div className="flex items-center justify-between border-b border-slate-200/70 pb-2">
                  <div>
                    <div className="text-[12.5px] font-bold text-[#00236f]">Penyesuaian Jadwal & Waktu Operasional</div>
                    <div className="text-[10.5px] text-slate-500">Sesuaikan jam keberangkatan dan estimasi durasi kepulangan bila diperlukan.</div>
                  </div>
                  <span className="text-[10px] font-bold text-slate-600 bg-slate-200/70 px-2 py-0.5 rounded">
                    Opsional
                  </span>
                </div>

                {(() => {
                  const startDatePart = assignStartTime ? assignStartTime.slice(0, 10) : "";
                  const startTimePart = assignStartTime && assignStartTime.length >= 16 ? assignStartTime.slice(11, 16) : "";
                  const endDatePart = assignEndTime ? assignEndTime.slice(0, 10) : "";
                  const endTimePart = assignEndTime && assignEndTime.length >= 16 ? assignEndTime.slice(11, 16) : "";

                  const updateStart = (datePart: string, timePart: string) => {
                    if (!datePart) {
                      setAssignStartTime("");
                      return;
                    }
                    const nextVal = `${datePart}T${timePart || "08:00"}`;
                    setAssignStartTime(nextVal);
                    const sDate = new Date(nextVal);
                    if (!isNaN(sDate.getTime())) {
                      sDate.setHours(sDate.getHours() + Number(assignDuration || 3));
                      setAssignEndTime(formatToDatetimeLocal(sDate.toISOString()));
                    }
                  };

                  const updateEnd = (datePart: string, timePart: string) => {
                    if (!datePart) {
                      setAssignEndTime("");
                      return;
                    }
                    const nextVal = `${datePart}T${timePart || "17:00"}`;
                    setAssignEndTime(nextVal);
                    if (assignStartTime) {
                      const sDate = new Date(assignStartTime);
                      const eDate = new Date(nextVal);
                      if (!isNaN(sDate.getTime()) && !isNaN(eDate.getTime()) && eDate > sDate) {
                        const diffHours = Math.max(1, Math.round((eDate.getTime() - sDate.getTime()) / (1000 * 60 * 60)));
                        setAssignDuration(String(diffHours));
                      }
                    }
                  };

                  return (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Waktu Berangkat
                          </label>
                          <div className="grid grid-cols-[minmax(0,1fr)_96px] gap-1.5">
                            <input
                              type="date"
                              value={startDatePart}
                              onChange={(e) => updateStart(e.target.value, startTimePart || "08:00")}
                              className="w-full min-w-0 h-10 px-2.5 border border-slate-200 rounded-xl text-[12px] font-semibold text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                            />
                            <TimeInput24
                              value={startTimePart}
                              onChange={(val) => {
                                if (val.length === 5) updateStart(startDatePart || endDatePart, val);
                                else if (!val && startDatePart) setAssignStartTime(`${startDatePart}T00:00`);
                              }}
                              placeholder="08:00"
                              align="left"
                              className="w-full h-10 pl-2.5 pr-7 border border-slate-200 rounded-xl text-[12px] font-semibold text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Estimasi Jam Selesai
                          </label>
                          <div className="grid grid-cols-[minmax(0,1fr)_96px] gap-1.5">
                            <input
                              type="date"
                              min={startDatePart || undefined}
                              value={endDatePart}
                              onChange={(e) => updateEnd(e.target.value, endTimePart || "17:00")}
                              className="w-full min-w-0 h-10 px-2.5 border border-slate-200 rounded-xl text-[12px] font-semibold text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                            />
                            <TimeInput24
                              value={endTimePart}
                              onChange={(val) => {
                                if (val.length === 5) updateEnd(endDatePart || startDatePart, val);
                                else if (!val && endDatePart) setAssignEndTime(`${endDatePart}T00:00`);
                              }}
                              placeholder="17:00"
                              align="right"
                              className="w-full h-10 pl-2.5 pr-7 border border-slate-200 rounded-xl text-[12px] font-semibold text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex items-center gap-2">
                          <label className="text-[11px] font-bold text-slate-700">
                            Estimasi Durasi
                          </label>
                          <div className="relative w-28">
                            <input
                              type="number"
                              min="1"
                              max="72"
                              value={assignDuration}
                              onChange={(e) => {
                                const val = e.target.value;
                                setAssignDuration(val);
                                if (assignStartTime && Number(val) > 0) {
                                  const sDate = new Date(assignStartTime);
                                  if (!isNaN(sDate.getTime())) {
                                    sDate.setHours(sDate.getHours() + Number(val));
                                    setAssignEndTime(formatToDatetimeLocal(sDate.toISOString()));
                                  }
                                }
                              }}
                              className="w-full h-9 pl-3 pr-10 border border-slate-200 rounded-xl text-[12.5px] font-bold text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                            />
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-400 pointer-events-none">
                              Jam
                            </span>
                          </div>
                        </div>
                        <span className="text-[10.5px] text-slate-500">
                          Format 24 jam (WIB), otomatis sinkron dengan durasi.
                        </span>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Konfirmasi Prioritas */}
              <div>
                <label className="block text-[11px] font-bold text-[#475569] mb-1.5">Konfirmasi Prioritas</label>
                <select
                  value={selectedPriority}
                  onChange={(e) => {
                    setSelectedPriority(e.target.value);
                    if (e.target.value === "Urgent" || e.target.value === "Critical") {
                      setIsExternal(false);
                    }
                  }}
                  disabled={isEdit}
                  className="w-full h-10 px-3 border border-[#e2e8f0] rounded-xl text-[13px] text-[#0f172a] bg-[#f8fafc] focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                >
                  <option value="Normal">Normal</option>
                  <option value="Urgent">Urgent</option>
                  <option value="Critical">Critical</option>
                </select>
              </div>

              {/* Multi-Day Segmented Assignment Mode */}
              {selectedRequest?.itineraries && selectedRequest.itineraries.length > 0 ? (
                <div className="space-y-4">
                  <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-xl flex items-center gap-3 text-blue-900 text-[12.5px] font-bold">
                    <Icon name="calendar_month" className="text-blue-600 text-xl" />
                    <div>
                      <div>Penugasan Harian (Multi-Day Segmented Assignment)</div>
                      <div className="text-[11px] text-blue-700 font-normal">Tentukan Driver/Mobil internal atau Sewa Pihak Ke-3 untuk tiap tanggal perjalanan.</div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    {dailyAssignments.map((asg, idx) => {
                      const itDate = asg.date;
                      // Filter drivers available for this specific date
                      const dateAvailableDrivers = drivers.filter(d => {
                        if (String(d.id) === String(asg.driver_id)) return true;
                        if (d.status === "OFF DUTY") return false;
                        // Check if driver has other assignment on itDate
                        const isBusy = requests.some(r => {
                          if (String(r.id) === String(selectedRequest.id)) return false;
                          if (["completed", "rejected", "cancelled"].includes(r.rawStatus)) return false;
                          const isDriver = String(r.driverId || r.driver_id || r.driver?.id || "") === String(d.id) ||
                            (Array.isArray(r.assignments) && r.assignments.some((a: any) => String(a.driver_id || a.driver?.id) === String(d.id))) ||
                            (Array.isArray(r.itineraries) && r.itineraries.some((it: any) => String(it.driver_id || it.driver?.id) === String(d.id) && (it.date === itDate || it.trip_date === itDate)));
                          if (!isDriver) return false;
                          const rStart = (r.startTime || r.start_time || "").substring(0, 10);
                          const rEnd = (r.rawEndTime || r.end_time || r.startTime || "").substring(0, 10);
                          if (rStart && rEnd) {
                            return itDate >= rStart && itDate <= rEnd;
                          }
                          return rStart === itDate;
                        });
                        return !isBusy;
                      });

                      const dateAvailableVehicles = vehicles.filter(v => {
                        if (String(v.id) === String(asg.vehicle_id)) return true;
                        const s = String(v.status || 'Available').toUpperCase();
                        if (s === "MAINTENANCE" || s === "RETIRED") return false;
                        const isBusy = requests.some(r => {
                          if (String(r.id) === String(selectedRequest.id)) return false;
                          if (["completed", "rejected", "cancelled"].includes(r.rawStatus)) return false;
                          const isVehicle = String(r.vehicleId || r.vehicle_id || r.vehicle?.id || "") === String(v.id) ||
                            (Array.isArray(r.assignments) && r.assignments.some((a: any) => String(a.vehicle_id || a.vehicle?.id) === String(v.id))) ||
                            (Array.isArray(r.itineraries) && r.itineraries.some((it: any) => String(it.vehicle_id || it.vehicle?.id) === String(v.id) && (it.date === itDate || it.trip_date === itDate)));
                          if (!isVehicle) return false;
                          const rStart = (r.startTime || r.start_time || "").substring(0, 10);
                          const rEnd = (r.rawEndTime || r.end_time || r.startTime || "").substring(0, 10);
                          if (rStart && rEnd) {
                            return itDate >= rStart && itDate <= rEnd;
                          }
                          return rStart === itDate;
                        });
                        return !isBusy;
                      });

                      const itOriginal = selectedRequest?.itineraries?.find((it: any) => it.id === asg.itinerary_id) || selectedRequest?.itineraries?.[idx];
                      const isCompletedDay = Boolean(
                        itOriginal && (
                          itOriginal.status === "completed" ||
                          itOriginal.morning_status === "completed" ||
                          itOriginal.assignment?.status === "completed"
                        )
                      );

                      return (
                        <div key={asg.itinerary_id || idx} className={`p-4 rounded-2xl space-y-3 border ${isCompletedDay ? "bg-emerald-50/40 border-emerald-200" : "bg-slate-50 border-slate-200"}`}>
                          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                            <span className="font-extrabold text-[#00236f] text-[13px] flex items-center gap-1.5">
                              <Icon name="event" className="text-blue-600 text-base" />
                              Hari ke-{idx + 1}: {itDate ? new Date(itDate).toLocaleDateString("id-ID", { weekday: 'long', day: '2-digit', month: 'short', year: 'numeric' }) : `Hari ${idx+1}`}
                            </span>
                            {isCompletedDay ? (
                              <span className="px-2.5 py-0.5 text-[10.5px] font-bold rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1">
                                <Icon name="check_circle" className="text-[13px]" />
                                Telah Selesai (Terkunci)
                              </span>
                            ) : (
                              <div className="flex items-center gap-2">
                                <label className="text-[11px] font-bold text-slate-600 cursor-pointer flex items-center gap-1">
                                  <input
                                    type="checkbox"
                                    checked={asg.is_external}
                                    onChange={e => {
                                      const checked = e.target.checked;
                                      setDailyAssignments(prev => prev.map((item, i) => i === idx ? { ...item, is_external: checked } : item));
                                    }}
                                    className="rounded text-blue-600"
                                  />
                                  Sewa Pihak Ke-3
                                </label>
                              </div>
                            )}
                          </div>

                          {/* Sesi Jam Per Tanggal */}
                          <div className="grid grid-cols-2 gap-2 text-[11px] bg-white p-2.5 rounded-xl border border-slate-200/80 shadow-2xs">
                            <div>
                              <label className="block text-[10.5px] font-bold text-slate-700 mb-1">Jam Sesi Pagi</label>
                              <TimeInput24
                                value={asg.morning_time || "08:00"}
                                onChange={val => {
                                  if (isCompletedDay) return;
                                  setDailyAssignments(prev => prev.map((item, i) => i === idx ? { ...item, morning_time: val } : item));
                                }}
                                disabled={isCompletedDay}
                                placeholder="08:00"
                                align="left"
                                className="w-full h-8 px-2 border border-slate-200 rounded-lg text-[11.5px] bg-slate-50 focus:bg-white font-semibold text-slate-800 focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed"
                              />
                            </div>
                            <div>
                              <label className="block text-[10.5px] font-bold text-slate-700 mb-1">Jam Sesi Sore/Siang</label>
                              <TimeInput24
                                value={asg.afternoon_time || "14:00"}
                                onChange={val => {
                                  if (isCompletedDay) return;
                                  setDailyAssignments(prev => prev.map((item, i) => i === idx ? { ...item, afternoon_time: val } : item));
                                }}
                                disabled={isCompletedDay}
                                placeholder="14:00"
                                align="left"
                                className="w-full h-8 px-2 border border-slate-200 rounded-lg text-[11.5px] bg-slate-50 focus:bg-white font-semibold text-slate-800 focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed"
                              />
                            </div>
                          </div>

                          {asg.is_external ? (
                            /* External Inputs for this date */
                            <div className="space-y-2 text-[12px] bg-purple-50/50 p-3 rounded-xl border border-purple-100">
                              <div className="font-bold text-purple-900 text-[11px]">Mobil Sewa Pihak Ke-3 ({itDate})</div>
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                <input
                                  type="text"
                                  value={asg.external_driver_name}
                                  onChange={e => {
                                    if (isCompletedDay) return;
                                    const val = e.target.value;
                                    setDailyAssignments(prev => prev.map((item, i) => i === idx ? { ...item, external_driver_name: val } : item));
                                  }}
                                  disabled={isCompletedDay}
                                  placeholder="Nama Driver Sewa"
                                  className="h-8 px-2 border border-slate-200 rounded-lg text-[11.5px] bg-white disabled:opacity-60 disabled:cursor-not-allowed"
                                />
                                <input
                                  type="text"
                                  value={asg.external_license_plate}
                                  onChange={e => {
                                    if (isCompletedDay) return;
                                    const val = e.target.value;
                                    setDailyAssignments(prev => prev.map((item, i) => i === idx ? { ...item, external_license_plate: val } : item));
                                  }}
                                  disabled={isCompletedDay}
                                  placeholder="Plat Nomor"
                                  className="h-8 px-2 border border-slate-200 rounded-lg text-[11.5px] bg-white disabled:opacity-60 disabled:cursor-not-allowed"
                                />
                                <input
                                  type="text"
                                  value={asg.third_party_cost}
                                  onChange={e => {
                                    if (isCompletedDay) return;
                                    const val = formatNumberIndonesian(e.target.value);
                                    setDailyAssignments(prev => prev.map((item, i) => i === idx ? { ...item, third_party_cost: val } : item));
                                  }}
                                  disabled={isCompletedDay}
                                  placeholder="Biaya Sewa (Rp)"
                                  className="h-8 px-2 border border-slate-200 rounded-lg text-[11.5px] bg-white disabled:opacity-60 disabled:cursor-not-allowed"
                                />
                              </div>
                            </div>
                          ) : (
                            /* Internal Fleet Dropdowns for this date */
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12px]">
                              <div>
                                <label className="block text-[11px] font-bold text-slate-600 mb-1">Driver Internal ({itDate})</label>
                                <select
                                  value={asg.driver_id}
                                  onChange={e => {
                                    if (isCompletedDay) return;
                                    const val = e.target.value;
                                    setDailyAssignments(prev => prev.map((item, i) => i === idx ? { ...item, driver_id: val } : item));
                                  }}
                                  disabled={isCompletedDay}
                                  className="w-full h-9 px-2 border border-slate-200 rounded-xl text-[12px] bg-white focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed"
                                >
                                  <option value="">-- Pilih Driver --</option>
                                  {dateAvailableDrivers.map(d => {
                                    const simVal = getDriverSimValidation(d, asg.trip_date || itDate);
                                    return (
                                      <option key={d.id} value={d.id} disabled={simVal.isDisabled}>
                                        {d.name} {simVal.badgeText}
                                      </option>
                                    );
                                  })}
                                </select>
                              </div>

                              <div>
                                <label className="block text-[11px] font-bold text-slate-600 mb-1">Mobil Internal ({itDate})</label>
                                <select
                                  value={asg.vehicle_id}
                                  onChange={e => {
                                    if (isCompletedDay) return;
                                    const val = e.target.value;
                                    setDailyAssignments(prev => prev.map((item, i) => i === idx ? { ...item, vehicle_id: val } : item));
                                  }}
                                  disabled={isCompletedDay}
                                  className="w-full h-9 px-2 border border-slate-200 rounded-xl text-[12px] bg-white focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed"
                                >
                                  <option value="">-- Pilih Mobil --</option>
                                  {dateAvailableVehicles.map(v => (
                                    <option key={v.id} value={v.id}>{v.model} ({v.plate})</option>
                                  ))}
                                </select>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                /* Single Day Request Form */
                <div className="space-y-4">
                  {/* Internal vs External Toggle */}
                  <div>
                    <label className="block text-[11px] font-bold text-[#475569] mb-1.5">Penyedia Kendaraan</label>
                    <div className="flex gap-4">
                      <label className="flex items-center gap-2 text-[13px] text-slate-700 font-medium cursor-pointer">
                        <input
                          type="radio"
                          name="fleet_type"
                          checked={!isExternal}
                          onChange={() => setIsExternal(false)}
                          disabled={isEdit}
                          className="text-[#1e3a8a] focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                        />
                        Armada Internal
                      </label>
                      
                      <label className="flex items-center gap-2 text-[13px] font-medium text-slate-700 cursor-pointer">
                        <input
                          type="radio"
                          name="fleet_type"
                          checked={isExternal}
                          onChange={() => setIsExternal(true)}
                          disabled={isEdit}
                          className="text-[#1e3a8a] focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                        />
                        Pihak Ketiga (Sewa Eksternal)
                      </label>
                    </div>
                    {(selectedPriority === "Urgent" || selectedPriority === "Critical") ? (
                      <p className="text-[10px] text-blue-600 font-semibold mt-1">
                        *Prioritas Urgent / Critical dapat menggunakan pihak ketiga jika armada internal penuh.
                      </p>
                    ) : (
                      <p className="text-[10px] text-slate-400 font-semibold mt-1">
                        *Gunakan pihak ketiga jika armada internal penuh/tidak mencukupi.
                      </p>
                    )}
                  </div>

                  {isExternal ? (
                    /* Fields for Third Party */
                    <div className="p-4 bg-blue-50 rounded-xl border border-blue-100 space-y-3">
                      <div className="text-[12px] font-bold text-blue-800">Detail Sewa Pihak Ketiga</div>
                      <div>
                        <label className="block text-[11px] font-bold text-blue-700 mb-1">Nama Provider / Vendor</label>
                        <input
                          type="text"
                          required
                          value={externalProvider}
                          onChange={(e) => setExternalProvider(e.target.value)}
                          placeholder="Contoh: TRAC, Golden Bird, Grab, dll"
                          disabled={isEdit}
                          className="w-full h-10 px-3 bg-white border border-[#e2e8f0] rounded-xl text-[13px] text-[#0f172a] focus:outline-none disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-blue-700 mb-1">Tipe Perjalanan</label>
                        <div className="flex gap-4">
                          <label className="flex items-center gap-2 text-[12.5px] text-slate-700 font-medium cursor-pointer">
                            <input
                              type="radio"
                              name="external_trip_type"
                              checked={externalTripType === "round_trip"}
                              onChange={() => setExternalTripType("round_trip")}
                              disabled={isEdit}
                              className="text-blue-600 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                            />
                            Pulang Pergi (PP)
                          </label>
                          <label className="flex items-center gap-2 text-[12.5px] text-slate-700 font-medium cursor-pointer">
                            <input
                              type="radio"
                              name="external_trip_type"
                              checked={externalTripType === "one_way"}
                              onChange={() => setExternalTripType("one_way")}
                              disabled={isEdit}
                              className="text-blue-600 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                            />
                            Sekali Jalan (Hanya Berangkat)
                          </label>
                        </div>
                      </div>

                      {externalTripType === "round_trip" ? (
                        /* PP: 1 Cost & 1 Fleet Info */
                        <div className="space-y-3">
                          <div>
                            <label className="block text-[11px] font-bold text-blue-700 mb-1">Biaya Sewa PP (Cost - Rp)</label>
                            <input
                              type="text"
                              required
                              value={thirdPartyCost}
                              onChange={(e) => setThirdPartyCost(formatNumberIndonesian(e.target.value))}
                              placeholder="Contoh: 600.000"
                              disabled={isEdit}
                              className="w-full h-10 px-3 bg-white border border-[#e2e8f0] rounded-xl text-[13px] text-[#0f172a] focus:outline-none disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                            />
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[11px] font-bold text-blue-700 mb-1">Nama Driver</label>
                              <input
                                type="text"
                                value={externalDriverName}
                                onChange={(e) => setExternalDriverName(e.target.value)}
                                placeholder="Contoh: Budi Santoso"
                                disabled={isEdit}
                                className="w-full h-10 px-3 bg-white border border-[#e2e8f0] rounded-xl text-[13px] text-[#0f172a] focus:outline-none disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-blue-700 mb-1">Plat Nomor</label>
                              <input
                                type="text"
                                value={externalLicensePlate}
                                onChange={(e) => setExternalLicensePlate(e.target.value)}
                                placeholder="Contoh: B 1234 CD"
                                disabled={isEdit}
                                className="w-full h-10 px-3 bg-white border border-[#e2e8f0] rounded-xl text-[13px] text-[#0f172a] focus:outline-none disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                              />
                            </div>
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-blue-700 mb-1">Detail Tambahan (Opsional)</label>
                            <input
                              type="text"
                              value={externalFleetInfo}
                              onChange={(e) => setExternalFleetInfo(e.target.value)}
                              placeholder="Contoh: Toyota Avanza Silver, HP: 0812..."
                              disabled={isEdit}
                              className="w-full h-10 px-3 bg-white border border-[#e2e8f0] rounded-xl text-[13px] text-[#0f172a] focus:outline-none disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-blue-700 mb-1">Upload Foto / Dokumen Armada (Opsional)</label>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => {
                                if (e.target.files && e.target.files[0]) {
                                  setExternalPhoto(e.target.files[0]);
                                }
                              }}
                              disabled={isEdit}
                              className="w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-[11px] file:font-bold file:bg-blue-600 file:text-white hover:file:bg-blue-700 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                            />
                            {externalPhoto && (
                              <p className="text-[10px] text-blue-800 font-semibold mt-1">
                                Terpilih: {externalPhoto.name} ({(externalPhoto.size / 1024).toFixed(1)} KB)
                              </p>
                            )}
                          </div>
                        </div>
                      ) : (
                        /* Sekali Jalan: 2 Separate Fleet Infos & 2 Separate Costs */
                        <div className="space-y-4">
                          {/* 1. Armada Berangkat */}
                          <div className="p-3 bg-white rounded-xl border border-blue-100 space-y-2">
                            <div className="text-[11.5px] font-bold text-blue-800 flex items-center gap-1">
                              Armada Keberangkatan
                            </div>
                            <div>
                              <label className="block text-[10.5px] font-semibold text-slate-500 mb-0.5">Biaya Berangkat (Rp)</label>
                              <input
                                type="text"
                                required
                                value={externalDepartureCost}
                                onChange={(e) => setExternalDepartureCost(formatNumberIndonesian(e.target.value))}
                                placeholder="Contoh: 300.000"
                                disabled={isEdit}
                                className="w-full h-9 px-3 bg-white border border-[#e2e8f0] rounded-xl text-[12.5px] text-[#0f172a] focus:outline-none disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                              />
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="block text-[10.5px] font-semibold text-slate-500 mb-0.5">Nama Driver Berangkat</label>
                                <input
                                  type="text"
                                  value={externalDriverName}
                                  onChange={(e) => setExternalDriverName(e.target.value)}
                                  placeholder="Nama driver..."
                                  disabled={isEdit}
                                  className="w-full h-9 px-3 bg-white border border-[#e2e8f0] rounded-xl text-[12.5px] text-[#0f172a] focus:outline-none disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                                />
                              </div>
                              <div>
                                <label className="block text-[10.5px] font-semibold text-slate-500 mb-0.5">Plat Nomor Berangkat</label>
                                <input
                                  type="text"
                                  value={externalLicensePlate}
                                  onChange={(e) => setExternalLicensePlate(e.target.value)}
                                  placeholder="Plat nomor..."
                                  disabled={isEdit}
                                  className="w-full h-9 px-3 bg-white border border-[#e2e8f0] rounded-xl text-[12.5px] text-[#0f172a] focus:outline-none disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                                />
                              </div>
                            </div>
                            <div>
                              <label className="block text-[10.5px] font-semibold text-slate-500 mb-0.5">Detail Tambahan Berangkat (Opsional)</label>
                              <input
                                type="text"
                                value={externalFleetInfo}
                                onChange={(e) => setExternalFleetInfo(e.target.value)}
                                placeholder="Model mobil, HP driver..."
                                disabled={isEdit}
                                className="w-full h-9 px-3 bg-white border border-[#e2e8f0] rounded-xl text-[12.5px] text-[#0f172a] focus:outline-none disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                              />
                            </div>
                            <div>
                              <label className="block text-[10.5px] font-semibold text-slate-500 mb-0.5">Foto Armada Berangkat (Opsional)</label>
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => {
                                  if (e.target.files && e.target.files[0]) {
                                    setExternalPhoto(e.target.files[0]);
                                  }
                                }}
                                disabled={isEdit}
                                className="w-full text-xs text-slate-500 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-[10px] file:font-bold file:bg-blue-600 file:text-white hover:file:bg-blue-700 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                              />
                              {externalPhoto && (
                                <p className="text-[10px] text-blue-800 font-semibold mt-0.5">
                                  Terpilih: {externalPhoto.name}
                                </p>
                              )}
                            </div>
                          </div>

                          {/* 2. Armada Penjemputan */}
                          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                            <div className="text-[11.5px] font-bold text-slate-700 flex items-center gap-1">
                              Armada Penjemputan / Pulang
                              <span className="text-[9.5px] font-normal text-slate-400 ml-1">(Opsional - Bisa diisi nanti saat Edit)</span>
                            </div>
                            <div>
                              <label className="block text-[10.5px] font-semibold text-slate-500 mb-0.5">Biaya Penjemputan (Rp)</label>
                              <input
                                type="text"
                                value={externalReturnCost}
                                onChange={(e) => setExternalReturnCost(formatNumberIndonesian(e.target.value))}
                                placeholder="Contoh: 300.000"
                                className="w-full h-9 px-3 bg-white border border-[#e2e8f0] rounded-xl text-[12.5px] text-[#0f172a] focus:outline-none"
                              />
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="block text-[10.5px] font-semibold text-slate-500 mb-0.5">Nama Driver Penjemputan</label>
                                <input
                                  type="text"
                                  value={externalReturnDriverName}
                                  onChange={(e) => setExternalReturnDriverName(e.target.value)}
                                  placeholder="Nama driver..."
                                  className="w-full h-9 px-3 bg-white border border-[#e2e8f0] rounded-xl text-[12.5px] text-[#0f172a] focus:outline-none"
                                />
                              </div>
                              <div>
                                <label className="block text-[10.5px] font-semibold text-slate-500 mb-0.5">Plat Nomor Penjemputan</label>
                                <input
                                  type="text"
                                  value={externalReturnLicensePlate}
                                  onChange={(e) => setExternalReturnLicensePlate(e.target.value)}
                                  placeholder="Plat nomor..."
                                  className="w-full h-9 px-3 bg-white border border-[#e2e8f0] rounded-xl text-[12.5px] text-[#0f172a] focus:outline-none"
                                />
                              </div>
                            </div>
                            <div>
                              <label className="block text-[10.5px] font-semibold text-slate-500 mb-0.5">Detail Tambahan Penjemputan (Opsional)</label>
                              <input
                                type="text"
                                value={externalReturnFleetInfo}
                                onChange={(e) => setExternalReturnFleetInfo(e.target.value)}
                                placeholder="Model mobil, HP driver..."
                                className="w-full h-9 px-3 bg-white border border-[#e2e8f0] rounded-xl text-[12.5px] text-[#0f172a] focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="block text-[10.5px] font-semibold text-slate-500 mb-0.5">Foto Armada Penjemputan (Opsional)</label>
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => {
                                  if (e.target.files && e.target.files[0]) {
                                    setExternalReturnPhoto(e.target.files[0]);
                                  }
                                }}
                                className="w-full text-xs text-slate-500 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-[10px] file:font-bold file:bg-slate-600 file:text-white hover:file:bg-slate-700 cursor-pointer"
                              />
                              {externalReturnPhoto && (
                                <p className="text-[10px] text-slate-700 font-semibold mt-0.5">
                                  Terpilih: {externalReturnPhoto.name}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Second external vehicle details if passenger count > 6 */}
                      {selectedRequest?.passengerCount > 6 && (
                        <div className="pt-4 border-t border-blue-200 space-y-3">
                          <div className="text-[12px] font-bold text-blue-800 flex justify-between">
                            <span>Detail Sewa Pihak Ketiga - Mobil Kedua (Opsional)</span>
                            <span className="text-[10px] text-blue-700 font-semibold bg-blue-100 px-2 py-0.5 rounded">
                              Bisa 2 Kendaraan
                            </span>
                          </div>

                          {externalTripType === "round_trip" ? (
                            <div className="space-y-3">
                              <div>
                                <label className="block text-[11px] font-bold text-blue-700 mb-1">Biaya Sewa PP Mobil 2 (Cost - Rp)</label>
                                <input
                                  type="text"
                                  value={thirdPartyCost2}
                                  onChange={(e) => setThirdPartyCost2(formatNumberIndonesian(e.target.value))}
                                  placeholder="Contoh: 600.000"
                                  disabled={isEdit}
                                  className="w-full h-10 px-3 bg-white border border-[#e2e8f0] rounded-xl text-[13px] text-[#0f172a] focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                                />
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                  <label className="block text-[11px] font-bold text-blue-700 mb-1">Nama Driver Mobil 2</label>
                                  <input
                                    type="text"
                                    value={externalDriverName2}
                                    onChange={(e) => setExternalDriverName2(e.target.value)}
                                    placeholder="Contoh: Doni"
                                    disabled={isEdit}
                                    className="w-full h-10 px-3 bg-white border border-[#e2e8f0] rounded-xl text-[13px] text-[#0f172a] focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[11px] font-bold text-blue-700 mb-1">Plat Nomor Mobil 2</label>
                                  <input
                                    type="text"
                                    value={externalLicensePlate2}
                                    onChange={(e) => setExternalLicensePlate2(e.target.value)}
                                    placeholder="Contoh: B 5678 EF"
                                    disabled={isEdit}
                                    className="w-full h-10 px-3 bg-white border border-[#e2e8f0] rounded-xl text-[13px] text-[#0f172a] focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                                  />
                                </div>
                              </div>
                              <div>
                                <label className="block text-[11px] font-bold text-blue-700 mb-1">Detail Tambahan Mobil 2 (Opsional)</label>
                                <input
                                  type="text"
                                  value={externalFleetInfo2}
                                  onChange={(e) => setExternalFleetInfo2(e.target.value)}
                                  placeholder="Contoh: Suzuki Ertiga, Hitam"
                                  disabled={isEdit}
                                  className="w-full h-10 px-3 bg-white border border-[#e2e8f0] rounded-xl text-[13px] text-[#0f172a] focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-bold text-blue-700 mb-1">Upload Foto / Dokumen Mobil 2 (Opsional)</label>
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={(e) => {
                                    if (e.target.files && e.target.files[0]) {
                                      setExternalPhoto2(e.target.files[0]);
                                    }
                                  }}
                                  disabled={isEdit}
                                  className="w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-[11px] file:font-bold file:bg-blue-600 file:text-white hover:file:bg-blue-700 cursor-pointer disabled:opacity-50"
                                />
                                {externalPhoto2 && (
                                  <p className="text-[10px] text-blue-800 font-semibold mt-1">
                                    Terpilih: {externalPhoto2.name} ({(externalPhoto2.size / 1024).toFixed(1)} KB)
                                  </p>
                                )}
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-4">
                              <div className="p-3 bg-white rounded-xl border border-blue-100 space-y-2">
                                <div className="text-[11.5px] font-bold text-blue-800 flex items-center gap-1.5">
                                  <Icon name="directions_car" className="text-sm text-blue-700" />
                                  <span>Armada Keberangkatan Mobil 2</span>
                                </div>
                                <div>
                                  <label className="block text-[10.5px] font-semibold text-slate-500 mb-0.5">Biaya Berangkat Mobil 2 (Rp)</label>
                                  <input
                                    type="text"
                                    value={externalDepartureCost2}
                                    onChange={(e) => setExternalDepartureCost2(formatNumberIndonesian(e.target.value))}
                                    placeholder="Contoh: 300.000"
                                    disabled={isEdit}
                                    className="w-full h-9 px-3 bg-white border border-[#e2e8f0] rounded-xl text-[12.5px] text-[#0f172a] focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                                  />
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                  <div>
                                    <label className="block text-[10.5px] font-semibold text-slate-500 mb-0.5">Nama Driver Berangkat Mobil 2</label>
                                    <input
                                      type="text"
                                      value={externalDriverName2}
                                      onChange={(e) => setExternalDriverName2(e.target.value)}
                                      placeholder="Nama driver..."
                                      disabled={isEdit}
                                      className="w-full h-9 px-3 bg-white border border-[#e2e8f0] rounded-xl text-[12.5px] text-[#0f172a] focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[10.5px] font-semibold text-slate-500 mb-0.5">Plat Nomor Berangkat Mobil 2</label>
                                    <input
                                      type="text"
                                      value={externalLicensePlate2}
                                      onChange={(e) => setExternalLicensePlate2(e.target.value)}
                                      placeholder="Plat nomor..."
                                      disabled={isEdit}
                                      className="w-full h-9 px-3 bg-white border border-[#e2e8f0] rounded-xl text-[12.5px] text-[#0f172a] focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                                    />
                                  </div>
                                </div>
                                <div>
                                  <label className="block text-[10.5px] font-semibold text-slate-500 mb-0.5">Detail Tambahan Berangkat Mobil 2</label>
                                  <input
                                    type="text"
                                    value={externalFleetInfo2}
                                    onChange={(e) => setExternalFleetInfo2(e.target.value)}
                                    placeholder="Model mobil..."
                                    disabled={isEdit}
                                    className="w-full h-9 px-3 bg-white border border-[#e2e8f0] rounded-xl text-[12.5px] text-[#0f172a] focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10.5px] font-semibold text-slate-500 mb-0.5">Foto Armada Berangkat Mobil 2</label>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    onChange={(e) => {
                                      if (e.target.files && e.target.files[0]) {
                                        setExternalPhoto2(e.target.files[0]);
                                      }
                                    }}
                                    disabled={isEdit}
                                    className="w-full text-xs text-slate-500 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-[10px] file:font-bold file:bg-blue-600 file:text-white hover:file:bg-blue-700 cursor-pointer disabled:opacity-50"
                                  />
                                  {externalPhoto2 && (
                                    <p className="text-[10px] text-blue-800 font-semibold mt-0.5">
                                      Terpilih: {externalPhoto2.name}
                                    </p>
                                  )}
                                </div>
                              </div>

                              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                                <div className="text-[11.5px] font-bold text-slate-700 flex items-center gap-1.5">
                                  <Icon name="sync" className="text-sm text-slate-600" />
                                  <span>Armada Penjemputan Mobil 2</span>
                                </div>
                                <div>
                                  <label className="block text-[10.5px] font-semibold text-slate-500 mb-0.5">Biaya Penjemputan Mobil 2 (Rp)</label>
                                  <input
                                    type="text"
                                    value={externalReturnCost2}
                                    onChange={(e) => setExternalReturnCost2(formatNumberIndonesian(e.target.value))}
                                    placeholder="Contoh: 300.000"
                                    className="w-full h-9 px-3 bg-white border border-[#e2e8f0] rounded-xl text-[12.5px] text-[#0f172a] focus:outline-none"
                                  />
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                  <div>
                                    <label className="block text-[10.5px] font-semibold text-slate-500 mb-0.5">Nama Driver Penjemputan Mobil 2</label>
                                    <input
                                      type="text"
                                      value={externalReturnDriverName2}
                                      onChange={(e) => setExternalReturnDriverName2(e.target.value)}
                                      placeholder="Nama driver..."
                                      className="w-full h-9 px-3 bg-white border border-[#e2e8f0] rounded-xl text-[12.5px] text-[#0f172a] focus:outline-none"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[10.5px] font-semibold text-slate-500 mb-0.5">Plat Nomor Penjemputan Mobil 2</label>
                                    <input
                                      type="text"
                                      value={externalReturnLicensePlate2}
                                      onChange={(e) => setExternalReturnLicensePlate2(e.target.value)}
                                      placeholder="Plat nomor..."
                                      className="w-full h-9 px-3 bg-white border border-[#e2e8f0] rounded-xl text-[12.5px] text-[#0f172a] focus:outline-none"
                                    />
                                  </div>
                                </div>
                                <div>
                                  <label className="block text-[10.5px] font-semibold text-slate-500 mb-0.5">Detail Tambahan Penjemputan Mobil 2</label>
                                  <input
                                    type="text"
                                    value={externalReturnFleetInfo2}
                                    onChange={(e) => setExternalReturnFleetInfo2(e.target.value)}
                                    placeholder="Model mobil..."
                                    className="w-full h-9 px-3 bg-white border border-[#e2e8f0] rounded-xl text-[12.5px] text-[#0f172a] focus:outline-none"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10.5px] font-semibold text-slate-500 mb-0.5">Foto Armada Penjemputan Mobil 2</label>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    onChange={(e) => {
                                      if (e.target.files && e.target.files[0]) {
                                        setExternalReturnPhoto2(e.target.files[0]);
                                      }
                                    }}
                                    className="w-full text-xs text-slate-500 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-[10px] file:font-bold file:bg-slate-600 file:text-white hover:file:bg-slate-700 cursor-pointer"
                                  />
                                  {externalReturnPhoto2 && (
                                    <p className="text-[10px] text-slate-700 font-semibold mt-0.5">
                                      Terpilih: {externalReturnPhoto2.name}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      <div className="p-2.5 bg-blue-50 border border-blue-200/50 rounded-xl flex justify-between items-center text-blue-900 text-[12px] font-bold">
                        <span>Total Biaya Sewa (Semua Mobil):</span>
                        <span className="text-[13.5px] font-extrabold">
                          Rp {(
                            externalTripType === "round_trip"
                              ? cleanNumber(thirdPartyCost) + (selectedRequest?.passengerCount > 6 ? cleanNumber(thirdPartyCost2) : 0)
                              : cleanNumber(externalDepartureCost) + cleanNumber(externalReturnCost) + (selectedRequest?.passengerCount > 6 ? (cleanNumber(externalDepartureCost2) + cleanNumber(externalReturnCost2)) : 0)
                          ).toLocaleString('id-ID')}
                        </span>
                      </div>
                    </div>
                  ) : (
                    /* Internal Fleet Fields */
                    <div className="space-y-4">
                      {/* Pilihan Mode Operasional: Standby vs Antar & Jemput Terpisah */}
                      <div className="p-3 bg-blue-50/70 border border-blue-200/80 rounded-2xl space-y-2">
                        <label className="block text-[11px] font-extrabold text-blue-900 uppercase tracking-wide">
                          Mode Operasional Driver & Kendaraan
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setAssignTripMode("standby")}
                            className={`py-2 px-3 rounded-xl text-xs font-bold transition-all border text-left flex items-start gap-2.5 ${
                              assignTripMode === "standby"
                                ? "bg-white border-blue-600 text-blue-900 shadow-xs ring-2 ring-blue-500/20"
                                : "bg-white/60 border-slate-200 text-slate-600 hover:bg-white"
                            }`}
                          >
                            <span className="text-base mt-0.5">⏳</span>
                            <div>
                              <div className="font-extrabold text-[12px]">Standby Seharian</div>
                              <div className="text-[10px] text-slate-400 font-normal">Supir menunggu pemohon di lokasi tujuan</div>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setAssignTripMode("split_drop_pickup");
                              if (!returnDriverId && selectedDriverId) setReturnDriverId(selectedDriverId);
                              if (!returnVehicleId && selectedVehicleId) setReturnVehicleId(selectedVehicleId);
                            }}
                            className={`py-2 px-3 rounded-xl text-xs font-bold transition-all border text-left flex items-start gap-2.5 ${
                              assignTripMode === "split_drop_pickup"
                                ? "bg-white border-blue-600 text-blue-900 shadow-xs ring-2 ring-blue-500/20"
                                : "bg-white/60 border-slate-200 text-slate-600 hover:bg-white"
                            }`}
                          >
                            <Icon name="swap_horiz" className="text-base text-blue-700 mt-0.5 shrink-0" />
                            <div>
                              <div className="font-extrabold text-[12px]">Antar & Jemput Terpisah</div>
                              <div className="text-[10px] text-slate-400 font-normal">Supir & mobil kembali ke pabrik (bebas tugas siang)</div>
                            </div>
                          </button>
                        </div>
                      </div>

                      {/* Set 1 & 2: Driver & Vehicle */}
                      <div className="p-4 bg-slate-50 border border-slate-100 rounded-xl space-y-3">
                        <div className="text-[12px] font-bold text-slate-800 flex justify-between items-center">
                          <span className="flex items-center gap-1.5">
                            {assignTripMode === "split_drop_pickup" ? (
                              <>
                                <Icon name="directions_car" className="text-sm text-blue-700" />
                                <span>Sesi 1: Antar (Keberangkatan)</span>
                              </>
                            ) : (
                              <span>Kendaraan & Driver Utama</span>
                            )}
                          </span>
                          {selectedRequest?.passengerCount > 6 && (
                            <span className="text-[10px] text-blue-700 font-semibold bg-blue-50 px-2 py-0.5 rounded">
                              Penumpang: {selectedRequest?.passengerCount} (Bisa 2 Kendaraan)
                            </span>
                          )}
                        </div>
                        
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-bold text-[#475569] mb-1">Driver</label>
                            <select
                              required={!isExternal}
                              value={selectedDriverId}
                              onChange={(e) => setSelectedDriverId(e.target.value)}
                              className="w-full h-10 px-2 border border-[#e2e8f0] rounded-xl text-[12.5px] bg-white focus:outline-none"
                            >
                              <option value="">-- Pilih Driver --</option>
                              {availableDrivers.map((d) => {
                                const simVal = getDriverSimValidation(d, selectedRequest?.startDate || selectedRequest?.start_time || selectedRequest?.date);
                                return (
                                  <option key={d.id} value={d.id} disabled={simVal.isDisabled}>
                                    {d.name} {simVal.badgeText}
                                  </option>
                                );
                              })}
                            </select>
                          </div>

                          <div>
                            <label className="block text-[11px] font-bold text-[#475569] mb-1">Kendaraan</label>
                            <select
                              required={!isExternal}
                              value={selectedVehicleId}
                              onChange={(e) => setSelectedVehicleId(e.target.value)}
                              className="w-full h-10 px-2 border border-[#e2e8f0] rounded-xl text-[12.5px] bg-white focus:outline-none"
                              disabled={loadingVehicles}
                            >
                              {loadingVehicles ? (
                                <option value="">-- Memuat Mobil... --</option>
                              ) : (
                                <>
                                  <option value="">-- Pilih Mobil --</option>
                                  {(availableVehicles && availableVehicles.length > 0 ? availableVehicles : vehicles).map((v) => (
                                    <option key={v.id} value={v.id}>
                                      {v.model || v.name} ({v.plate || v.plate_number})
                                      {v.active_trip_info ? ` ⚠️ (Belum KM Akhir di #REQ-${v.active_trip_info.request_id}: ${v.active_trip_info.driver_name})` : ""}
                                    </option>
                                  ))}
                                </>
                              )}
                            </select>
                            {(() => {
                              const chosen = vehicles.find(v => String(v.id) === String(selectedVehicleId));
                              if (chosen?.active_trip_info) {
                                const prevInfo = chosen.active_trip_info;
                                const prevDriver = drivers.find((d) => String(d.id) === String(prevInfo.driver_id)) ||
                                  drivers.find((d) => d.name?.toLowerCase() === String(prevInfo.driver_name || "").toLowerCase());
                                const remindPrevUrl = buildDriverWaUrl({
                                  name: prevInfo.driver_name || "Driver",
                                  phone: prevInfo.driver_phone || prevDriver?.phone || null,
                                  requestId: prevInfo.request_id,
                                  vehicleLabel: `${chosen.model || chosen.name} (${chosen.plate || chosen.plate_number})`,
                                  mode: "end_km",
                                });
                                return (
                                  <div className="mt-1.5 p-2.5 bg-amber-50 border border-amber-300 rounded-lg text-[11px] text-amber-900 space-y-2 leading-snug">
                                    <div className="flex items-start gap-1.5">
                                      <Icon name="info" className="text-amber-600 text-[14px] shrink-0 mt-0.5" />
                                      <span>
                                        <strong>Catatan Antrean:</strong> Mobil ini masih aktif pada <strong>#REQ-{prevInfo.request_id}</strong> (Driver: {prevInfo.driver_name}). Penugasan tetap dapat dijadwalkan, namun driver baru dapat memulai KM Awal setelah KM Akhir perjalanan sebelumnya dicatat.
                                      </span>
                                    </div>
                                    <a
                                      href={remindPrevUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-bold transition-all shadow-xs"
                                    >
                                      <Icon name="chat" className="text-[13px]" />
                                      Ingatkan {prevInfo.driver_name} isi KM Akhir (WA)
                                    </a>
                                  </div>
                                );
                              }
                              return null;
                            })()}
                          </div>
                        </div>
                      </div>

                      {/* Optional Driver & Vehicle if passengerCount > 6 */}
                      {selectedRequest?.passengerCount > 6 && (
                        <div className="p-4 bg-blue-50/50 border border-blue-100 rounded-xl space-y-3">
                          <div className="text-[12px] font-bold text-[#1e3a8a]">Kendaraan & Driver Kedua (Opsional)</div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[11px] font-bold text-blue-700 mb-1">Driver Kedua</label>
                              <select
                                value={selectedDriverId2}
                                onChange={(e) => setSelectedDriverId2(e.target.value)}
                                className="w-full h-10 px-2 border border-blue-200 rounded-xl text-[12.5px] bg-white focus:outline-none"
                              >
                                <option value="">-- Tanpa Driver 2 --</option>
                                {(availableDrivers && availableDrivers.length > 0 ? availableDrivers : drivers).filter(d => String(d.id) !== String(selectedDriverId)).map((d) => {
                                  const simVal = getDriverSimValidation(d, selectedRequest?.startDate || selectedRequest?.start_time || selectedRequest?.date);
                                  return (
                                    <option key={d.id} value={d.id} disabled={simVal.isDisabled}>
                                      {d.name} {simVal.badgeText}
                                    </option>
                                  );
                                })}
                              </select>
                            </div>

                            <div>
                              <label className="block text-[11px] font-bold text-blue-700 mb-1">Mobil Kedua</label>
                              <select
                                value={selectedVehicleId2}
                                onChange={(e) => setSelectedVehicleId2(e.target.value)}
                                className="w-full h-10 px-2 border border-blue-200 rounded-xl text-[12.5px] bg-[#fff] focus:outline-none"
                                disabled={loadingVehicles}
                              >
                                {loadingVehicles ? (
                                  <option value="">-- Memuat Mobil... --</option>
                                ) : (
                                  <>
                                    <option value="">-- Tanpa Mobil 2 --</option>
                                    {(availableVehicles && availableVehicles.length > 0 ? availableVehicles : vehicles)
                                      .filter(v => String(v.id) !== String(selectedVehicleId))
                                      .map((v) => (
                                        <option key={v.id} value={v.id}>
                                          {v.model || v.name} ({v.plate || v.plate_number})
                                          {v.active_trip_info ? ` ⚠️ (Belum KM Akhir di #REQ-${v.active_trip_info.request_id}: ${v.active_trip_info.driver_name})` : ""}
                                        </option>
                                      ))}
                                  </>
                                )}
                              </select>
                              {(() => {
                                const chosen2 = vehicles.find(v => String(v.id) === String(selectedVehicleId2));
                                if (chosen2?.active_trip_info) {
                                  return (
                                    <div className="mt-1.5 p-2 bg-amber-50 border border-amber-300 rounded-lg text-[11px] text-amber-900 flex items-start gap-1.5 leading-snug">
                                      <Icon name="info" className="text-amber-600 text-[14px] shrink-0 mt-0.5" />
                                      <span>
                                        <strong>Catatan Antrean:</strong> Mobil 2 masih aktif pada <strong>#REQ-{chosen2.active_trip_info.request_id}</strong> (Driver: {chosen2.active_trip_info.driver_name}).
                                      </span>
                                    </div>
                                  );
                                }
                                return null;
                              })()}
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Sesi 2 (Penjemputan) khusus Antar & Jemput Terpisah */}
                      {assignTripMode === "split_drop_pickup" && (
                        <div className="p-4 bg-amber-50/70 border border-amber-200/80 rounded-2xl space-y-3">
                          <div className="flex items-center justify-between pb-1.5 border-b border-amber-200/50">
                            <span className="text-[12px] font-bold text-amber-900 flex items-center gap-1.5">
                              <Icon name="sync" className="text-sm text-amber-700" />
                              <span>Sesi 2: Jemput (Penjemputan)</span>
                            </span>
                            <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded">
                              Dapat diubah kembali sebelum jemput keluar gate
                            </span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div>
                              <label className="block text-[11px] font-bold text-amber-900 mb-1">Jam Berangkat Jemput</label>
                              <input
                                type="text"
                                placeholder="15:30"
                                value={returnDepartureTime}
                                onChange={(e) => setReturnDepartureTime(e.target.value)}
                                className="w-full h-10 px-2.5 border border-amber-200 rounded-xl text-[12.5px] bg-white focus:outline-none"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] font-bold text-amber-900 mb-1">Driver Jemput</label>
                              <select
                                value={returnDriverId}
                                onChange={(e) => setReturnDriverId(e.target.value)}
                                className="w-full h-10 px-2 border border-amber-200 rounded-xl text-[12.5px] bg-white focus:outline-none"
                              >
                                <option value="">-- Sama dengan Driver Antar --</option>
                                {availableDrivers.map((d) => (
                                  <option key={d.id} value={d.id}>
                                    {d.name}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label className="block text-[11px] font-bold text-amber-900 mb-1">Mobil Jemput</label>
                              <select
                                value={returnVehicleId}
                                onChange={(e) => setReturnVehicleId(e.target.value)}
                                className="w-full h-10 px-2 border border-amber-200 rounded-xl text-[12.5px] bg-white focus:outline-none"
                              >
                                <option value="">-- Sama dengan Mobil Antar --</option>
                                {(availableVehicles && availableVehicles.length > 0 ? availableVehicles : vehicles).map((v) => (
                                  <option key={v.id} value={v.id}>
                                    {v.model || v.name} ({v.plate || v.plate_number})
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          <div>
                            <label className="block text-[11px] font-bold text-amber-900 mb-1">Catatan Penjemputan (Opsional)</label>
                            <input
                              type="text"
                              placeholder="Misal: Jemput di lobi gedung B, kontak pemohon..."
                              value={returnNotes}
                              onChange={(e) => setReturnNotes(e.target.value)}
                              className="w-full h-9 px-2.5 border border-amber-200 rounded-xl text-[12px] bg-white focus:outline-none"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-[#475569] mb-1.5">Catatan Penugasan (Opsional)</label>
                <textarea
                  value={assignNotes}
                  onChange={(e) => setAssignNotes(e.target.value)}
                  placeholder="Contoh: Tolong bawa dokumen penting di bagasi..."
                  rows={2}
                  className="w-full px-3 py-2 border border-[#e2e8f0] rounded-xl text-[13px] text-[#0f172a] bg-[#f8fafc] focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 resize-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#f1f5f9]">
                <button
                  type="button"
                  onClick={() => setIsAssignModalOpen(false)}
                  className="h-10 px-5 border border-[#e2e8f0] hover:bg-[#f8fafc] rounded-xl text-[12.5px] font-bold text-[#475569] transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={
                    actionLoading || 
                    (selectedRequest?.itineraries && selectedRequest.itineraries.length > 0
                      ? dailyAssignments.length === 0 || dailyAssignments.some(asg => {
                          const itOrig = selectedRequest?.itineraries?.find((it: any) => it.id === asg.itinerary_id);
                          if (itOrig && (itOrig.status === 'completed' || itOrig.morning_status === 'completed')) return false;
                          return !asg.is_external && (!asg.driver_id || !asg.vehicle_id);
                        })
                      : (!isExternal && (!selectedDriverId || !selectedVehicleId))
                    )
                  }
                  className="h-10 px-6 bg-[#1e3a8a] hover:bg-[#1e40af] text-white rounded-xl text-[12.5px] font-bold transition-all disabled:opacity-50 cursor-pointer"
                >
                  {actionLoading 
                    ? "Menyimpan..." 
                    : isCoordinator && !isGAOrAdmin
                      ? (selectedRequest?.driverName !== "Not Assigned" || selectedRequest?.vehicleModel !== "Not Assigned"
                          ? "Simpan Perubahan Alokasi"
                          : "Simpan Alokasi Driver"
                        )
                      : (selectedRequest?.driverName !== "Not Assigned" || selectedRequest?.vehicleModel !== "Not Assigned")
                        ? "Simpan Perubahan & Tetapkan"
                        : "Tugaskan & Jadwalkan Resmi"
                  }
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Request Details Modal */}
      <RequestDetailModal
        isOpen={isDetailModalOpen}
        onClose={() => {
          setIsDetailModalOpen(false);
          setDetailRequest(null);
        }}
        request={detailRequest}
        onReject={handleReject}
      />

      {/* Custom Confirm Cancel Assignment Modal */}
      {cancelConfirmRequestId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs animate-fadein p-4">
          <div className="bg-white rounded-3xl border border-slate-100 p-6 sm:p-8 w-full max-w-md shadow-2xl relative animate-fadein">
            <button
              onClick={() => setCancelConfirmRequestId(null)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <Icon name="close" className="text-xl" />
            </button>

            <div className="text-center mb-6">
              <div className="w-14 h-14 bg-red-50 text-red-600 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-red-100">
                <Icon name="warning" className="text-3xl" />
              </div>
              <h3 className="text-[17px] font-extrabold text-slate-800">Batalkan Penugasan Driver?</h3>
              <p className="text-xs text-slate-400 mt-2">
                Apakah Anda yakin ingin membatalkan penugasan driver dan kendaraan untuk request ini? Status request akan dikembalikan menjadi Submitted.
              </p>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setCancelConfirmRequestId(null)}
                className="flex-1 py-3 border border-slate-200 text-slate-600 font-bold rounded-xl hover:bg-slate-50 transition-colors cursor-pointer text-xs sm:text-sm"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  const reqId = cancelConfirmRequestId;
                  setCancelConfirmRequestId(null);
                  await handleCancelAssignment(reqId);
                }}
                className="flex-1 py-3 bg-[#dc2626] hover:bg-[#b91c1c] text-white font-bold rounded-xl transition-colors shadow-sm flex items-center justify-center gap-1.5 cursor-pointer text-xs sm:text-sm"
              >
                <Icon name="check" className="text-base" /> Ya, Batalkan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Confirm Cancel Request Modal */}
      {deleteConfirmRequestId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs animate-fadein p-4">
          <div className="bg-white rounded-3xl border border-slate-100 p-6 sm:p-8 w-full max-w-md shadow-2xl relative animate-fadein">
            <button
              onClick={() => { setDeleteConfirmRequestId(null); setDeleteReason(""); }}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <Icon name="close" className="text-xl" />
            </button>

            <div className="text-center mb-5">
              <div className="w-14 h-14 bg-red-50 text-red-600 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-red-100">
                <Icon name="warning" className="text-3xl" />
              </div>
              <h3 className="text-[17px] font-extrabold text-slate-800">Batalkan Pengajuan Request?</h3>
              <p className="text-xs text-slate-400 mt-2">
                Mohon masukkan alasan pembatalan. Status request akan diubah menjadi Cancelled.
              </p>
            </div>

            {/* Reason Input */}
            <div className="mb-5">
              <label className="block text-[11px] font-extrabold text-slate-500 uppercase tracking-wider mb-1.5">
                Alasan Pembatalan <span className="text-red-500">*</span>
              </label>
              <textarea
                value={deleteReason}
                onChange={e => setDeleteReason(e.target.value)}
                placeholder="Contoh: Jadwal diubah dari manajemen / Kunjungan ditunda..."
                rows={3}
                className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm text-slate-700 placeholder:text-slate-300 focus:outline-none focus:ring-2 focus:ring-red-200 focus:border-red-400 resize-none"
              />
              <p className="text-[10px] text-slate-400 mt-1">{deleteReason.trim().length}/500 karakter (min. 5)</p>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => { setDeleteConfirmRequestId(null); setDeleteReason(""); }}
                className="flex-1 py-3 border border-slate-200 text-slate-600 font-bold rounded-xl hover:bg-slate-50 transition-colors cursor-pointer text-xs sm:text-sm"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={actionLoading || deleteReason.trim().length < 5}
                onClick={async () => {
                  const reqId = deleteConfirmRequestId;
                  const reason = deleteReason.trim();
                  setDeleteConfirmRequestId(null);
                  setDeleteReason("");
                  await handleDeleteRequest(reqId, reason);
                }}
                className="flex-1 py-3 bg-[#dc2626] hover:bg-[#b91c1c] text-white font-bold rounded-xl transition-colors shadow-sm flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed text-xs sm:text-sm"
              >
                <Icon name="check" className="text-base" /> Ya, Batalkan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Review & Confirmation Modal for GA Final Approval */}
      {isApproveReviewModalOpen && approveReviewRequest && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto animate-fadein">
          <div className="bg-white rounded-2xl w-full max-w-xl overflow-hidden border border-[#e2e8f0] shadow-2xl flex flex-col animate-scaleup">
            {/* Header */}
            <div className="px-6 py-4 border-b border-[#f1f5f9] flex justify-between items-center bg-gradient-to-r from-emerald-50 to-blue-50">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs">
                  <Icon name="verified" className="text-[20px]" />
                </div>
                <div>
                  <h3 className="text-[15px] font-bold text-[#0f172a]">
                    Pengecekan & Persetujuan Alokasi Armada
                  </h3>
                  <p className="text-[11px] text-[#64748b]">
                    Permohonan #{approveReviewRequest.id} • {approveReviewRequest.department || approveReviewRequest.userDepartment || "Operasional"}
                  </p>
                </div>
              </div>
              <button 
                onClick={() => {
                  setIsApproveReviewModalOpen(false);
                  setApproveReviewRequest(null);
                }} 
                className="text-[#94a3b8] hover:text-[#64748b] cursor-pointer p-1 rounded-lg hover:bg-white/60 transition-colors"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto text-left">
              {/* Trip Information Summary */}
              <div className="p-4 bg-slate-50 border border-slate-200/80 rounded-xl space-y-2.5">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                  Ringkasan Perjalanan
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12.5px]">
                  <div>
                    <span className="text-[#64748b] block text-[11px]">Pemohon:</span>
                    <span className="font-bold text-[#0f172a]">{approveReviewRequest.employee || approveReviewRequest.userName || "Karyawan"}</span>
                  </div>
                  <div>
                    <span className="text-[#64748b] block text-[11px]">Tujuan:</span>
                    <span className="font-bold text-[#0f172a]">{approveReviewRequest.destination || "-"}</span>
                  </div>
                  <div>
                    <span className="text-[#64748b] block text-[11px]">Waktu Keberangkatan:</span>
                    <span className="font-semibold text-blue-700">
                      {approveReviewRequest.date || approveReviewRequest.startDate || "-"} • {approveReviewRequest.time || approveReviewRequest.startTime?.substring(11, 16) || "-"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#64748b] block text-[11px]">Keperluan / Penumpang:</span>
                    <span className="font-semibold text-slate-800">
                      "{approveReviewRequest.purpose || "-"}" ({approveReviewRequest.passengerCount || 1} Orang)
                    </span>
                  </div>
                </div>
              </div>

              {/* Allocation Details by Coordinator */}
              <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-[12px] font-bold text-emerald-900 flex items-center gap-1.5">
                    <Icon name="directions_car" className="text-emerald-700 text-[18px]" />
                    <span>Armada & Driver yang Ditetapkan Koordinator</span>
                  </div>
                  <span className="text-[10.5px] font-bold text-emerald-800 bg-emerald-100/80 px-2.5 py-0.5 rounded-full">
                    Siap Dijadwalkan
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  {/* Driver Card */}
                  <div className="bg-white p-3 rounded-lg border border-emerald-100 shadow-2xs">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block mb-1">
                      Driver Operasional
                    </span>
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs">
                        <Icon name="person" className="text-base" />
                      </div>
                      <div>
                        <div className="text-[13px] font-bold text-slate-800">
                          {approveReviewRequest.driverName || "Driver Ditunjuk"}
                        </div>
                        <div className="text-[10.5px] text-emerald-700 font-semibold flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
                          Driver Siap Bertugas
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Vehicle Card */}
                  <div className="bg-white p-3 rounded-lg border border-emerald-100 shadow-2xs">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block mb-1">
                      Kendaraan / Mobil
                    </span>
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center font-bold text-xs">
                        <Icon name="directions_car" className="text-base" />
                      </div>
                      <div>
                        <div className="text-[13px] font-bold text-slate-800">
                          {approveReviewRequest.vehicleModel || "Kendaraan Ditunjuk"}
                        </div>
                        <div className="text-[10.5px] text-slate-500 font-medium">
                          {approveReviewRequest.licensePlate ? `Plat: ${approveReviewRequest.licensePlate}` : "Unit Armada Internal"}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Additional Fleet (2nd Vehicle) if available */}
                {approveReviewRequest.driverName2 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="bg-white p-3 rounded-lg border border-emerald-100 shadow-2xs">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block mb-1">
                        Driver Kedua (Tambahan)
                      </span>
                      <div className="text-[13px] font-bold text-slate-800">
                        {approveReviewRequest.driverName2}
                      </div>
                    </div>
                    <div className="bg-white p-3 rounded-lg border border-emerald-100 shadow-2xs">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block mb-1">
                        Mobil Kedua (Tambahan)
                      </span>
                      <div className="text-[13px] font-bold text-slate-800">
                        {approveReviewRequest.vehicleModel2 || "-"}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* GA Team Backup Approver Name Combobox */}
              {isGaTeamAccount && (
                <div className="p-3.5 bg-blue-50/80 border border-blue-200 rounded-xl space-y-2.5">
                  <div className="flex items-center gap-2 text-blue-900 font-bold text-[12px]">
                    <Icon name="badge" className="text-blue-700 text-[18px]" />
                    <span>Otoritas Penyetujui / Atas Nama (Akun GA Team Backup)</span>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Disetujui Oleh / Atas Nama Siapa:
                    </label>
                    <select
                      value={selectedApproverName}
                      onChange={(e) => setSelectedApproverName(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-[12.5px] font-bold text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 cursor-pointer"
                    >
                      {gaStaffList.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                      <option value="Lainnya (Ketik Manual)">+ Ketik Nama Lain secara Manual...</option>
                    </select>
                  </div>
                  {selectedApproverName === "Lainnya (Ketik Manual)" && (
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Ketik Nama Penyetujui Manual:
                      </label>
                      <input
                        type="text"
                        value={customApproverName}
                        onChange={(e) => setCustomApproverName(e.target.value)}
                        placeholder="Contoh: Pak Agus / Bu Dewi..."
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl text-[12.5px] font-semibold text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Notes Input */}
              <div>
                <label className="block text-[11px] font-bold text-[#475569] mb-1.5">
                  Catatan Persetujuan GA (Opsional)
                </label>
                <textarea
                  value={approvalNotes}
                  onChange={(e) => setApprovalNotes(e.target.value)}
                  placeholder="Contoh: Disetujui, harap pengemudi standby 15 menit sebelum jam keberangkatan..."
                  rows={2}
                  className="w-full px-3 py-2 border border-[#e2e8f0] rounded-xl text-[13px] text-[#0f172a] bg-[#f8fafc] focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 resize-none"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3 pt-3 border-t border-[#f1f5f9]">
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setIsApproveReviewModalOpen(false);
                      setApproveReviewRequest(null);
                    }}
                    className="flex-1 sm:flex-none h-10 px-4 border border-[#e2e8f0] hover:bg-[#f8fafc] rounded-xl text-[12px] font-bold text-[#475569] transition-colors cursor-pointer"
                  >
                    Batal / Cek Ulang
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const req = approveReviewRequest;
                      setIsApproveReviewModalOpen(false);
                      setApproveReviewRequest(null);
                      handleOpenAssignModal(req);
                    }}
                    className="flex-1 sm:flex-none h-10 px-4 bg-slate-100 hover:bg-slate-200 rounded-xl text-[12px] font-bold text-slate-700 transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Icon name="edit" className="text-[15px]" />
                    Ubah Alokasi
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleConfirmApprove}
                  disabled={actionLoading}
                  className="w-full sm:w-auto h-10 px-6 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[12.5px] font-bold transition-all disabled:opacity-50 cursor-pointer shadow-sm flex items-center justify-center gap-2"
                >
                  {actionLoading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Memproses...</span>
                    </>
                  ) : (
                    <>
                      <Icon name="check_circle" className="text-[17px]" />
                      <span>Setujui & Terbitkan Jadwal</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Quick Modal: Ubah Supir & Kendaraan Sesi Penjemputan */}
      {isReassignReturnModalOpen && reassignTargetRequest && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto animate-fadein">
          <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden border border-[#e2e8f0] shadow-2xl flex flex-col">
            <div className="px-6 py-4 border-b border-[#f1f5f9] flex justify-between items-center bg-[#f8fafc]">
              <div className="flex items-center gap-2">
                <Icon name="sync" className="text-lg text-blue-700" />
                <h3 className="text-[15px] font-bold text-[#0f172a]">
                  Ubah Supir Jemput #{reassignTargetRequest.id}
                </h3>
              </div>
              <button
                onClick={() => setIsReassignReturnModalOpen(false)}
                className="text-[#94a3b8] hover:text-[#64748b] cursor-pointer"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>

            <form onSubmit={handleReassignReturnSubmit} className="p-6 space-y-4">
              {reassignError && (
                <div className="p-3 bg-red-50 text-red-600 border border-red-200 rounded-xl text-[12px] font-semibold flex items-center gap-2">
                  <Icon name="error" className="text-[16px]" />
                  {reassignError}
                </div>
              )}

              <div className="p-3 bg-amber-50/80 border border-amber-200 rounded-xl space-y-1.5 text-xs text-amber-900">
                <div className="font-extrabold text-[12.5px]">{reassignTargetRequest.employee} ({reassignTargetRequest.department})</div>
                <div>Tujuan: <strong>{reassignTargetRequest.destination}</strong></div>
                <div>Rencana Jemput: <strong>{reassignTargetRequest.return_departure_time || reassignTargetRequest.endTime || "Sore"}</strong></div>
                <div>Supir Saat Ini: <strong>{reassignTargetRequest.return_driver?.name || reassignTargetRequest.driverName}</strong></div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Pilih Supir Penjemputan Baru <span className="text-red-500">*</span>
                </label>
                <select
                  required
                  value={reassignDriverId}
                  onChange={(e) => setReassignDriverId(e.target.value)}
                  className="w-full h-10 px-3 border border-slate-200 rounded-xl text-[12.5px] bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                >
                  <option value="">-- Pilih Supir Baru --</option>
                  {(availableDrivers && availableDrivers.length > 0 ? availableDrivers : drivers).map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} {d.status === "ON TRIP" ? "(On Trip)" : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Pilih Kendaraan Penjemputan (Opsional)
                </label>
                <select
                  value={reassignVehicleId}
                  onChange={(e) => setReassignVehicleId(e.target.value)}
                  className="w-full h-10 px-3 border border-slate-200 rounded-xl text-[12.5px] bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                >
                  <option value="">-- Pertahankan Mobil Saat Ini --</option>
                  {(availableVehicles && availableVehicles.length > 0 ? availableVehicles : vehicles).map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.model || v.name} ({v.plate || v.plate_number})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Alasan / Catatan Perubahan
                </label>
                <input
                  type="text"
                  placeholder="Misal: Supir pagi berhalangan jemput, digantikan Pak Bambang"
                  value={reassignNotes}
                  onChange={(e) => setReassignNotes(e.target.value)}
                  className="w-full h-10 px-3 border border-slate-200 rounded-xl text-[12.5px] bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsReassignReturnModalOpen(false)}
                  className="h-10 px-4 border border-slate-200 hover:bg-slate-50 rounded-xl text-[12px] font-bold text-slate-600 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={reassignLoading}
                  className="h-10 px-5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-[12px] font-bold transition-all disabled:opacity-50 flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  {reassignLoading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <>
                      <Icon name="check" className="text-[16px]" />
                      <span>Simpan Supir Jemput</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Alokasi Perjalanan Gabungan (Shared Ride) */}
      {isPoolModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden border border-slate-200 animate-in fade-in zoom-in duration-200">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-indigo-900 text-white">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-indigo-700 flex items-center justify-center">
                  <Icon name="groups" className="text-indigo-200 text-lg" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white tracking-wide">
                    Gabungkan Jadwal (Shared Ride)
                  </h3>
                  <p className="text-xs text-indigo-200">
                    {selectedPoolRequests.length} Permohonan Terpilih untuk 1 Kendaraan & 1 Driver
                  </p>
                </div>
              </div>
              <button 
                type="button"
                onClick={() => setIsPoolModalOpen(false)} 
                className="text-indigo-300 hover:text-white cursor-pointer"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>

            <form onSubmit={handlePoolSubmit} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              {poolError && (
                <div className="p-3 bg-red-50 text-red-600 border border-red-200 rounded-xl text-[12px] font-semibold flex items-center gap-2">
                  <Icon name="error" className="text-[16px]" />
                  {poolError}
                </div>
              )}

              {/* Ringkasan Daftar Permohonan yang Digabungkan */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1.5">
                  Daftar Permohonan yang Digabung
                </label>
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {selectedPoolRequests.map((r, idx) => (
                    <div key={r.id} className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center text-[10px] shrink-0">
                          {idx + 1}
                        </span>
                        <div className="truncate">
                          <div className="font-bold text-slate-800 truncate">
                            #{r.id} - {r.employee} <span className="text-slate-500 font-normal">({r.department})</span>
                          </div>
                          <div className="text-[11px] text-slate-500 truncate flex items-center gap-1">
                            <Icon name="location_on" className="text-[13px] text-blue-500" />
                            {r.destination}
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-semibold text-slate-700">{r.date}</div>
                        <div className="text-[11px] text-slate-500">{r.time || "09:00"} • {r.passengerCount || 1} org</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Form Input Alokasi 1 Driver & 1 Mobil */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Pilih Driver Utama <span className="text-red-500">*</span>
                  </label>
                  <select
                    required
                    value={poolDriverId}
                    onChange={(e) => setPoolDriverId(e.target.value)}
                    className="w-full h-10 px-3 border border-slate-200 rounded-xl text-xs bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold"
                  >
                    <option value="">-- Pilih Supir Rombongan --</option>
                    {(availableDrivers && availableDrivers.length > 0 ? availableDrivers : drivers).map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} {d.status === "ON TRIP" ? "(On Trip)" : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Pilih Kendaraan Utama <span className="text-red-500">*</span>
                  </label>
                  <select
                    required
                    value={poolVehicleId}
                    onChange={(e) => setPoolVehicleId(e.target.value)}
                    className="w-full h-10 px-3 border border-slate-200 rounded-xl text-xs bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold"
                  >
                    <option value="">-- Pilih Kendaraan Rombongan --</option>
                    {(availableVehicles && availableVehicles.length > 0 ? availableVehicles : vehicles).map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.model || v.name} ({v.plate || v.plate_number})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Mode Operasional */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Mode Operasional Perjalanan
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setPoolTripMode("standby")}
                    className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                      poolTripMode === "standby"
                        ? "border-indigo-600 bg-indigo-50/50 text-indigo-900 ring-1 ring-indigo-600"
                        : "border-slate-200 hover:bg-slate-50 text-slate-700"
                    }`}
                  >
                    <div className="font-bold text-xs">Standby Seharian</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Driver & mobil mendampingi rombongan hingga seluruh kegiatan selesai.
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPoolTripMode("split_drop_pickup")}
                    className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                      poolTripMode === "split_drop_pickup"
                        ? "border-indigo-600 bg-indigo-50/50 text-indigo-900 ring-1 ring-indigo-600"
                        : "border-slate-200 hover:bg-slate-50 text-slate-700"
                    }`}
                  >
                    <div className="font-bold text-xs">Antar & Jemput Terpisah</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Driver kembali ke pabrik setelah antar; penjemputan dapat dijadwalkan fleksibel.
                    </div>
                  </button>
                </div>
              </div>

              {/* Sesi Penjemputan jika Split Trip */}
              {poolTripMode === "split_drop_pickup" && (
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                  <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Icon name="swap_horiz" className="text-indigo-600 text-sm" />
                    Konfigurasi Penjemputan (Sesi 2)
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Driver Penjemputan
                      </label>
                      <select
                        value={poolReturnDriverId}
                        onChange={(e) => setPoolReturnDriverId(e.target.value)}
                        className="w-full h-9 px-3 border border-slate-200 rounded-lg text-xs bg-white font-medium"
                      >
                        <option value="">-- Sama dengan Driver Antar --</option>
                        {(availableDrivers && availableDrivers.length > 0 ? availableDrivers : drivers).map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name} {d.status === "ON TRIP" ? "(On Trip)" : ""}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Kendaraan Penjemputan
                      </label>
                      <select
                        value={poolReturnVehicleId}
                        onChange={(e) => setPoolReturnVehicleId(e.target.value)}
                        className="w-full h-9 px-3 border border-slate-200 rounded-lg text-xs bg-white font-medium"
                      >
                        <option value="">-- Sama dengan Kendaraan Antar --</option>
                        {(availableVehicles && availableVehicles.length > 0 ? availableVehicles : vehicles).map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.model || v.name} ({v.plate || v.plate_number})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* Catatan Operasional */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Catatan Operasional Rombongan (Opsional)
                </label>
                <textarea
                  value={poolNotes}
                  onChange={(e) => setPoolNotes(e.target.value)}
                  placeholder="Contoh: Rombongan berangkat bersama pukul 08:00, titik kumpul di Lobby Utama..."
                  rows={2}
                  className="w-full p-2.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsPoolModalOpen(false)}
                  className="h-10 px-4 border border-slate-200 hover:bg-slate-50 rounded-xl text-[12px] font-bold text-slate-600 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={poolLoading || !poolDriverId || !poolVehicleId}
                  className="h-10 px-5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[12px] font-bold transition-all disabled:opacity-50 flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  {poolLoading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Memproses Rombongan...</span>
                    </>
                  ) : (
                    <>
                      <Icon name="check" className="text-[16px]" />
                      <span>Tugaskan & Buat Rombongan</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Master Data GA Team Approvers Modal */}
      <GaTeamApproverMasterModal
        isOpen={isMasterModalOpen}
        onClose={() => setIsMasterModalOpen(false)}
        onUpdated={fetchGaApproversMaster}
      />

      {/* Premium Success Toast Alert */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 bg-slate-900 text-white px-5 py-3.5 rounded-2xl shadow-2xl flex items-center gap-3 z-50 border border-slate-800 animate-fadein">
          <Icon name="check_circle" className="text-emerald-500 text-[20px]" />
          <span className="text-[13px] font-bold tracking-wide">{toastMessage}</span>
        </div>
      )}

      {/* Build Stamp for Verification */}
      <div className="text-[10px] text-slate-400 text-right mt-4 pr-4 font-mono pb-4">
        Build Version: 2026-09-23-v26 (Dedicated GA Team Approver Master Data Module)
      </div>
    </Layout>
  );
}