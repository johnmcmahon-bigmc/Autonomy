import { useState, useCallback } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { setRLSContext } from '@/lib/supabaseRLS';
import { Building2, Upload, User, FileText, X, Target, RefreshCw, BookOpen, MessageSquare } from "@/components/icons/ds";
import { Loader2, Crown, Trello } from "lucide-react";
import { VeeCircleCheck, VeeRocket, VeeTrendingUp } from '@/components/icons/VeeIcons';
import { CustomSparklesIcon } from '@/components/stars/canvas/icons/FlowIcons';
import { useNavigate } from 'react-router-dom';
import { SkipToRecovery } from './SkipToRecovery';

interface DocumentFile extends File {
  id: string;
  extractedText?: string;
}

const roles = [
  { id: 'executive', label: 'Executive', icon: Crown },
  { id: 'product-marketing', label: 'Product Marketing', icon: VeeTrendingUp },
  { id: 'sales-enablement', label: 'Sales Enablement', icon: Target },
  { id: 'product-management', label: 'Product Management', icon: VeeRocket }
];

const integrations = [
  { id: 'hubspot', name: 'HubSpot', icon: RefreshCw, description: 'CRM and sales data', functional: true },
  { id: 'linear', name: 'Linear', icon: Trello, description: 'Product roadmap', functional: true },
  { id: 'notion', name: 'Notion', icon: BookOpen, description: 'Documentation', functional: true },
  { id: 'slack', name: 'Slack', icon: MessageSquare, description: 'Team communication', functional: true },
  { id: 'teams', name: 'Microsoft Teams', icon: MessageSquare, description: 'Team collaboration', functional: true },
  { id: 'productboard', name: 'Productboard', icon: Target, description: 'Product insights', functional: false },
  { id: 'openai', name: 'OpenAI', icon: CustomSparklesIcon, description: 'AI-powered insights', functional: false }
];

