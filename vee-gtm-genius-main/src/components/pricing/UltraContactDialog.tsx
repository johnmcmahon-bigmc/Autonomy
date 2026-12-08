import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

interface UltraContactDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface FormState {
  name: string;
  workEmail: string;
  company: string;
  teamSize: string;
  useCase: string;
}

const EMPTY: FormState = {
  name: '',
  workEmail: '',
  company: '',
  teamSize: '',
  useCase: '',
};

export function UltraContactDialog({ open, onOpenChange }: UltraContactDialogProps) {
  const [form, setForm] = useState<FormState>(EMPTY);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const { toast } = useToast();

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function handleClose(next: boolean) {
    onOpenChange(next);
    if (!next) {
      // Reset on close so the next open is clean.
      setTimeout(() => {
        setForm(EMPTY);
        setSubmitted(false);
      }, 200);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;

    if (!form.name.trim() || !form.workEmail.trim() || !form.company.trim()) {
      toast({
        title: 'Missing details',
        description: 'Please fill in name, work email, and company.',
        variant: 'destructive',
      });
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.functions.invoke('contact-sales', {
        body: {
          plan: 'ultra',
          name: form.name.trim(),
          work_email: form.workEmail.trim(),
          company: form.company.trim(),
          team_size: form.teamSize.trim() || null,
          use_case: form.useCase.trim() || null,
          source: 'pricing_page',
        },
      });
      if (error) throw new Error(error.message);
      setSubmitted(true);
      toast({
        title: 'Thanks — we\'ll be in touch',
        description: 'A Vee specialist will reach out within one business day.',
      });
    } catch (err) {
      toast({
        title: 'Could not send your enquiry',
        description: err instanceof Error ? err.message : 'Please try again or email sales@vee.example.',
        variant: 'destructive',
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Talk to sales about Vee Ultra</DialogTitle>
          <DialogDescription>
            Tell us a little about your team and we'll set up a call. Ultra includes
            unlimited workspaces, custom concurrency, SSO/SCIM and a dedicated CSM.
          </DialogDescription>
        </DialogHeader>

        {submitted ? (
          <div className="py-6 text-center">
            <div className="text-sm text-[#10141A] font-medium mb-2">
              Thanks — we'll reach out within one business day.
            </div>
            <p className="text-xs text-[#676597]">
              In the meantime, feel free to keep exploring Vee.
            </p>
            <Button className="mt-6" onClick={() => handleClose(false)}>
              Close
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="ultra-name">Name</Label>
                <Input
                  id="ultra-name"
                  value={form.name}
                  onChange={(e) => update('name', e.target.value)}
                  required
                  autoComplete="name"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ultra-email">Work email</Label>
                <Input
                  id="ultra-email"
                  type="email"
                  value={form.workEmail}
                  onChange={(e) => update('workEmail', e.target.value)}
                  required
                  autoComplete="email"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="ultra-company">Company</Label>
                <Input
                  id="ultra-company"
                  value={form.company}
                  onChange={(e) => update('company', e.target.value)}
                  required
                  autoComplete="organization"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ultra-team-size">Team size (optional)</Label>
                <Input
                  id="ultra-team-size"
                  value={form.teamSize}
                  onChange={(e) => update('teamSize', e.target.value)}
                  placeholder="e.g. 50 GTM seats"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ultra-use-case">What do you want to do with Vee? (optional)</Label>
              <Textarea
                id="ultra-use-case"
                value={form.useCase}
                onChange={(e) => update('useCase', e.target.value)}
                rows={3}
                placeholder="A few words on the workflows or governance you have in mind."
              />
            </div>

            <DialogFooter className="gap-2 sm:gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => handleClose(false)}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Sending…
                  </>
                ) : (
                  'Send enquiry'
                )}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
