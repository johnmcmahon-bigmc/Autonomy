import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Download, Calendar, User } from "@/components/icons/ds";
import { Loader2 } from "lucide-react";
import { useMissionImport, ImportableEpic } from "@/hooks/useMissionImport";
import { getIntegrationIcon } from "@/lib/integrationIcons";

interface EpicImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  productId: string;
  onImport: (epic: ImportableEpic) => void;
}

export function EpicImportModal({ isOpen, onClose, productId, onImport }: EpicImportModalProps) {
  const { epics, isLoading, refetch } = useMissionImport(productId);

  const handleImport = (epic: ImportableEpic) => {
    onImport(epic);
    onClose();
  };

  const getSourceDisplayName = (source: string) => {
    switch (source) {
      case 'linear': return 'Linear';
      case 'productboard': return 'Productboard';
      case 'prodpad': return 'ProdPad';
      default: return source;
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Download className="h-5 w-5" />
            Import Epics from Integrations
          </DialogTitle>
          <DialogDescription>
            Select epics, projects, and initiatives from your connected integrations to import as mission elements.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-4">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin" />
              <span className="ml-2">Scanning integrations...</span>
            </div>
          ) : epics.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <p>No epics found in your connected integrations.</p>
              <Button variant="outline" onClick={() => refetch()} className="mt-2">
                Refresh
              </Button>
            </div>
          ) : (
            <div className="grid gap-4">
              {epics.map((epic) => (
                <Card key={epic.id} className="hover:shadow-card transition-shadow">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 space-y-2">
                        <div className="flex items-center gap-2">
                          <img 
                            src={getIntegrationIcon(getSourceDisplayName(epic.source))} 
                            alt={`${epic.source} logo`}
                            className="h-4 w-4"
                          />
                          <h3 className="font-medium">{epic.name}</h3>
                          <Badge variant="secondary" className="text-xs">
                            {epic.status}
                          </Badge>
                        </div>
                        
                        {epic.description && (
                          <p className="text-sm text-muted-foreground line-clamp-2">
                            {epic.description}
                          </p>
                        )}
                        
                        <div className="flex items-center gap-4 text-xs text-muted-foreground">
                          <div className="flex items-center gap-1">
                            <span className="font-medium">{getSourceDisplayName(epic.source)}</span>
                          </div>
                          
                          {epic.date && (
                            <div className="flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              <span>{new Date(epic.date).toLocaleDateString()}</span>
                            </div>
                          )}
                          
                          {epic.owner && (
                            <div className="flex items-center gap-1">
                              <User className="h-3 w-3" />
                              <span>{epic.owner.name}</span>
                            </div>
                          )}
                        </div>
                      </div>
                      
                      <Button
                        size="sm"
                        onClick={() => handleImport(epic)}
                        className="shrink-0"
                      >
                        Import as Epic
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-between pt-4 border-t">
          <Button variant="outline" onClick={() => refetch()}>
            Refresh
          </Button>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}