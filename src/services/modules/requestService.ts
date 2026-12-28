import { apiClient } from '../api/api';
import type { FleetRequest } from '../../types';
import type { ApiResponse } from '../../types/api';
import { ENDPOINTS } from '../../constants/endpoints';
import { formatDate } from '../../utils/formatDate';

export interface ScheduledRequestSummary {
  id: number;
  date: string;
  date_label: string;
  start_time: string;
  end_time: string;
  time_range: string;
  trip_mode: string;
  return_departure_time?: string | null;
  destination_city?: string | null;
  department_name?: string | null;
  vehicle_name: string;
  driver_name: string;
  is_external: boolean;
  status: string;
  status_label: string;
  is_scheduled: boolean;
}

export interface SlotAvailabilityResult {
  is_full: boolean;
  vehicle_full: boolean;
  driver_full: boolean;
  total_vehicles: number;
  used_vehicles: number;
  available_vehicles: number;
  total_drivers: number;
  used_drivers: number;
  available_drivers: number;
  conflicting_requests_count: number;
  window_label: string;
  message: string;
  scheduled_requests?: ScheduledRequestSummary[];
}

function mapStatus(backendStatus: string): "APPROVED" | "PENDING" | "ONGOING" | "COMPLETED" | "REJECTED" | "CANCELLED" {
  switch (backendStatus) {
    case 'completed':
      return 'COMPLETED';
    case 'rejected':
      return 'REJECTED';
    case 'cancelled':
      return 'CANCELLED';
    case 'on_going':
      return 'ONGOING';
    case 'driver_assigned':
    case 'approved_hrd_ga':
    case 'approved_hrd':
      return 'APPROVED';
    case 'submitted':
    case 'approved_department':
    case 'waiting_driver':
    case 'assigned_by_ga':
    default:
      return 'PENDING';
  }
}

function mapPriority(backendPriority: string): "HIGH" | "URGENT" | "NORMAL" | "LOW" {
  switch (backendPriority) {
    case 'Critical':
      return 'URGENT';
    case 'Urgent':
      return 'HIGH';
    case 'Normal':
    default:
      return 'NORMAL';
  }
}

function parseDateTime(dtStr: string | undefined) {
  if (!dtStr) return { date: '', time: '' };

  let d: Date | null = null;
  if (dtStr.includes('T') || dtStr.includes('Z') || dtStr.includes('+')) {
    d = new Date(dtStr);
  } else if (dtStr.includes(' ')) {
    d = new Date(dtStr.replace(' ', 'T'));
  } else {
    d = new Date(dtStr);
  }

  if (!d || isNaN(d.getTime())) {
    let datePart = '';
    let timePart = '';

    if (dtStr.includes('T')) {
      const parts = dtStr.split('T');
      datePart = parts[0];
      if (parts[1]) {
        timePart = parts[1].substring(0, 5);
      }
    } else if (dtStr.includes(' ')) {
      const parts = dtStr.split(' ');
      datePart = parts[0];
      if (parts[1]) {
        timePart = parts[1].substring(0, 5);
      }
    } else {
      datePart = dtStr;
    }

    const dateSubparts = datePart.split('-');
    if (dateSubparts.length === 3) {
      let day = dateSubparts[2];
      let monthStr = dateSubparts[1];
      let year = dateSubparts[0];
      
      if (year.length < 4 && day.length === 4) {
        day = dateSubparts[0];
        year = dateSubparts[2];
      }
      
      const dayNum = parseInt(day, 10);
      const monthIndex = parseInt(monthStr, 10) - 1;
      const monthNames = [
        'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
        'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
      ];
      const monthName = monthNames[monthIndex] || monthStr;
      datePart = `${dayNum} ${monthName} ${year}`;
    }

    return { date: datePart, time: timePart };
  }

  const dayNum = d.getDate();
  const monthNames = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];
  const monthName = monthNames[d.getMonth()] || '';
  const year = d.getFullYear();
  const datePart = `${dayNum} ${monthName} ${year}`;

  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const timePart = `${hours}:${minutes}`;

  return { date: datePart, time: timePart };
}

