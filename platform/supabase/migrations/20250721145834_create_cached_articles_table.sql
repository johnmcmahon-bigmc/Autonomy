-- Create cached_articles table for storing pre-fetched Perplexity articles
CREATE TABLE public.cached_articles (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  product_id UUID NOT NULL,
  title TEXT NOT NULL,
  url TEXT,
  image_url TEXT,
  summary TEXT,
  source TEXT DEFAULT 'perplexity',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  cache_date DATE NOT NULL DEFAULT CURRENT_DATE
);

-- Enable Row Level Security
ALTER TABLE public.cached_articles ENABLE ROW LEVEL SECURITY;

-- Create policies for cached articles
CREATE POLICY "Users can view cached articles for their products" 
ON public.cached_articles 
FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = cached_articles.product_id 
  AND tm.user_id = (auth.uid())::text
));

CREATE POLICY "Service role can manage cached articles" 
ON public.cached_articles 
FOR ALL 
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_cached_articles_updated_at
BEFORE UPDATE ON public.cached_articles
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create index for efficient queries
CREATE INDEX idx_cached_articles_product_date ON public.cached_articles(product_id, cache_date);
CREATE INDEX idx_cached_articles_cache_date ON public.cached_articles(cache_date);