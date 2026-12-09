import { supabase } from '@/integrations/supabase/client';

/**
 * Sets the RLS context for the current user in Supabase
 * This must be called before any database operations that use RLS policies
 */
export const setRLSContext = async (userId: string | undefined): Promise<boolean> => {
  if (!userId) return false;
  
  try {
    await supabase.rpc('set_clerk_user_context' as any, { p_user_id: userId });
    return true;
  } catch (error) {
    console.error('Failed to set RLS context:', error);
    return false;
  }
};

/**
 * Ensures RLS context is set with retry logic for better reliability
 */
export const ensureRLSContext = async (userId: string | undefined): Promise<boolean> => {
  if (!userId) return false;

  const maxRetries = 3;
  const delays = [0, 500, 1000]; // Progressive backoff

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      if (attempt > 0) {
        console.log(`RLS context retry attempt ${attempt + 1}/${maxRetries}`);
        await new Promise(resolve => setTimeout(resolve, delays[attempt] || 1000));
      }
      
      await supabase.rpc('set_clerk_user_context' as any, { p_user_id: userId });
      console.log('RLS context set successfully', { userId, attempt: attempt + 1 });
      return true;
    } catch (error) {
      console.error(`RLS context attempt ${attempt + 1} failed:`, error);
      
      if (attempt === maxRetries - 1) {
        console.error('All RLS context attempts failed');
        return false;
      }
    }
  }
  
  return false;
};

/**
 * Wrapper function that ensures RLS context is set before executing a database operation
 * Now uses ensureRLSContext for better reliability with retries
 */
export const withRLSContext = async <T>(
  userId: string | undefined,
  operation: () => Promise<T>
): Promise<T> => {
  const contextSet = await ensureRLSContext(userId);
  if (!contextSet) {
    throw new Error('Failed to authenticate with database');
  }
  
  return await operation();
};