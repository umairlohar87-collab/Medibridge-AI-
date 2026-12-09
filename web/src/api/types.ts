/** Response shapes of the MediBridge FastAPI backend (see backend/app/routers). */

export type Lang = "en" | "ur" | "sd";

export interface UserProfile {
  id: string;
  firebase_uid: string;
  preferred_language: Lang;
  created_at: string;
}

export interface AuthTokenResponse {
  access_token: string;
  token_type: string;
  user: UserProfile;
}

export interface Explanation {
  language: Lang;
  uses: string;
  side_effects: string;
  precautions: string;
  dosage: string;
  tts_script?: string;
}

export interface MedicineDetail {
  id: number | null;
  brand_name: string;
  generic_name: string;
  manufacturer: string;
  drap_reg_no: string;
  category: string;
  match_score: number;
  simplified_explanation: Explanation;
}

export interface MedicineSearchResponse {
  query: string;
  count: number;
  results: MedicineDetail[];
  disclaimer: string;
}

export type ExpiryStatus = "valid" | "expired" | "expiring_soon" | "unknown";

/** Fields every scan endpoint returns about OCR reliability. */
export interface ScanStatus {
  record_id: string | null;
  needs_manual_input: boolean;
  notice: string | null;
  is_demo_sample: boolean;
  disclaimer: string;
}

export interface MedicineScanResult extends ScanStatus {
  ocr: {
    raw_text: string;
    engine_used: string;
    confidence: number;
    batch_number: string | null;
    expiry: { raw_match: string | null; parsed_date: string | null; status: ExpiryStatus; days_remaining: number | null };
  };
  medicine: {
    medicine_id: number | null;
    matched: boolean;
    match_score: number;
    brand_name: string;
    generic_name: string;
    manufacturer: string;
    drap_reg_no: string;
    category: string;
    source: string;
  };
  simplified_explanation: Explanation;
}

export interface PrescriptionItem {
  raw_line: string;
  medicine_name: string;
  generic_name: string;
  strength: string | null;
  dosage_pattern: string;
  frequency_per_day: number;
  schedule_times: string[];
  duration_days: number;
  meal_instruction: string;
  simple_instruction: string;
  matched_medicine_id: number | null;
}

export interface InteractionFinding {
  medicine_a: string;
  medicine_b: string;
  generic_a: string;
  generic_b: string;
  severity: "mild" | "moderate" | "severe";
  description: string;
}

export interface PrescriptionResult extends ScanStatus {
  ocr: { raw_text: string; engine_used: string; confidence: number };
  items: PrescriptionItem[];
  warnings: string[];
  tts_script: string;
  interactions: InteractionFinding[];
  has_interactions: boolean;
}

export interface Biomarker {
  test_name: string;
  value: number;
  unit: string;
  reference_range: string;
  status: "low" | "normal" | "high";
  explanation: string;
}

export interface LabResult extends ScanStatus {
  ocr: { raw_text: string; engine_used: string; confidence: number };
  summary: string;
  biomarkers: Biomarker[];
  tts_script: string;
}

export interface InteractionResult {
  checked_medicines: { input: string; brand_name: string; generic_name: string }[];
  interactions: InteractionFinding[];
  has_conflicts: boolean;
  summary: string;
  disclaimer: string;
}

export interface TTSResponse {
  filename: string;
  audio_url: string;
  mime_type: string;
  audio_base64: string;
  provider: string;
  duration_ms: number;
}

export interface HealthRecord {
  id: string;
  record_type: "scan" | "prescription" | "lab";
  raw_image_url: string | null;
  extracted: Record<string, unknown>;
  simplified_output: Record<string, unknown>;
  is_offline_synced: boolean;
  created_at: string;
}

export interface Reminder {
  id: string;
  medicine_name: string;
  dosage_text: string;
  schedule_times: string[];
  duration_days: number;
  is_active: boolean;
  created_at: string;
}

export interface Provider {
  name: string;
  type: string;
  address: string;
  lat: number;
  lng: number;
  phone: string;
  distance_km: number;
}

export interface NearbyResponse {
  center: { lat: number; lng: number };
  filter_type: string;
  source: "pakistan_curated_directory" | "openstreetmap_overpass" | string;
  live_requested?: boolean;
  live_succeeded?: boolean;
  results: Provider[];
}

export interface Hotline {
  id: string;
  name: string;
  phone: string;
  category: string;
}

export interface EmergencyContact {
  id: string;
  name: string;
  relation: string;
  phone_number: string;
  created_at: string;
}

export interface EmergencyHub {
  hotlines: Hotline[];
  personal_contacts: EmergencyContact[];
}
