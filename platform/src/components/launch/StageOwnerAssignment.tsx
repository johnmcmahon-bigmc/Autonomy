
import { useSlackUsers } from "@/hooks/useSlackUsers";
import { OwnerAssignmentDropdown } from "./OwnerAssignmentDropdown";
import { LaunchStage } from "@/hooks/useLaunchStages";

interface StageOwnerAssignmentProps {
  productId: string;
  stage: LaunchStage;
  onOwnerChange: (stageId: string, ownerId: string | null) => void;
}

export function StageOwnerAssignment({ 
  productId, 
  stage, 
  onOwnerChange 
}: StageOwnerAssignmentProps) {
  const { users: slackUsers, isLoading } = useSlackUsers(productId);
  
  const currentOwner = slackUsers.find(u => u.slack_user_id === stage.stage_owner_id) || null;

  return (
    <OwnerAssignmentDropdown
      currentOwner={currentOwner}
      users={slackUsers}
      onAssign={(user) => onOwnerChange(stage.id, user?.slack_user_id || null)}
      placeholder="Assign stage owner"
      disabled={isLoading}
    />
  );
}
