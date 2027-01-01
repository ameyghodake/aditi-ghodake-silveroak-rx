-- Persist the clinician and branch selected when a prescription is authored.
-- Existing records remain valid and resolve through the legacy clinic settings fallback.
ALTER TABLE public.patients
  ADD COLUMN IF NOT EXISTS address text NOT NULL DEFAULT '';

ALTER TABLE public.prescriptions
  ADD COLUMN IF NOT EXISTS doctor jsonb,
  ADD COLUMN IF NOT EXISTS branch jsonb;

COMMENT ON COLUMN public.prescriptions.doctor IS
  'Snapshot of the selected clinician identity and qualification at prescription creation time.';
COMMENT ON COLUMN public.prescriptions.branch IS
  'Snapshot of the selected clinic branch address and contact details at prescription creation time.';
