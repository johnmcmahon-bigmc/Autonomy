-- Add missing foreign key constraint for launches.product_id -> products.id
ALTER TABLE public.launches 
ADD CONSTRAINT fk_launches_product_id 
FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;

-- Add index for better performance on launches.product_id lookups
CREATE INDEX IF NOT EXISTS idx_launches_product_id ON public.launches(product_id);