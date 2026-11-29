import { AUTH_TIMEOUT_MS } from './config';
import { apiRequest } from './client';
import type {
  ActivityEntry,
  AppNotification,
  Coaching,
  Compliance,
  DamageReport,
  Dna,
  DriverDocumentDetail,
  DriverDocumentSummary,
  DriverHome,
  DriverMe,
  DriverTask,
  DriverTrip,
  DriverVehicle,
  DvirQueueItem,
  DvirRecord,
  FuelCard,
  FuelLog,
  FuelStation,
  FuelTransaction,
  LoginResponse,
  NotificationPreference,
  OdometerCorrection,
  OtpRequestResult,
  PagedResult,
  Performance,
  RouteOption,
  SafetyEvent,
  Settlement,
  SettlementSlip,
  TrackingPoint,
  TripAsset,
  TripTracking,
  TripWarnings,
  VehicleSpec,
} from './types';

const BASE = '/api/driver';

/* ── Auth (M01) ─────────────────────────────────────────────────────── */

const AUTH = '/api/driver/auth';

export const authApi = {
  loginPin: (identifier: string, pin: string) =>
    apiRequest<LoginResponse>(`${AUTH}/login/pin`, {
      method: 'POST',
      body: { identifier, pin },
      anonymous: true,
      timeoutMs: AUTH_TIMEOUT_MS,
    }),
  requestOtp: (identifier: string) =>
    apiRequest<OtpRequestResult>(`${AUTH}/otp/request`, {
      method: 'POST',
      body: { identifier },
      anonymous: true,
      timeoutMs: AUTH_TIMEOUT_MS,
    }),
  verifyOtp: (identifier: string, code: string) =>
    apiRequest<LoginResponse>(`${AUTH}/otp/verify`, {
      method: 'POST',
      body: { identifier, code },
      anonymous: true,
      timeoutMs: AUTH_TIMEOUT_MS,
    }),
  loginQr: (token: string) =>
    apiRequest<LoginResponse>(`${AUTH}/qr`, {
      method: 'POST',
      body: { token },
      anonymous: true,
      timeoutMs: AUTH_TIMEOUT_MS,
    }),
  /** FRD-MOB-LOGIN-02 — tukar refresh token dengan sesi baru. */
  refresh: (refreshToken: string) =>
    apiRequest<LoginResponse>(`${AUTH}/refresh`, {
      method: 'POST',
      body: { refreshToken },
      anonymous: true,
      timeoutMs: AUTH_TIMEOUT_MS,
    }),
  changePin: (currentPin: string, newPin: string) =>
    apiRequest<void>(`${AUTH}/pin/change`, { method: 'POST', body: { currentPin, newPin } }),
};

/* ── Profil & beranda (M03) ─────────────────────────────────────────── */

export const profileApi = {
  me: () => apiRequest<DriverMe>(`${BASE}/me`),
  home: () => apiRequest<DriverHome>(`${BASE}/home`),
  updateContact: (body: { name: string; phone?: string | null }) =>
    apiRequest<{ driverId: string; name: string; phone: string | null }>(`${BASE}/me`, {
      method: 'PUT',
      body,
    }),
};

/* ── Trip (M04) ─────────────────────────────────────────────────────── */

export const tripApi = {
  list: (params: { status?: string; from?: string; to?: string; take?: number } = {}) =>
    apiRequest<DriverTrip[]>(`${BASE}/trips`, { query: params }),
  detail: (id: string) => apiRequest<DriverTrip>(`${BASE}/trips/${id}`),
  accept: (id: string) => apiRequest<void>(`${BASE}/trips/${id}/accept`, { method: 'POST' }),
  decline: (id: string, reason: string) =>
    apiRequest<void>(`${BASE}/trips/${id}/decline`, { method: 'POST', body: { reason } }),
  /** BRL-011 — `odometerStartKm` menaikkan odometer kendaraan; turun → ditolak backend (422). */
  start: (id: string, odometerStartKm?: number) =>
    apiRequest<void>(`${BASE}/trips/${id}/start`, {
      method: 'POST',
      body: { odometerStartKm: odometerStartKm ?? null },
    }),
  arrive: (id: string) => apiRequest<void>(`${BASE}/trips/${id}/arrive`, { method: 'POST' }),
  /** `odometerEndKm` ≥ odometer awal; jarak diturunkan server bila `actualDistanceKm` kosong. */
  complete: (id: string, actualDistanceKm?: number, odometerEndKm?: number) =>
    apiRequest<void>(`${BASE}/trips/${id}/complete`, {
      method: 'POST',
      body: { actualDistanceKm: actualDistanceKm ?? null, odometerEndKm: odometerEndKm ?? null },
    }),
};

