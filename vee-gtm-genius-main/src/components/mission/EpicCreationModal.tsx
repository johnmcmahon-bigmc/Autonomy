import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Link, Plus, Calendar, User, ArrowLeft, Filter, RefreshCw } from "@/components/icons/ds";
import { useMissionImport, ImportableEpic } from "@/hooks/useMissionImport";
import { getIntegrationIcon } from "@/lib/integrationIcons";

interface EpicCreationModalProps {
  isOpen: boolean;
  onClose: () => void;
  productId: string;
  onCreateFromScratch: () => void;
  onImportEpic: (epic: ImportableEpic) => void;
}

export function EpicCreationModal({ 
  isOpen, 
  onClose, 
  productId, 
  onCreateFromScratch, 
  onImportEpic 
}: EpicCreationModalProps) {
  const [showImportList, setShowImportList] = useState(false);
  const [selectedEpic, setSelectedEpic] = useState<ImportableEpic | null>(null);
  const [activeFilters, setActiveFilters] = useState<Set<string>>(new Set(['linear', 'productboard', 'prodpad']));
  const { epics, isLoading, refetch } = useMissionImport(productId);

  const handleCreateFromScratch = () => {
    onCreateFromScratch();
    onClose();
  };

  const handleImport = (epic: ImportableEpic) => {
    onImportEpic(epic);
    onClose();
  };

  const handleEpicClick = (epic: ImportableEpic) => {
    setSelectedEpic(selectedEpic?.id === epic.id ? null : epic);
  };

  const handleContinue = () => {
    if (selectedEpic) {
      handleImport(selectedEpic);
    }
  };

  const toggleFilter = (source: string) => {
    const newFilters = new Set(activeFilters);
    if (newFilters.has(source)) {
      newFilters.delete(source);
    } else {
      newFilters.add(source);
    }
    setActiveFilters(newFilters);
    
    // Clear selection if the selected epic's source is now filtered out
    if (selectedEpic && !newFilters.has(selectedEpic.source)) {
      setSelectedEpic(null);
    }
  };

  const filteredEpics = epics.filter(epic => 
    activeFilters.has(epic.source)
  );

  const getFilterButtonStyle = (source: string, isActive: boolean) => {
    const baseClasses = "w-full min-w-0 justify-center h-12 px-3 border-2 rounded-ds-12 transition-all duration-200 flex items-center gap-3";
    if (isActive) {
      return `${baseClasses} bg-primary/10 border-primary text-primary hover:bg-primary/20`;
    }
    return `${baseClasses} bg-background border-muted hover:border-muted-foreground/50 text-muted-foreground hover:text-foreground`;
  };

  const getSourceBadge = (source: string) => {
    const colors = {
      linear: "bg-[#F5F3FF] text-[#594CE8] dark:bg-[#594CE8] dark:text-[#E1DBFF]",
      productboard: "bg-[#594CE8] text-[#F8F8FF]",
      prodpad: "bg-[#52c49d] text-[#F8F8FF]"
    };
    
    return (
      <Badge variant="outline" className={colors[source as keyof typeof colors]}>
        {source === 'linear' ? 'Linear' : source === 'productboard' ? 'Productboard' : 'ProdPad'}
      </Badge>
    );
  };

  const getSourceDisplayName = (source: string) => {
    switch (source) {
      case 'linear': return 'Linear';
      case 'productboard': return 'Productboard';
      case 'prodpad': return 'ProdPad';
      default: return source;
    }
  };

  const renderEpicCard = (epic: ImportableEpic) => {
    const isSelected = selectedEpic?.id === epic.id;
    
    return (
      <Card 
        key={epic.id}
        className={`cursor-pointer transition-all duration-200 hover:shadow-card relative ${
          isSelected 
            ? 'ring-2 ring-primary shadow-card shadow-primary/20' 
            : 'hover:border-primary/50'
        }`}
        onClick={() => handleEpicClick(epic)}
      >
        {/* Selection Circle */}
        <div className="absolute top-3 right-3 z-10">
          <div 
            className={`w-6 h-6 rounded-full border-2 transition-colors ${
              isSelected 
                ? 'bg-primary border-primary' 
                : 'border-muted-foreground/30 bg-background'
            }`}
          >
            {isSelected && (
              <svg 
                className="w-4 h-4 text-primary-foreground absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2" 
                fill="currentColor" 
                viewBox="0 0 20 20"
              >
                <path 
                  fillRule="evenodd" 
                  d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" 
                  clipRule="evenodd" 
                />
              </svg>
            )}
          </div>
        </div>
        
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between">
            <div className="flex-1 pr-10">
              <CardTitle className="text-lg mb-2 line-clamp-2">
                {epic.name}
              </CardTitle>
              <div className="flex items-center gap-2 flex-wrap">
                {getSourceBadge(epic.source)}
                <Badge variant="outline" className="text-xs">
                  {epic.status}
                </Badge>
              </div>
            </div>
          </div>
        </CardHeader>
        
        <CardContent className="pt-0">
          {epic.description && (
            <p className="text-sm text-muted-foreground line-clamp-2 mb-3">
              {epic.description}
            </p>
          )}
          
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            {epic.date && (
              <div className="flex items-center gap-1">
                <Calendar className="w-4 h-4" />
                <span>{new Date(epic.date).toLocaleDateString()}</span>
              </div>
            )}
            {epic.owner && (
              <div className="flex items-center gap-1">
                <User className="w-4 h-4" />
                <span>{epic.owner.name}</span>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    );
  };

  if (showImportList) {
    return (
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="max-w-6xl max-h-[90vh] overflow-hidden">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Link className="h-5 w-5" />
              Link to Existing Epic
            </DialogTitle>
            <DialogDescription>
              Select an epic, project, or initiative from your connected integrations to link to.
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto space-y-6">
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                <span className="ml-2">Loading epics...</span>
              </div>
            ) : epics.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <p>No epics found in your connected integrations.</p>
                <Button variant="outline" onClick={() => refetch()} className="mt-2">
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Refresh
                </Button>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Source Filter */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <Filter className="w-4 h-4" />
                    Filter by source
                  </div>
                  <div className="grid grid-cols-3 gap-3 sm:flex sm:gap-3 sm:justify-start">
                    {['linear', 'productboard', 'prodpad'].map((source) => {
                      const hasEpics = epics.some(epic => epic.source === source);
                      if (!hasEpics) return null;
                      
                      return (
                        <Button
                          key={source}
                          variant="ghost"
                          className={getFilterButtonStyle(source, activeFilters.has(source))}
                          onClick={() => toggleFilter(source)}
                        >
                          <img 
                            src={getIntegrationIcon(getSourceDisplayName(source))} 
                            alt={getSourceDisplayName(source)} 
                            className="w-5 h-5"
                          />
                          <span className="font-medium hidden sm:inline">{getSourceDisplayName(source)}</span>
                          <Badge variant="secondary" className="text-xs">
                            {epics.filter(epic => epic.source === source).length}
                          </Badge>
                        </Button>
                      );
                    })}
                  </div>
                </div>

                {/* Epic Cards */}
                {filteredEpics.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredEpics.map(renderEpicCard)}
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <Filter className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                    <h3 className="text-lg font-medium mb-2">No epics match your filter</h3>
                    <p className="text-muted-foreground mb-4">
                      Try selecting different sources or clear your filters to see all available epics.
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setActiveFilters(new Set(['linear', 'productboard', 'prodpad']))}
                      className="gap-2"
                    >
                      <Filter className="h-4 w-4" />
                      Show all sources
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex justify-between pt-4 border-t">
            <Button variant="outline" onClick={() => setShowImportList(false)}>
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
            <div className="flex gap-2">
              <Button variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button 
                onClick={handleContinue}
                disabled={!selectedEpic}
              >
                Link Epic
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Create Epic</DialogTitle>
          <DialogDescription>
            Choose how you want to create this epic.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <Card 
            className="cursor-pointer hover:shadow-card transition-shadow border-dashed" 
            onClick={() => setShowImportList(true)}
          >
            <CardContent className="p-6 text-center">
              <Link className="h-8 w-8 mx-auto mb-3 text-primary" />
              <h3 className="font-medium mb-2">Link to Existing Epic</h3>
              <p className="text-sm text-muted-foreground mb-3">
                Connect to an existing project, release, or initiative from Linear, Productboard, or ProdPad
              </p>
              <Badge variant="secondary" className="text-xs">
                {epics.length} available
              </Badge>
            </CardContent>
          </Card>

          <Card 
            className="cursor-pointer hover:shadow-card transition-shadow" 
            onClick={handleCreateFromScratch}
          >
            <CardContent className="p-6 text-center">
              <Plus className="h-8 w-8 mx-auto mb-3 text-primary" />
              <h3 className="font-medium mb-2">Create from Scratch</h3>
              <p className="text-sm text-muted-foreground">
                Create a new epic with custom details and assign it to your team
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="flex justify-end pt-4 border-t">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}