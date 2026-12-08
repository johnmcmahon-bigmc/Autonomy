import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, User, Users, Building, DollarSign, Wand2, MapPin, Calendar, Mail, Phone, Globe, Target, Edit } from "@/components/icons/ds";
import { Loader2, Linkedin } from "lucide-react";
import { VeeSettings } from '@/components/icons/VeeIcons';
import { CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { PersonaForm } from '@/components/personas/PersonaForm';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useAuth } from '@clerk/clerk-react';
import { withRLSContext } from '@/lib/supabaseRLS';

interface Persona {
  id: string;
  name: string;
  role_title: string;
  description?: string;
  industry?: string;
  company_size?: string;
  experience_years?: number;
  goals?: string[];
  pain_points?: string[];
  responsibilities?: string[];
  preferred_channels?: string[];
  image_url?: string;
  buyer_type?: string;
}

export function PersonaDetailTabbed() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { userId } = useAuth();
  const [persona, setPersona] = useState<Persona | null>(null);
  const [loading, setLoading] = useState(true);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);

  useEffect(() => {
    if (id) {
      fetchPersona();
    }
  }, [id]);

  const fetchPersona = async () => {
    try {
      const { data, error } = await supabase
        .from('personas')
        .select('*')
        .eq('id', id)
        .single();

      if (error) throw error;
      setPersona(data);
    } catch (error) {
      console.error('Error fetching persona:', error);
      toast.error('Failed to load persona details');
    } finally {
      setLoading(false);
    }
  };

  const generatePersonaImage = async () => {
    if (!persona || !userId) return;

    setIsGeneratingImage(true);
    try {
      await withRLSContext(userId, async () => {
        // Call the Supabase edge function directly
        const { data, error } = await supabase.functions.invoke('generate-persona-images', {
          body: {
            personas: [{
              id: persona.id,
              name: persona.name,
              role_title: persona.role_title,
              buyer_type: persona.buyer_type,
              industry: persona.industry,
              company_size: persona.company_size,
              years_experience: persona.experience_years
            }]
          }
        });

        if (error) {
          console.error('Edge function error:', error);
          throw new Error(error.message || 'Failed to generate image');
        }

        if (!data?.results?.[0]?.success || !data.results[0]?.imageUrl) {
          throw new Error(data?.results?.[0]?.error || 'Failed to generate image');
        }

        // Update persona with new image in database
        const { error: updateError } = await supabase
          .from('personas')
          .update({ image_url: data.results[0].imageUrl })
          .eq('id', persona.id);

        if (updateError) {
          console.error('Database update error:', updateError);
          throw new Error('Failed to save image to database');
        }

        setPersona({ ...persona, image_url: data.results[0].imageUrl });
        toast.success('Persona image generated successfully!');
      });
    } catch (error: any) {
      console.error('Error generating persona image:', error);
      toast.error(error.message || 'Failed to generate persona image');
    } finally {
      setIsGeneratingImage(false);
    }
  };

  const getBuyerTypeIcon = (buyerType: string) => {
    switch (buyerType?.toLowerCase()) {
      case 'economic':
        return <DollarSign className="h-4 w-4" />;
      case 'user':
        return <User className="h-4 w-4" />;
      case 'technical':
        return <VeeSettings className="h-4 w-4" />;
      default:
        return <User className="h-4 w-4" />;
    }
  };

  const getBuyerTypeBadge = (buyerType: string) => {
    const config = {
      economic: { label: 'Economic', className: 'bg-[#52c49d] text-[#F8F8FF]' },
      user: { label: 'User', className: 'bg-[#594CE8] text-[#F8F8FF]' },
      technical: { label: 'Technical', className: 'bg-[#F5F3FF] text-[#594CE8] border-[#E1DBFF]' }
    };
    
    const buyerConfig = config[buyerType?.toLowerCase() as keyof typeof config] || config.user;
    
    return (
      <Badge className={`text-xs ${buyerConfig.className}`}>
        {getBuyerTypeIcon(buyerType)}
        <span className="ml-1">{buyerConfig.label}</span>
      </Badge>
    );
  };

  const handleEditPersona = async (personaData: any) => {
    if (!userId || !persona) return;

    try {
      await withRLSContext(userId, async () => {
        const { data, error } = await supabase
          .rpc('update_persona_with_rls', {
            p_user_id: userId,
            p_persona_id: persona.id,
            p_patch: personaData
          });

        if (error) throw error;

        setPersona(data);
        setIsEditDialogOpen(false);
        toast.success('Persona updated successfully');
      });
    } catch (error) {
      console.error('Failed to update persona:', error);
      toast.error('Failed to update persona');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background to-secondary/5 flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!persona) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background to-secondary/5 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-semibold mb-2">Persona not found</h2>
          <Button onClick={() => navigate('/personas')}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Personas
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-secondary/5 p-6">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="space-y-4 mb-6">
          <div className="flex items-center justify-between mb-4">
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => navigate('/personas')}
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Personas
            </Button>
            
            <Button 
              variant="outline"
              size="sm"
              onClick={() => setIsEditDialogOpen(true)}
            >
              <Edit className="h-4 w-4 mr-2" />
              Edit Persona
            </Button>
          </div>
          
          <div className="space-y-2">
            <h1 className="text-2xl font-bold text-foreground">{persona.name}</h1>
            <p className="text-muted-foreground">{persona.role_title}</p>
            <Button
              onClick={generatePersonaImage}
              disabled={isGeneratingImage}
              variant="outline"
              className="w-full sm:w-auto"
            >
              {isGeneratingImage ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <Wand2 className="h-4 w-4 mr-2" />
              )}
              Generate Image
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Profile Sidebar */}
          <div className="lg:col-span-1">
            <Card className="bg-card/50 backdrop-blur-sm border-border/50">
              <CardContent className="p-6 text-center">
                <div className="w-24 h-24 rounded-full overflow-hidden bg-gradient-to-br from-primary/20 to-accent/30 ring-4 ring-white/10 shadow-card-lg mx-auto mb-4">
                  {persona.image_url ? (
                    <img 
                      src={persona.image_url} 
                      alt={persona.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Users className="w-8 h-8 text-primary/60" />
                    </div>
                  )}
                </div>
                
                <h3 className="font-semibold mb-1">{persona.name}</h3>
                <p className="text-sm text-muted-foreground mb-3">{persona.role_title}</p>
                
                {persona.buyer_type && getBuyerTypeBadge(persona.buyer_type)}
                
                <div className="mt-6 space-y-3 text-sm">
                  <div className="flex items-center gap-2">
                    <Building className="h-4 w-4 text-muted-foreground" />
                    <span>{persona.industry}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <User className="h-4 w-4 text-muted-foreground" />
                    <span>{persona.experience_years} years experience</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Main Content */}
          <div className="lg:col-span-3">
            <Tabs defaultValue="overview" className="space-y-6">
              <div className="overflow-x-auto">
                <TabsList className="inline-flex w-auto min-w-full bg-muted p-1 rounded-md">
                  <TabsTrigger value="overview" className="flex-shrink-0 px-3 py-1.5 text-sm whitespace-nowrap">Overview</TabsTrigger>
                  <TabsTrigger value="goals" className="flex-shrink-0 px-3 py-1.5 text-sm whitespace-nowrap">Goals & Challenges</TabsTrigger>
                  <TabsTrigger value="communication" className="flex-shrink-0 px-3 py-1.5 text-sm whitespace-nowrap">Communication</TabsTrigger>
                  <TabsTrigger value="insights" className="flex-shrink-0 px-3 py-1.5 text-sm whitespace-nowrap">Insights</TabsTrigger>
                </TabsList>
              </div>

              <TabsContent value="overview" className="space-y-6">
                <Card className="bg-card/50 backdrop-blur-sm border-border/50">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <User className="h-5 w-5" />
                      Description
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-muted-foreground leading-relaxed">
                      {persona.description}
                    </p>
                  </CardContent>
                </Card>

                <Card className="bg-card/50 backdrop-blur-sm border-border/50">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Target className="h-5 w-5" />
                      Key Responsibilities
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2">
                      {persona.responsibilities?.map((responsibility, index) => (
                        <li key={index} className="flex items-start gap-2">
                          <div className="w-1.5 h-1.5 bg-primary rounded-full mt-2 flex-shrink-0" />
                          <span className="text-sm text-muted-foreground">{responsibility}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="goals" className="space-y-6">
                <Card className="bg-card/50 backdrop-blur-sm border-border/50">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Target className="h-5 w-5" />
                      Primary Goals
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-3">
                      {persona.goals?.map((goal, index) => (
                        <li key={index} className="flex items-start gap-2">
                          <Target className="h-4 w-4 text-[#52c49d] mt-0.5 flex-shrink-0" />
                          <span className="text-sm">{goal}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>

                <Card className="bg-card/50 backdrop-blur-sm border-border/50">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <CustomBoltIcon className="h-5 w-5" color="currentColor" />
                      Pain Points
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-3">
                      {persona.pain_points?.map((pain, index) => (
                        <li key={index} className="flex items-start gap-2">
                          <div className="w-2 h-2 bg-[#c9201d] rounded-full mt-2 flex-shrink-0" />
                          <span className="text-sm text-muted-foreground">{pain}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="communication" className="space-y-6">
                <Card className="bg-card/50 backdrop-blur-sm border-border/50">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Mail className="h-5 w-5" />
                      Preferred Channels
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap gap-2">
                      {persona.preferred_channels?.map((channel, index) => (
                        <Badge key={index} variant="outline" className="text-xs">
                          {channel}
                        </Badge>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="insights" className="space-y-6">
                <Card className="bg-card/50 backdrop-blur-sm border-border/50">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Target className="h-5 w-5" />
                      Key Insights
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="text-center p-4 bg-primary/5 rounded-ds-8">
                         <div className="text-2xl font-bold text-primary mb-1">
                          {persona.experience_years}
                        </div>
                        <div className="text-xs text-muted-foreground">Years Experience</div>
                      </div>
                      <div className="text-center p-4 bg-secondary/5 rounded-ds-8">
                        <div className="text-2xl font-bold text-secondary-foreground mb-1">
                          {persona.goals?.length || 0}
                        </div>
                        <div className="text-xs text-muted-foreground">Primary Goals</div>
                      </div>
                      <div className="text-center p-4 bg-accent/5 rounded-ds-8">
                        <div className="text-2xl font-bold text-accent-foreground mb-1">
                          {persona.pain_points?.length || 0}
                        </div>
                        <div className="text-xs text-muted-foreground">Pain Points</div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>

      {/* Edit Persona Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Persona</DialogTitle>
          </DialogHeader>
          <PersonaForm
            persona={persona}
            onSave={handleEditPersona}
            onCancel={() => setIsEditDialogOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default PersonaDetailTabbed;