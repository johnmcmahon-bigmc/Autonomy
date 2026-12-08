
import { useSlackUsers } from "@/hooks/useSlackUsers";
import { OwnerAssignmentDropdown } from "./OwnerAssignmentDropdown";
import { User } from "@/components/icons/ds";

interface LaunchOwnerAssignmentProps {
  productId: string;
  currentOwnerId: string | null;
  onOwnerChange: (ownerId: string | null) => void;
}

export function LaunchOwnerAssignment({ 
  productId, 
  currentOwnerId, 
  onOwnerChange 
}: LaunchOwnerAssignmentProps) {
  const { users: slackUsers, isLoading } = useSlackUsers(productId);
  
  const currentOwner = slackUsers.find(u => u.slack_user_id === currentOwnerId) || null;

  return (
    <div className="flex items-center gap-2">
      <User className="w-4 h-4 text-muted-foreground" />
      <span className="text-sm text-muted-foreground">Launch Owner:</span>
      <OwnerAssignmentDropdown
        currentOwner={currentOwner}
        users={slackUsers}
        onAssign={(user) => onOwnerChange(user?.slack_user_id || null)}
        placeholder="Assign launch owner"
        disabled={isLoading}
      />
    </div>
  );
}
