import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { History, Clock, User, GitBranch } from "@/components/icons/ds";
import { formatDistanceToNow } from 'date-fns';

interface VersionHistoryProps {
  versions: any[];
  currentVersionId: string;
  onVersionSelect: (versionId: string) => void;
  onVersionActivate: (versionId: string) => void;
}

export const VersionHistory: React.FC<VersionHistoryProps> = ({
  versions,
  currentVersionId,
  onVersionSelect,
  onVersionActivate
}) => {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <History className="h-5 w-5" />
          Version History
        </CardTitle>
      </CardHeader>
      <CardContent>
        {versions.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <History className="h-8 w-8 mx-auto mb-2 opacity-50" />
            <p className="text-sm">No version history available yet.</p>
          </div>
        ) : (
          <ScrollArea className="h-96">
            <div className="space-y-3">
              {versions.map((version) => (
                <div
                  key={version.id}
                  className={`border rounded-ds-8 p-3 cursor-pointer hover:bg-muted/50 transition-colors ${
                    version.id === currentVersionId ? 'border-primary bg-primary/5' : ''
                  }`}
                  onClick={() => onVersionSelect(version.id)}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h4 className="font-medium text-sm">
                          {version.name || `Version ${version.version}`}
                        </h4>
                        <Badge
                          variant={version.status === 'active' ? 'default' : 'secondary'}
                          className="text-xs"
                        >
                          {version.status}
                        </Badge>
                      </div>
                      
                      {version.description && (
                        <p className="text-xs text-muted-foreground mb-2">
                          {version.description}
                        </p>
                      )}
                      
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        <div className="flex items-center gap-1">
                          <GitBranch className="h-3 w-3" />
                          v{version.version}
                        </div>
                        <div className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {formatDistanceToNow(new Date(version.created_at), { addSuffix: true })}
                        </div>
                        {version.created_by && (
                          <div className="flex items-center gap-1">
                            <User className="h-3 w-3" />
                            {version.created_by}
                          </div>
                        )}
                      </div>
                    </div>
                    
                    {version.status !== 'active' && (
                      <Button
                        onClick={(e) => {
                          e.stopPropagation();
                          onVersionActivate(version.id);
                        }}
                        size="sm"
                        variant="outline"
                        className="text-xs"
                      >
                        Activate
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
};