import { useState } from 'react';
import { Card, CardHeader, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft, GitBranch, Link, FileText } from "@/components/icons/ds";
import { CustomSparklesIcon, CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons';

export type LaunchSource = 'scratch' | 'epic';

interface LaunchSourceSelectorProps {
  onSourceSelected: (source: LaunchSource) => void;
  onBack: () => void;
}

export default function LaunchSourceSelector({ onSourceSelected, onBack }: LaunchSourceSelectorProps) {
  const [selectedSource, setSelectedSource] = useState<LaunchSource | null>(null);

  const handleContinue = () => {
    if (selectedSource) {
      onSourceSelected(selectedSource);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <Button variant="ghost" onClick={onBack} className="flex items-center gap-2">
          <ArrowLeft className="h-4 w-4" />
          Back
        </Button>
        <div className="text-center">
          <h2 className="text-2xl font-semibold">Choose Launch Source</h2>
          <p className="text-muted-foreground mt-1">
            How would you like to create your launch plan?
          </p>
        </div>
        <div className="w-20" /> {/* Spacer for centering */}
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Create from Scratch */}
        <Card 
          className={`cursor-pointer transition-all duration-200 hover:shadow-card ${
            selectedSource === 'scratch' 
              ? 'ring-2 ring-primary bg-primary/5' 
              : 'hover:bg-accent/50'
          }`}
          onClick={() => setSelectedSource('scratch')}
        >
          <CardHeader className="text-center pb-4">
            <div className="mx-auto w-16 h-16 bg-gradient-to-br from-primary to-primary-glow rounded-full flex items-center justify-center mb-4">
              <CustomSparklesIcon className="h-8 w-8" color="#FFFFFF" />
            </div>
            <h3 className="text-xl font-semibold">Create from Scratch</h3>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-muted-foreground text-center">
              Start fresh with our intelligent launch templates and AI-powered recommendations.
            </p>
            
            <div className="space-y-3">
              <div className="flex items-center gap-3 text-sm">
                <div className="w-2 h-2 bg-primary rounded-full flex-shrink-0" />
                <span>Choose from proven launch templates</span>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <div className="w-2 h-2 bg-primary rounded-full flex-shrink-0" />
                <span>AI-generated stages and tasks</span>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <div className="w-2 h-2 bg-primary rounded-full flex-shrink-0" />
                <span>Industry-specific best practices</span>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <div className="w-2 h-2 bg-primary rounded-full flex-shrink-0" />
                <span>Full customization control</span>
              </div>
            </div>

            <div className="pt-2">
              <div className="text-xs text-muted-foreground font-medium mb-2">BEST FOR:</div>
              <div className="flex flex-wrap gap-2">
                <span className="px-2 py-1 bg-secondary text-secondary-foreground rounded-md text-xs">
                  New Products
                </span>
                <span className="px-2 py-1 bg-secondary text-secondary-foreground rounded-md text-xs">
                  Strategic Launches
                </span>
                <span className="px-2 py-1 bg-secondary text-secondary-foreground rounded-md text-xs">
                  Complete Planning
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Link to Existing Epic */}
        <Card 
          className={`cursor-pointer transition-all duration-200 hover:shadow-card ${
            selectedSource === 'epic' 
              ? 'ring-2 ring-primary bg-primary/5' 
              : 'hover:bg-accent/50'
          }`}
          onClick={() => setSelectedSource('epic')}
        >
          <CardHeader className="text-center pb-4">
            <div className="mx-auto w-16 h-16 bg-gradient-to-br from-accent to-accent-glow rounded-full flex items-center justify-center mb-4">
              <Link className="h-8 w-8 text-corp-violet-white" />
            </div>
            <h3 className="text-xl font-semibold">Link to Existing Epic</h3>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-muted-foreground text-center">
              Connect your launch to an existing epic, initiative, or project from your integrated tools.
            </p>
            
            <div className="space-y-3">
              <div className="flex items-center gap-3 text-sm">
                <GitBranch className="h-4 w-4 text-accent flex-shrink-0" />
                <span>Linear epic integration</span>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <FileText className="h-4 w-4 text-accent flex-shrink-0" />
                <span>ProductBoard initiative sync</span>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <CustomBoltIcon className="h-4 w-4 flex-shrink-0" color="currentColor" />
                <span>Automated progress tracking</span>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <div className="w-2 h-2 bg-accent rounded-full flex-shrink-0" />
                <span>Sync launch with dev timeline</span>
              </div>
            </div>

            <div className="pt-2">
              <div className="text-xs text-muted-foreground font-medium mb-2">BEST FOR:</div>
              <div className="flex flex-wrap gap-2">
                <span className="px-2 py-1 bg-secondary text-secondary-foreground rounded-md text-xs">
                  Feature Releases
                </span>
                <span className="px-2 py-1 bg-secondary text-secondary-foreground rounded-md text-xs">
                  Dev-Synced Launches
                </span>
                <span className="px-2 py-1 bg-secondary text-secondary-foreground rounded-md text-xs">
                  Team Alignment
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Continue Button */}
      <div className="flex justify-center pt-6">
        <Button 
          size="lg"
          onClick={handleContinue}
          disabled={!selectedSource}
          className="px-8"
        >
          Continue with {selectedSource === 'scratch' ? 'Template Selection' : 'Epic Selection'}
        </Button>
      </div>

      {/* Help text */}
      <div className="text-center text-sm text-muted-foreground max-w-2xl mx-auto">
        {selectedSource === 'scratch' && (
          <p>You'll choose a launch template, then customize it for your specific product and market context.</p>
        )}
        {selectedSource === 'epic' && (
          <p>You'll select an existing epic from your integrated tools, then follow the same template selection process.</p>
        )}
        {!selectedSource && (
          <p>Both options will guide you through the same three-step launch planning process with templates tailored to your needs.</p>
        )}
      </div>
    </div>
  );
}