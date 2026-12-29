import { useState } from "react";
import { Icon } from "@/components/ui/Icon";

export interface Assignment {
  id: string;
  avatar: string;
  requesterName: string;
  department: string;
  priority: "URGENT" | "NORMAL" | "CRITICAL";
  reqId: string;
  destination: string;
  date: string;
  time: string;
  vehicleType: string;
  purpose: string;
  tripStatus?: string; // e.g. "driver_assigned", "on_going", etc.
  requestId?: string;
  poolGroupId?: string;
  pooledLabel?: string;
}

interface MyAssignmentsPageProps {
  pendingAssignments?: Assignment[];
  activeAssignments: Assignment[];
  onApprove?: (id: string) => void;
  onReject?: (id: string) => void;
  onViewDetail: (reqId: string) => void;
  onStartTrip?: (reqId: string) => void;
  onCompleteTrip?: (reqId: string) => void;
}

function PriBadge({ p }: { p: Assignment["priority"] }) {
  const map: Record<Assignment["priority"], string> = {
    URGENT:   "bg-[#fff7ed] text-[#c2410c] border border-[#fed7aa]",
    NORMAL:   "bg-[#f1f5f9] text-[#475569] border border-[#e2e8f0]",
    CRITICAL: "bg-[#fef2f2] text-[#dc2626] border border-[#fecaca]",
  };
  return (
    <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${map[p] || map.NORMAL}`}>{p}</span>
  );
}

function ReqIdBadge({ id }: { id: string }) {
  return (
    <span className="text-[10px] font-bold text-[#475569] bg-[#f1f5f9] border border-[#e2e8f0] px-2.5 py-1 rounded-lg">
      {id}
    </span>
  );
}

export function getDayDiff(dateStr?: string): { diffDays: number; target: Date } | null {
  if (!dateStr) return null;
  const raw = String(dateStr).trim();
  if (!raw) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let target: Date | null = null;
  if (/^today$/i.test(raw)) {
    target = today;
  } else if (/^\d{4}-\d{2}-\d{2}/.test(raw)) {
    const [y, m, d] = raw.slice(0, 10).split("-").map(Number);
    target = new Date(y, m - 1, d);
  } else if (/^\d{2}[-/]\d{2}[-/]\d{4}$/.test(raw)) {
    const [d, m, y] = raw.split(/[-/]/).map(Number);
    target = new Date(y, m - 1, d);
  }
  if (!target || isNaN(target.getTime())) return null;
  const diffDays = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  return { diffDays, target };
}

export function getScheduleDayBadge(dateStr?: string): { label: string; className: string } | null {
  const info = getDayDiff(dateStr);
  if (!info) return null;
  const { diffDays, target } = info;
  if (diffDays === 0) return { label: "HARI INI", className: "bg-emerald-600 text-white border border-emerald-700" };
  if (diffDays === 1) return { label: "BESOK", className: "bg-amber-100 text-amber-800 border border-amber-300" };
  if (diffDays < 0) return { label: "LEWAT JADWAL", className: "bg-rose-100 text-rose-700 border border-rose-300" };
  const months = ["JAN", "FEB", "MAR", "APR", "MEI", "JUN", "JUL", "AGU", "SEP", "OKT", "NOV", "DES"];
  return { label: `${String(target.getDate()).padStart(2, "0")} ${months[target.getMonth()]}`, className: "bg-slate-100 text-slate-600 border border-slate-200" };
}

export function getNonTodayScheduleWarning(
  trip: any,
  kmNum?: number
): { title: string; message: string } | null {
  if (!trip) return null;
  const raw = String(trip.startTime || trip.rawStartTime || trip.start_time || trip.date || "").trim();
  if (!raw) return null;

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let target: Date | null = null;
  let timeLabel = "";

  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) {
    const [y, m, d] = raw.slice(0, 10).split("-").map(Number);
    target = new Date(y, m - 1, d);
    if (raw.length >= 16 && (raw[10] === "T" || raw[10] === " ")) {
      timeLabel = raw.slice(11, 16);
    }
  } else if (/^\d{2}[-/]\d{2}[-/]\d{4}$/.test(raw)) {
    const [d, m, y] = raw.split(/[-/]/).map(Number);
    target = new Date(y, m - 1, d);
    if (trip.time) timeLabel = String(trip.time).slice(0, 5);
  }

  if (!target || isNaN(target.getTime())) return null;
  const diffDays = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return null;

  const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const dateLabel = `${target.getDate()} ${months[target.getMonth()]} ${target.getFullYear()}`;
  const fullSchedule = timeLabel ? `${dateLabel} • ${timeLabel} WIB` : dateLabel;

  let dayDesc = "";
  if (diffDays === 1) {
    dayDesc = `BESOK (${fullSchedule})`;
  } else if (diffDays > 1) {
    dayDesc = `${fullSchedule} (bukan hari ini)`;
  } else {
    dayDesc = `${fullSchedule} (sudah lewat jadwal)`;
  }

  const reqId = trip.id ?? trip.requestId ?? "";
  const dest = trip.destination || trip.rawDestinationPlace || "";
  const kmText = kmNum !== undefined && !isNaN(kmNum) ? ` (${kmNum.toLocaleString("id-ID")} km)` : "";
  const tripLabel = reqId ? `#REQ-${String(reqId).replace(/^#?REQ-?/i, "")}` : "perjalanan ini";
  const destText = dest ? ` — ${dest}` : "";

  return {
    title: diffDays === 1 ? "Peringatan: Jadwal Besok!" : "Konfirmasi Jadwal Berbeda",
    message: `Anda akan mengisi KM Awal${kmText} untuk jadwal ${dayDesc} pada ${tripLabel}${destText}. Apakah sudah benar dan yakin ingin melanjutkan?`,
  };
}

function AssignmentCard({
  req, onViewDetail, onCompleteTrip
}: {
  req: Assignment;
  isPending?: boolean;
  onApprove?: (id: string) => void;
  onReject?: (id: string) => void;
  onViewDetail: (reqId: string) => void;
  onStartTrip?: (reqId: string) => void;
  onCompleteTrip?: (reqId: string) => void;
}) {
  const cleanReqId = req.reqId.replace('#REQ-', '');
  const isOngoing = req.tripStatus === "on_going";
  const dayBadge = getScheduleDayBadge(req.date);

  return (
    <div className="bg-white border border-[#e2e8f0] rounded-2xl flex flex-col overflow-hidden hover:border-[#c7d7f7] hover:shadow-sm transition-all">
      <div className="p-5 pb-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-3">
            <img
              src={req.avatar} alt={req.requesterName}
              className="w-10 h-10 rounded-full object-cover border-2 border-[#e2e8f0] flex-shrink-0"
              onError={(e) => { (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(req.requesterName)}&background=1e3a8a&color=fff`; }}
            />
            <div>
              <div className="text-[14px] font-bold text-[#0f172a]">
                {req.requesterName}
              </div>
              <div className="text-[11px] text-[#94a3b8]">{req.department}</div>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1.5">
            <div className="flex items-center gap-1.5 flex-wrap justify-end">
              {dayBadge && (
                <span className={`inline-flex items-center text-[10px] font-extrabold px-2 py-0.5 rounded-full whitespace-nowrap ${dayBadge.className}`}>
                  {dayBadge.label}
                </span>
              )}
              <PriBadge p={req.priority} />
            </div>
            <ReqIdBadge id={req.reqId} />
          </div>
        </div>

        {req.pooledLabel && (
          <div className="mb-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200/80 text-[11px] font-bold">
            <Icon name="groups" className="text-[14px]" />
            <span>{req.pooledLabel}</span>
          </div>
        )}

        <div className="bg-[#f8faff] border border-[#e5eeff] rounded-xl px-3 py-2.5 flex items-center gap-2 mb-4">
          <div className="w-7 h-7 bg-[#eff4ff] rounded-lg flex items-center justify-center flex-shrink-0">
            <Icon name="location_on" className="text-[15px] text-[#1e3a8a]" />
          </div>
          <div>
            <div className="text-[10px] text-[#94a3b8] font-semibold uppercase tracking-wider">Lokasi Tujuan</div>
            <div className="text-[13px] font-bold text-[#0f172a]">{req.destination}</div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-3 gap-x-4 text-[12px]">
          <div>
            <div className="text-[10px] font-semibold text-[#94a3b8] uppercase tracking-wider mb-0.5">Tanggal</div>
            <div className="font-bold text-[#0f172a]">{req.date}</div>
          </div>
          <div>
            <div className="text-[10px] font-semibold text-[#94a3b8] uppercase tracking-wider mb-0.5">Waktu</div>
            <div className="font-bold text-[#0f172a]">{req.time}</div>
          </div>
          <div>
            <div className="text-[10px] font-semibold text-[#94a3b8] uppercase tracking-wider mb-0.5">Tipe Kendaraan</div>
            <div className="font-bold text-[#0f172a]">{req.vehicleType}</div>
          </div>
          <div>
            <div className="text-[10px] font-semibold text-[#94a3b8] uppercase tracking-wider mb-0.5">Keperluan</div>
            <div className="font-bold text-[#0f172a]">{req.purpose}</div>
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 px-5 py-4 border-t border-[#f1f5f9] bg-[#fafbff] mt-auto">
        {isOngoing ? (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-50 text-amber-700 border border-amber-200 text-[11.5px] font-bold rounded-lg self-start sm:self-auto shrink-0 whitespace-nowrap">
            <Icon name="sync" className="text-[14px] animate-spin" />
            Sedang Berjalan
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-green-50 text-green-700 border border-green-200 text-[11.5px] font-bold rounded-lg self-start sm:self-auto shrink-0 whitespace-nowrap">
            <Icon name="check_circle" className="text-[14px]" />
            Terjadwal
          </span>
        )}
        <div className="flex items-center gap-2 flex-wrap">
          {isOngoing && onCompleteTrip && (
            <button
              type="button"
              onClick={() => onCompleteTrip(cleanReqId)}
              className="h-9 px-3.5 bg-emerald-600 hover:bg-emerald-700 text-white text-[12px] font-bold rounded-xl active:scale-95 transition-all cursor-pointer flex items-center gap-1.5 shrink-0 whitespace-nowrap shadow-xs"
              title="Selesaikan perjalanan & input KM Akhir"
            >
              <Icon name="check_circle" className="text-[15px]" />
              Selesaikan (Isi KM)
            </button>
          )}
          <button
            type="button"
            onClick={() => onViewDetail(cleanReqId)}
            className="h-9 px-4 bg-[#2563eb] text-white text-[12px] font-bold rounded-xl hover:bg-[#1d4ed8] active:scale-95 transition-all cursor-pointer flex items-center gap-1.5 shrink-0 whitespace-nowrap"
          >
            <Icon name="visibility" className="text-[15px]" />
            Lihat Detail
          </button>
        </div>
      </div>
    </div>
  );
}

export default function MyAssignmentsPage({
  pendingAssignments = [],
  activeAssignments = [],
  onApprove,
  onReject,
  onViewDetail,
  onStartTrip,
  onCompleteTrip
}: MyAssignmentsPageProps) {
  const [search, setSearch] = useState("");
  const [dayFilter, setDayFilter] = useState<"all" | "today" | "tomorrow" | "upcoming">("all");

  // Only display assignments that belong to the active driver
  const currentList = activeAssignments.length > 0 ? activeAssignments : pendingAssignments;

  const todayCount = currentList.filter((a) => getDayDiff(a.date)?.diffDays === 0).length;
  const tomorrowCount = currentList.filter((a) => getDayDiff(a.date)?.diffDays === 1).length;
  const upcomingCount = currentList.filter((a) => {
    const d = getDayDiff(a.date)?.diffDays;
    return d !== undefined && d >= 2;
  }).length;

  const filtered = currentList.filter((a) => {
    const matchesSearch =
      a.requesterName.toLowerCase().includes(search.toLowerCase()) ||
      a.destination.toLowerCase().includes(search.toLowerCase()) ||
      a.reqId.toLowerCase().includes(search.toLowerCase());
    if (!matchesSearch) return false;

    if (dayFilter === "today") return getDayDiff(a.date)?.diffDays === 0;
    if (dayFilter === "tomorrow") return getDayDiff(a.date)?.diffDays === 1;
    if (dayFilter === "upcoming") {
      const d = getDayDiff(a.date)?.diffDays;
      return d !== undefined && d >= 2;
    }
    return true;
  });

  return (
    <div className="p-4 sm:p-8 space-y-6">
      {/* Title */}
      <div>
        <h2 className="text-[20px] font-bold text-[#0f172a]">Daftar Tugas Menyetir</h2>
        <p className="text-[12.5px] text-[#64748b]">Pantau dan kelola jadwal perjalanan operasional Anda yang aktif dan terjadwal.</p>
      </div>

      {/* Search Bar & Day Filter Pills */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94a3b8] text-[18px]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari berdasarkan ID, pemohon, atau rute..."
              className="w-full h-10 pl-9 pr-4 bg-white border border-[#e2e8f0] rounded-xl text-[13px] text-[#475569] placeholder:text-[#94a3b8] focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/20"
            />
          </div>
          <div className="text-[12px] text-[#64748b] font-medium self-end sm:self-auto">
            Menampilkan <span className="font-bold text-[#0f172a]">{filtered.length}</span> penugasan
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {[
            { key: "all" as const, label: "Semua", count: currentList.length },
            { key: "today" as const, label: "Hari Ini", count: todayCount },
            { key: "tomorrow" as const, label: "Besok", count: tomorrowCount },
            { key: "upcoming" as const, label: "Lusa", count: upcomingCount },
          ].map((tab) => {
            const isActive = dayFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setDayFilter(tab.key)}
                className={`px-3 py-1.5 rounded-xl text-[11.5px] font-bold whitespace-nowrap shrink-0 border transition-all cursor-pointer flex items-center gap-1.5 ${
                  isActive
                    ? "bg-[#00236f] text-white border-[#00236f] shadow-2xs"
                    : "bg-white text-slate-600 border-[#e2e8f0] hover:bg-slate-50"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                    isActive ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* List Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#e2e8f0] rounded-2xl py-16 flex flex-col items-center justify-center text-center">
          <div className="w-12 h-12 bg-slate-50 border border-slate-100 rounded-2xl flex items-center justify-center mb-3">
            <Icon name="commute" className="text-[22px] text-[#94a3b8]" />
          </div>
          <p className="font-bold text-[#0f172a] text-[14px]">
            Tidak ada tugas menyetir
          </p>
          <p className="text-[12px] text-[#64748b] mt-1 max-w-xs">
            Belum ada jadwal perjalanan operasional yang ditugaskan kepada Anda saat ini.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filtered.map((req) => (
            <AssignmentCard
              key={req.id}
              req={req}
              onApprove={onApprove}
              onReject={onReject}
              onViewDetail={onViewDetail}
              onStartTrip={onStartTrip}
              onCompleteTrip={onCompleteTrip}
            />
          ))}
        </div>
      )}
    </div>
  );
}