/* ── Tracking / rute / warning / aset (M05/M06/M14/M19) ─────────────── */

export const tripOpsApi = {
  tracking: (tripId: string) => apiRequest<TripTracking>(`${BASE}/trips/${tripId}/tracking`),
  routes: (tripId: string) => apiRequest<RouteOption[]>(`${BASE}/trips/${tripId}/routes`),
  selectRoute: (tripId: string, routeId: string) =>
    apiRequest<void>(`${BASE}/trips/${tripId}/routes/${routeId}/select`, { method: 'POST' }),
  warnings: (tripId: string) => apiRequest<TripWarnings>(`${BASE}/trips/${tripId}/warnings`),
  /** FRD-MOB-ALT-03 — tandai peringatan ditangani; alasan wajib. */
  resolveWarning: (tripId: string, alertId: string, reason: string) =>
    apiRequest<void>(`${BASE}/trips/${tripId}/warnings/${alertId}/resolve`, {
      method: 'POST',
      body: { reason },
    }),
  assets: (tripId: string) => apiRequest<TripAsset[]>(`${BASE}/trips/${tripId}/assets`),
  checkAsset: (tripId: string, assetId: string) =>
    apiRequest<void>(`${BASE}/trips/${tripId}/assets/${assetId}/check`, { method: 'POST' }),
  /** FRD-MOB-TRK-02 — kirim posisi GPS perangkat; server yang menakar intervalnya. */
  reportPosition: (
    tripId: string,
    payload: { latitude: number; longitude: number; speed?: number | null; heading?: number | null },
  ) => apiRequest<void>(`${BASE}/trips/${tripId}/positions`, { method: 'POST', body: payload }),
};

/* ── DVIR (M17) ─────────────────────────────────────────────────────── */

export interface DvirPayload {
  vehicleId: string;
  inspectionType: 'PreTrip' | 'PostTrip';
  odometerKm: number;
  passed: boolean;
  defectNotes?: string | null;
  photoPaths?: string[] | null;
  checklistJson?: string | null;
}

export const dvirApi = {
  queue: () => apiRequest<DvirQueueItem[]>(`${BASE}/dvir/queue`),
  /** FRD-M17-04 — checklist yang berlaku untuk unit (template atau standar). */
  checklist: (vehicleId: string, type: 'PreTrip' | 'PostTrip') =>
    apiRequest<DvirChecklistDto>(`${BASE}/dvir/checklist`, { query: { vehicleId, type } }),
  history: (params: { vehicleId?: string; take?: number } = {}) =>
    apiRequest<DvirRecord[]>(`${BASE}/dvir`, { query: params }),
  submit: (payload: DvirPayload) =>
    apiRequest<{ id: string }>(`${BASE}/dvir`, { method: 'POST', body: payload }),
};

/* ── Chat pengiriman (FRD-M21-05) ────────────────────────────────────── */

export interface ChatMessageDto { id: string; sender: 'Driver' | 'Customer' | 'Dispatcher'; senderName: string; body: string; sentAt: string }
export interface ChatThreadDto { deliveryTaskId: string; customerName: string; status: string; scheduledDate: string; messages: ChatMessageDto[] }

export const chatApi = {
  thread: (taskId: string) => apiRequest<ChatThreadDto>(`${BASE}/deliveries/${taskId}/messages`),
  send: (taskId: string, body: string) =>
    apiRequest<ChatMessageDto>(`${BASE}/deliveries/${taskId}/messages`, { method: 'POST', body: { body } }),
};

/* ── POD / task (M21) ───────────────────────────────────────────────── */

export const taskApi = {
  list: (params: { status?: string; tripId?: string; take?: number } = {}) =>
    apiRequest<DriverTask[]>(`${BASE}/tasks`, { query: params }),
  start: (id: string) => apiRequest<void>(`${BASE}/tasks/${id}/start`, { method: 'POST' }),
  deliver: (
    id: string,
    payload: {
      photoPath?: string | null;
      signaturePath?: string | null;
      notes?: string | null;
      latitude: number;
      longitude: number;
      capturedAt: string;
    },
  ) => apiRequest<void>(`${BASE}/tasks/${id}/pod`, { method: 'POST', body: payload }),
  fail: (id: string, reason: string) =>
    apiRequest<void>(`${BASE}/tasks/${id}/fail`, { method: 'POST', body: { reason } }),
};

