
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useSlackUsers } from "@/hooks/useSlackUsers";
import { useCurrentProduct } from "@/hooks/useCurrentProduct";
import { UserAvatar } from "@/components/launch/UserAvatar";
import { RefreshCw, Users, AlertCircle } from "@/components/icons/ds";

export function SlackUserSync() {
  const { product } = useCurrentProduct();
  const { users, isLoading, error, syncSlackUsers } = useSlackUsers(product?.id);

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="h-5 w-5" />
          Slack Directory Test
        </CardTitle>
        <CardDescription>
          Test the Slack integration by syncing and viewing the user directory
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-2">
          <Button 
            onClick={syncSlackUsers} 
            disabled={isLoading || !product}
            size="sm"
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
            Sync Slack Users
          </Button>
          <Badge variant="secondary">
            {users.length} users cached
          </Badge>
          {users.length === 20 && (
            <Badge variant="outline" className="text-xs">
              Showing top 20
            </Badge>
          )}
        </div>

        {error && (
          <div className="flex items-start gap-2 p-3 bg-[#F5F3FF] border border-[#E1DBFF] rounded-md">
            <AlertCircle className="h-4 w-4 text-[#c9201d] mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-sm font-medium text-[#c9201d]">Sync Error</p>
              <p className="text-sm text-[#c9201d]">{error}</p>
            </div>
          </div>
        )}

        {!product && (
          <div className="p-3 bg-[#F5F3FF] border border-[#E1DBFF] rounded-md">
            <p className="text-sm text-[#594CE8]">No product selected. Please select a product to test Slack integration.</p>
          </div>
        )}

        {users.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-sm font-medium">Available Slack Users:</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {users.map((user) => (
                <div key={user.id} className="flex items-center gap-2 p-2 border rounded-md">
                  <UserAvatar user={user} size="sm" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">
                      {user.display_name || 'Unknown'}
                    </p>
                    {user.email && (
                      <p className="text-xs text-muted-foreground truncate">
                        {user.email}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {users.length === 0 && !isLoading && !error && product && (
          <div className="p-3 bg-[#ECF5FF] border border-[#E1DBFF] rounded-md">
            <p className="text-sm text-[#0D4BA8]">No Slack users found. Click "Sync Slack Users" to populate the directory.</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
