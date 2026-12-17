export type Tab =
  | "Dashboard"
  | "Vehicle Management"
  | "Driver Management"
  | "Request Monitoring"
  | "Vehicle Schedule"
  | "Reports & Analytics"
  | "User Management"
  | "Role Management"
  | "Notification Center"
  | "Audit Logs"
  | "System Settings";

export interface Vehicle {
  id: string;
  model: string;
  plate: string;
  type: string;
  driverId: string;
  driverName: string;
  status: "AVAILABLE" | "IN TRANSIT";
  battery: number; // percentage
  fuelType: "Electric" | "Diesel" | "Hybrid" | "Gasoline";
  odometer: number; // km
  nextMaint: string; // date or "OVERDUE"
  imageType: "tesla" | "truck" | "rav4" | "ranger" | "generic";
  vin?: string;
  photoUrl?: string;
  backendStatus?: string;
  capacity?: number;
  stnkPhotoUrl?: string;
}

export interface Driver {
  id: string;
  nik?: string;
  simNumber?: string;
  simType?: string;
  simExpiryDate?: string;
  simStatus?: "valid" | "expiring_soon" | "expired" | "not_set";
  simExpiryDaysLeft?: number | null;
  name: string;
  status: "AVAILABLE" | "ON DUTY" | "OFF DUTY" | "ASSIGNED";
  licenseType: string;
  licenseExpiry: string;
  performance: number; // e.g. 4.8
  assignedVehicleId?: string;
  avatarUrl?: string;
  simPhotoUrl?: string;
  phone?: string;
  email?: string;
  department?: string;
  department_id?: string;
}

export interface FleetRequest {
  id: string;
  employee: string;
  email?: string;
  userPhone?: string;
  driverPhone?: string;
  rating?: number | null;
  ratingNotes?: string;
  ratedAt?: string | null;
  requestedById?: string | null;
  department: string;
  destination: string;
  vehicleModel: string;
  driverName: string;
  date: string;
  time?: string;
  status: "APPROVED" | "PENDING" | "ONGOING" | "COMPLETED" | "REJECTED" | "CANCELLED";
  priority: "HIGH" | "URGENT" | "NORMAL" | "LOW";
  canApprove?: boolean;
  canReject?: boolean;
  dept_head_name?: string | null;
  dept_head_phone?: string | null;
  rawStatus?: string;
  is_external?: boolean;
  approvals?: any[];
  passengers?: any[];
  purpose?: string;
  startTime?: string;
  passengerCount?: number;
  notes?: string;
  driverId?: string | number | null;
  security_checked_out_at?: string | null;
  security_checked_in_at?: string | null;
  security_checkout_by?: string | null;
  security_checkin_by?: string | null;
  security_checkout_notes?: string | null;
  security_checkin_notes?: string | null;
  additional_passengers?: string | null;
  additionalPassengers?: string | null;
  started_at?: string | null;
  completed_at?: string | null;
  qr_code_token?: string;
  external_fleet_info?: string;
  external_photo_url?: string | null;
  external_trip_type?: "round_trip" | "one_way";
  external_departure_cost?: number;
  external_return_cost?: number;
  external_return_fleet_info?: string;
  external_return_photo_url?: string | null;
  external_driver_name?: string;
  external_license_plate?: string;
  external_return_driver_name?: string;
  external_return_license_plate?: string;
  external_provider?: string | null;

  // Second external vehicle:
  external_driver_name_2?: string;
  external_license_plate_2?: string;
  external_fleet_info_2?: string;
  external_photo_url_2?: string | null;
  external_departure_cost_2?: number;
  external_return_cost_2?: number;
  external_return_driver_name_2?: string;
  external_return_license_plate_2?: string;
  external_return_fleet_info_2?: string;
  external_return_photo_url_2?: string | null;
  third_party_cost_2?: number;

  itinerary_file_url?: string | null;
  itineraries?: RequestItinerary[];
  is_overtime?: boolean;
  overtime_minutes?: number;
  overtime_formatted?: string | null;
  operational_trips?: OperationalTrip[];
  ga_approved_by_name?: string;
  ga_approval_source?: 'primary' | 'ga_team';
  ga_approval_display_text?: string;
  pending_previous_trip?: {
    is_locked: boolean;
    lock_type?: string;
    vehicle_name?: string;
    plate_number?: string;
    other_request_id?: number | string;
    other_driver_name?: string;
    message?: string;
  } | null;

  // Split Drop & Pickup (Antar & Jemput Terpisah):
  trip_mode?: "standby" | "split_drop_pickup";
  departure_start_km?: number | null;
  departure_end_km?: number | null;
  departure_total_km?: number | null;
  departure_checked_out_at?: string | null;
  departure_checked_in_at?: string | null;
  departure_checkout_by?: string | null;
  departure_checkin_by?: string | null;

  return_departure_time?: string | null;
  return_driver_id?: number | null;
  return_driver?: { id: number; name: string; email?: string; phone?: string } | null;
  return_vehicle_id?: number | null;
  return_vehicle?: { id: number; name: string; plate_number?: string; type?: string; odometer?: number } | null;
  return_start_km?: number | null;
  return_end_km?: number | null;
  return_total_km?: number | null;
  return_checked_out_at?: string | null;
  return_checked_in_at?: string | null;
  return_checkout_by?: string | null;
  return_checkin_by?: string | null;
  return_reassigned_at?: string | null;
  return_reassigned_by?: number | null;
  return_reassigned_by_name?: string | null;
  return_notes?: string | null;
  active_leg_stage?: 'departure_ready' | 'departure_ongoing' | 'return_ready' | 'return_ongoing' | 'all_completed' | null;
  split_trip_stage?: 'scheduled' | 'departure_ongoing' | 'waiting_pickup' | 'return_ongoing' | 'completed' | null;
  split_trip_status_label?: string | null;

