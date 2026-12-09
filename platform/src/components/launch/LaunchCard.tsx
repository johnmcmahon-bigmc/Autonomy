import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Calendar, Check } from "@/components/icons/ds";
import { Launch } from "@/hooks/useLaunches";
import { LaunchTaskStats } from "@/hooks/useLaunchTaskStats";
import { format } from "date-fns";
import { useNavigate } from "react-router-dom";
import { UserAvatar } from "./UserAvatar";
import { useSlackUsers } from "@/hooks/useSlackUsers";
import { cn } from "@/lib/utils";

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { getIntegrationIconProps } from "@/lib/integrationIcons";

interface LaunchCardProps {
  launch: Launch;
  taskStats?: LaunchTaskStats;
  productId?: string;
  /** When true the card swaps from "click to open" into "click to toggle selection". */
  selectionMode?: boolean;
  isSelected?: boolean;
  onToggleSelect?: (id: string) => void;
}

export default function LaunchCard({
  launch,
  taskStats,
  productId,
  selectionMode = false,
  isSelected = false,
  onToggleSelect,
}: LaunchCardProps) {
  const navigate = useNavigate();
  const { users } = useSlackUsers(productId);

  const handleCardClick = () => {
    if (selectionMode) {
      onToggleSelect?.(launch.id);
      return;
    }
    navigate(`/launch/${launch.id}`);
  };

  const getStatusColor = (status: Launch['status']) => {
    switch (status) {
      case 'draft':
        return 'bg-muted text-muted-foreground';
      case 'locked':
        return 'bg-[#594CE8] text-[#F8F8FF]';
      case 'in_progress':
        return 'bg-[#F5F3FF] text-[#594CE8] dark:bg-[#594CE8] dark:text-[#E1DBFF]';
      case 'completed':
        return 'bg-[#52c49d] text-[#F8F8FF]';
      case 'cancelled':
        return 'bg-[#F5F3FF] text-[#c9201d] dark:bg-[#c9201d] dark:text-[#E1DBFF]';
      case 'archived':
        return 'bg-[#F5F3FF] text-[#676597] dark:bg-[#323052] dark:text-[#918EB1]';
      default:
        return 'bg-muted text-muted-foreground';
    }
  };

  const getStatusLabel = (status: Launch['status']) => {
    switch (status) {
      case 'draft':
        return 'Draft';
      case 'locked':
        return 'Locked';
      case 'in_progress':
        return 'Unlocked';
      case 'completed':
        return 'Completed';
      case 'cancelled':
        return 'Cancelled';
      case 'archived':
        return 'Archived';
      default:
        return status.replace('_', ' ');
    }
  };

  const getOwnerAvatar = () => {
    if (launch.launch_owner_id) {
      const owner = users?.find(user => user.slack_user_id === launch.launch_owner_id);
      return <UserAvatar user={owner || null} size="sm" />;
    }

    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <div className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-dashed border-muted-foreground/50 bg-muted/30 text-xs font-medium text-muted-foreground">
              UA
            </div>
          </TooltipTrigger>
          <TooltipContent>
            <p>Unassigned</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  };

  const getSourceIconProps = () => {
    if (!launch.source_system) return null;

    const sourceMap: Record<string, string> = {
      productboard: "Productboard",
      prodpad: "ProdPad",
      linear: "Linear",
    };

    const normalizedName = sourceMap[launch.source_system.toLowerCase()];
    return normalizedName ? getIntegrationIconProps(normalizedName) : null;
  };

  return (
    <Card
      onClick={handleCardClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleCardClick();
        }
      }}
      className={cn(
        'cursor-pointer transition-shadow duration-200 border-l-4 hover:shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        launch.status === 'archived' && 'opacity-75',
        selectionMode && isSelected
          ? 'border-l-primary ring-2 ring-primary/50 bg-primary/5'
          : 'border-l-primary/20 hover:border-l-primary/60',
      )}
    >
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2 flex-1 min-w-0">
            {selectionMode && (
              <span
                className={cn(
                  'mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors',
                  isSelected
                    ? 'bg-primary border-primary text-white'
                    : 'border-muted-foreground/50 bg-background',
                )}
                aria-label={isSelected ? 'Selected' : 'Not selected'}
              >
                {isSelected && <Check className="w-3 h-3" />}
              </span>
            )}
            <CardTitle className="text-lg line-clamp-2 mb-2 flex items-center gap-2 flex-1 min-w-0">
              {getSourceIconProps() && (
                <img
                  {...getSourceIconProps()!}
                  className="w-5 h-5 flex-shrink-0"
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    target.style.display = 'none';
                  }}
                />
              )}
              <span className="min-w-0">{launch.name}</span>
            </CardTitle>
          </div>
          <div className="ml-2 flex-shrink-0">{getOwnerAvatar()}</div>
        </div>
      </CardHeader>

      <CardContent className="pt-0">
        {launch.launch_date && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
            <Calendar className="w-4 h-4" />
            <span>Launch: {format(new Date(launch.launch_date), 'MMM dd, yyyy')}</span>
          </div>
        )}

        {taskStats && taskStats.totalTasks > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Progress</span>
              <span className="font-medium">
                {taskStats.completedTasks}/{taskStats.totalTasks} ({taskStats.progressPercentage}%)
              </span>
            </div>
            <Progress value={taskStats.progressPercentage} className="h-2" showZeroGradient />
          </div>
        )}

        <div className="mt-4 flex items-center gap-2">
          <Badge className={getStatusColor(launch.status)}>{getStatusLabel(launch.status)}</Badge>
        </div>
      </CardContent>
    </Card>
  );
}
