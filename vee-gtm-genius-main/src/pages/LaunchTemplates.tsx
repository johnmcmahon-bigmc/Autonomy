import React, { useState, useEffect } from 'react';
import { Package } from "@/components/icons/ds";
import { Loader2 } from "lucide-react";
import { TemplateManagement } from '@/components/launch/TemplateManagement';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import SEO from "@/components/SEO";
import { PageHeader } from "@/components/ui/page-header";

interface Organization {
  id: string;
  name: string;
  created_at: string;
}

export default function LaunchTemplates() {
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    fetchOrganizations();
  }, [user]);

  const fetchOrganizations = async () => {
    if (!user) return;

    try {
      setLoading(true);

      // Get team members for the current user
      const { data: teamMembers, error: teamError } = await supabase
        .from('team_members')
        .select(`
          teams (
            id,
            name,
            organizations (
              id,
              name,
              created_at
            )
          )
        `)
        .eq('user_id', user.id);

      if (teamError) {
        console.error('Error fetching teams:', teamError);
        throw teamError;
      }

      if (teamMembers && teamMembers.length > 0) {
        const teamsData = teamMembers.map(tm => tm.teams).filter(Boolean);
        const orgsData = teamsData.map(team => team.organizations).filter(Boolean);
        setOrganizations(orgsData);
      }
    } catch (error) {
      console.error('Error fetching organizations:', error);
      toast({
        title: "Error",
        description: "Failed to fetch organizations",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="container mx-auto p-6 space-y-8">
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      </div>
    );
  }

  return (
    <div className="container max-w-6xl mx-auto py-6 space-y-6">
      <SEO title="Launch Templates" description="Manage reusable launch templates for your GTM campaigns." />
      
      <PageHeader 
        title="Launch Templates" 
        subtitle="Manage reusable launch templates for your GTM campaigns"
      />

      {organizations.length > 0 ? (
        <TemplateManagement organizationId={organizations[0].id} />
      ) : (
        <div className="text-center py-12">
          <Package className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-base font-medium mb-2">No Organization Found</h3>
          <p className="text-muted-foreground mb-4 text-sm">
            You need to set up an organization to manage launch templates.
          </p>
          <Button onClick={() => window.location.href = '/settings/products'}>
            Set Up Organization
          </Button>
        </div>
      )}
    </div>
  );
}