-- Task 5: Populate demo rider for hackathon tracking screen
-- Run in Supabase SQL Editor after riders table has at least one row.

UPDATE public.riders
SET
  full_name = 'Emeka',
  profile_photo_url = 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&h=200&fit=crop&crop=faces',
  vehicle_plate_number = 'KJA-234YB'
WHERE full_name ILIKE '%Emeka%';

-- Fallback: update first rider if no Emeka record matched
UPDATE public.riders
SET
  full_name = 'Emeka',
  profile_photo_url = 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&h=200&fit=crop&crop=faces',
  vehicle_plate_number = 'KJA-234YB'
WHERE id = (SELECT id FROM public.riders ORDER BY created_at ASC LIMIT 1)
  AND NOT EXISTS (
    SELECT 1 FROM public.riders WHERE vehicle_plate_number = 'KJA-234YB'
  );