/* ── Notifikasi (M12) ───────────────────────────────────────────────── */

export const notificationApi = {
  list: (params: { isRead?: boolean; page?: number; pageSize?: number } = {}) =>
    apiRequest<PagedResult<AppNotification>>(`${BASE}/notifications`, { query: params }),
  read: (id: string) => apiRequest<void>(`${BASE}/notifications/${id}/read`, { method: 'POST' }),
  /** FRD-MOB-NOTIF-04 — preferensi milik driver sendiri. */
  preferences: () => apiRequest<NotificationPreference[]>(`${BASE}/notification-preferences`),
  setPreference: (notificationType: string, isEnabled: boolean) =>
    apiRequest<{ id: string }>(`${BASE}/notification-preferences`, {
      method: 'PUT',
      body: { notificationType, isEnabled },
    }),
  /** FRD-MOB-NOTIF-02 — daftarkan token push perangkat. */
  registerDevice: (token: string, platform: string) =>
    apiRequest<void>(`${BASE}/devices`, {
      method: 'POST',
      body: { token, platform },
    }),
  unregisterDevice: (token: string) =>
    apiRequest<void>(`${BASE}/devices/unregister`, {
      method: 'POST',
      body: { token, platform: null },
    }),
};

/* ── BBM & kartu (M07/M22) ──────────────────────────────────────────── */

export const fuelApi = {
  logs: (take = 50) => apiRequest<FuelLog[]>(`${BASE}/fuel`, { query: { take } }),
  stations: (take = 100) =>
    apiRequest<FuelStation[]>(`${BASE}/fuel/stations`, { query: { take } }),
  submit: (payload: {
    vehicleId: string;
    liters: number;
    amount: number;
    odometerKm: number;
    station?: string | null;
    receiptPath: string;
    tripId?: string | null;
    notes?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    locationName?: string | null;
    /** Wajib akurat untuk konsumsi tank-to-tank (L/100km). Default server: true. */
    isFullTank?: boolean;
    fuelType?: 'Diesel' | 'Petrol' | 'Electric' | null;
    invoiceNumber?: string | null;
  }) => apiRequest<{ id: string }>(`${BASE}/fuel`, { method: 'POST', body: payload }),
  card: () => apiRequest<FuelCard | null>(`${BASE}/fuel-card`),
  cardTransactions: (take = 50) =>
    apiRequest<FuelTransaction[]>(`${BASE}/fuel-card/transactions`, { query: { take } }),
};

/* ── Coaching / kinerja / aktivitas / DNA (M20/M10/M11/M13) ─────────── */

export const insightApi = {
  coaching: () => apiRequest<Coaching>(`${BASE}/coaching`),
  updateCoaching: (
    planId: string,
    status: 'InProgress' | 'Completed',
    note?: string,
    evidencePaths?: string[],
  ) =>
    apiRequest<void>(`${BASE}/coaching/${planId}/progress`, {
      method: 'POST',
      body: { status, note, evidencePaths },
    }),
  performance: (period: 'week' | 'month' = 'month') =>
    apiRequest<Performance>(`${BASE}/performance`, { query: { period } }),
  activity: (days = 30, take = 50) =>
    apiRequest<ActivityEntry[]>(`${BASE}/activity`, { query: { days, take } }),
  dna: () => apiRequest<Dna>(`${BASE}/dna`),
};

/* ── Kerusakan / safety / kepatuhan (M08/M18/M16) ───────────────────── */

export const safetyApi = {
  damage: (take = 50) => apiRequest<DamageReport[]>(`${BASE}/damage`, { query: { take } }),
  reportDamage: (payload: {
    vehicleId: string;
    category: string;
    severity: string;
    description: string;
    photoPaths: string[];
  }) => apiRequest<{ id: string }>(`${BASE}/damage`, { method: 'POST', body: payload }),
  events: (days = 30, take = 50) =>
    apiRequest<SafetyEvent[]>(`${BASE}/safety`, { query: { days, take } }),
  compliance: () => apiRequest<Compliance>(`${BASE}/compliance`),
  reportIncident: (payload: {
    vehicleId: string;
    category: string;
    severity: string;
    location: string;
    chronology: string;
    description: string;
    occurredAt: string;
    photoPaths: string[];
  }) => apiRequest<{ id: string }>(`${BASE}/incidents`, { method: 'POST', body: payload }),
};

