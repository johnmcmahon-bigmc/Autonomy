/**
 * Sample Public Sector *Connectors* — the "what an agent can reach" primitive.
 * Grouped by service domain. Illustrative only; used by the Directory dialog.
 */

export interface PublicSectorConnector {
  id: string;
  name: string;
  vendor: string;
  domain: 'Housing' | 'Revenues & Benefits' | 'Planning' | 'Waste' | 'Environmental Health' | 'Citizen' | 'Shared';
  description: string;
}

export const PUBLIC_SECTOR_CONNECTORS: PublicSectorConnector[] = [
  { id: 'nec_housing', name: 'NEC Housing', vendor: 'NEC Software Solutions', domain: 'Housing', description: 'Tenancy, property, rents, work orders' },
  { id: 'aareon_qlx', name: 'Aareon QL', vendor: 'Aareon', domain: 'Housing', description: 'Social housing management' },
  { id: 'civica_cx_housing', name: 'Civica Cx Housing', vendor: 'Civica', domain: 'Housing', description: 'Housing case management' },
  { id: 'mri_housing', name: 'MRI Housing', vendor: 'MRI Software', domain: 'Housing', description: 'Housing + asset management' },

  { id: 'capita_academy', name: 'Capita Academy', vendor: 'Capita', domain: 'Revenues & Benefits', description: 'Council Tax, HB, CTR' },
  { id: 'northgate_revs_bens', name: 'Northgate Revs & Bens', vendor: 'NEC', domain: 'Revenues & Benefits', description: 'Revenues & benefits back-office' },
  { id: 'civica_revs_bens', name: 'Civica Revs & Bens', vendor: 'Civica', domain: 'Revenues & Benefits', description: 'Revenues & benefits case system' },

  { id: 'idox_uniform', name: 'Idox Uniform', vendor: 'Idox', domain: 'Planning', description: 'Planning, building control, land charges' },
  { id: 'arcus_planning', name: 'Arcus Planning', vendor: 'Arcus Global', domain: 'Planning', description: 'Cloud-native planning platform' },

  { id: 'bartec_collective', name: 'Bartec Collective', vendor: 'Bartec', domain: 'Waste', description: 'Waste rounds & in-cab' },
  { id: 'whitespace_waste', name: 'Whitespace Waste', vendor: 'Whitespace', domain: 'Waste', description: 'Waste management platform' },

  { id: 'civica_apps_eh', name: 'Civica APP Env. Health', vendor: 'Civica', domain: 'Environmental Health', description: 'Food safety, pollution, licensing' },
  { id: 'idox_public_protection', name: 'Idox Public Protection', vendor: 'Idox', domain: 'Environmental Health', description: 'Regulatory services case system' },

  { id: 'govuk_notify', name: 'GOV.UK Notify', vendor: 'GDS', domain: 'Citizen', description: 'SMS, email and letter to citizens' },
  { id: 'govuk_pay', name: 'GOV.UK Pay', vendor: 'GDS', domain: 'Citizen', description: 'Take citizen payments' },
  { id: 'govuk_one_login', name: 'GOV.UK One Login', vendor: 'GDS', domain: 'Citizen', description: 'Sign-in and identity for citizens' },

  { id: 'mash', name: 'MASH referral', vendor: 'LA', domain: 'Shared', description: 'Multi-Agency Safeguarding Hub referral' },
  { id: 'nhs_spine', name: 'NHS Spine (PDS)', vendor: 'NHS', domain: 'Shared', description: 'Demographic lookup via Personal Demographics Service' },
  { id: 'dwp_cis', name: 'DWP CIS', vendor: 'DWP', domain: 'Shared', description: 'Customer Information System lookup' },
];
