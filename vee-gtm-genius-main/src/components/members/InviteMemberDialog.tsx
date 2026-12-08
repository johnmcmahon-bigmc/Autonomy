import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmailChipInput, type EmailChip } from "@/components/ui/email-chip-input";
import { useInviteMember, type InviteResult } from "@/hooks/useWorkspaceMembers";
import { useBillingSummary } from "@/hooks/useBillingSummary";
import { useToast } from "@/hooks/use-toast";
import type { WorkspaceRole } from "@/hooks/useBootstrapWorkspace";

interface InviteMemberDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Current member count — used for the informational subtext. */
  currentMemberCount: number;
}

function roleLabel(r: WorkspaceRole): string {
  return r.charAt(0).toUpperCase() + r.slice(1);
}

function summarise(results: InviteResult[]): string {
  const added = results.filter((r) => r.status === "added").length;
  const invited = results.filter((r) => r.status === "invited").length;
  const errors = results.filter((r) => r.status === "error").length;
  const parts: string[] = [];
  if (added) parts.push(`${added} added immediately`);
  if (invited) parts.push(`${invited} invite${invited === 1 ? "" : "s"} sent`);
  if (errors) parts.push(`${errors} failed`);
  return parts.join(", ");
}

export function InviteMemberDialog({
  open,
  onOpenChange,
  currentMemberCount,
}: InviteMemberDialogProps) {
  const [chips, setChips] = useState<EmailChip[]>([]);
  const [role, setRole] = useState<WorkspaceRole>("member");
  const invite = useInviteMember();
  const { data: billing } = useBillingSummary();
  const { toast } = useToast();

  const validChips = useMemo(() => chips.filter((c) => c.valid), [chips]);
  const invalidCount = chips.length - validChips.length;

  // Reset state whenever the dialog re-opens — keeps a fresh start each
  // time without persisting half-typed input across closes.
  useEffect(() => {
    if (open) {
      setChips([]);
      setRole("member");
    }
  }, [open]);

  const planName = billing?.plan_name ?? null;

  const handleSubmit = async () => {
    if (validChips.length === 0) return;
    try {
      const res = await invite.mutateAsync({
        emails: validChips.map((c) => c.email),
        workspace_role: role,
      });
      const summary = summarise(res.results);
      toast({
        title:
          res.results.some((r) => r.status === "error")
            ? "Invites sent (with errors)"
            : "Invites sent",
        description: summary || `Processed ${res.results.length} email(s).`,
      });
      onOpenChange(false);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Unknown error";
      toast({
        title: "Invite failed",
        description: message,
        variant: "destructive",
      });
    }
  };

  const submitDisabled = invite.isPending || validChips.length === 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Invite members</DialogTitle>
          <DialogDescription>
            We'll grant workspace access immediately if they already have an
            account, or email a sign-up invitation via Clerk. Type or paste
            multiple emails — press Enter or comma to add each one.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="invite-emails">Emails</Label>
            <EmailChipInput
              id="invite-emails"
              value={chips}
              onChange={setChips}
              disabled={invite.isPending}
            />
            {invalidCount > 0 ? (
              <p className="text-xs text-destructive">
                {invalidCount} invalid address
                {invalidCount === 1 ? "" : "es"} — fix or remove before sending.
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="invite-role">Workspace role (applies to all)</Label>
            <Select
              value={role}
              onValueChange={(v) => setRole(v as WorkspaceRole)}
            >
              <SelectTrigger id="invite-role">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="admin">
                  Admin — manage users, integrations, agents (no billing)
                </SelectItem>
                <SelectItem value="member">Member — build + run agents</SelectItem>
                <SelectItem value="guest">
                  Guest — execute explicitly-shared agents only
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Informational subtext — current usage + plan. No hard limit
              exists yet in BillingSummary so we only surface counts. */}
          <p className="text-xs text-muted-foreground">
            {currentMemberCount} member
            {currentMemberCount === 1 ? "" : "s"} in this workspace
            {planName ? ` · ${planName} plan` : ""}.
            {validChips.length > 0
              ? ` After this invite: ${currentMemberCount + validChips.length}.`
              : ""}
          </p>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={submitDisabled}>
            {invite.isPending
              ? "Sending…"
              : validChips.length === 0
                ? "Send invite"
                : `Send ${validChips.length} invite${validChips.length === 1 ? "" : "s"}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
