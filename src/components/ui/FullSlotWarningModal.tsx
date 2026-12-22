import { Icon } from './Icon';
import type { SlotAvailabilityResult } from '@/services/modules/requestService';

interface FullSlotWarningModalProps {
  isOpen: boolean;
  availability: SlotAvailabilityResult | null;
  submitting?: boolean;
  summary?: {
    purpose?: string;
    destination?: string;
    schedule?: string;
    passengerCount?: number;
  };
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * Shared confirmation modal shown when vehicles/drivers are fully booked or queued
 * in the requested time window, allowing the user to still proceed for Coordinator adjustment.
 */
export function FullSlotWarningModal({
  isOpen,
  availability,
  submitting = false,
  summary,
  onCancel,
  onConfirm,
}: FullSlotWarningModalProps) {
  if (!isOpen || !availability) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs animate-fadein p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl border border-amber-200 p-5 sm:p-7 w-full max-w-lg shadow-2xl relative animate-fadein my-auto max-h-[90vh] overflow-y-auto">
        <button
          type="button"
          onClick={onCancel}
          disabled={submitting}
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 cursor-pointer disabled:opacity-40"
        >
          <Icon name="close" className="text-xl" />
        </button>

        <div className="text-center mb-5">
          <div className="w-14 h-14 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center mx-auto mb-3.5 border border-amber-200">
            <Icon name="warning" className="text-3xl" />
          </div>
          <h3 className="text-[17px] sm:text-[18px] font-extrabold text-slate-800">
            Jadwal Armada / Driver Penuh
          </h3>
          <p className="text-[12.5px] sm:text-[13px] text-slate-600 mt-2 leading-relaxed">
            {availability.message}
          </p>
        </div>

        {/* Capacity Snapshot */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-4">
          <div className={`p-3 rounded-xl border text-xs ${availability.vehicle_full ? 'bg-amber-50 border-amber-200 text-amber-900' : 'bg-slate-50 border-slate-200 text-slate-700'}`}>
            <div className="font-bold uppercase text-[10px] tracking-wider opacity-75">Kendaraan Operasional</div>
            <div className="font-extrabold text-[13px] mt-0.5">
              Tersedia {availability.available_vehicles} dari {availability.total_vehicles} unit
            </div>
          </div>
          <div className={`p-3 rounded-xl border text-xs ${availability.driver_full ? 'bg-amber-50 border-amber-200 text-amber-900' : 'bg-slate-50 border-slate-200 text-slate-700'}`}>
            <div className="font-bold uppercase text-[10px] tracking-wider opacity-75">Driver Aktif</div>
            <div className="font-extrabold text-[13px] mt-0.5">
              Tersedia {availability.available_drivers} dari {availability.total_drivers} orang
            </div>
          </div>
        </div>

        {/* Scheduled Requests Snapshot */}
        {Array.isArray(availability.scheduled_requests) && availability.scheduled_requests.length > 0 && (
          <div className="mb-4 bg-slate-50 border border-slate-200 rounded-2xl p-3">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[11px] font-extrabold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <Icon name="schedule" className="text-sm text-blue-700" />
                Jadwal Terdaftar ({availability.scheduled_requests.length})
              </span>
            </div>
            <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
              {availability.scheduled_requests.map((sr, idx) => (
                <div key={`${sr.id}-${sr.date}-${idx}`} className="bg-white border border-slate-200/80 rounded-xl px-2.5 py-2 text-[11px] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-extrabold text-slate-800 flex items-center gap-1.5 flex-wrap">
                      <span className="text-blue-800">#REQ-{sr.id}</span>
                      <span>• {sr.time_range}</span>
                      {sr.return_departure_time && (
                        <span className="text-[10px] font-bold text-amber-700">(Jemput: {sr.return_departure_time})</span>
                      )}
                    </div>
                    <div className="text-[10.5px] text-slate-500 truncate">
                      {sr.destination_city || '-'} • {sr.vehicle_name} ({sr.driver_name})
                    </div>
                  </div>
                  <span className={`text-[9.5px] font-extrabold px-2 py-0.5 rounded-full shrink-0 border ${
                    sr.is_scheduled
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-amber-50 text-amber-700 border-amber-200'
                  }`}>
                    {sr.status_label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {summary && (
          <div className="space-y-2 bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80 text-xs text-slate-600 mb-5">
            {summary.purpose && (
              <div className="flex justify-between gap-2 border-b border-slate-200/60 pb-1.5">
                <span className="font-bold text-slate-400 shrink-0">Keperluan:</span>
                <span className="font-semibold text-slate-800 text-right">{summary.purpose}</span>
              </div>
            )}
            {summary.destination && (
              <div className="flex justify-between gap-2 border-b border-slate-200/60 pb-1.5">
                <span className="font-bold text-slate-400 shrink-0">Tujuan:</span>
                <span className="font-semibold text-slate-800 text-right">{summary.destination}</span>
              </div>
            )}
            {summary.schedule && (
              <div className="flex justify-between gap-2 border-b border-slate-200/60 pb-1.5">
                <span className="font-bold text-slate-400 shrink-0">Jadwal:</span>
                <span className="font-semibold text-slate-800 text-right">{summary.schedule}</span>
              </div>
            )}
            {summary.passengerCount !== undefined && (
              <div className="flex justify-between gap-2">
                <span className="font-bold text-slate-400 shrink-0">Penumpang:</span>
                <span className="font-semibold text-slate-800">{summary.passengerCount} Pax</span>
              </div>
            )}
          </div>
        )}

        <div className="flex flex-col-reverse sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="flex-1 py-3 px-4 border border-slate-200 text-slate-700 font-bold rounded-xl hover:bg-slate-50 transition-colors cursor-pointer text-xs sm:text-sm disabled:opacity-50"
          >
            Ubah Jadwal / Kembali
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={submitting}
            className="flex-1 py-3 px-4 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl transition-colors shadow-sm flex items-center justify-center gap-1.5 cursor-pointer text-xs sm:text-sm disabled:opacity-50"
          >
            <Icon name="check" className="text-base" />
            {submitting ? 'Mengirim...' : 'Ya, Tetap Lanjutkan Submit'}
          </button>
        </div>
      </div>
    </div>
  );
}
