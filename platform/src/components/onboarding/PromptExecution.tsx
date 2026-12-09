import { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { useOnboarding } from '@/hooks/useOnboarding';
import { ArrowRight, Users, Target, MessageSquare } from "@/components/icons/ds";
import { VeeCircleCheck } from '@/components/icons/VeeIcons';
import { CustomSparklesIcon, CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons';

export function PromptExecution() {
  const [executing, setExecuting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [completedSteps, setCompletedSteps] = useState<string[]>([]);
  const { toast } = useToast();
  const { updateProgress, goToStep } = useOnboarding();

  const aiSteps = [
    {
      id: 'icp',
      title: 'Ideal Customer Profile',
      description: 'Analyzing your market and defining target customers',
      icon: Target,
      duration: 2000,
    },
    {
      id: 'personas',
      title: 'Buyer Personas',
      description: 'Creating detailed buyer personas with pain points and motivations',
      icon: Users,
      duration: 3000,
    },
    {
      id: 'messaging',
      title: 'Messaging Framework',
      description: 'Developing your core messaging and value propositions',
      icon: MessageSquare,
      duration: 2500,
    },
    {
      id: 'positioning',
      title: 'Strategic Positioning',
      description: 'Crafting your market positioning and competitive differentiation',
      icon: CustomBoltIcon,
      duration: 2000,
    },
  ];

  const handleExecute = async () => {
    setExecuting(true);
    setProgress(0);
    setCompletedSteps([]);

    try {
      for (let i = 0; i < aiSteps.length; i++) {
        const step = aiSteps[i];
        
        // Simulate AI processing
        await new Promise(resolve => setTimeout(resolve, step.duration));
        
        setCompletedSteps(prev => [...prev, step.id]);
        setProgress(((i + 1) / aiSteps.length) * 100);

        toast({
          title: `${step.title} complete!`,
          description: step.description,
        });
      }

      // Complete onboarding
      await updateProgress({ 
        prompt_execution: true,
        completed: true 
      });

      toast({
        title: "🎉 Onboarding complete!",
        description: "Your GTM assets are ready. Redirecting to your dashboard...",
      });

      // Redirect to dashboard after a short delay
      setTimeout(() => {
        window.location.href = '/star-registry';
      }, 2000);

    } catch (error: any) {
      console.error('Error executing prompts:', error);
      toast({
        title: "AI processing failed",
        description: error.message || "Failed to generate GTM assets. Please try again.",
        variant: "destructive",
      });
    } finally {
      setExecuting(false);
    }
  };

  const handleGoBack = () => {
    // Navigate back to previous step using onboarding hook
    goToStep(3);
  };

  return (
    <div className="space-y-6">
      <div className="text-center">
        <CustomSparklesIcon className="h-12 w-12 mx-auto mb-4" color="currentColor" />
        <h2 className="text-2xl font-bold mb-2">Generate your GTM assets</h2>
        <p className="text-muted-foreground">
          Let our AI analyze your data and create comprehensive go-to-market materials.
        </p>
      </div>

      {!executing && completedSteps.length === 0 && (
        <Card className="bg-gradient-to-r from-primary/5 to-accent/20 border-primary/20">
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <CustomSparklesIcon className="h-6 w-6" color="currentColor" />
              <span>Ready to generate your GTM strategy</span>
            </CardTitle>
            <CardDescription>
              Based on your uploads and integrations, we'll create:
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-2 gap-4">
              {aiSteps.map((step) => {
                const Icon = step.icon;
                return (
                  <div key={step.id} className="flex items-center space-x-3 p-3 bg-white/50 rounded-ds-8">
                    <Icon className="h-8 w-8 text-primary" />
                    <div>
                      <h4 className="font-semibold">{step.title}</h4>
                      <p className="text-sm text-muted-foreground">{step.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {executing && (
        <Card>
          <CardHeader>
            <CardTitle>Generating your GTM assets...</CardTitle>
            <CardDescription>
              Our AI is analyzing your data and creating personalized strategies.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Progress value={progress} className="w-full" />
            <div className="space-y-3">
              {aiSteps.map((step) => {
                const Icon = step.icon;
                const isCompleted = completedSteps.includes(step.id);
                const isCurrent = !isCompleted && completedSteps.length === aiSteps.findIndex(s => s.id === step.id);
                
                return (
                  <div 
                    key={step.id} 
                    className={`flex items-center space-x-3 p-3 rounded-ds-8 transition-all ${
                      isCompleted 
                        ? 'bg-[#F5F3FF] border border-[#E1DBFF]' 
                        : isCurrent 
                        ? 'bg-primary/5 border border-primary/20' 
                        : 'bg-muted/50'
                    }`}
                  >
                    <div className={`p-2 rounded-full ${
                      isCompleted 
                        ? 'bg-[#F5F3FF] text-[#52c49d]' 
                        : isCurrent 
                        ? 'bg-primary/10 text-primary' 
                        : 'bg-muted text-muted-foreground'
                    }`}>
                      {isCompleted ? (
                        <VeeCircleCheck className="h-5 w-5" />
                      ) : (
                        <Icon className="h-5 w-5" />
                      )}
                    </div>
                    <div className="flex-1">
                      <h4 className="font-semibold">{step.title}</h4>
                      <p className="text-sm text-muted-foreground">{step.description}</p>
                    </div>
                    {isCurrent && (
                      <div className="flex space-x-1">
                        <div className="w-2 h-2 bg-primary rounded-full animate-pulse"></div>
                        <div className="w-2 h-2 bg-primary rounded-full animate-pulse delay-75"></div>
                        <div className="w-2 h-2 bg-primary rounded-full animate-pulse delay-150"></div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {completedSteps.length === aiSteps.length && !executing && (
        <Card className="bg-[#F5F3FF] border-[#E1DBFF]">
          <CardContent className="p-6 text-center">
            <VeeCircleCheck className="h-12 w-12 text-[#52c49d] mx-auto mb-4" />
            <h3 className="text-xl font-bold text-[#52c49d] mb-2">All set! 🎉</h3>
            <p className="text-[#52c49d] mb-4">
              Your GTM assets have been generated and are ready for review.
            </p>
            <Button 
              className="bg-[#52c49d] hover:bg-[#52c49d] text-corp-violet-white"
              onClick={() => window.location.href = '/dashboard'}
            >
              Go to Dashboard
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </CardContent>
        </Card>
      )}

      {!executing && completedSteps.length === 0 && (
        <div className="space-y-6">
          <div className="flex justify-between">
            <Button type="button" variant="outline" className="px-8" onClick={handleGoBack}>
              ← Previous Step
            </Button>
            <div></div>
          </div>
          <div className="flex justify-center">
            <Button 
              onClick={handleExecute}
              size="lg"
              className="bg-primary hover:bg-primary/90 text-lg px-8"
            >
              <CustomSparklesIcon className="mr-2 h-5 w-5" color="currentColor" />
              Generate My GTM Strategy
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}