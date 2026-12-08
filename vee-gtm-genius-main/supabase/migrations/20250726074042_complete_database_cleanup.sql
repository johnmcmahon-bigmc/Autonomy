-- Complete database cleanup - clear all remaining user data while preserving system data

-- Clear all personas (orphaned data)
DELETE FROM personas;

-- Reset onboarding progress for all users (they'll start fresh)
DELETE FROM onboarding_progress;

-- Note: Keeping profiles table for authentication and data_ontology for system reference data