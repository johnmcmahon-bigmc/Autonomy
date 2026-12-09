import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import LaunchSourceSelector from './LaunchSourceSelector';
import LaunchTypeSelector from './LaunchTypeSelector';
import LaunchTemplateSelector from './LaunchTemplateSelector';
import LaunchIndustrySelector from './LaunchIndustrySelector';
import type { LaunchSource } from './LaunchSourceSelector';
import { useCurrentProduct } from "@/hooks/useCurrentProduct";
import { useLaunches } from "@/hooks/useLaunches";
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@clerk/clerk-react';
import { ensureRLSContext } from '@/lib/supabaseRLS';

type FlowStep = 'source' | 'type' | 'template' | 'industry';

interface LaunchType {
  id: string;
  name: string;
  description: string;
  category: string;
}

interface LaunchTemplate {
  id: string;
  name: string;
  description?: string;
  launch_type_name?: string;
  timeline_weeks: number;
  industry_tags: string[];
  market_tags: string[];
  template_data: any;
}

interface NewLaunchFlowProps {
  onBack: () => void;
  onComplete: () => void;
}

export default function NewLaunchFlow({ onBack, onComplete }: NewLaunchFlowProps) {
  const [currentStep, setCurrentStep] = useState<FlowStep>('source');
  const [selectedSource, setSelectedSource] = useState<LaunchSource | null>(null);
  const [selectedType, setSelectedType] = useState<LaunchType | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<LaunchTemplate | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  
  const { product } = useCurrentProduct();
  const { refetch: refetchLaunches } = useLaunches(product?.id);
  const { user } = useUser();
  const { toast } = useToast();
  const navigate = useNavigate();

  const handleSourceSelected = (source: LaunchSource) => {
    setSelectedSource(source);
    if (source === 'epic') {
      // TODO: Implement epic selection flow
      toast({
        title: "Epic integration coming soon",
        description: "Epic linking will be available in the next update. Continuing with template selection.",
      });
    }
    setCurrentStep('type');
  };

  const handleTypeSelected = (type: LaunchType) => {
    setSelectedType(type);
    setCurrentStep('template');
  };

  const handleTemplateSelected = (template: LaunchTemplate) => {
    setSelectedTemplate(template);
    setCurrentStep('industry');
  };

  const handleIndustryComplete = async (industryTags: string[], marketTags: string[]) => {
    if (!selectedTemplate || !selectedType || !product || !user) return;

    setIsCreating(true);
    try {
      await ensureRLSContext(user.id);

      // Create the launch with the selected template and context
      const launchData = {
        product_id: product.id,
        name: `${selectedTemplate.name} - ${new Date().toLocaleDateString()}`,
        description: selectedTemplate.description,
        source_system: 'vee_agent',
        status: 'planning',
        metadata: {
          template_id: selectedTemplate.id,
          launch_type: selectedType.name,
          industry_tags: industryTags,
          market_tags: marketTags,
          timeline_weeks: selectedTemplate.timeline_weeks,
          created_via: 'template_flow'
        }
      };

      const { data: launch, error: launchError } = await supabase
        .from('launches')
        .insert(launchData)
        .select()
        .single();

      if (launchError) throw launchError;

      // Generate launch stages and tasks from template
      await supabase.functions.invoke('launch-template-generator', {
        body: {
          launch_id: launch.id,
          template_id: selectedTemplate.id,
          launch_type: selectedType.name,
          industry_tags: industryTags,
          market_tags: marketTags,
          product_info: {
            name: product.name,
            description: product.description
          }
        }
      });

      // Refetch launches to show the new one
      await refetchLaunches();

      toast({
        title: "Launch created successfully",
        description: `Your ${selectedType.name} launch plan has been created and is ready for customization.`
      });

      // Navigate to the launch detail page
      navigate(`/launch/${launch.id}`);
      onComplete();
    } catch (err) {
      console.error('Error creating launch:', err);
      toast({
        title: "Error creating launch",
        description: "Failed to create your launch plan. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsCreating(false);
    }
  };

  const handleBack = () => {
    switch (currentStep) {
      case 'source':
        onBack();
        break;
      case 'type':
        setCurrentStep('source');
        setSelectedType(null);
        break;
      case 'template':
        setCurrentStep('type');
        setSelectedTemplate(null);
        break;
      case 'industry':
        setCurrentStep('template');
        break;
    }
  };

  if (isCreating) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
        <h3 className="text-lg font-medium">Creating your launch plan...</h3>
        <p className="text-muted-foreground text-center max-w-md">
          We're setting up your {selectedType?.name} launch with the {selectedTemplate?.name} template.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Progress indicator */}
      <div className="flex items-center justify-center space-x-4 mb-8">
        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
          currentStep === 'source' 
            ? 'bg-primary text-primary-foreground' 
            : selectedSource 
              ? 'bg-primary text-primary-foreground'
              : 'bg-muted text-muted-foreground'
        }`}>
          1
        </div>
        <div className={`w-12 h-0.5 ${
          selectedSource ? 'bg-primary' : 'bg-muted'
        }`} />
        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
          currentStep === 'type' 
            ? 'bg-primary text-primary-foreground' 
            : selectedType 
              ? 'bg-primary text-primary-foreground'
              : 'bg-muted text-muted-foreground'
        }`}>
          2
        </div>
        <div className={`w-12 h-0.5 ${
          selectedType ? 'bg-primary' : 'bg-muted'
        }`} />
        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
          currentStep === 'template' 
            ? 'bg-primary text-primary-foreground' 
            : selectedTemplate 
              ? 'bg-primary text-primary-foreground'
              : 'bg-muted text-muted-foreground'
        }`}>
          3
        </div>
        <div className={`w-12 h-0.5 ${
          selectedTemplate ? 'bg-primary' : 'bg-muted'
        }`} />
        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
          currentStep === 'industry' 
            ? 'bg-primary text-primary-foreground' 
            : 'bg-muted text-muted-foreground'
        }`}>
          4
        </div>
      </div>

      {/* Step content */}
      {currentStep === 'source' && (
        <LaunchSourceSelector 
          onSourceSelected={handleSourceSelected}
          onBack={handleBack}
        />
      )}
      {currentStep === 'type' && (
        <LaunchTypeSelector 
          onTypeSelected={handleTypeSelected}
          onBack={handleBack}
        />
      )}

      {currentStep === 'template' && selectedType && (
        <LaunchTemplateSelector 
          launchType={selectedType}
          onTemplateSelected={handleTemplateSelected}
          onBack={handleBack}
        />
      )}

      {currentStep === 'industry' && selectedTemplate && (
        <LaunchIndustrySelector 
          template={selectedTemplate}
          onComplete={handleIndustryComplete}
          onBack={handleBack}
        />
      )}
    </div>
  );
}