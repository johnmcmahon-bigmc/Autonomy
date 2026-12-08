import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Plus, Target, Users, Building, Wand2, Link } from "@/components/icons/ds";
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@clerk/clerk-react';
import { ensureRLSContext } from '@/lib/supabaseRLS';

interface PersonasAndICPProps {
  launchId: string;
}

interface LaunchPersona {
  id: string;
  persona_id: string;
  primary_persona: boolean;
  jtbd: string[];
  likely_objections: string[];
  persona: {
    name: string;
    role_title: string;
    image_url?: string;
    company_size?: string;
    industry?: string;
  };
}

interface LaunchICP {
  id: string;
  name: string;
  industry?: string;
  company_size?: string;
  geography?: string;
  annual_revenue_range?: string;
  employee_count_range?: string;
  technology_stack: string[];
  primary_icp: boolean;
}

export function PersonasAndICP({ launchId }: PersonasAndICPProps) {
  const { user } = useUser();
  const { toast } = useToast();
  const [launchPersonas, setLaunchPersonas] = useState<LaunchPersona[]>([]);
  const [launchICPs, setLaunchICPs] = useState<LaunchICP[]>([]);
  const [availablePersonas, setAvailablePersonas] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, [launchId, user]);

  const fetchData = async () => {
    if (!user) return;
    
    try {
      setLoading(true);
      await ensureRLSContext(user.id);

      // Fetch launch personas with persona details
      const { data: launchPersonasData, error: launchPersonasError } = await supabase
        .from('launch_personas')
        .select(`
          *,
          persona:personas(name, role_title, image_url, company_size, industry)
        `)
        .eq('launch_id', launchId);

      if (launchPersonasError) throw launchPersonasError;

      // Fetch launch ICPs
      const { data: launchICPsData, error: launchICPsError } = await supabase
        .from('launch_icps')
        .select('*')
        .eq('launch_id', launchId)
        .order('created_at', { ascending: false });

      if (launchICPsError) throw launchICPsError;

      // Fetch available personas for linking
      const { data: availablePersonasData, error: availablePersonasError } = await supabase
        .from('personas')
        .select('*')
        .order('created_at', { ascending: false });

      if (availablePersonasError) throw availablePersonasError;

      setLaunchPersonas(launchPersonasData || []);
      setLaunchICPs(launchICPsData || []);
      setAvailablePersonas(availablePersonasData || []);
    } catch (error) {
      console.error('Error fetching personas and ICPs:', error);
      toast({
        title: "Error",
        description: "Failed to load personas and ICPs",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const linkExistingPersona = async (personaId: string) => {
    if (!user) return;

    try {
      await ensureRLSContext(user.id);

      const { error } = await supabase
        .from('launch_personas')
        .insert({
          launch_id: launchId,
          persona_id: personaId,
          primary_persona: launchPersonas.length === 0,
          jtbd: [],
          likely_objections: []
        });

      if (error) throw error;

      toast({
        title: "Persona Linked",
        description: "Successfully linked persona to launch",
      });

      fetchData();
    } catch (error) {
      console.error('Error linking persona:', error);
      toast({
        title: "Error",
        description: "Failed to link persona",
        variant: "destructive",
      });
    }
  };

  const generatePersonasWithAI = async () => {
    toast({
      title: "AI Generation",
      description: "AI-powered persona generation coming soon!",
    });
  };

  const createNewICP = async () => {
    if (!user) return;

    try {
      await ensureRLSContext(user.id);

      const { error } = await supabase
        .from('launch_icps')
        .insert({
          launch_id: launchId,
          name: 'New ICP',
          primary_icp: launchICPs.length === 0
        });

      if (error) throw error;

      toast({
        title: "ICP Created",
        description: "Successfully created new ICP",
      });

      fetchData();
    } catch (error) {
      console.error('Error creating ICP:', error);
      toast({
        title: "Error",
        description: "Failed to create ICP",
        variant: "destructive",
      });
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2].map(i => (
          <Card key={i}>
            <CardContent className="p-6">
              <div className="animate-pulse space-y-4">
                <div className="h-4 bg-muted rounded w-1/4"></div>
                <div className="h-20 bg-muted rounded"></div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const unlinkedPersonas = availablePersonas.filter(persona => 
    !launchPersonas.some(lp => lp.persona_id === persona.id)
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Personas & ICP</h2>
          <p className="text-muted-foreground">Define your target audience and ideal customer profiles</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={generatePersonasWithAI} variant="outline" className="flex items-center gap-2">
            <Wand2 className="h-4 w-4" />
            Generate with AI
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Personas Section */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold flex items-center gap-2">
              <Users className="h-5 w-5" />
              Target Personas
            </h3>
            {unlinkedPersonas.length > 0 && (
              <Button variant="outline" size="sm">
                <Link className="h-4 w-4 mr-2" />
                Link Existing
              </Button>
            )}
          </div>

          {launchPersonas.length === 0 ? (
            <Card>
              <CardContent className="p-12 text-center">
                <div className="space-y-4">
                  <Target className="h-12 w-12 mx-auto text-muted-foreground" />
                  <div>
                    <h4 className="text-lg font-medium">No personas linked</h4>
                    <p className="text-muted-foreground">Link existing personas or generate new ones with AI</p>
                  </div>
                  <div className="flex justify-center gap-2">
                    <Button onClick={generatePersonasWithAI}>
                      <Wand2 className="h-4 w-4 mr-2" />
                      Generate with AI
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {launchPersonas.map((launchPersona) => (
                <Card key={launchPersona.id}>
                  <CardContent className="p-4">
                    <div className="flex items-start gap-3">
                      <Avatar className="h-12 w-12">
                        <AvatarImage src={launchPersona.persona.image_url} />
                        <AvatarFallback>
                          {launchPersona.persona.name.split(' ').map(n => n[0]).join('')}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <h4 className="font-medium">{launchPersona.persona.name}</h4>
                          {launchPersona.primary_persona && (
                            <Badge variant="default" className="text-xs">Primary</Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground">{launchPersona.persona.role_title}</p>
                        {launchPersona.persona.company_size && (
                          <p className="text-xs text-muted-foreground mt-1">
                            {launchPersona.persona.company_size} • {launchPersona.persona.industry}
                          </p>
                        )}
                        
                        {launchPersona.jtbd && launchPersona.jtbd.length > 0 && (
                          <div className="mt-2">
                            <p className="text-xs font-medium">Jobs to be Done:</p>
                            <ul className="text-xs text-muted-foreground list-disc list-inside">
                              {launchPersona.jtbd.map((job, index) => (
                                <li key={index}>{job}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {/* Available Personas to Link */}
          {unlinkedPersonas.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Available Personas</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {unlinkedPersonas.slice(0, 3).map((persona) => (
                  <div key={persona.id} className="flex items-center justify-between p-2 border rounded">
                    <div className="flex items-center gap-2">
                      <Avatar className="h-8 w-8">
                        <AvatarImage src={persona.image_url} />
                        <AvatarFallback className="text-xs">
                          {persona.name.split(' ').map((n: string) => n[0]).join('')}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="text-sm font-medium">{persona.name}</p>
                        <p className="text-xs text-muted-foreground">{persona.role_title}</p>
                      </div>
                    </div>
                    <Button size="sm" variant="outline" onClick={() => linkExistingPersona(persona.id)}>
                      <Link className="h-3 w-3 mr-1" />
                      Link
                    </Button>
                  </div>
                ))}
                {unlinkedPersonas.length > 3 && (
                  <p className="text-xs text-muted-foreground text-center">
                    +{unlinkedPersonas.length - 3} more personas available
                  </p>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {/* ICPs Section */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold flex items-center gap-2">
              <Building className="h-5 w-5" />
              Ideal Customer Profiles
            </h3>
            <Button onClick={createNewICP} variant="outline" size="sm">
              <Plus className="h-4 w-4 mr-2" />
              Add ICP
            </Button>
          </div>

          {launchICPs.length === 0 ? (
            <Card>
              <CardContent className="p-12 text-center">
                <div className="space-y-4">
                  <Building className="h-12 w-12 mx-auto text-muted-foreground" />
                  <div>
                    <h4 className="text-lg font-medium">No ICPs defined</h4>
                    <p className="text-muted-foreground">Create your first ideal customer profile</p>
                  </div>
                  <Button onClick={createNewICP}>
                    <Plus className="h-4 w-4 mr-2" />
                    Create ICP
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {launchICPs.map((icp) => (
                <Card key={icp.id}>
                  <CardContent className="p-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <h4 className="font-medium">{icp.name}</h4>
                        {icp.primary_icp && (
                          <Badge variant="default" className="text-xs">Primary</Badge>
                        )}
                      </div>
                      
                      <div className="grid grid-cols-2 gap-2 text-sm text-muted-foreground">
                        {icp.industry && (
                          <div>
                            <span className="font-medium">Industry:</span> {icp.industry}
                          </div>
                        )}
                        {icp.company_size && (
                          <div>
                            <span className="font-medium">Size:</span> {icp.company_size}
                          </div>
                        )}
                        {icp.geography && (
                          <div>
                            <span className="font-medium">Geography:</span> {icp.geography}
                          </div>
                        )}
                        {icp.annual_revenue_range && (
                          <div>
                            <span className="font-medium">Revenue:</span> {icp.annual_revenue_range}
                          </div>
                        )}
                      </div>

                      {icp.technology_stack && icp.technology_stack.length > 0 && (
                        <div>
                          <p className="text-xs font-medium">Technology Stack:</p>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {icp.technology_stack.map((tech, index) => (
                              <Badge key={index} variant="outline" className="text-xs">
                                {tech}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}