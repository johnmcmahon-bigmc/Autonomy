-- Database cleanup: Remove all organizational data but keep user profiles
-- This will give us a fresh start for the onboarding flow

-- Clear all organizational data in the correct order (respecting foreign keys)
DELETE FROM narrative_updates;
DELETE FROM element_links;
DELETE FROM mission_elements;
DELETE FROM missions;
DELETE FROM gtm_roadmap;
DELETE FROM messaging_frameworks;
DELETE FROM icp_data;
DELETE FROM competitors;
DELETE FROM cached_articles;
DELETE FROM documents WHERE product_id IS NOT NULL;
DELETE FROM integration_sources;

-- Clear integration data
DELETE FROM hubspot_sync_logs;
DELETE FROM hubspot_deals;
DELETE FROM hubspot_contacts;
DELETE FROM hubspot_companies;
DELETE FROM linear_sync_logs;
DELETE FROM linear_releases;
DELETE FROM linear_projects;
DELETE FROM linear_teams;
DELETE FROM linear_issues;
DELETE FROM integrations;

-- Clear products, portfolios, teams, and organizations
DELETE FROM products;
DELETE FROM portfolios;
DELETE FROM team_members;
DELETE FROM teams;
DELETE FROM organizations;

-- Reset all onboarding progress so users start fresh
DELETE FROM onboarding_progress;

-- Note: We keep the profiles table intact so users can still authenticate