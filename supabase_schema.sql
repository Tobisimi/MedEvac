-- MedEvac full schema — run in Supabase SQL Editor
-- Safe to re-run: uses IF NOT EXISTS / IF NOT EXISTS columns

-- ── Core tables ──────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.patients (
  id UUID PRIMARY KEY,
  full_name TEXT NOT NULL,
  phone_number TEXT NOT NULL,
  age INTEGER,
  gender TEXT,
  blood_group TEXT,
  medical_conditions TEXT[],
  emergency_contact_name TEXT,
  emergency_contact_phone TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.zones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  primary_rider_id UUID,
  backup_rider_id UUID,
  status TEXT DEFAULT 'green',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.riders (
  id UUID PRIMARY KEY,
  full_name TEXT NOT NULL,
  phone_number TEXT NOT NULL,
  profile_photo_url TEXT,
  vehicle_plate_number TEXT,
  zone_id UUID REFERENCES public.zones(id),
  status TEXT DEFAULT 'unavailable',
  shift_schedule JSONB DEFAULT '[]'::jsonb,
  current_lat DOUBLE PRECISION,
  current_lng DOUBLE PRECISION,
  is_verified BOOLEAN DEFAULT FALSE,
  warning_count INTEGER DEFAULT 0,
  monthly_trips_count INTEGER DEFAULT 0,
  push_subscription JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.hospitals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  address TEXT,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  phone_number TEXT,
  whatsapp_number TEXT,
  zone_id UUID REFERENCES public.zones(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.rides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL,
  rider_id UUID,
  zone_id UUID,
  patient_lat DOUBLE PRECISION,
  patient_lng DOUBLE PRECISION,
  landmark_note TEXT,
  hospital_id UUID,
  status TEXT NOT NULL DEFAULT 'pending',
  requested_at TIMESTAMPTZ DEFAULT NOW(),
  accepted_at TIMESTAMPTZ,
  picked_up_at TIMESTAMPTZ,
  dropped_off_at TIMESTAMPTZ,
  hospital_notified BOOLEAN DEFAULT FALSE,
  created_by_operator BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ride_id UUID NOT NULL REFERENCES public.rides(id),
  sender_role TEXT NOT NULL,
  content TEXT NOT NULL,
  sent_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.wrong_rider_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ride_id UUID NOT NULL REFERENCES public.rides(id),
  patient_id UUID NOT NULL,
  timestamp TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ride_rejections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rider_id UUID NOT NULL,
  ride_id UUID NOT NULL REFERENCES public.rides(id),
  reason_given TEXT NOT NULL,
  timestamp TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.rider_absences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rider_id UUID NOT NULL,
  shift_date DATE NOT NULL,
  reason TEXT NOT NULL,
  submitted_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── Add missing columns on existing tables ───────────────────

ALTER TABLE public.rides
  ADD COLUMN IF NOT EXISTS zone_id UUID,
  ADD COLUMN IF NOT EXISTS hospital_id UUID,
  ADD COLUMN IF NOT EXISTS patient_lat DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS patient_lng DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS landmark_note TEXT,
  ADD COLUMN IF NOT EXISTS requested_at TIMESTAMPTZ DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS accepted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS picked_up_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS dropped_off_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS hospital_notified BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS created_by_operator BOOLEAN DEFAULT FALSE;

ALTER TABLE public.patients
  ADD COLUMN IF NOT EXISTS age INTEGER,
  ADD COLUMN IF NOT EXISTS gender TEXT,
  ADD COLUMN IF NOT EXISTS blood_group TEXT,
  ADD COLUMN IF NOT EXISTS medical_conditions TEXT[],
  ADD COLUMN IF NOT EXISTS emergency_contact_name TEXT,
  ADD COLUMN IF NOT EXISTS emergency_contact_phone TEXT;

ALTER TABLE public.riders
  ADD COLUMN IF NOT EXISTS profile_photo_url TEXT,
  ADD COLUMN IF NOT EXISTS vehicle_plate_number TEXT,
  ADD COLUMN IF NOT EXISTS zone_id UUID,
  ADD COLUMN IF NOT EXISTS shift_schedule JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS current_lat DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS current_lng DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS is_verified BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS warning_count INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS monthly_trips_count INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS push_subscription JSONB;

-- ── Foreign keys (safe add) ──────────────────────────────────

DO $$ BEGIN
  ALTER TABLE public.rides
    ADD CONSTRAINT rides_patient_id_fkey
    FOREIGN KEY (patient_id) REFERENCES public.patients(id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE public.rides
    ADD CONSTRAINT rides_rider_id_fkey
    FOREIGN KEY (rider_id) REFERENCES public.riders(id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE public.rides
    ADD CONSTRAINT rides_zone_id_fkey
    FOREIGN KEY (zone_id) REFERENCES public.zones(id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE public.rides
    ADD CONSTRAINT rides_hospital_id_fkey
    FOREIGN KEY (hospital_id) REFERENCES public.hospitals(id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ── RLS off for hackathon demo ───────────────────────────────

ALTER TABLE IF EXISTS public.patients DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.riders DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.rides DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.messages DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.zones DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.hospitals DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.wrong_rider_reports DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.ride_rejections DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.rider_absences DISABLE ROW LEVEL SECURITY;

-- ── Realtime ─────────────────────────────────────────────────

DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.rides;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.riders;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.zones;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.wrong_rider_reports;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ── Demo seed (only when tables are empty) ───────────────────

INSERT INTO public.zones (id, name, status)
SELECT gen_random_uuid(), 'Lagos Zone 1', 'green'
WHERE NOT EXISTS (SELECT 1 FROM public.zones);

INSERT INTO public.hospitals (name, address, lat, lng, phone_number, whatsapp_number, zone_id)
SELECT
  'General Hospital Lagos',
  'Lagos Island, Lagos',
  6.5244,
  3.3792,
  '+2348012345678',
  '+2348012345678',
  (SELECT id FROM public.zones ORDER BY name LIMIT 1)
WHERE NOT EXISTS (SELECT 1 FROM public.hospitals);

INSERT INTO public.hospitals (name, address, lat, lng, phone_number, whatsapp_number, zone_id)
SELECT
  'St. Mary''s Medical Center',
  'Surulere, Lagos',
  6.4969,
  3.3539,
  '+2348012345679',
  '+2348012345679',
  (SELECT id FROM public.zones ORDER BY name LIMIT 1)
WHERE (SELECT COUNT(*) FROM public.hospitals) < 2;

INSERT INTO public.hospitals (name, address, lat, lng, phone_number, whatsapp_number, zone_id)
SELECT
  'Lagos University Teaching Hospital',
  'Idi-Araba, Lagos',
  6.5158,
  3.3714,
  '+2348012345680',
  '+2348012345680',
  (SELECT id FROM public.zones ORDER BY name LIMIT 1)
WHERE (SELECT COUNT(*) FROM public.hospitals) < 3;
