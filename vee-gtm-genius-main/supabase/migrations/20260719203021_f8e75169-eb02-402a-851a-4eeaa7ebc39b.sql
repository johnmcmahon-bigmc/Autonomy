
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read permissions" ON public.permissions FOR SELECT TO authenticated USING (true);

ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read role_permissions" ON public.role_permissions FOR SELECT TO authenticated USING (true);

ALTER TABLE public.node_catalogue ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read node_catalogue" ON public.node_catalogue FOR SELECT TO authenticated USING (true);

ALTER TABLE public.rate_limit_policies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service role manages rate_limit_policies" ON public.rate_limit_policies FOR ALL TO service_role USING (true) WITH CHECK (true);