/* ── Kendaraan & dokumen (M02/M09/M16) ──────────────────────────────── */

export const vehicleApi = {
  current: () => apiRequest<DriverVehicle>(`${BASE}/vehicle`),
  documents: (vehicleId?: string) =>
    apiRequest<DriverDocumentSummary[]>(`${BASE}/vehicle/documents`, { query: { vehicleId } }),
  submitOdometerCorrection: (payload: {
    requestedKm: number;
    reason: string;
    photoPaths?: string[] | null;
  }) => apiRequest<{ id: string }>(`${BASE}/vehicle/odometer-correction`, { method: 'POST', body: payload }),
  odometerCorrections: () =>
    apiRequest<OdometerCorrection[]>(`${BASE}/vehicle/odometer-corrections`),
};

export const documentApi = {
  list: () => apiRequest<DriverDocumentSummary[]>(`${BASE}/documents`),
  detail: (id: string) => apiRequest<DriverDocumentDetail>(`${BASE}/documents/${id}`),
  /** FRD-MOB-PROFILE-02 — `photoPath` comes from `uploadImage(uri, 'dokumen')`. */
  replacePhoto: (id: string, photoPath: string) =>
    apiRequest<void>(`${BASE}/documents/${id}/photo`, {
      method: 'POST',
      body: { photoPath },
    }),
};

/* ── Settlement (M15) ───────────────────────────────────────────────── */

export const settlementApi = {
  summary: (months = 3) => apiRequest<Settlement>(`${BASE}/settlement`, { query: { months } }),
  /** `period` is the `yyyy-MM` key from `summary().periods`; omit for the current month. */
  slip: (period?: string) =>
    apiRequest<SettlementSlip>(
      `${BASE}/settlements/${encodeURIComponent(period ?? 'current')}`,
    ),
};

/* ── Upload (foto DVIR / POD / BBM / kerusakan / insiden) ───────────── */

export { apiUpload as uploadFile } from './client';

export type { TrackingPoint, VehicleSpec };

/** Biaya perjalanan per trip (tol, parkir, bongkar muat, makan, penginapan). */
export type TripExpenseCategory = 'Toll' | 'Parking' | 'LoadingUnloading' | 'Meal' | 'Lodging' | 'Other';

export interface TripExpense {
  id: string;
  tripId: string;
  category: TripExpenseCategory;
  amount: number;
  currency: string;
  incurredAt: string;
  note: string | null;
  receiptPath: string;
  status: 'Submitted' | 'Approved' | 'Rejected';
  reviewedBy: string | null;
  reviewNote: string | null;
}

export const expenseApi = {
  list: (tripId?: string) =>
    apiRequest<TripExpense[]>(`${BASE}/expenses`, { query: tripId ? { tripId } : {} }),
  submit: (
    tripId: string,
    payload: { category: TripExpenseCategory; amount: number; receiptPath: string; note?: string | null },
  ) =>
    apiRequest<{ id: string }>(`${BASE}/trips/${tripId}/expenses`, { method: 'POST', body: payload }),
};

/** Tombol darurat — alert Critical ke Fleet Manager & Dispatcher. */
export const sosApi = {
  trigger: (payload: { latitude?: number | null; longitude?: number | null; note?: string | null }) =>
    apiRequest<{ alertId: string | null; notified: boolean }>(`${BASE}/sos`, { method: 'POST', body: payload }),
};

export interface DvirChecklistDto {
  templateId: string | null;
  templateName: string;
  inspectionType: string;
  items: { key: string; group: string; label: string; critical: boolean }[];
}

/* ── Shift & kehadiran (FRD-M20-05) ─────────────────────────────────── */

export interface ShiftDto {
  id: string;
  startAt: string;
  endAt: string;
  note: string | null;
  status: string;
  attendance: string;
  clockInAt: string | null;
  clockOutAt: string | null;
  workedHours: number;
}

export const shiftApi = {
  mine: () => apiRequest<ShiftDto[]>(`${BASE}/shifts`),
  clockIn: (id: string) => apiRequest<ShiftDto>(`${BASE}/shifts/${id}/clock-in`, { method: 'POST' }),
  clockOut: (id: string) => apiRequest<ShiftDto>(`${BASE}/shifts/${id}/clock-out`, { method: 'POST' }),
};
