-- MediBridge AI — Consolidated PostgreSQL Schema
-- Compatible with PostgreSQL 14+

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Users
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    firebase_uid VARCHAR(128) NOT NULL UNIQUE,
    preferred_language VARCHAR(5) NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'ur', 'sd')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Medicines (Pakistani / DRAP Catalog)
CREATE TABLE IF NOT EXISTS medicines (
    id SERIAL PRIMARY KEY,
    brand_name VARCHAR(150) NOT NULL UNIQUE,
    generic_name VARCHAR(200) NOT NULL,
    manufacturer VARCHAR(150) NOT NULL,
    drap_reg_no VARCHAR(80) NOT NULL,
    category VARCHAR(100) NOT NULL,
    uses_en TEXT NOT NULL,
    side_effects_en TEXT NOT NULL,
    precautions_en TEXT NOT NULL,
    dosage_guide_en TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_medicines_brand_lower ON medicines (LOWER(brand_name));
CREATE INDEX IF NOT EXISTS idx_medicines_generic_lower ON medicines (LOWER(generic_name));

-- 3. Localized Medicine Explanations (Urdu & Sindhi)
CREATE TABLE IF NOT EXISTS medicine_translations (
    id SERIAL PRIMARY KEY,
    medicine_id INTEGER NOT NULL REFERENCES medicines(id) ON DELETE CASCADE,
    language_code VARCHAR(5) NOT NULL CHECK (language_code IN ('ur', 'sd')),
    uses_simple TEXT NOT NULL,
    side_effects_simple TEXT NOT NULL,
    precautions_simple TEXT NOT NULL,
    dosage_simple TEXT NOT NULL,
    UNIQUE (medicine_id, language_code)
);

CREATE INDEX IF NOT EXISTS idx_med_trans_lookup ON medicine_translations (medicine_id, language_code);

-- 4. Drug Interactions
CREATE TABLE IF NOT EXISTS drug_interactions (
    id SERIAL PRIMARY KEY,
    generic_a VARCHAR(150) NOT NULL,
    generic_b VARCHAR(150) NOT NULL,
    severity VARCHAR(20) NOT NULL CHECK (severity IN ('mild', 'moderate', 'severe')),
    description_en TEXT NOT NULL,
    description_ur TEXT NOT NULL,
    description_sd TEXT NOT NULL,
    UNIQUE (generic_a, generic_b)
);

CREATE INDEX IF NOT EXISTS idx_interactions_pair ON drug_interactions (LOWER(generic_a), LOWER(generic_b));

-- 5. User Health Records (Sensitive JSON/URL payloads encrypted at rest by application layer)
CREATE TABLE IF NOT EXISTS user_health_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    record_type VARCHAR(20) NOT NULL CHECK (record_type IN ('scan', 'prescription', 'lab')),
    raw_image_url TEXT,
    extracted_json TEXT NOT NULL,
    simplified_output_json TEXT NOT NULL,
    is_offline_synced BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_records_user_created ON user_health_records (user_id, created_at DESC);

-- 6. Medicine Reminders (Phase 2)
CREATE TABLE IF NOT EXISTS medicine_reminders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    medicine_name VARCHAR(150) NOT NULL,
    dosage_text VARCHAR(150) NOT NULL,
    schedule_times JSONB NOT NULL DEFAULT '["08:00", "20:00"]'::jsonb,
    duration_days INTEGER NOT NULL DEFAULT 5,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reminders_user ON medicine_reminders (user_id, is_active);

-- 7. Personal Emergency Contacts (Phase 3)
CREATE TABLE IF NOT EXISTS emergency_contacts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(120) NOT NULL,
    relation VARCHAR(60) NOT NULL,
    phone_number VARCHAR(30) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_emergency_contacts_user ON emergency_contacts (user_id);
