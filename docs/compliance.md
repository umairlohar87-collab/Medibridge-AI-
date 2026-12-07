# MediBridge AI — Medical Compliance, Privacy & Safety Policy

## Mandatory Medical Disclaimer

> **MediBridge AI provides health information for educational purposes only. It is not a substitute for professional medical advice. Always consult a qualified doctor or pharmacist.**

This disclaimer is surfaced:
1. On the **Language Onboarding** screen prior to first use.
2. On **every** Medicine Scan, Prescription Reader, Lab Report Explainer, and Drug Interaction result screen.
3. In every JSON response returned by `/scan/*` and `/interactions/check`.
4. In this compliance document and the root `README.md`.

## Clinical Safety Guardrails

- **No Autonomous Diagnosis or Prescribing**: MediBridge AI simplifies existing printed labels, prescriptions, and laboratory reference ranges. It never recommends starting, stopping, or changing prescribed doses without physician consultation.
- **Human-in-the-Loop Prescription Verification**: Printed or handwritten prescriptions pass through a mandatory text-review/correction step before final schedule extraction.
- **Conservative Expiry Checks**: Whenever a medicine strip expiry date is detected as past the current date (or unreadable), the UI flags a prominent warning to inspect the physical packaging or consult a pharmacist.
- **Severity-Ranked Drug Warnings**: Potential interactions are labeled `mild`, `moderate`, or `severe` with clear guidance to consult a physician or pharmacist before co-administration.

## Privacy & Data Protection

- **Encryption at Rest**: Sensitive fields in `user_health_records` (`extracted_json`, `simplified_output_json`, `raw_image_url`) are encrypted before storage using Fernet authenticated symmetric encryption.
- **Strict User Scoping**: All `/records`, `/reminders`, and personal `/ecosystem/emergency/contacts` endpoints enforce ownership against the authenticated `user_id`.
- **Right to Erasure ("Delete My Data")**: Users can permanently purge all health records, reminders, personal emergency contacts, and uploaded medical images from both PostgreSQL and object storage (`S3`/`Cloudinary`/local disk) with one tap.
