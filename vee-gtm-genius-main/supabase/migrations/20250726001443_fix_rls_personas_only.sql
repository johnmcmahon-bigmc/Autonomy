-- Only enable RLS on personas table (policies already exist)
ALTER TABLE public.personas ENABLE ROW LEVEL SECURITY;