// Security utilities for input validation and sanitization

// Input sanitization
export function sanitizeText(input: string): string {
  if (!input) return '';
  
  // Remove potentially dangerous characters and scripts
  return input
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '') // Remove script tags
    .replace(/<[^>]*>/g, '') // Remove HTML tags
    .replace(/javascript:/gi, '') // Remove javascript: URLs
    .replace(/on\w+\s*=/gi, '') // Remove event handlers
    .trim()
    .substring(0, 1000); // Limit length to prevent DoS
}

// Validate email format
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email) && email.length <= 254;
}

// Validate URL format
export function isValidUrl(url: string): boolean {
  try {
    const urlObj = new URL(url);
    return ['http:', 'https:'].includes(urlObj.protocol);
  } catch {
    return false;
  }
}

// Validate file extension and type
export function isValidFileType(file: File, allowedTypes: string[]): boolean {
  const extension = file.name.split('.').pop()?.toLowerCase();
  const mimeType = file.type.toLowerCase();
  
  // Check both extension and MIME type for security
  const allowedExtensions = allowedTypes.map(type => type.replace('.', ''));
  const allowedMimeTypes = [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/msword',
    'text/plain',
    'text/markdown',
    'text/csv',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ];
  
  return allowedExtensions.includes(extension || '') && 
         allowedMimeTypes.includes(mimeType);
}

// Validate file size
export function isValidFileSize(file: File, maxSizeMB: number = 10): boolean {
  const maxSizeBytes = maxSizeMB * 1024 * 1024;
  return file.size <= maxSizeBytes;
}

// Sanitize filename
export function sanitizeFilename(filename: string): string {
  return filename
    .replace(/[^a-zA-Z0-9.-]/g, '_') // Replace special chars with underscore
    .replace(/_{2,}/g, '_') // Replace multiple underscores with single
    .substring(0, 255); // Limit length
}

import { z } from 'zod';

// Define a Zod schema for personas.
const personaSchema = z.object({
  name: z.string().min(2, { message: 'Name must be at least 2 characters long' }).max(1000),
  role_title: z.string().min(2, { message: 'Role title must be at least 2 characters long' }).max(1000),
  description: z.string().max(1000).optional(),
  industry: z.string().max(1000).optional(),
  company_size: z.string().max(1000).optional(),
  experience_years: z.number().int().min(0, { message: 'Experience years must be between 0 and 70' }).max(70).optional(),
  goals: z.array(z.string().max(200)).max(20).optional(),
  pain_points: z.array(z.string().max(200)).max(20).optional(),
  responsibilities: z.array(z.string().max(200)).max(20).optional(),
  preferred_channels: z.array(z.string().max(200)).max(20).optional(),
  image_url: z.string().max(1000).optional(),
});

export function validatePersonaData(data: any): { valid: boolean; errors: string[] } {
  // Sanitize the input fields before validation
  const sanitizedData = {
    ...data,
    name: sanitizeText(data.name),
    role_title: sanitizeText(data.role_title),
    description: sanitizeText(data.description),
    industry: sanitizeText(data.industry),
    company_size: sanitizeText(data.company_size),
    goals: data.goals?.map((g: string) => sanitizeText(g)),
    pain_points: data.pain_points?.map((p: string) => sanitizeText(p)),
    responsibilities: data.responsibilities?.map((r: string) => sanitizeText(r)),
    preferred_channels: data.preferred_channels?.map((c: string) => sanitizeText(c)),
    image_url: sanitizeText(data.image_url),
  };

  const result = personaSchema.safeParse(sanitizedData);
  if (result.success) {
    return { valid: true, errors: [] };
  }
  return { valid: false, errors: result.error.errors.map(e => e.message) };
}




// Validate organization setup data
export function validateOrganizationData(data: any): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  if (!data.companyName || sanitizeText(data.companyName).length < 2) {
    errors.push('Company name must be at least 2 characters long');
  }
  
  if (data.companyName && data.companyName.length > 100) {
    errors.push('Company name must be less than 100 characters');
  }
  
  const validTeams = ['Executives', 'Product', 'GTM', 'Sales'];
  if (!data.selectedTeam || !validTeams.includes(data.selectedTeam)) {
    errors.push('Please select a valid team');
  }
  
  return { valid: errors.length === 0, errors };
}

// Rate limiting utility (simple client-side implementation)
class RateLimit {
  private attempts: Map<string, number[]> = new Map();
  
  isAllowed(key: string, maxAttempts: number = 5, windowMs: number = 60000): boolean {
    const now = Date.now();
    const attempts = this.attempts.get(key) || [];
    
    // Remove old attempts outside the window
    const recentAttempts = attempts.filter(time => now - time < windowMs);
    
    if (recentAttempts.length >= maxAttempts) {
      return false;
    }
    
    recentAttempts.push(now);
    this.attempts.set(key, recentAttempts);
    return true;
  }
}

export const rateLimit = new RateLimit();

// Content Security Policy headers (for server-side implementation)
export const CSP_HEADERS = {
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval'", // Note: unsafe-* should be removed in production
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https:",
    "font-src 'self' data:",
    "connect-src 'self' https://*.supabase.co wss://*.supabase.co",
    "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'self'"
  ].join('; ')
};
