import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import {
  normaliseThinkProvider,
  resolveThinkRoute,
  thinkTierForModel,
} from './think-provider-routing.ts';

Deno.test('routes Claude THINK nodes directly to Anthropic', () => {
  assertEquals(resolveThinkRoute('anthropic', 'claude-opus-4-7'), {
    provider: 'anthropic',
    model: 'claude-opus-4-7',
    route: 'direct_anthropic',
  });
});

Deno.test('routes current OpenAI and Google models through the Lovable gateway', () => {
  assertEquals(resolveThinkRoute('openai', 'gpt-5.6-sol').model, 'openai/gpt-5.6-sol');
  assertEquals(resolveThinkRoute('google', 'gemini-3.6-flash').model, 'google/gemini-3.6-flash');
});

Deno.test('normalises provider aliases', () => {
  assertEquals(normaliseThinkProvider(undefined, 'claude'), 'anthropic');
  assertEquals(normaliseThinkProvider('gemini'), 'google');
  assertEquals(normaliseThinkProvider('gpt'), 'openai');
});

Deno.test('maps current model families to the correct user-facing tiers', () => {
  assertEquals(thinkTierForModel('gpt-5.6-luna'), 'fast');
  assertEquals(thinkTierForModel('gpt-5.6-terra'), 'balanced');
  assertEquals(thinkTierForModel('gpt-5.6-sol'), 'smart');
  assertEquals(thinkTierForModel('gemini-3.1-flash-lite'), 'fast');
  assertEquals(thinkTierForModel('gemini-3.6-flash'), 'balanced');
  assertEquals(thinkTierForModel('gemini-3.1-pro-preview'), 'smart');
});
