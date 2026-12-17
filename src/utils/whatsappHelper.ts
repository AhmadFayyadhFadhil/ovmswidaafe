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
 * Polite Indonesian WhatsApp message & link for contacting an assigned Driver.
 */
export function buildDriverWaUrl(params: {
  name: string;
  phone?: string | null;
  requestId: string | number;
  destination?: string;
  schedule?: string;
}): string {
  const greeting = getIndonesianGreeting();
  const parsed = normalizeWhatsAppPhone(params.phone);
  const details = [
    params.destination ? `Tujuan: ${params.destination}` : "",
    params.schedule ? `Jadwal: ${params.schedule}` : "",
  ]
    .filter(Boolean)
    .join(", ");

  const message =
    `Selamat ${greeting} Pak ${params.name}, saya pemohon dari permohonan kendaraan #REQ-${params.requestId} PT Widatra Bhakti` +
    (details ? ` (${details})` : "") +
    `. Mohon koordinasinya ya Pak, terima kasih.`;

  const encoded = encodeURIComponent(message);
  return parsed ? `https://wa.me/${parsed.waNumber}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}
