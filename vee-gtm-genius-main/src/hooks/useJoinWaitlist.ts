import { useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export type WaitlistSubmission = {
  name: string;
  company: string;
  work_email: string;
};

export const useJoinWaitlist = () => {
  return useMutation({
    mutationFn: async (entry: WaitlistSubmission) => {
      // Deliberately NO .select() — the Supabase JS client's .select() after
      // .insert() forces PostgREST to issue `INSERT ... RETURNING *`, which
      // triggers BOTH the INSERT WithCheck AND the SELECT Using RLS policies
      // against the new row. Since public-signup users are on the anon role
      // and we don't want anon to be able to read the waitlist, the
      // RETURNING select finds no visible row and Postgres raises error
      // 42501 ("new row violates row-level security policy"). Skipping the
      // .select() keeps the insert as a plain INSERT with no RETURNING, so
      // only the INSERT policy is evaluated.
      const { error } = await supabase.from('waitlist').insert([entry]);
      if (error) throw error;
    },
  });
};
