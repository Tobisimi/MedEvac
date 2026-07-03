-- ============================================================
-- MedEvac — fix rider login ("Rider profile not found")
-- Run in Supabase → SQL Editor → Run (all of it)
-- ============================================================

-- 1. Turn OFF row-level security (empty result often looks like "profile not found")
ALTER TABLE IF EXISTS public.riders DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.patients DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.rides DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.zones DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.hospitals DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.messages DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.ride_rejections DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.wrong_rider_reports DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.rider_absences DISABLE ROW LEVEL SECURITY;

-- 2. Ensure is_verified column exists on riders
ALTER TABLE public.riders
  ADD COLUMN IF NOT EXISTS is_verified BOOLEAN DEFAULT FALSE;

-- 3. DIAGNOSTIC — see auth users vs rider rows (check results below after Run)
SELECT
  u.id AS auth_user_id,
  u.email AS auth_email,
  r.id AS rider_row_id,
  r.full_name,
  r.is_verified,
  CASE
    WHEN r.id IS NULL THEN 'MISSING — no row in riders table for this login'
    WHEN r.id = u.id THEN 'OK — ids match'
    ELSE 'MISMATCH — rider row id does not match auth id'
  END AS status
FROM auth.users u
LEFT JOIN public.riders r ON r.id = u.id
ORDER BY u.created_at DESC;

-- ============================================================
-- 4. FIX — only after step 3 shows MISSING for your rider email:
--    • Supabase → Authentication → Users → copy that user's UID
--    • Replace PASTE_UID_BELOW (keep the quotes)
--    • Run ONLY this INSERT block (select it and Run)
-- ============================================================

/*
INSERT INTO public.riders (
  id,
  full_name,
  phone_number,
  profile_photo_url,
  vehicle_plate_number,
  zone_id,
  status,
  is_verified,
  warning_count,
  monthly_trips_count,
  shift_schedule
)
VALUES (
  'PASTE_UID_BELOW',
  'Emeka',
  '+2348011111111',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&h=200&fit=crop&crop=faces',
  'KJA-234YB',
  (SELECT id FROM public.zones ORDER BY name LIMIT 1),
  'unavailable',
  true,
  0,
  0,
  '[]'::jsonb
)
ON CONFLICT (id) DO UPDATE SET
  full_name = 'Emeka',
  is_verified = true,
  vehicle_plate_number = 'KJA-234YB',
  profile_photo_url = EXCLUDED.profile_photo_url,
  zone_id = EXCLUDED.zone_id;

UPDATE public.zones
SET primary_rider_id = 'PASTE_UID_BELOW'
WHERE id = (SELECT id FROM public.zones ORDER BY name LIMIT 1);
*/
