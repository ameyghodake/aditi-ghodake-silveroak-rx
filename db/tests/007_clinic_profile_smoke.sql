BEGIN;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='patients' AND column_name='address') THEN RAISE EXCEPTION 'patients.address column is missing'; END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='prescriptions' AND column_name='doctor') THEN RAISE EXCEPTION 'prescriptions.doctor column is missing'; END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='prescriptions' AND column_name='branch') THEN RAISE EXCEPTION 'prescriptions.branch column is missing'; END IF;
END $$;
ROLLBACK;
