/**
 * Typed client for the MediBridge FastAPI backend.
 * Every call here hits a real endpoint; nothing is mocked. Errors surface to the UI.
 */
import type {
  AuthTokenResponse,
  EmergencyContact,
  EmergencyHub,
  HealthRecord,
  InteractionResult,
  Lang,
  LabResult,
  MedicineDetail,
  MedicineScanResult,
  MedicineSearchResponse,
  NearbyResponse,
  PrescriptionResult,
  Reminder,
  TTSResponse,
  UserProfile,
} from "./types";

export const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? "/api";

const TOKEN_KEY = "mb.token";
const DEVICE_KEY = "mb.device";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function deviceId(): string {
  // Random per-browser id: each install gets its own guest account (never a shared constant).
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) {
    id = crypto.randomUUID().replace(/-/g, "");
    localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

function detailToMessage(detail: unknown): string {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((d) => (typeof d === "object" && d && "msg" in d ? String((d as { msg: unknown }).msg) : String(d)))
      .join("; ");
  }
  return "Request failed";
}

async function request<T>(path: string, init: RequestInit = {}, auth = true): Promise<T> {
  const headers = new Headers(init.headers);
  const token = getToken();
  if (auth && token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  let resp: Response;
  try {
    resp = await fetch(`${API_BASE}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(0, "Cannot reach the MediBridge server. Is the backend running?");
  }
  if (resp.status === 401 && auth && token) {
    // Stale session (e.g. server DB was reset). Clear it so the next call creates a fresh one.
    localStorage.removeItem(TOKEN_KEY);
  }
  if (!resp.ok) {
    let message = `${resp.status} ${resp.statusText}`;
    try {
      const body = await resp.json();
      message = detailToMessage(body.detail) || message;
    } catch {
      /* non-JSON error body */
    }
    if (resp.status >= 500 || resp.status === 502 || resp.status === 504) {
      message = resp.status === 502 || resp.status === 504
        ? "Cannot reach the MediBridge server. Is the backend running?"
        : message;
    }
    throw new ApiError(resp.status, message);
  }
  return (await resp.json()) as T;
}

let sessionPromise: Promise<UserProfile> | null = null;

/** Ensure a (guest) session exists and return the user profile. */
export async function ensureSession(lang: Lang): Promise<UserProfile> {
  if (getToken()) {
    try {
      return await request<UserProfile>("/auth/me");
    } catch (e) {
      if (!(e instanceof ApiError) || e.status !== 401) throw e;
    }
  }
  if (!sessionPromise) {
    sessionPromise = request<AuthTokenResponse>(
      "/auth/guest",
      { method: "POST", body: JSON.stringify({ device_id: deviceId(), preferred_language: lang }) },
      false,
    )
      .then((r) => {
        localStorage.setItem(TOKEN_KEY, r.access_token);
        return r.user;
      })
      .finally(() => {
        sessionPromise = null;
      });
  }
  return sessionPromise;
}

async function authed<T>(lang: Lang, path: string, init?: RequestInit): Promise<T> {
  await ensureSession(lang);
  return request<T>(path, init);
}

function scanForm(fields: Record<string, string | Blob | undefined | null>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) {
    if (v === undefined || v === null || v === "") continue;
    if (v instanceof Blob) fd.append(k, v, v instanceof File ? v.name : "capture.jpg");
    else fd.append(k, v);
  }
  return fd;
}

export const api = {
  health: () => request<{ status: string; disclaimer: string }>("/health", {}, false),

  updateLanguage: (lang: Lang) =>
    authed<UserProfile>(lang, "/auth/me", { method: "PATCH", body: JSON.stringify({ preferred_language: lang }) }),

  deleteMyData: (lang: Lang) =>
    authed<{ status: string; deleted_records: number; deleted_images: number; deleted_reminders: number; deleted_contacts: number }>(
      lang,
      "/auth/me/data",
      { method: "DELETE" },
    ),

  searchMedicines: (q: string, lang: Lang, limit = 12) =>
    request<MedicineSearchResponse>(`/medicines/search?${new URLSearchParams({ q, lang, limit: String(limit) })}`),

  medicine: (id: number, lang: Lang) => request<MedicineDetail>(`/medicines/${id}?lang=${lang}`),

  scanMedicine: (lang: Lang, input: { file?: Blob | null; text?: string; save?: boolean }) =>
    authed<MedicineScanResult>(lang, "/scan/medicine", {
      method: "POST",
      body: scanForm({
        file: input.file,
        ocr_text: input.text?.trim(),
        language: lang,
        save_record: input.save === false ? "false" : "true",
      }),
    }),

  scanPrescription: (lang: Lang, input: { file?: Blob | null; text?: string; corrected?: string; save?: boolean }) =>
    authed<PrescriptionResult>(lang, "/scan/prescription", {
      method: "POST",
      body: scanForm({
        file: input.file,
        ocr_text: input.text?.trim(),
        corrected_text: input.corrected?.trim(),
        language: lang,
        save_record: input.save === false ? "false" : "true",
      }),
    }),

  scanLab: (lang: Lang, input: { file?: Blob | null; text?: string }) =>
    authed<LabResult>(lang, "/scan/lab-report", {
      method: "POST",
      body: scanForm({ file: input.file, ocr_text: input.text?.trim(), language: lang }),
    }),

  checkInteractions: (medicines: string[], lang: Lang) =>
    request<InteractionResult>("/interactions/check", {
      method: "POST",
      body: JSON.stringify({ medicines, language: lang }),
    }),

  tts: (text: string, lang: Lang) =>
    request<TTSResponse>("/tts", { method: "POST", body: JSON.stringify({ text: text.slice(0, 3000), language: lang }) }),

  records: (lang: Lang) => authed<HealthRecord[]>(lang, "/records?limit=200"),
  deleteRecord: (lang: Lang, id: string) => authed<{ status: string }>(lang, `/records/${id}`, { method: "DELETE" }),

  reminders: (lang: Lang) => authed<Reminder[]>(lang, "/reminders"),
  createReminder: (
    lang: Lang,
    body: { medicine_name: string; dosage_text: string; schedule_times: string[]; duration_days: number },
  ) => authed<Reminder>(lang, "/reminders", { method: "POST", body: JSON.stringify(body) }),
  updateReminder: (lang: Lang, id: string, body: Partial<Pick<Reminder, "is_active" | "schedule_times" | "duration_days">>) =>
    authed<Reminder>(lang, `/reminders/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  deleteReminder: (lang: Lang, id: string) => authed<{ status: string }>(lang, `/reminders/${id}`, { method: "DELETE" }),

  nearby: (params: { lat: number; lng: number; type: string; live: boolean; radius_m?: number }) =>
    request<NearbyResponse>(
      `/ecosystem/nearby?${new URLSearchParams({
        lat: String(params.lat),
        lng: String(params.lng),
        type: params.type,
        live_osm: String(params.live),
        radius_m: String(params.radius_m ?? 5000),
      })}`,
    ),

  emergency: (lang: Lang) => authed<EmergencyHub>(lang, `/ecosystem/emergency?lang=${lang}`),
  addContact: (lang: Lang, body: { name: string; relation: string; phone_number: string }) =>
    authed<EmergencyContact>(lang, "/ecosystem/emergency/contacts", { method: "POST", body: JSON.stringify(body) }),
  deleteContact: (lang: Lang, id: string) =>
    authed<{ status: string }>(lang, `/ecosystem/emergency/contacts/${id}`, { method: "DELETE" }),
};

export function audioUrl(tts: TTSResponse): string {
  return `data:${tts.mime_type};base64,${tts.audio_base64}`;
}
