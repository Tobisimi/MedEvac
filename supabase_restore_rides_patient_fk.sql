DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'rides'
      AND column_name = 'patient_id'
  ) THEN
    IF NOT EXISTS (
      SELECT 1
      FROM pg_constraint
      WHERE conname = 'rides_patient_id_fkey'
        AND conrelid = 'public.rides'::regclass
    ) THEN
      ALTER TABLE public.rides
      ADD CONSTRAINT rides_patient_id_fkey
      FOREIGN KEY (patient_id) REFERENCES public.patients(id);
    END IF;
  END IF;
END $$;