  // Multi-Request Pooling / Shared Ride:
  is_pooled?: boolean;
  pool_group_id?: string | null;
  return_pool_group_id?: string | null;
  master_pool_qr?: string | null;
  chained_from_request_id?: number | null;
  chained_from_end_km?: number | null;
  pooled_requests?: Array<{
    id: number;
    user_name?: string;
    department_name?: string;
    destination_city?: string;
    destination_place?: string;
    purpose?: string;
    start_time?: string;
    end_time?: string;
    status?: string;
    passenger_count?: number;
    passengers?: Array<{ name: string; notes?: string }>;
    driver_id?: number | null;
    driver_name?: string | null;
    vehicle_id?: number | null;
    vehicle_name?: string | null;
    return_driver_id?: number | null;
    return_driver_name?: string | null;
    return_vehicle_id?: number | null;
    return_vehicle_name?: string | null;
    return_departure_time?: string | null;
    trip_mode?: string | null;
    notes?: string | null;
  }>;
}

export interface RequestItinerary {
  id?: number | string;
  date: string;
  morning_time?: string | null;
  morning_destination?: string | null;
  afternoon_time?: string | null;
  afternoon_destination?: string | null;
  passengers_notes?: string | null;
  additional_passengers?: string | null;
  driver_id?: number | string | null;
  driver_name?: string | null;
  vehicle_id?: number | string | null;
  vehicle_name?: string | null;
  is_external?: boolean;
  external_driver_name?: string | null;
  external_license_plate?: string | null;
  external_fleet_info?: string | null;
  third_party_cost?: number;
  security_checked_out_at?: string | null;
  security_checked_in_at?: string | null;
  status?: string;
  is_overtime?: boolean;
  overtime_minutes?: number;
  overtime_formatted?: string | null;
}

export interface OperationalTrip {
  id: number;
  driver: {
    id: number;
    name: string;
    email: string;
  };
  vehicle: {
    id: number;
    name: string;
    plate_number: string;
    type: string;
  };
  status: string;
  security_checked_out_at?: string | null;
  security_checked_in_at?: string | null;
  security_checkout_by?: string | null;
  security_checkin_by?: string | null;
  security_checkout_notes?: string | null;
  security_checkin_notes?: string | null;
  additional_passengers?: string | null;
}

export interface ScheduleItem {
  id: string;
  vehicleId: string;
  vehicleLabel: string;
  type: "Regular Mission" | "Recurring" ;
  title: string;
  driverName: string;
  startTime: string; // e.g. "09:00"
  endTime: string; // e.g. "13:00"
  dateLabel: string; // e.g. "Mon 12"
}

export interface ScheduleConflict {
  id: string;
  vehicleId: string;
  vehicleLabel: string;
  title: string;
  description: string;
  type: "overlap" | "unassigned" ;
  severity: "critical" | "warning" | "info";
  actionRequired: boolean;
}

export interface SystemNotification {
  id: string;
  title: string;
  description: string;
  timeAgo: string;
  severity: "critical" | "high" | "medium" | "low" | "info";
  category: "Operational" | "Approvals" | "Security" | "Announcements" | "System";
  isRead: boolean;
  metadata?: string;
  userInitiated?: string;
  timestamp?: string;
  actionUrl?: string;
}

export interface AuditLog {
  id: string;
  user: string;
  role: string;
  activityType: string;
  action: string;
  department: string;
  severity: "Critical" | "High" | "Normal" | "Low" | "Stable";
  ipAddress: string;
  timestamp: string;
  avatarUrl?: string;
}

export interface UserAccount {
  id: string;
  nik?: string;
  simNumber?: string;
  simType?: string;
  simExpiryDate?: string;
  simStatus?: "valid" | "expiring_soon" | "expired" | "not_set";
  simExpiryDaysLeft?: number | null;
  fullName: string;
  username: string;
  email: string;
  phone: string;
  department: string;
  position: string;
  roleName: string;
  status: "ACTIVE" | "INACTIVE" | "SUSPENDED";
  lastLogin: string;
  avatarUrl?: string;
  isDepartmentHead?: boolean;
  simPhoto?: string;
}

export interface RolePermission {
  module: string;
  view: boolean;
  create: boolean;
  edit: boolean;
  delete: boolean;
  approve: boolean;
  export: boolean;
  manage: boolean;
}

export interface Role {
  id: string;
  name: string;
  description: string;
  activePermissionsCount: number;
  permissions: RolePermission[];
}

export interface SystemConfig {
  systemName: string;
  timezone: string;
  dateFormat: string;
  systemLanguage: string;
  companyName: string;
  supportEmail: string;
  hqAddress: string;
  mfaEnabled: boolean;
  sessionTimeout: number;
  loginRetryLimit: string;
  ipWhitelist: string;
  advancedEncryption: boolean;
  companyLogo?: string;
  loginHeroImage?: string;
}
