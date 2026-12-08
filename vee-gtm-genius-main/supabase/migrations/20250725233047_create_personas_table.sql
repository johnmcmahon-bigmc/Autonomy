-- First ensure the personas table exists with all necessary columns
CREATE TABLE IF NOT EXISTS public.personas (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  product_id UUID NOT NULL,
  name TEXT NOT NULL,
  role_title TEXT NOT NULL,
  description TEXT,
  industry TEXT,
  company_size TEXT,
  experience_years INTEGER,
  buyer_type TEXT,
  goals TEXT[],
  pain_points TEXT[],
  responsibilities TEXT[],
  preferred_channels TEXT[],
  image_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.personas ENABLE ROW LEVEL SECURITY;

-- Create policies for user access
CREATE POLICY "Users can view personas for their products"
ON public.personas
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM products pr
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE pr.id = personas.product_id
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can create personas for their products"
ON public.personas
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM products pr
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE pr.id = personas.product_id
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can update personas for their products"
ON public.personas
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM products pr
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE pr.id = personas.product_id
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can delete personas for their products"
ON public.personas
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM products pr
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE pr.id = personas.product_id
    AND tm.user_id = get_current_clerk_user_id()
  )
);

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_personas_updated_at
  BEFORE UPDATE ON public.personas
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();