import { useSlackUsers } from "@/hooks/useSlackUsers";
import { OwnerAssignmentDropdown } from "@/components/launch/OwnerAssignmentDropdown";
import { User } from "@/components/icons/ds";

interface MissionOwnerAssignmentProps {
  productId: string;
  currentOwnerId: string | null;
  onOwnerChange?: (ownerId: string | null) => void;
  disabled?: boolean;
}

export function MissionOwnerAssignment({ 
  productId, 
  currentOwnerId, 
  onOwnerChange,
  disabled = false
}: MissionOwnerAssignmentProps) {
  const { users: slackUsers, isLoading } = useSlackUsers(productId);
  
  const currentOwner = slackUsers.find(u => u.slack_user_id === currentOwnerId) || null;

  if (!onOwnerChange) {
    // Read-only mode - just show current owner
    return currentOwner ? (
      <div className="flex items-center gap-2">
        <User className="w-4 h-4 text-muted-foreground" />
        <span className="text-xs text-muted-foreground">{currentOwner.display_name}</span>
      </div>
    ) : null;
  }

  return (
    <div className="flex items-center gap-2">
      <OwnerAssignmentDropdown
        currentOwner={currentOwner}
        users={slackUsers}
        onAssign={(user) => onOwnerChange(user?.slack_user_id || null)}
        placeholder="Assign owner"
        disabled={isLoading || disabled}
      />
    </div>
  );
}