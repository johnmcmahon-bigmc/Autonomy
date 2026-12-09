
-- Add unique constraints for upsert support
ALTER TABLE public.hubspot_deals
  ADD CONSTRAINT hubspot_deals_integration_hubspot_id_key UNIQUE (integration_id, hubspot_id);

ALTER TABLE public.hubspot_contacts
  ADD CONSTRAINT hubspot_contacts_integration_hubspot_id_key UNIQUE (integration_id, hubspot_id);

ALTER TABLE public.hubspot_companies
  ADD CONSTRAINT hubspot_companies_integration_hubspot_id_key UNIQUE (integration_id, hubspot_id);
