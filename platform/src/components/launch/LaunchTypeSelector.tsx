import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Package, Building, ArrowRight } from "@/components/icons/ds";
import { Puzzle } from "lucide-react";
import { CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons';
import { useLaunchTypes } from "@/hooks/useLaunchTypes";

interface LaunchType {
  id: string;
  name: string;
  description: string;
  category: string;
}

interface LaunchTypeSelectorProps {
  onTypeSelected: (type: LaunchType) => void;
  onBack?: () => void;
}

const getTypeIcon = (category: string) => {
  const icons = {
    feature: CustomBoltIcon,
    product: Package,
    business: Building,
    technical: Puzzle
  };
  return icons[category as keyof typeof icons] || Package;
};

const getTypeBadgeColor = (category: string) => {
  const colors = {
    feature: "bg-[#594CE8] text-[#F8F8FF]",
    product: "bg-[#52c49d] text-[#F8F8FF]",
    business: "bg-[#F5F3FF] text-[#594CE8] dark:bg-[#594CE8] dark:text-[#E1DBFF]",
    technical: "bg-[#F5F3FF] text-[#594CE8] dark:bg-[#594CE8] dark:text-[#E1DBFF]"
  };
  return colors[category as keyof typeof colors] || colors.product;
};

export default function LaunchTypeSelector({ onTypeSelected, onBack }: LaunchTypeSelectorProps) {
  const [selectedType, setSelectedType] = useState<LaunchType | null>(null);
  const { launchTypes, isLoading } = useLaunchTypes();

  const handleTypeClick = (type: LaunchType) => {
    setSelectedType(selectedType?.id === type.id ? null : type);
  };

  const handleContinue = () => {
    if (selectedType) {
      onTypeSelected(selectedType);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-2xl font-semibold mb-2">What are you launching?</h2>
        <p className="text-muted-foreground">
          Choose the type of launch to get started with the right template structure.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-4xl mx-auto">
        {launchTypes.map((type) => {
          const Icon = getTypeIcon(type.category);
          const isSelected = selectedType?.id === type.id;
          
          return (
            <Card 
              key={type.id}
              className={`cursor-pointer transition-all duration-200 hover:shadow-card relative ${
                isSelected 
                  ? 'ring-2 ring-primary shadow-card shadow-primary/20' 
                  : 'hover:border-primary/50'
              }`}
              onClick={() => handleTypeClick(type)}
            >
              {/* Selection Circle */}
              <div className="absolute top-4 right-4 z-10">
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

              <CardHeader className="pb-4">
                <div className="flex items-start gap-4">
                  <div className={`p-3 rounded-ds-8 ${
                    isSelected 
                      ? 'bg-primary/10 text-primary' 
                      : 'bg-muted text-muted-foreground'
                  }`}>
                    <Icon className="w-6 h-6" />
                  </div>
                  <div className="flex-1 pr-8">
                    <div className="flex items-center gap-2 mb-2">
                      <CardTitle className="text-xl">{type.name}</CardTitle>
                      <Badge 
                        variant="outline" 
                        className={getTypeBadgeColor(type.category)}
                      >
                        {type.category}
                      </Badge>
                    </div>
                    <CardDescription className="text-sm">
                      {type.description}
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
            </Card>
          );
        })}
      </div>

      <div className="flex justify-center gap-4">
        {onBack && (
          <Button variant="outline" onClick={onBack}>
            Back
          </Button>
        )}
        <Button 
          onClick={handleContinue} 
          disabled={!selectedType}
          className="gap-2"
        >
          Continue
          <ArrowRight className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}