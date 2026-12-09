import { describe, expect, it } from 'vitest';
import { extractRuntimeError, friendlyRuntimeError } from './conversationRuntimeErrors';

describe('resident runtime errors', () => {
  it('maps stable runtime codes to business-facing messages', () => {
    expect(friendlyRuntimeError({ code: 'resident_contract_not_published', error: 'technical' }))
      .toBe('This Service does not have a published resident experience yet.');
  });

  it('reads the Edge Function response before the generic SDK message', async () => {
    const cause = Object.assign(new Error('Edge Function returned a non-2xx status code'), {
      context: {
        clone() { return this; },
        async json() { return { code: 'submission_mapping_incomplete', error: 'mapping missing' }; },
      },
    });
    await expect(extractRuntimeError(cause)).resolves.toBe(
      'The Service configuration is incomplete. Review the resident submission mapping.',
    );
  });

  it('falls back to the original error where no response body is available', async () => {
    await expect(extractRuntimeError(new Error('Network unavailable'))).resolves.toBe('Network unavailable');
  });
});
