import type { FleetRequest } from "@/types";

const DUMMY_PHONES = new Set(["081234567890", "081398765432", "6281234567890", "6281398765432"]);

/**
 * Normalize Indonesian phone number for wa.me links (e.g. 0812... -> 62812...).
 * Returns null when phone is missing, too short, or a placeholder dummy value.
 */
export function normalizeWhatsAppPhone(phone?: string | null): { display: string; waNumber: string } | null {
  if (!phone) return null;
  const digits = String(phone).replace(/\D/g, "");
  if (digits.length < 8 || DUMMY_PHONES.has(digits)) {
    return null;
  }

  const display = digits.startsWith("62")
    ? "0" + digits.slice(2)
    : digits.startsWith("0")
    ? digits
    : "0" + digits;

  const waNumber = digits.startsWith("62")
    ? digits
    : digits.startsWith("0")
    ? `62${digits.slice(1)}`
    : `62${digits}`;

  return { display, waNumber };
}

/**
 * Time-aware greeting in Indonesian (pagi / siang / sore / malam).
 */
export function getIndonesianGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 11) return "pagi";
  if (hour < 15) return "siang";
  if (hour < 18) return "sore";
  return "malam";
}

/**
 * Direct approval deep-link to Approver portal for a specific request ID.
 */
export function buildApproverApprovalLink(requestId: string | number): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "https://ovms.widatra.com";
  return `${origin}/approver/requests?open_request=${requestId}`;
}

/**
 * Polite Indonesian WhatsApp message for Department Head approval reminder.
 */
export function buildApproverReminderText(req: Partial<FleetRequest> & { id: string | number }): string {
  const greeting = getIndonesianGreeting();
  const rawHeadName = req.dept_head_name?.trim();
  const salutation = rawHeadName ? `Bapak/Ibu ${rawHeadName}` : "Bapak/Ibu Kepala Departemen";
  const requester = req.employee || "Staf";
  const destination = req.destination || "-";
  const schedule = [req.date, req.time ? `${req.time} WIB` : ""].filter(Boolean).join(", ") || "-";
  const purpose = req.purpose || "-";
  const approvalLink = buildApproverApprovalLink(req.id);

  return [
    `Selamat ${greeting} ${salutation},`,
    "",
    `Mohon izin menginformasikan pengajuan kendaraan operasional *#REQ-${req.id}* atas nama *${requester}*:`,
    `• Tujuan: ${destination}`,
    `• Jadwal: ${schedule}`,
    `• Keperluan: ${purpose}`,
    "",
    `Untuk meninjau dan menyetujui langsung, silakan mengakses tautan berikut:`,
    approvalLink,
    "",
    `Terima kasih banyak atas perhatian dan waktunya.`,
  ].join("\n");
}

/**
 * Opens WhatsApp (direct to Department Head's number if available, otherwise contact picker with pre-filled text).
 */
export function buildApproverWaUrl(req: Partial<FleetRequest> & { id: string | number }): string {
  const text = encodeURIComponent(buildApproverReminderText(req));
  const parsed = normalizeWhatsAppPhone(req.dept_head_phone);
  return parsed ? `https://wa.me/${parsed.waNumber}?text=${text}` : `https://wa.me/?text=${text}`;
}

/**
 * Direct deep-link to Driver dashboard for a specific request ID.
 */
export function buildDriverPortalLink(requestId: string | number): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "https://ovms.widatra.com";
  return `${origin}/driver/dashboard?open_request=${requestId}`;
}

/**
 * Polite Indonesian WhatsApp message & link for contacting or reminding an assigned Driver.
 * Supports:
 * - "reminder" (default): scheduled trip / start KM reminder with deep-link
 * - "end_km": reminder to fill end odometer KM so the vehicle is freed for next schedule
 */
export function buildDriverWaUrl(params: {
  name: string;
  phone?: string | null;
  requestId: string | number;
  destination?: string;
  schedule?: string;
  requester?: string;
  vehicleLabel?: string;
  mode?: "reminder" | "end_km";
}): string {
  const greeting = getIndonesianGreeting();
  const parsed = normalizeWhatsAppPhone(params.phone);
  const driverLink = buildDriverPortalLink(params.requestId);
  const driverName = params.name?.trim() || "Driver";

  let message: string;
  if (params.mode === "end_km") {
    const unitInfo = params.vehicleLabel ? ` (*${params.vehicleLabel}*)` : "";
    message = [
      `Selamat ${greeting} Pak ${driverName},`,
      "",
      `Mohon bantuannya untuk segera mengisi *KM Akhir* pada perjalanan *#REQ-${params.requestId}*${unitInfo} agar kendaraan dapat segera digunakan untuk jadwal berikutnya.`,
      "",
      `Buka langsung melalui tautan berikut:`,
      driverLink,
      "",
      `Terima kasih banyak Pak atas kerjasamanya.`,
    ].join("\n");
  } else {
    const lines = [
      `Selamat ${greeting} Pak ${driverName},`,
      "",
      `Mohon izin mengingatkan penugasan kendaraan *#REQ-${params.requestId}*${params.vehicleLabel ? ` (*${params.vehicleLabel}*)` : ""}:`,
    ];
    if (params.requester) lines.push(`• Pemohon: *${params.requester}*`);
    if (params.destination) lines.push(`• Tujuan: ${params.destination}`);
    if (params.schedule) lines.push(`• Jadwal: ${params.schedule}`);
    lines.push(
      "",
      `Silakan input *KM Awal* & buka QR Code melalui tautan berikut:`,
      driverLink,
      "",
      `Terima kasih Pak, mohon koordinasinya.`,
    );
    message = lines.join("\n");
  }

  const encoded = encodeURIComponent(message);
  return parsed ? `https://wa.me/${parsed.waNumber}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}
