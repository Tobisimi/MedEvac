-- Optional: add columns that the full MedEvac spec expects on rides.
-- Run in Supabase → SQL Editor if you want zone/hospital linked to each ride.

ALTER TABLE public.rides
  ADD COLUMN IF NOT EXISTS zone_id UUID REFERENCES public.zones(id),
  ADD COLUMN IF NOT EXISTS hospital_id UUID REFERENCES public.hospitals(id);