export function mapRequestFromBackend(r: any): FleetRequest {
  const start = parseDateTime(r.start_time);
  const end = parseDateTime(r.end_time);
  const formattedStart = formatDate(r.start_time);
  const formattedEnd = formatDate(r.end_time);

  return {
    id: String(r.id),
    employee: r.requested_by?.name || 'Staff',
    email: r.requested_by?.email || '',
    userPhone: r.requested_by?.phone || '',
    user_id: r.user_id ? String(r.user_id) : (r.requested_by?.id ? String(r.requested_by.id) : null),
    userId: r.user_id ? String(r.user_id) : (r.requested_by?.id ? String(r.requested_by.id) : null),
    requestedById: r.requested_by?.id ? String(r.requested_by.id) : (r.user_id ? String(r.user_id) : null),
    requested_by: r.requested_by || null,
    department: r.department_name || r.department?.name || (typeof r.department === 'string' ? r.department : null) || 'General Affairs & HRD',
    destination: `${r.destination_city || ''}${r.destination_place ? ' - ' + r.destination_place : ''}`,
    vehicleModel: r.vehicle_model || r.operational_trip?.vehicle?.name || r.vehicle?.name || 'Not Assigned',
    driverName: r.driver_name || r.operational_trip?.driver?.name || r.driver?.name || 'Not Assigned',
    driverPhone: r.driver?.phone || r.operational_trip?.driver?.phone || '',
    driverId: r.driver_id ?? r.driver?.id ?? r.operational_trip?.driver?.id ?? null,
    driver_id: r.driver_id ?? r.driver?.id ?? r.operational_trip?.driver?.id ?? null,
    rating: r.rating || null,
    ratingNotes: r.rating_notes || '',
    ratedAt: r.rated_at || null,
    vehicleId: r.vehicle_id ?? r.vehicle?.id ?? r.operational_trip?.vehicle?.id ?? null,
    vehicle_id: r.vehicle_id ?? r.vehicle?.id ?? r.operational_trip?.vehicle?.id ?? null,
    vehicle: r.vehicle || r.operational_trip?.vehicle || (Array.isArray(r.operational_trips) && r.operational_trips[0]?.vehicle) || (Array.isArray(r.itineraries) && r.itineraries[0]?.vehicle) || null,
    date: formattedStart !== '-' ? formattedStart : start.date,
    time: start.time,
    endDate: formattedEnd !== '-' ? formattedEnd : end.date,
    endTime: end.time,
    status: mapStatus(r.status),
    priority: mapPriority(r.priority),
    // data tambahan detail:
    rawDestinationCity: r.destination_city || '',
    rawDestinationPlace: r.destination_place || '',
    purpose: r.purpose || '',
    startTime: r.start_time || '',
    rawEndTime: r.end_time || '',
    estimated_duration: r.estimated_duration || null,
    is_external: !!r.is_external,
    third_party_cost: r.third_party_cost || 0,
    passengerCount: r.passenger_count || 1,
    rawPriority: r.priority || 'Normal',
    notes: r.notes || '',
    rejected_reason: r.rejected_reason || r.rejection_reason || null,
    rejectedReason: r.rejected_reason || r.rejection_reason || null,
    cancelled_by: r.cancelled_by || null,
    cancelled_by_name: r.cancelled_by_name || r.cancelled_by?.name || null,
    cancelledByName: r.cancelled_by_name || r.cancelled_by?.name || null,
    passengers: r.passengers || [],
    // data tambahan alur persetujuan:
    canApprove: !!r.can_approve,
    canReject: !!r.can_reject,
    dept_head_name: r.dept_head_name || null,
    dept_head_phone: r.dept_head_phone || null,
    rawStatus: r.status,
    approvals: r.approvals || [],
    qr_code_token: r.qr_code_token || '',
    security_checked_out_at: r.security_checked_out_at || null,
    security_checked_in_at: r.security_checked_in_at || null,
    security_checkout_by: r.security_checkout_by || null,
    security_checkin_by: r.security_checkin_by || null,
    security_checkout_notes: r.security_checkout_notes || null,
    security_checkin_notes: r.security_checkin_notes || null,
    additional_passengers: r.additional_passengers || null,
    additionalPassengers: r.additional_passengers || null,
    started_at: r.started_at || null,
    completed_at: r.completed_at || null,
    external_fleet_info: r.external_fleet_info || '',
    external_photo_url: r.external_photo_url || null,
    external_trip_type: r.external_trip_type || 'round_trip',
    external_departure_cost: r.external_departure_cost || 0,
    external_return_cost: r.external_return_cost || 0,
    external_return_fleet_info: r.external_return_fleet_info || '',
    external_return_photo_url: r.external_return_photo_url || null,
    external_driver_name: r.external_driver_name || '',
    external_license_plate: r.external_license_plate || '',
    external_return_driver_name: r.external_return_driver_name || '',
    external_return_license_plate: r.external_return_license_plate || '',
    external_provider: r.external_provider || null,

    // Second external vehicle:
    external_driver_name_2: r.external_driver_name_2 || '',
    external_license_plate_2: r.external_license_plate_2 || '',
    external_fleet_info_2: r.external_fleet_info_2 || '',
    external_photo_url_2: r.external_photo_url_2 || null,
    external_departure_cost_2: r.external_departure_cost_2 || 0,
    external_return_cost_2: r.external_return_cost_2 || 0,
    external_return_driver_name_2: r.external_return_driver_name_2 || '',
    external_return_license_plate_2: r.external_return_license_plate_2 || '',
    external_return_fleet_info_2: r.external_return_fleet_info_2 || '',
    external_return_photo_url_2: r.external_return_photo_url_2 || null,
    third_party_cost_2: r.third_party_cost_2 || 0,

    itinerary_file_url: r.itinerary_file_url || null,
    itineraries: r.itineraries || [],
    is_overtime: !!r.is_overtime,
    overtime_minutes: r.overtime_minutes || 0,
    overtime_formatted: r.overtime_formatted || null,

    assignments: r.assignments || [],
    operational_trips: r.operational_trips || [],
    ga_approved_by_name: r.ga_approved_by_name || r.ga_approved_name || null,
    ga_approval_source: r.ga_approval_source || (r.role === 'ga_team' ? 'ga_team' : 'primary'),
    start_km: r.start_km ?? r.operational_trip?.start_km ?? (Array.isArray(r.operational_trips) && r.operational_trips[0]?.start_km) ?? (Array.isArray(r.itineraries) && r.itineraries[0]?.start_km) ?? null,
    end_km: r.end_km ?? r.operational_trip?.end_km ?? (Array.isArray(r.operational_trips) && r.operational_trips[0]?.end_km) ?? (Array.isArray(r.itineraries) && r.itineraries[r.itineraries.length - 1]?.end_km) ?? null,
    total_km: r.total_km ?? r.operational_trip?.total_km ?? (Array.isArray(r.operational_trips) && r.operational_trips[0]?.total_km) ?? null,
    start_time: r.start_time || '',
    end_time: r.end_time || '',
    created_at: r.created_at || '',
    ga_approval_display_text: r.ga_approval_display_text || (
      r.ga_approval_source === 'ga_team' || r.role === 'ga_team'
        ? `Disetujui oleh GA Team oleh ${r.ga_approved_by_name || r.ga_approved_name || 'Tim GA Operasional'}`
        : `Disetujui oleh GA Coordinator (${r.ga_approved_by_name || r.ga_approved_name || 'Melodi Bella Astria'})`
    ),
    pending_previous_trip: r.pending_previous_trip || null,

    // Split Drop & Pickup mapping:
    trip_mode: r.trip_mode || 'standby',
    departure_start_km: r.departure_start_km ?? r.start_km ?? null,
    departure_end_km: r.departure_end_km ?? ((r.departure_checked_in_at || (r.trip_mode === 'split_drop_pickup' && r.security_checked_in_at && !r.return_checked_out_at)) ? r.end_km : null),
    departure_total_km: r.departure_total_km ?? null,
    departure_checked_out_at: r.departure_checked_out_at || (r.trip_mode === 'split_drop_pickup' ? r.security_checked_out_at : null),
    departure_checked_in_at: r.departure_checked_in_at || (r.trip_mode === 'split_drop_pickup' && !r.return_checked_out_at ? r.security_checked_in_at : null),
    departure_checkout_by: r.departure_checkout_by || (r.trip_mode === 'split_drop_pickup' ? r.security_checkout_by : null),
    departure_checkin_by: r.departure_checkin_by || (r.trip_mode === 'split_drop_pickup' && !r.return_checked_out_at ? r.security_checkin_by : null),

    return_departure_time: r.return_departure_time || null,
    return_driver_id: r.return_driver_id || null,
    return_driver: r.return_driver || null,
    return_vehicle_id: r.return_vehicle_id || null,
    return_vehicle: r.return_vehicle || null,
    return_start_km: r.return_start_km ?? null,
    return_end_km: r.return_end_km ?? null,
    return_total_km: r.return_total_km ?? null,
    return_checked_out_at: r.return_checked_out_at || null,
    return_checked_in_at: r.return_checked_in_at || null,
    return_checkout_by: r.return_checkout_by || null,
    return_checkin_by: r.return_checkin_by || null,
    return_reassigned_at: r.return_reassigned_at || null,
    return_reassigned_by: r.return_reassigned_by || null,
    return_reassigned_by_name: r.return_reassigned_by_name || null,
    return_notes: r.return_notes || null,
    active_leg_stage: r.active_leg_stage || null,
    split_trip_stage: r.split_trip_stage || null,
    split_trip_status_label: r.split_trip_status_label || null,

    // Multi-Request Pooling / Shared Ride:
    is_pooled: !!r.is_pooled,
    pool_group_id: r.pool_group_id || null,
    return_pool_group_id: r.return_pool_group_id || null,
    master_pool_qr: r.master_pool_qr || null,
    chained_from_request_id: r.chained_from_request_id || null,
    chained_from_end_km: r.chained_from_end_km ?? null,
    pooled_requests: Array.isArray(r.pooled_requests) ? r.pooled_requests : [],
  } as any;
}

