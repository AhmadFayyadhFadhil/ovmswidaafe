import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import { formatRequestSchedule } from "./formatDate";

/**
 * EXPORT MULTI-ROW TABULAR REPORT TO PROFESSIONAL LANDSCAPE PDF USING jsPDF & AUTOTABLE
 * Publication-grade layout with company banner, filter metadata box, clean striped rows, and page numbers.
 */
export interface ExportReportPDFOptions {
  filename?: string;
  title: string;
  subtitle?: string;
  periodLabel?: string;
  departmentLabel?: string;
  statusLabel?: string;
  headers: string[];
  rows: (string | number | boolean | null | undefined)[][];
  summaryMeta?: {
    totalRequests: number;
    totalRentalCost?: number;
    totalKm?: number;
  };
}

export function exportReportToPDF(options: ExportReportPDFOptions) {
  try {
    const doc = new jsPDF({
      orientation: "landscape",
      unit: "mm",
      format: "a4",
    });

    // Top Header Banner (Navy Blue #1E3A8A)
    doc.setFillColor(30, 58, 138);
    doc.rect(0, 0, 297, 24, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text("PT. WIDATRA BHAKTI", 14, 10);

    doc.setFontSize(8.5);
    doc.setFont("helvetica", "normal");
    doc.text("OPERATIONAL VEHICLE MANAGEMENT SYSTEM (OVMS)", 14, 16);

    doc.setFontSize(8);
    doc.text(options.subtitle || "Laporan Rekapitulasi Operasional Kendaraan & Logistik", 14, 21);

    // Decorative Accent Line (Gold Accent #EAB308)
    doc.setFillColor(234, 179, 8);
    doc.rect(0, 24, 297, 1.5, "F");

    // Document Title
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(11.5);
    doc.setFont("helvetica", "bold");
    doc.text(options.title || "LAPORAN OPERASIONAL KENDARAAN", 14, 33);

    // Filter & Summary Metadata Box
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.roundedRect(14, 36, 269, 13, 2, 2, "FD");

    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.setFont("helvetica", "normal");

    const metaPeriod = `Periode: ${options.periodLabel || "Semua Waktu"}`;
    const metaDept = `Departemen: ${options.departmentLabel || "Semua Departemen"}`;
    const metaStatus = `Status: ${options.statusLabel || "Semua Status"}`;
    const metaTotal = `Total: ${options.summaryMeta?.totalRequests ?? options.rows.length} Pengajuan`;
    const metaCost = options.summaryMeta?.totalRentalCost !== undefined
      ? `Total Biaya Rental: Rp ${Number(options.summaryMeta.totalRentalCost).toLocaleString("id-ID")}`
      : "";
    const metaKm = options.summaryMeta?.totalKm !== undefined && options.summaryMeta?.totalKm > 0
      ? `Total Jarak Tempuh: ${Number(options.summaryMeta.totalKm).toLocaleString("id-ID")} KM`
      : "";

    const metaLine1 = [metaPeriod, metaDept, metaStatus].filter(Boolean).join("   |   ");
    const metaLine2 = [metaTotal, metaCost, metaKm].filter(Boolean).join("   |   ");

    doc.text(metaLine1, 18, 41);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(15, 23, 42);
    doc.text(metaLine2, 18, 46);

    // Waktu Cetak on top right of metadata card
    doc.setFontSize(7.5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 116, 139);
    doc.text(`Waktu Cetak: ${new Date().toLocaleString("id-ID")} WIB`, 280, 41, { align: "right" });

    const cleanRows = options.rows.map((row) =>
      row.map((cell) => (cell === null || cell === undefined ? "-" : String(cell)))
    );

    autoTable(doc, {
      startY: 52,
      head: [options.headers],
      body: cleanRows,
      theme: "striped",
      headStyles: {
        fillColor: [30, 58, 138],
        textColor: [255, 255, 255],
        fontStyle: "bold",
        fontSize: 7.5,
        halign: "left",
        cellPadding: { top: 2.5, bottom: 2.5, left: 2, right: 2 },
      },
      bodyStyles: {
        fontSize: 7,
        textColor: [15, 23, 42],
        cellPadding: { top: 2, bottom: 2, left: 2, right: 2 },
        lineColor: [226, 232, 240],
        lineWidth: 0.2,
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      margin: { left: 14, right: 14, bottom: 14 },
      didDrawPage: (data) => {
        const pageCount = (doc as any).internal.getNumberOfPages();
        const currentPage = (data as any).pageNumber || pageCount;
        doc.setFontSize(7);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(148, 163, 184);
        doc.text(
          "Dokumen resmi ini diterbitkan otomatis oleh Sistem OVMS PT Widatra Bhakti. Hak Cipta Dilindungi.",
          14,
          204
        );
        doc.text(`Halaman ${currentPage} dari ${pageCount}`, 283, 204, { align: "right" });
      },
    });

    const cleanFilename = options.filename?.endsWith(".pdf")
      ? options.filename
      : `${options.filename || "Laporan_Operasional_OVMS"}.pdf`;
    doc.save(cleanFilename);
  } catch (err) {
    console.error("Gagal mendownload PDF laporan:", err);
    alert("Gagal mendownload PDF laporan.");
  }
}

/**
 * EXPORT HIGH-QUALITY NATIVE EXCEL (.xlsx) USING SHEETJS
 * Generates genuine native Excel workbooks with separate columns and auto-calculated column widths.
 */
export function exportToExcel(
  filename: string,
  headers: string[],
  rows: (string | number | boolean | null | undefined)[][],
  sheetName: string = "Riwayat Operasional"
) {
  const cleanData = [
    headers,
    ...rows.map(row => row.map(cell => (cell === null || cell === undefined ? "" : cell)))
  ];

  const ws = XLSX.utils.aoa_to_sheet(cleanData);

  // Auto-calculate column widths
  const colWidths = headers.map((h, colIdx) => {
    let maxLen = String(h || "").length;
    for (const r of rows) {
      const cellVal = r[colIdx] !== null && r[colIdx] !== undefined ? String(r[colIdx]) : "";
      if (cellVal.length > maxLen) {
        maxLen = cellVal.length;
      }
    }
    return { wch: Math.min(Math.max(maxLen + 3, 12), 50) };
  });
  ws["!cols"] = colWidths;

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);

  const cleanName = filename.endsWith(".xlsx") ? filename : `${filename.replace(/\.(csv|xls)$/i, "")}.xlsx`;
  XLSX.writeFile(wb, cleanName);
}

/**
 * Exports data array to a downloadable UTF-8 CSV file (with BOM & semicolon delimiter for seamless Excel support)
 */
export function exportToCSV(filename: string, headers: string[], rows: (string | number | boolean | null | undefined)[][], delimiter: string = ";") {
  const cleanStr = (val: any) => {
    if (val === null || val === undefined) return '""';
    const str = String(val).replace(/"/g, '""');
    return `"${str}"`;
  };

  const csvContent = [
    headers.map(cleanStr).join(delimiter),
    ...rows.map(row => row.map(cleanStr).join(delimiter))
  ].join("\r\n");

  const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", filename.endsWith(".csv") ? filename : `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Extract normalized odometer metrics (KM Keluar, KM Masuk, Total Tempuh)
 * across standard, operational_trip(s), split_drop_pickup, and multi-day itinerary requests.
 */
export function extractRequestKmMetrics(req: any): {
  startKm: number | null;
  endKm: number | null;
  totalKm: number | null;
} {
  if (!req) return { startKm: null, endKm: null, totalKm: null };

  const trips = Array.isArray(req.operational_trips) ? req.operational_trips : [];
  const its = Array.isArray(req.itineraries) ? req.itineraries : [];

  const toNum = (v: any): number | null => {
    if (v === null || v === undefined || v === "") return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };

  let startKm: number | null =
    toNum(req.start_km) ??
    toNum(req.departure_start_km) ??
    toNum(req.operational_trip?.start_km) ??
    toNum(trips[0]?.start_km) ??
    toNum(its.find((it: any) => toNum(it?.start_km) !== null)?.start_km);

  let endKm: number | null =
    toNum(req.end_km) ??
    toNum(req.return_end_km) ??
    toNum(req.departure_end_km) ??
    toNum(req.operational_trip?.end_km) ??
    toNum(trips[trips.length - 1]?.end_km) ??
    toNum([...its].reverse().find((it: any) => toNum(it?.end_km) !== null)?.end_km);

  const splitSum =
    (toNum(req.departure_total_km) ?? 0) + (toNum(req.return_total_km) ?? 0);
  const itinerarySum = its.reduce((acc: number, it: any) => acc + (toNum(it?.total_km) ?? 0), 0);
  const hasItineraryTotal = its.some((it: any) => toNum(it?.total_km) !== null);

  let totalKm: number | null =
    toNum(req.total_km) ??
    (req.trip_mode === "split_drop_pickup" && splitSum > 0 ? splitSum : null) ??
    toNum(req.operational_trip?.total_km) ??
    (trips.length > 0 && trips.some((t: any) => toNum(t?.total_km) !== null)
      ? trips.reduce((acc: number, t: any) => acc + (toNum(t?.total_km) ?? 0), 0)
      : null) ??
    (hasItineraryTotal ? itinerarySum : null) ??
    (startKm !== null && endKm !== null ? Math.max(0, endKm - startKm) : null);

  return { startKm, endKm, totalKm };
}

/**
 * Helper to avoid double-counting KM on pooled (Shared Ride) requests in Excel/PDF exports.
 * Keeps all rows for per-applicant/per-department audit, marks group label, and only counts KM on the first row per pool_group_id.
 */
export function buildPoolExportHelper(list: any[]) {
  const groups = new Map<string, string[]>();
  list.forEach((r) => {
    if (!r?.pool_group_id) return;
    const key = String(r.pool_group_id);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(String(r.id));
  });

  const countedGroups = new Set<string>();

  return (r: any): { poolLabel: string; isDuplicateKm: boolean; primaryId: string | null } => {
    if (!r?.pool_group_id) {
      return { poolLabel: "-", isDuplicateKm: false, primaryId: null };
    }
    const key = String(r.pool_group_id);
    const ids = (groups.get(key) || []).slice().sort((a, b) => Number(a) - Number(b));
    if (ids.length <= 1) {
      return { poolLabel: "-", isDuplicateKm: false, primaryId: null };
    }
    const primaryId = ids[0];
    const poolLabel = `Gabungan (${ids.map((id) => `#${id}`).join(", ")})`;
    if (countedGroups.has(key)) {
      return { poolLabel, isDuplicateKm: true, primaryId };
    }
    countedGroups.add(key);
    return { poolLabel, isDuplicateKm: false, primaryId };
  };
}

/**
 * DIRECT AUTOMATIC PDF FILE DOWNLOAD FOR VEHICLE REQUEST (1-Click)
 * Generates an ultra-neat, publication-grade official PDF document with QR Code & Passenger Details.
 */
export async function exportRequestPDF(request: any) {
  try {
    const doc = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
    });

    // Top Header Banner (Navy Blue #1E3A8A)
    doc.setFillColor(30, 58, 138);
    doc.rect(0, 0, 210, 26, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(15);
    doc.setFont("helvetica", "bold");
    doc.text("PT. WIDATRA BHAKTI", 14, 11);

    doc.setFontSize(8.5);
    doc.setFont("helvetica", "normal");
    doc.text("OPERATIONAL VEHICLE MANAGEMENT SYSTEM (OVMS)", 14, 17);

    doc.setFontSize(8);
    doc.text("Dokumen Resmi Penugasan & Keputusan Perjalanan Operasional", 14, 22);

    // Decorative Accent Line (Gold Accent)
    doc.setFillColor(234, 179, 8);
    doc.rect(0, 26, 210, 1.5, "F");

    // Document Title Box (Clean without underscores)
    const reqIdStr = `REQ-${request.id}`;
    const docTitle = `SURAT TUGAS PERJALANAN OPERASIONAL (#${reqIdStr})`;

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text(docTitle, 14, 36);

    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 116, 139);
    doc.text(`Waktu Cetak: ${new Date().toLocaleString("id-ID")} WIB  |  Status: VERIFIED & OFFICIAL`, 14, 41);

    // Format Passenger List
    let passengerStr = "";
    if (Array.isArray(request.passengers) && request.passengers.length > 0) {
      const firstPicIdx = request.passengers.findIndex((p: any) => p.is_pic === true || p.is_pic === 1 || p.is_pic === "1");
      const activePicIdx = firstPicIdx !== -1 ? firstPicIdx : 0;

      passengerStr = request.passengers
        .map((p: any, i: number) => {
          const isPic = i === activePicIdx;
          const picBadge = isPic ? " (PIC Penumpang)" : "";
          const dept = p.department_name || p.department_id || request.department || "";
          return `${i + 1}. ${p.name}${dept ? ` - ${dept}` : ""}${picBadge}`;
        })
        .join("\n");
    } else {
      passengerStr = `1. ${request.employee || "Pemohon"} - ${request.department || "General"} (PIC Penumpang)`;
    }

    // Format Approvals List
    let approvalText = "";
    if (Array.isArray(request.approvals) && request.approvals.length > 0) {
      approvalText = request.approvals
        .map((app: any) => {
          const isGaTeamStep = app.role === "ga_team" || app.role === "GA Team Backup" || (app.role === "hrd_head" && request.ga_approval_source === "ga_team");
          const roleName = isGaTeamStep ? "GA Team Backup" : (app.role === "dept_head" ? "Dep Head" : "GA Head");
          let approverName = app.approver?.name || "System";
          if (isGaTeamStep) {
            const spec = request.ga_approved_by_name || request.ga_approved_name;
            approverName = spec ? `GA Team oleh ${spec}` : "GA Team Backup";
          }
          return `${roleName}: ${app.status === "approved" ? "Disetujui" : app.status} (${approverName})`;
        })
        .join("\n");
    } else {
      approvalText = request.ga_approval_display_text || `Disetujui oleh GA Coordinator (${request.ga_approved_by_name || "Melodi Bella Astria"})`;
    }

    const rawSt = String(request.rawStatus || request.status || "APPROVED").toLowerCase();
    const idnStatus = rawSt === "completed" ? "SELESAI" : (rawSt === "on_going" ? "SEDANG PERJALANAN" : (rawSt === "rejected" ? "DITOLAK" : (rawSt === "cancelled" ? "DIBATALKAN" : "DISETUJUI / TERJADWAL")));

    const tableData: [string, string][] = [
      ["ID PERMOHONAN", `#${reqIdStr}`],
      ["STATUS PERJALANAN", idnStatus],
      ["NAMA PEMOHON", `${request.employee || "-"} (${request.department || "-"})`],
      ["NO. HP / WA PEMOHON", request.userPhone || request.email || "-"],
      ["TUJUAN PERJALANAN", request.destination || "-"],
      ["JADWAL KEBERANGKATAN", formatRequestSchedule(request)],
      ["TIPE PERMOHONAN", Array.isArray(request.itineraries) && request.itineraries.length > 0 ? `Multi-Day Itinerary (${request.itineraries.length} Hari)` : (request.is_external ? "Pihak Ketiga (Sewa Eksternal)" : "Armada Internal")],
      ["DRIVER / PENGEMUDI", request.is_external ? (request.external_driver_name || "Sewa Eksternal") : (request.driverName || "Driver Internal")],
      ["KENDARAAN / ARMADA", request.is_external ? (request.external_provider ? `Sewa (${request.external_provider})` : "Sewa Eksternal") : (request.vehicleModel || "Armada Internal")],
      ["KEPERLUAN PERJALANAN", request.purpose || "-"],
      [`DAFTAR PENUMPANG (${request.passengerCount || (request.passengers?.length || 1)} ORANG)`, passengerStr],
      ["CATATAN / GA NOTES", request.notes || "-"],
      ["RIWAYAT PERSETUJUAN", approvalText],
    ];

    const { startKm: fallbackStartKm, endKm: fallbackEndKm, totalKm: fallbackTotalKm } = extractRequestKmMetrics(request);

    if (fallbackStartKm !== null || fallbackEndKm !== null) {
      const startKmStr = fallbackStartKm !== null ? `${Number(fallbackStartKm).toLocaleString('id-ID')} km` : '-';
      const endKmStr = fallbackEndKm !== null ? `${Number(fallbackEndKm).toLocaleString('id-ID')} km` : '-';
      const totalKmStr = fallbackTotalKm !== null ? `${Number(fallbackTotalKm).toLocaleString('id-ID')} km` : '-';
      tableData.push(["DATA ODOMETER PERJALANAN", `KM Keluar: ${startKmStr} | KM Masuk: ${endKmStr} | Total Tempuh: ${totalKmStr}`]);
    }

    autoTable(doc, {
      startY: 46,
      head: [["PARAMETER DOKUMEN", "DETAIL INFORMASI & SPESIFIKASI"]],
      body: tableData,
      theme: "grid",
      headStyles: {
        fillColor: [30, 58, 138],
        textColor: [255, 255, 255],
        fontStyle: "bold",
        fontSize: 9,
        halign: "left",
        cellPadding: { top: 3.5, bottom: 3.5, left: 5, right: 5 },
      },
      bodyStyles: {
        fontSize: 8.5,
        textColor: [15, 23, 42],
        lineColor: [226, 232, 240],
        lineWidth: 0.3,
        cellPadding: { top: 3, bottom: 3, left: 5, right: 5 },
      },
      columnStyles: {
        0: { fontStyle: "bold", cellWidth: 55, fillColor: [248, 250, 252], textColor: [71, 85, 105] },
        1: { cellWidth: "auto" },
      },
      margin: { left: 14, right: 14 },
    });

    let finalY = (doc as any).lastAutoTable?.finalY || 180;

    // QR Code Section
    const qrToken = request.qr_code_token || `REQ-${request.id}`;
    const qrApiUrl = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(`${window.location.origin}/security/dashboard?token=${qrToken}`)}`;

    try {
      const qrDataUrl = await new Promise<string>((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = "Anonymous";
        img.onload = () => {
          const canvas = document.createElement("canvas");
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.drawImage(img, 0, 0);
            resolve(canvas.toDataURL("image/png"));
          } else {
            reject(new Error("Canvas context null"));
          }
        };
        img.onerror = (e) => reject(e);
        img.src = qrApiUrl;
      });

      if (finalY + 36 > 275) {
        doc.addPage();
        finalY = 15;
      }

      // Draw QR Card Box
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(14, finalY + 4, 182, 32, 3, 3, "FD");

      doc.addImage(qrDataUrl, "PNG", 18, finalY + 7, 26, 26);

      doc.setFontSize(9);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(30, 58, 138);
      doc.text("QR CODE TIKET VERIFIKASI SECURITY POS GERBANG", 48, finalY + 13);

      doc.setFontSize(8);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(15, 23, 42);
      doc.text(`Token Verifikasi: ${qrToken}`, 48, finalY + 18);

      doc.setFont("helvetica", "normal");
      doc.setTextColor(100, 116, 139);
      doc.text("Tunjukkan QR Code ini kepada Petugas Pos Security saat Keluar / Masuk Gerbang.", 48, finalY + 23);

      finalY += 38;
    } catch (e) {
      if (finalY + 20 > 275) {
        doc.addPage();
        finalY = 15;
      }
      doc.setFontSize(8.5);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(30, 58, 138);
      doc.text(`QR TOKEN VERIFIKASI SECURITY: ${qrToken}`, 14, finalY + 10);
      finalY += 15;
    }

    // Official Verification Line
    if (finalY + 22 < 280) {
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.3);
      doc.line(14, finalY + 4, 196, finalY + 4);

      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.setFont("helvetica", "normal");
      doc.text("Disetujui Oleh System OVMS", 14, finalY + 9);
      doc.text("PT Widatra Bhakti Operational Command", 14, finalY + 13);

      doc.text("Tanda Tangan Digital / QR Verified", 140, finalY + 9);
      doc.text("PT. WIDATRA BHAKTI AUTHORIZED", 140, finalY + 13);
    }

    // Official Footer Notice
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text(
      "Dokumen resmi ini diterbitkan secara sah dan otomatis oleh Sistem OVMS PT Widatra Bhakti. Hak Cipta Dilindungi.",
      14,
      287
    );

    const cleanFilename = `Surat_Tugas_REQ_${request.id}.pdf`;
    doc.save(cleanFilename);
  } catch (err) {
    console.error("Gagal mendownload PDF permohonan:", err);
    alert("Gagal mendownload PDF permohonan.");
  }
}

/**
 * DIRECT AUTOMATIC PDF FILE DOWNLOAD (Legacy Helper fallback)
 */
export function downloadItemPDF(title: string, item: Record<string, any>) {
  if (item && item.id && item.employee) {
    exportRequestPDF(item);
    return;
  }
  // Generic fallback if passed plain dict
  try {
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    doc.setFillColor(30, 58, 138);
    doc.rect(0, 0, 210, 26, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(15);
    doc.setFont("helvetica", "bold");
    doc.text("PT. WIDATRA BHAKTI", 14, 12);
    doc.setFontSize(8.5);
    doc.setFont("helvetica", "normal");
    doc.text("OPERATIONAL VEHICLE MANAGEMENT SYSTEM (OVMS)", 14, 18);

    doc.setFillColor(234, 179, 8);
    doc.rect(0, 26, 210, 1.5, "F");

    const cleanTitle = title.replace(/_/g, " ").replace(/\.pdf$/i, "");
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text(cleanTitle.toUpperCase(), 14, 37);

    const tableData = Object.entries(item)
      .filter(([_, val]) => val !== null && val !== undefined && val !== "")
      .map(([key, val]) => [key.replace(/_/g, " ").toUpperCase(), String(val)]);

    autoTable(doc, {
      startY: 44,
      head: [["PARAMETER DOKUMEN", "DETAIL INFORMASI & SPESIFIKASI"]],
      body: tableData,
      theme: "grid",
      headStyles: { fillColor: [30, 58, 138], textColor: [255, 255, 255], fontStyle: "bold", fontSize: 9 },
      bodyStyles: { fontSize: 8.5, textColor: [15, 23, 42] },
      columnStyles: { 0: { fontStyle: "bold", cellWidth: 60, fillColor: [248, 250, 252] } },
      margin: { left: 14, right: 14 },
    });

    const filename = `${cleanTitle.replace(/[^a-zA-Z0-9-]/g, "_")}.pdf`;
    doc.save(filename);
  } catch (e) {
    console.error(e);
  }
}

