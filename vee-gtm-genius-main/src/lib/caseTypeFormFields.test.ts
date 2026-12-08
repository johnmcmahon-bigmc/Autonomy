import { describe, expect, it } from 'vitest';
import {
  casePropertyJsonSchema,
  controlForProperty,
  isPlausiblePhone,
  serialiseCaseProperties,
  validationMessageForProperty,
  type CaseFormProperty,
} from './caseTypeFormFields';

const email: CaseFormProperty = { key: 'contact_email', label: 'Email', dataType: 'email' };
const phone: CaseFormProperty = { key: 'contact_phone', label: 'Phone', dataType: 'phone', defaultRegion: 'GB' };

describe('case property formats', () => {
  it('renders first-class email and phone controls', () => {
    expect(controlForProperty(email)).toBe('email');
    expect(controlForProperty(phone)).toBe('phone');
  });

  it('accepts sensible email values and rejects malformed ones', () => {
    expect(validationMessageForProperty(email, ' resident@example.org ')).toBeNull();
    expect(validationMessageForProperty(email, 'resident@localhost')).toBe('Enter a valid email address.');
  });

  it('uses custom validation text when supplied', () => {
    expect(validationMessageForProperty({ ...email, validationMessage: 'Use your council email address.' }, 'not-an-email'))
      .toBe('Use your council email address.');
  });

  it('accepts international and local-looking phone values without inventing a country code', () => {
    expect(isPlausiblePhone('+44 20 7946 0958')).toBe(true);
    expect(isPlausiblePhone('020 7946 0958')).toBe(true);
    expect(isPlausiblePhone('12')).toBe(false);
    expect(serialiseCaseProperties([phone], { contact_phone: ' 020 7946 0958 ' })).toEqual({ contact_phone: '020 7946 0958' });
  });

  it('applies optional custom patterns after built-in type validation', () => {
    const reference: CaseFormProperty = {
      key: 'repair_ref',
      label: 'Repair reference',
      dataType: 'short_text',
      pattern: '^R-[0-9]{6}$',
      validationMessage: 'Use R- followed by six digits.',
    };
    expect(validationMessageForProperty(reference, 'R-123456')).toBeNull();
    expect(validationMessageForProperty(reference, '123456')).toBe('Use R- followed by six digits.');
  });

  it('projects Email into JSON Schema format=email and preserves custom pattern', () => {
    expect(casePropertyJsonSchema({ ...email, pattern: '.+@example\\.org$' })).toMatchObject({
      type: 'string',
      format: 'email',
      pattern: '.+@example\\.org$',
    });
  });
});