let requestCache: { data: ApiResponse<FleetRequest[]>; timestamp: number; key: string } | null = null;
const REQUEST_CACHE_TTL_MS = 15000; // 15 seconds short TTL cache

export const requestService = {
  clearCache: () => {
    requestCache = null;
  },
  getAll: async (params?: any): Promise<ApiResponse<FleetRequest[]>> => {
    const key = JSON.stringify(params || {});
    const now = Date.now();

    if (requestCache && requestCache.key === key && (now - requestCache.timestamp < REQUEST_CACHE_TTL_MS)) {
      return requestCache.data;
    }

    const res = await apiClient.get<any>(ENDPOINTS.REQUESTS, { params });
    const list = Array.isArray(res.data?.data) ? res.data.data : [];
    
    const mapped = list.map((r: any) => mapRequestFromBackend(r));

    Object.defineProperty(mapped, 'pagination', {
      value: {
        total: res.data?.pagination?.total ?? mapped.length,
        perPage: res.data?.pagination?.per_page ?? 15,
        currentPage: res.data?.pagination?.current_page ?? 1,
        lastPage: res.data?.pagination?.last_page ?? 1,
        from: res.data?.pagination?.from ?? null,
        to: res.data?.pagination?.to ?? null,
      },
      writable: true,
      enumerable: false,
      configurable: true
    });

    const response: ApiResponse<FleetRequest[]> = {
      data: mapped,
      message: res.data?.message
    };

    requestCache = { data: response, timestamp: now, key };
    return response;
  },
  getById: async (id: string): Promise<ApiResponse<FleetRequest>> => {
    const res = await apiClient.get<any>(`${ENDPOINTS.REQUESTS}/${id}`);
    return {
      data: mapRequestFromBackend(res.data?.data),
      message: res.data?.message
    };
  },
  create: async (request: any): Promise<ApiResponse<FleetRequest>> => {
    requestCache = null;
    let payload: any;
    if (request.destination_city && request.start_time) {
      // It's already the detailed/raw payload format
      payload = request;
    } else {
      // It's the legacy FleetRequest format
      const destParts = request.destination.split(' - ');
      const city = destParts[0] || 'Jakarta';
      const place = destParts[1] || destParts[0] || 'Office';
      
      let startTimeStr = '';
      try {
        const parsedDate = new Date(request.date);
        if (isNaN(parsedDate.getTime()) || parsedDate.getTime() < Date.now()) {
          const tomorrow = new Date();
          tomorrow.setDate(tomorrow.getDate() + 1);
          tomorrow.setHours(9, 0, 0, 0);
          startTimeStr = tomorrow.toISOString().replace('T', ' ').substring(0, 19);
        } else {
          const timeParts = (request.time || '09:00').split(':');
          parsedDate.setHours(parseInt(timeParts[0]) || 9, parseInt(timeParts[1]) || 0, 0, 0);
          startTimeStr = parsedDate.toISOString().replace('T', ' ').substring(0, 19);
        }
      } catch {
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        tomorrow.setHours(9, 0, 0, 0);
        startTimeStr = tomorrow.toISOString().replace('T', ' ').substring(0, 19);
      }
      
      let priorityVal = 'Normal';
      if (request.priority === 'URGENT') priorityVal = 'Critical';
      else if (request.priority === 'HIGH') priorityVal = 'Urgent';
      else if (request.priority === 'NORMAL') priorityVal = 'Normal';
      
      payload = {
        department_id: request.department || 'IT',
        destination_city: city,
        destination_place: place,
        purpose: 'Operational Trip for ' + (request.employee || 'Staff'),
        start_time: startTimeStr,
        end_time: null,
        passenger_count: 1,
        priority: priorityVal,
        notes: 'Created via Frontend Dashboard',
        passengers: [
          { name: request.employee || 'Staff Member', department_id: request.department || 'IT' }
        ]
      };
    }
    
    let finalPayload: any = payload;
    const hasItineraryFile = request.itinerary_file && request.itinerary_file instanceof File;
    if (hasItineraryFile) {
      const formData = new FormData();
      Object.keys(payload).forEach(key => {
        if (payload[key] === null || payload[key] === undefined) return;
        if (key === 'passengers' || key === 'itineraries') {
          formData.append(key, JSON.stringify(payload[key]));
        } else if (key === 'itinerary_file') {
          if (payload[key] instanceof File) {
            formData.append(key, payload[key]);
          }
        } else {
          formData.append(key, payload[key]);
        }
      });
      finalPayload = formData;
    } else {
      delete payload.itinerary_file;
    }
    
    const res = await apiClient.post<any>(ENDPOINTS.REQUESTS, finalPayload);
    const r = res.data?.data;
    
    return {
      data: mapRequestFromBackend(r || request),
      message: res.data?.message
    };
  },
  update: async (id: string, request: any): Promise<ApiResponse<FleetRequest>> => {
    requestCache = null;
    let payload: any = {};
    if (request.destination_city && request.start_time) {
      payload = request;
    } else {
      if (request.department) payload.department_id = request.department;
      if (request.destination) {
        const parts = request.destination.split(' - ');
        payload.destination_city = parts[0] || 'Jakarta';
        payload.destination_place = parts[1] || parts[0] || 'Office';
      }
    }
    
    const res = await apiClient.put<any>(`${ENDPOINTS.REQUESTS}/${id}`, payload);
    return {
      data: mapRequestFromBackend(res.data?.data),
      message: res.data?.message
    };
  },
  approve: async (id: string, notes?: string, role?: string, approvedByName?: string): Promise<ApiResponse<FleetRequest | undefined>> => {
    requestCache = null;
    const res = await apiClient.post<any>(`${ENDPOINTS.REQUESTS}/${id}/approve`, { notes, role, approved_by_name: approvedByName });
    return {
      data: res.data?.data ? mapRequestFromBackend(res.data.data) : undefined,
      message: res.data?.message
    };
  },
  reject: async (id: string, notes?: string): Promise<ApiResponse<void>> => {
    requestCache = null;
    const res = await apiClient.post<any>(`${ENDPOINTS.REQUESTS}/${id}/reject`, { notes });
    return {
      data: undefined,
      message: res.data?.message
    };
  },
  start: async (id: string): Promise<ApiResponse<void>> => {
    requestCache = null;
    const res = await apiClient.post<any>(`${ENDPOINTS.REQUESTS}/${id}/start`);
    return {
      data: undefined,
      message: res.data?.message
    };
  },
  complete: async (id: string, endKm?: number, forceConfirm?: boolean): Promise<ApiResponse<void>> => {
    requestCache = null;
    const payload: any = {};
    if (endKm !== undefined) payload.end_km = endKm;
    if (forceConfirm) payload.force_confirm = true;
    const res = await apiClient.post<any>(`${ENDPOINTS.REQUESTS}/${id}/complete`, payload);
    return {
      data: undefined,
      message: res.data?.message
    };
  },
  recordStartKm: async (id: string, startKm: number): Promise<ApiResponse<any>> => {
    requestCache = null;
    const res = await apiClient.post<any>(`${ENDPOINTS.REQUESTS}/${id}/record-start-km`, { start_km: startKm });
    return {
      data: res.data?.data ? mapRequestFromBackend(res.data.data) : undefined,
      message: res.data?.message
    };
  },
  recordEndKm: async (id: string, endKm: number, forceConfirm?: boolean): Promise<ApiResponse<any>> => {
    requestCache = null;
    const payload: any = { end_km: endKm };
    if (forceConfirm) payload.force_confirm = true;
    const res = await apiClient.post<any>(`${ENDPOINTS.REQUESTS}/${id}/record-end-km`, payload);
    return {
      data: res.data?.data ? mapRequestFromBackend(res.data.data) : undefined,
      message: res.data?.message
    };
  },
  delete: async (id: string, reason?: string): Promise<ApiResponse<void>> => {
    requestCache = null;
    const finalReason = reason && reason.trim().length >= 3 ? reason.trim() : 'Dibatalkan oleh pemohon / koordinator';
    const queryParam = encodeURIComponent(finalReason);
    const res = await apiClient.delete<any>(`${ENDPOINTS.REQUESTS}/${id}?rejected_reason=${queryParam}`, {
      data: { rejected_reason: finalReason }
    });
    return {
      data: undefined,
      message: res.data?.message
    };
  },
  storeDailyAssignments: async (id: string, dailyAssignments: any[]): Promise<ApiResponse<FleetRequest>> => {
    requestCache = null;
    const res = await apiClient.post<any>(`${ENDPOINTS.REQUESTS}/${id}/daily-assignments`, {
      daily_assignments: dailyAssignments
    });
    return {
      data: mapRequestFromBackend(res.data?.data),
      message: res.data?.message
    };
  },
  rateDriver: async (id: string | number, ratingData: { rating: number; rating_notes?: string }): Promise<ApiResponse<FleetRequest>> => {
    requestCache = null;
    const res = await apiClient.post<any>(`${ENDPOINTS.REQUESTS}/${id}/rate-driver`, ratingData);
    return {
      data: mapRequestFromBackend(res.data?.data),
      message: res.data?.message
    };
  },
  reassignReturnDriver: async (id: string | number, payload: { return_driver_id: number; return_vehicle_id?: number; notes?: string }): Promise<ApiResponse<FleetRequest>> => {
    requestCache = null;
    const res = await apiClient.post<any>(`${ENDPOINTS.REQUESTS}/${id}/reassign-return-driver`, payload);
    return {
      data: mapRequestFromBackend(res.data?.data),
      message: res.data?.message
    };
  },
  poolReturn: async (payload: { request_ids: number[]; return_driver_id: number; return_vehicle_id?: number; notes?: string }): Promise<ApiResponse<FleetRequest[]>> => {
    requestCache = null;
    const res = await apiClient.post<any>(`${ENDPOINTS.REQUESTS}/pool-return`, payload);
    return {
      data: Array.isArray(res.data?.data) ? res.data.data.map(mapRequestFromBackend) : [],
      message: res.data?.message
    };
  },
  checkAvailability: async (payload: { start_time: string; end_time?: string | null; itineraries?: any[] }): Promise<SlotAvailabilityResult> => {
    const res = await apiClient.post<any>(`${ENDPOINTS.REQUESTS}/check-availability`, payload);
    return res.data?.data;
  },
  resetStart: async (id: string | number, reason: string): Promise<ApiResponse<FleetRequest>> => {
    requestCache = null;
    const res = await apiClient.post<any>(`${ENDPOINTS.REQUESTS}/${id}/reset-start`, { reason });
    return {
      data: mapRequestFromBackend(res.data?.data),
      message: res.data?.message,
    };
  },
};

