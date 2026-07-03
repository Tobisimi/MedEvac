-- Run this in Supabase → SQL Editor if ride or patient inserts fail.
-- Safe for hackathon demo: turns off row-level security on core tables.

ALTER TABLE IF EXISTS public.patients DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.riders DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.rides DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.messages DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.zones DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.hospitals DISABLE ROW LEVEL SECURITY;

-- Allow authenticated users to insert/read their own patient row (if you re-enable RLS later)
-- For now, disabled RLS is enough for the demo.
