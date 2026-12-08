import { useState, useEffect } from 'react';
import { Plus, Edit, Trash2, Users } from "@/components/icons/ds";
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { PersonaForm } from './PersonaForm';
import { useAuth } from '@/contexts/AuthContext';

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
}

interface PersonaManagerProps {
  productId: string;
}

export function PersonaManager({ productId }: PersonaManagerProps) {
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingPersona, setEditingPersona] = useState<Persona | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const { toast } = useToast();
  const { user } = useAuth();

  useEffect(() => {
    if (user?.id && productId) {
      fetchPersonas();
    }
  }, [user?.id, productId]);

  const fetchPersonas = async () => {
    try {
      setLoading(true);
      const { data, error } = await (supabase.rpc as any)('get_personas_for_product', {
        p_user_id: user!.id,
        p_product_id: productId,
      });

      if (error) throw error;
      setPersonas((data as any[]) || []);
    } catch (error) {
      console.error('Error fetching personas:', error);
      toast({
        title: "Error",
        description: "Failed to fetch personas",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (personaData: Omit<Persona, 'id'>) => {
    try {
      if (!user?.id) throw new Error('Not authenticated');

      if (editingPersona) {
        // Update existing persona via RPC
        const { error } = await (supabase.rpc as any)('update_persona_with_rls', {
          p_user_id: user.id,
          p_persona_id: editingPersona.id,
          p_patch: personaData as any,
        });

        if (error) throw error;

        toast({
          title: "Success",
          description: "Persona updated successfully",
        });
      } else {
        // Create new persona via RPC
        const { name, role_title, description, industry, company_size, experience_years, goals, pain_points, responsibilities, preferred_channels, image_url } = personaData as any;
        const { error } = await (supabase.rpc as any)('insert_persona_with_rls', {
          p_user_id: user.id,
          p_product_id: productId,
          p_name: name,
          p_role_title: role_title,
          p_description: description ?? null,
          p_industry: industry ?? null,
          p_company_size: company_size ?? null,
          p_experience_years: experience_years ?? null,
          p_goals: goals ?? null,
          p_pain_points: pain_points ?? null,
          p_responsibilities: responsibilities ?? null,
          p_preferred_channels: preferred_channels ?? null,
          p_image_url: image_url ?? null,
          p_buyer_type: (personaData as any).buyer_type ?? null,
        });

        if (error) throw error;

        toast({
          title: "Success",
          description: "Persona created successfully",
        });
      }

      setIsFormOpen(false);
      setEditingPersona(null);
      await fetchPersonas();
    } catch (error) {
      console.error('Error saving persona:', error);
      toast({
        title: "Error",
        description: "Failed to save persona",
        variant: "destructive",
      });
    }
  };

  const handleDelete = async (personaId: string) => {
    if (!confirm('Are you sure you want to delete this persona?')) return;

    try {
      if (!user?.id) throw new Error('Not authenticated');

      const { error } = await (supabase.rpc as any)('delete_persona_with_rls', {
        p_user_id: user.id,
        p_persona_id: personaId,
      });

      if (error) throw error;

      toast({
        title: "Success",
        description: "Persona deleted successfully",
      });

      await fetchPersonas();
    } catch (error) {
      console.error('Error deleting persona:', error);
      toast({
        title: "Error",
        description: "Failed to delete persona",
        variant: "destructive",
      });
    }
  };

  const openCreateForm = () => {
    setEditingPersona(null);
    setIsFormOpen(true);
  };

  const openEditForm = (persona: Persona) => {
    setEditingPersona(persona);
    setIsFormOpen(true);
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5" />
          <h2 className="text-lg font-semibold">Personas</h2>
          <Badge variant="secondary">{personas.length}</Badge>
        </div>
        <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
          <DialogTrigger asChild>
            <Button onClick={openCreateForm}>
              <Plus className="h-4 w-4 mr-2" />
              Add Persona
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {editingPersona ? 'Edit Persona' : 'Create New Persona'}
              </DialogTitle>
            </DialogHeader>
            <PersonaForm
              persona={editingPersona}
              onSave={handleSave}
              onCancel={() => setIsFormOpen(false)}
            />
          </DialogContent>
        </Dialog>
      </div>

      {personas.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <Users className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No personas yet</h3>
            <p className="text-muted-foreground mb-4">
              Create your first persona to define your target audience
            </p>
            <Button onClick={openCreateForm}>
              <Plus className="h-4 w-4 mr-2" />
              Add First Persona
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {personas.map((persona) => (
            <Card key={persona.id} className="relative">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-lg">{persona.name}</CardTitle>
                    <p className="text-sm text-muted-foreground">{persona.role_title}</p>
                  </div>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openEditForm(persona)}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDelete(persona.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {persona.industry && (
                    <div>
                      <span className="text-sm font-medium">Industry: </span>
                      <span className="text-sm text-muted-foreground">{persona.industry}</span>
                    </div>
                  )}
                  
                  {persona.company_size && (
                    <div>
                      <span className="text-sm font-medium">Company Size: </span>
                      <span className="text-sm text-muted-foreground">{persona.company_size}</span>
                    </div>
                  )}

                  {persona.experience_years && (
                    <div>
                      <span className="text-sm font-medium">Experience: </span>
                      <span className="text-sm text-muted-foreground">{persona.experience_years} years</span>
                    </div>
                  )}

                  {persona.description && (
                    <p className="text-sm text-muted-foreground line-clamp-3">
                      {persona.description}
                    </p>
                  )}

                  {persona.goals && persona.goals.length > 0 && (
                    <div>
                      <span className="text-sm font-medium">Goals:</span>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {persona.goals.slice(0, 3).map((goal, index) => (
                          <Badge key={index} variant="secondary" className="text-xs">
                            {goal}
                          </Badge>
                        ))}
                        {persona.goals.length > 3 && (
                          <Badge variant="outline" className="text-xs">
                            +{persona.goals.length - 3} more
                          </Badge>
                        )}
                      </div>
                    </div>
                  )}

                  {persona.pain_points && persona.pain_points.length > 0 && (
                    <div>
                      <span className="text-sm font-medium">Pain Points:</span>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {persona.pain_points.slice(0, 2).map((pain, index) => (
                          <Badge key={index} variant="destructive" className="text-xs">
                            {pain}
                          </Badge>
                        ))}
                        {persona.pain_points.length > 2 && (
                          <Badge variant="outline" className="text-xs">
                            +{persona.pain_points.length - 2} more
                          </Badge>
                        )}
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
  );
}