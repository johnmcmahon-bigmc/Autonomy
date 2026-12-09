-- Add buyer_type column to personas table
ALTER TABLE public.personas 
ADD COLUMN buyer_type TEXT;