export function ModernOnboarding() {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [companyName, setCompanyName] = useState('');
  const [selectedRole, setSelectedRole] = useState('');
  const [documents, setDocuments] = useState<DocumentFile[]>([]);
  const [selectedIntegrations, setSelectedIntegrations] = useState<string[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisComplete, setAnalysisComplete] = useState(false);
  
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();


  // Simple file drop without react-dropzone for now
  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const newFiles = files.map(file => ({
      ...file,
      id: Math.random().toString(36).substr(2, 9)
    })) as DocumentFile[];
    
    setDocuments(prev => [...prev, ...newFiles]);
  };

  const removeDocument = (fileId: string) => {
    setDocuments(prev => prev.filter(doc => doc.id !== fileId));
  };

  const toggleIntegration = (integrationId: string) => {
    setSelectedIntegrations(prev => 
      prev.includes(integrationId) 
        ? prev.filter(id => id !== integrationId)
        : [...prev, integrationId]
    );
  };

  const simulateTextExtraction = (file: DocumentFile): Promise<string> => {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve(`Extracted text from ${file.name}. This would contain the actual document content in a real implementation.`);
      }, 1000);
    });
  };

  const handleComplete = async () => {
    if (!user || !companyName.trim() || !selectedRole) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields",
        variant: "destructive"
      });
      return;
    }

    setAnalyzing(true);
    setLoading(true);

    try {
      // Set RLS context
      const contextSet = await setRLSContext(user.id);
      if (!contextSet) {
        throw new Error('Failed to authenticate with database');
      }

      console.log('Starting onboarding process for user:', user.id);

      // Check if user already has an organization/team to prevent duplicates
      const { data: existingTeams } = await supabase
        .from('team_members')
        .select('team_id, teams!inner(organization_id, organizations!inner(name))')
        .eq('user_id', user.id)
        .limit(1);

      let organization, team;

      if (existingTeams && existingTeams.length > 0) {
        console.log('User already has organization, using existing setup');
        // User already has team membership, use existing organization
        const existingTeam = existingTeams[0];
        organization = { id: existingTeam.teams.organization_id };
        team = { id: existingTeam.team_id };
        
        toast({
          title: "Using Existing Organization",
          description: "Found your existing setup, continuing...",
        });
      } else {
        // Step 1: Upload and process documents
        const processedDocuments = [];
        for (const doc of documents) {
          const extractedText = await simulateTextExtraction(doc);
          processedDocuments.push({
            name: doc.name,
            file_type: doc.type,
            extractedText
          });
        }

        // Step 2: Analyze documents with AI
        let analysis = null;
        if (processedDocuments.length > 0) {
          try {
            const { data: analysisData, error: analysisError } = await supabase.functions.invoke('ai-document-analyzer', {
              body: {
                documents: processedDocuments,
                companyName,
                role: selectedRole
              }
            });

            if (analysisError) {
              console.error('Document analysis error:', analysisError);
            } else {
              analysis = analysisData.analysis;
            }
          } catch (analysisError) {
            console.error('Document analysis failed:', analysisError);
            // Continue without analysis
          }
        }

        // Step 3: Create organization structure
        console.log('Creating organization:', companyName);
        const { data: orgData, error: orgError } = await supabase
          .rpc('create_organization_safe', { org_name: companyName });

        if (orgError) throw orgError;
        organization = orgData[0];
        console.log('Organization created:', organization.id);

        const { data: teamData, error: teamError } = await supabase
          .rpc('create_team_safe', { 
            team_name: selectedRole.replace('-', ' '), 
            org_id: organization.id 
          });

        if (teamError) throw teamError;
        team = teamData[0];
        console.log('Team created:', team.id);

        const { error: memberError } = await supabase
          .rpc('create_team_member_safe', { 
            team_id_param: team.id, 
            user_id_param: user.id,
            role_param: 'admin'
          });

        if (memberError) throw memberError;
        console.log('Team member created');

        // Step 4: Create portfolio and products based on analysis
        if (analysis) {
          try {
            const { data: portfolioData, error: portfolioError } = await supabase
              .from('portfolios')
              .insert({
                name: analysis.portfolio.name,
                description: analysis.portfolio.description,
                team_id: team.id
              })
              .select()
              .single();

            if (!portfolioError && portfolioData) {
              // Create products
              for (const product of analysis.products) {
                await supabase
                  .from('products')
                  .insert({
                    name: product.name,
                    description: product.description,
                    portfolio_id: portfolioData.id
                  });
              }
            }
            } catch (portfolioError) {
                console.error('Portfolio creation failed:', portfolioError);
                toast({
                  title: 'Portfolio creation skipped',
                  description: 'We could not auto-create a portfolio from your documents. You can create one manually in Setup.',
                });
              }
            }
      }

      // Step 5: Update onboarding progress with retry mechanism
      console.log('Updating onboarding progress...');
      const updateData = {
        organization_setup: true,
        document_upload: documents.length > 0,
        integration_setup: selectedIntegrations.length > 0,
        prompt_execution: true,
        completed: true,
        updated_at: new Date().toISOString()
      };

      let progressUpdated = false;
      let progressError = null;

      // Try to update progress, with fallback if it fails
      try {
        const { data: progressData, error } = await supabase
          .from('onboarding_progress')
          .update(updateData)
          .eq('user_id', user.id)
          .select()
          .single();

        if (error) {
          progressError = error;
          console.error('Failed to update onboarding progress:', error);
        } else {
          progressUpdated = true;
          console.log('Onboarding progress updated:', progressData);
        }
      } catch (error) {
        progressError = error;
        console.error('Failed to update onboarding progress:', error);
      }

      // Even if progress update fails, we have team membership which is the key indicator
      if (!progressUpdated) {
        console.log('Progress update failed, but organization setup is complete');
        toast({
          title: "Setup Complete",
          description: "Organization setup successful. You can now access the dashboard.",
          variant: "default"
        });
      } else {
        toast({
          title: "Onboarding Complete!",
          description: "Your GTM intelligence platform is ready to use",
        });
      }

      setAnalysisComplete(true);
      
      // Force redirect to dashboard regardless of progress update status
      console.log('Redirecting to dashboard...');
      setTimeout(() => {
        navigate('/star-registry');
      }, 1500);

    } catch (error: any) {
      console.error('Onboarding error:', error);
      toast({
        title: "Setup Error",
        description: error.message || "Failed to complete onboarding",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
      setAnalyzing(false);
    }
  };

  if (analysisComplete) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 glassmorphic-panel">
        <div className="text-center space-y-6 w-full max-w-md mx-auto">
          <div className="w-24 h-24 mx-auto bg-primary/20 rounded-full flex items-center justify-center">
            <VeeCircleCheck className="w-12 h-12 text-primary" />
          </div>
          <div>
            <h2 className="text-3xl font-bold mb-2">Welcome to Vee!</h2>
            <p className="text-muted-foreground">
              Your GTM intelligence platform is ready. Redirecting to dashboard...
            </p>
          </div>
          <div className="flex flex-col items-center space-y-4">
            <Loader2 className="w-6 h-6 animate-spin" />
            <div className="flex space-x-3">
              <Button 
                onClick={() => navigate('/star-registry')}
                variant="default"
                size="sm"
              >
                Go to Dashboard
              </Button>
              <Button 
                onClick={() => navigate('/onboarding')}
                variant="outline"
                size="sm"
              >
                Restart Setup
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-6 glassmorphic-panel relative">
      <SkipToRecovery />
      <div className="w-full max-w-4xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="flex items-center justify-center space-x-3 mb-6">
            <div className="w-10 h-10 bg-primary rounded-ds-12 flex items-center justify-center">
              <span className="text-primary-foreground font-bold text-xl">V</span>
            </div>
            <span className="text-3xl font-bold">Welcome to Vee</span>
          </div>
          <h1 className="text-4xl md:text-5xl font-bold mb-4 bg-gradient-to-r from-foreground to-foreground/60 bg-clip-text text-transparent">
            AI-Powered GTM Intelligence
          </h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Let's set up your go-to-market platform in minutes, not weeks
          </p>
        </div>

        {/* Progress Indicator */}
        <div className="flex justify-center mb-12">
          <div className="flex items-center space-x-4">
            {[1, 2, 3, 4].map((num) => (
              <div key={num} className="flex items-center">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-all ${
                  step >= num 
                    ? 'bg-primary text-primary-foreground' 
                    : 'bg-muted text-muted-foreground'
                }`}>
                  {num}
                </div>
                {num < 4 && (
                  <div className={`w-12 h-0.5 mx-2 transition-all ${
                    step > num ? 'bg-primary' : 'bg-muted'
                  }`} />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Main Content */}
        <Card className="glassmorphic-panel border-border/50">
          <CardContent className="p-8">
            {step === 1 && (
              <div className="space-y-8">
                <div className="text-center">
                  <Building2 className="w-12 h-12 mx-auto mb-4 text-primary" />
                  <h2 className="text-2xl font-bold mb-2">Tell us about your company</h2>
                  <p className="text-muted-foreground">We'll use this to personalize your experience</p>
                </div>
                
                <div className="max-w-md mx-auto space-y-6">
                  <div>
                    <Label htmlFor="company">Company Name</Label>
                    <Input
                      id="company"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Enter your company name"
                      className="h-12 text-lg"
                    />
                  </div>

                  <div className="flex justify-end">
                    <Button 
                      onClick={() => setStep(2)}
                      disabled={!companyName.trim()}
                      size="lg"
                    >
                      Continue
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-8">
                <div className="text-center">
                  <User className="w-12 h-12 mx-auto mb-4 text-primary" />
                  <h2 className="text-2xl font-bold mb-2">What's your role?</h2>
                  <p className="text-muted-foreground">This helps us customize the platform for you</p>
                </div>
                
                <div className="grid md:grid-cols-2 gap-4 max-w-2xl mx-auto">
                  {roles.map((role) => (
                    <Card 
                      key={role.id}
                      className={`cursor-pointer transition-all hover:scale-105 ${
                        selectedRole === role.id 
                          ? 'ring-2 ring-primary bg-primary/5' 
                          : 'hover:bg-muted/50'
                      }`}
                      onClick={() => setSelectedRole(role.id)}
                    >
                      <CardContent className="p-6 text-center">
                        <role.icon className="w-8 h-8 mx-auto mb-3 text-primary" />
                        <h3 className="font-semibold">{role.label}</h3>
                      </CardContent>
                    </Card>
                  ))}
                </div>

                <div className="flex justify-between max-w-2xl mx-auto">
                  <Button variant="outline" onClick={() => setStep(1)}>
                    Back
                  </Button>
                  <Button 
                    onClick={() => setStep(3)}
                    disabled={!selectedRole}
                    size="lg"
                  >
                    Continue
                  </Button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-8">
                <div className="text-center">
                  <FileText className="w-12 h-12 mx-auto mb-4 text-primary" />
                  <h2 className="text-2xl font-bold mb-2">Upload your documents</h2>
                  <p className="text-muted-foreground">
                    Share pitch decks, strategy docs, or product materials (optional)
                  </p>
                </div>

                <div className="max-w-2xl mx-auto space-y-6">
                  {/* File Upload */}
                  <div className="border-2 border-dashed rounded-ds-12 p-8 text-center">
                    <Upload className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                    <div className="space-y-4">
                      <div>
                        <p className="text-lg font-medium mb-2">Upload your documents</p>
                        <p className="text-sm text-muted-foreground">
                          PDF, DOCX, TXT, PPTX • Max 10MB per file
                        </p>
                      </div>
                      <div>
                        <input
                          type="file"
                          multiple
                          accept=".pdf,.docx,.txt,.pptx"
                          onChange={handleFileInput}
                          className="hidden"
                          id="file-upload"
                        />
                        <Button asChild variant="outline">
                          <label htmlFor="file-upload" className="cursor-pointer">
                            Choose Files
                          </label>
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* File List */}
                  {documents.length > 0 && (
                    <div className="space-y-2">
                      {documents.map((doc) => (
                        <div key={doc.id} className="flex items-center justify-between p-3 bg-muted/50 rounded-ds-8">
                          <div className="flex items-center space-x-3">
                            <FileText className="w-5 h-5 text-primary" />
                            <span className="font-medium">{doc.name}</span>
                            <Badge variant="secondary">
                              {(doc.size / 1024 / 1024).toFixed(1)}MB
                            </Badge>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => removeDocument(doc.id)}
                          >
                            <X className="w-4 h-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex justify-between">
                    <Button variant="outline" onClick={() => setStep(2)}>
                      Back
                    </Button>
                    <Button onClick={() => setStep(4)} size="lg">
                      Continue
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-8">
                <div className="text-center">
                  <CustomSparklesIcon className="w-12 h-12 mx-auto mb-4" color="currentColor" />
                  <h2 className="text-2xl font-bold mb-2">Connect your tools</h2>
                  <p className="text-muted-foreground">
                    Choose integrations to automatically populate your GTM data
                  </p>
                </div>

                <div className="max-w-2xl mx-auto space-y-6">
                  <div className="grid md:grid-cols-2 gap-4">
                    {integrations.map((integration) => (
                      <Card 
                        key={integration.id}
                        className={`cursor-pointer transition-all hover:scale-105 ${
                          selectedIntegrations.includes(integration.id)
                            ? 'ring-2 ring-primary bg-primary/5' 
                            : 'hover:bg-muted/50'
                        }`}
                        onClick={() => toggleIntegration(integration.id)}
                      >
                        <CardContent className="p-6">
                          <div className="flex items-start space-x-4">
                            <integration.icon className="w-6 h-6 text-primary" />
                            <div className="flex-1">
                              <h3 className="font-semibold mb-1">{integration.name}</h3>
                              <p className="text-sm text-muted-foreground">
                                {integration.description}
                              </p>
                            </div>
                            {selectedIntegrations.includes(integration.id) && (
                              <VeeCircleCheck className="w-5 h-5 text-primary" />
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>

                  <div className="flex justify-between">
                    <Button variant="outline" onClick={() => setStep(3)}>
                      Back
                    </Button>
                     <Button 
                       onClick={handleComplete}
                       disabled={loading}
                       size="lg"
                     >
                      {analyzing ? (
                        <>
                          <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                          Setting up your GTM platform...
                        </>
                      ) : (
                        'Complete Setup'
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}