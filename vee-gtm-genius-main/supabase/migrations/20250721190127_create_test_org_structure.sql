-- Create test organizational structure for development
-- Insert test organization
INSERT INTO public.organizations (id, name) 
VALUES ('550e8400-e29b-41d4-a716-446655440001', 'Test Organization')
ON CONFLICT (id) DO NOTHING;

-- Insert test team
INSERT INTO public.teams (id, name, organization_id) 
VALUES ('550e8400-e29b-41d4-a716-446655440002', 'Test Team', '550e8400-e29b-41d4-a716-446655440001')
ON CONFLICT (id) DO NOTHING;

-- Insert test portfolio
INSERT INTO public.portfolios (id, name, team_id) 
VALUES ('550e8400-e29b-41d4-a716-446655440003', 'Test Portfolio', '550e8400-e29b-41d4-a716-446655440002')
ON CONFLICT (id) DO NOTHING;

-- Insert test product (using the MOCK_PRODUCT_ID from the code)
INSERT INTO public.products (id, name, portfolio_id) 
VALUES ('550e8400-e29b-41d4-a716-446655440000', 'Test Product', '550e8400-e29b-41d4-a716-446655440003')
ON CONFLICT (id) DO NOTHING;

-- Add current user to the test team (using Clerk user ID)
INSERT INTO public.team_members (team_id, user_id, role) 
VALUES ('550e8400-e29b-41d4-a716-446655440002', 'user_305oi2HJaT1q8wHaipKNij56xRd', 'admin')
ON CONFLICT (team_id, user_id) DO NOTHING;