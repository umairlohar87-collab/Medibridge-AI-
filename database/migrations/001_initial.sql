-- Migration 001: Core tables for MediBridge AI MVP

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    firebase_uid VARCHAR(128) NOT NULL UNIQUE,
    preferred_language VARCHAR(5) NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'ur', 'sd')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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
