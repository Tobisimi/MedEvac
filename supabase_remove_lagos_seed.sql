-- Run once in Supabase SQL Editor to remove old Lagos seed hospitals
-- and add the google_place_id column for live hospital discovery.

ALTER TABLE public.hospitals
  ADD COLUMN IF NOT EXISTS google_place_id TEXT;

DELETE FROM public.hospitals
WHERE name IN (
  'General Hospital Lagos',
  'St. Mary''s Medical Center',
  'Lagos University Teaching Hospital'
);

UPDATE public.zones
SET name = 'Default Zone'
WHERE name = 'Lagos Zone 1';
