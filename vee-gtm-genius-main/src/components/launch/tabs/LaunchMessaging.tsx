import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { RichTextArea } from '@/components/ui/rich-text-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Wand2, Edit, Trash2, Copy, Calendar } from "@/components/icons/ds";
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@clerk/clerk-react';
import { ensureRLSContext } from '@/lib/supabaseRLS';

interface LaunchMessagingProps {
  launchId: string;
}

interface MessagingFramework {
  id: string;
  name: string;
  core_value_proposition?: string;
  key_benefits: any;
  competitive_differentiators: string[];
  taglines: string[];
  channel_snippets: any;
  version: number;
  status: string;
  owner_id?: string;
  review_date?: string;
}

export function LaunchMessaging({ launchId }: LaunchMessagingProps) {
  const { user } = useUser();
  const { toast } = useToast();
  const [messaging, setMessaging] = useState<MessagingFramework[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    core_value_proposition: '',
    key_benefits: [''],
    competitive_differentiators: [''],
    taglines: [''],
    channel_snippets: {},
    status: 'draft',
    owner_id: user?.id,
    review_date: ''
  });

  useEffect(() => {
    fetchMessaging();
  }, [launchId, user]);

  const fetchMessaging = async () => {
    if (!user) return;
    
    try {
      setLoading(true);
      await ensureRLSContext(user.id);

      const { data, error } = await supabase
        .from('launch_messaging')
        .select('*')
        .eq('launch_id', launchId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setMessaging(data || []);
    } catch (error) {
      console.error('Error fetching messaging:', error);
      toast({
        title: "Error",
        description: "Failed to load messaging frameworks",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!user) return;

    try {
      await ensureRLSContext(user.id);

      const payload = {
        launch_id: launchId,
        name: formData.name?.trim() || '',
        core_value_proposition: formData.core_value_proposition?.trim() || null,
        key_benefits: formData.key_benefits.map(b => b.trim()).filter(Boolean),
        competitive_differentiators: formData.competitive_differentiators.map(b => b.trim()).filter(Boolean),
        taglines: formData.taglines.map(t => t.trim()).filter(Boolean),
        channel_snippets: formData.channel_snippets || {},
        status: formData.status,
        owner_id: formData.owner_id || user.id,
        review_date: formData.review_date ? formData.review_date : null,
      };

      if (editingId) {
        const { error } = await supabase
          .from('launch_messaging')
          .update(payload)
          .eq('id', editingId);

        if (error) throw error;
        toast({ title: "Messaging Updated", description: "Successfully updated messaging framework" });
      } else {
        const { error } = await supabase
          .from('launch_messaging')
          .insert(payload);

        if (error) throw error;
        toast({ title: "Messaging Created", description: "Successfully created messaging framework" });
      }

      setShowCreateForm(false);
      setEditingId(null);
      resetForm();
      fetchMessaging();
    } catch (error) {
      console.error('Error saving messaging:', error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to save messaging framework",
        variant: "destructive",
      });
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      core_value_proposition: '',
      key_benefits: [''],
      competitive_differentiators: [''],
      taglines: [''],
      channel_snippets: {},
      status: 'draft',
      owner_id: user?.id,
      review_date: ''
    });
  };

  const addField = (field: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: [...prev[field as keyof typeof prev] as string[], '']
    }));
  };

  const updateField = (field: string, index: number, value: string) => {
    setFormData(prev => {
      const newArray = [...prev[field as keyof typeof prev] as string[]];
      newArray[index] = value;
      return { ...prev, [field]: newArray };
    });
  };

  const removeField = (field: string, index: number) => {
    setFormData(prev => {
      const newArray = [...prev[field as keyof typeof prev] as string[]];
      newArray.splice(index, 1);
      return { ...prev, [field]: newArray };
    });
  };

  const generateWithAI = async () => {
    if (!user) return;

    try {
      setLoading(true);
      await ensureRLSContext(user.id);

      toast({
        title: "Generating Messaging",
        description: "Will is analyzing your launch details...",
      });

      const { data, error } = await supabase.functions.invoke('launch-messaging-generator', {
        body: { launchId }
      });

      if (error) throw error;

      if (data?.success && data?.messaging) {
        // Populate form with AI-generated content
        setFormData({
          name: data.messaging.name || `${data.launchName} Messaging`,
          core_value_proposition: data.messaging.core_value_proposition || '',
          key_benefits: data.messaging.key_benefits || [''],
          competitive_differentiators: data.messaging.competitive_differentiators || [''],
          taglines: data.messaging.taglines || [''],
          channel_snippets: data.messaging.channel_snippets || {},
          status: 'draft',
          owner_id: user?.id,
          review_date: ''
        });
        setShowCreateForm(true);

        toast({
          title: "Messaging Generated!",
          description: "Review and save your AI-generated messaging framework.",
        });
      }
    } catch (error) {
      console.error('Error generating messaging:', error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to generate messaging",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-4">
        <div className="w-full">
          <h2 className="text-2xl font-bold">Launch Messaging</h2>
          <p className="text-muted-foreground">Create and manage messaging frameworks for your launch</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <Button onClick={generateWithAI} variant="outline" className="flex items-center gap-2 w-full sm:w-auto">
            <Wand2 className="h-4 w-4" />
            Generate with AI
          </Button>
          <Button onClick={() => setShowCreateForm(true)} className="flex items-center gap-2 w-full sm:w-auto">
            <Plus className="h-4 w-4" />
            New Messaging
          </Button>
        </div>
      </div>

      {/* Create/Edit Form */}
      {(showCreateForm || editingId) && (
        <Card>
          <CardHeader>
            <CardTitle>{editingId ? 'Edit' : 'Create'} Messaging Framework</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Name</label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g., Q3 Product Launch Messaging"
                />
              </div>
              <div>
                <label className="text-sm font-medium">Status</label>
                <Select value={formData.status} onValueChange={(value) => setFormData(prev => ({ ...prev, status: value }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="draft">Draft</SelectItem>
                    <SelectItem value="review">In Review</SelectItem>
                    <SelectItem value="approved">Approved</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <label className="text-sm font-medium">Core Value Proposition</label>
              <RichTextArea
                value={formData.core_value_proposition}
                onChange={(html) => setFormData(prev => ({ ...prev, core_value_proposition: html }))}
                placeholder="What's the core value your launch delivers?"
                minHeight="100px"
              />
            </div>

            <div>
              <label className="text-sm font-medium">Key Benefits</label>
              {formData.key_benefits.map((benefit, index) => (
                <div key={index} className="flex gap-2 mt-2">
                  <Input
                    value={benefit}
                    onChange={(e) => updateField('key_benefits', index, e.target.value)}
                    placeholder="Describe a key benefit"
                  />
                  {formData.key_benefits.length > 1 && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => removeField('key_benefits', index)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ))}
              <Button
                variant="outline"
                size="sm"
                onClick={() => addField('key_benefits')}
                className="mt-2"
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Benefit
              </Button>
            </div>

            <div>
              <label className="text-sm font-medium">Competitive Differentiators</label>
              {formData.competitive_differentiators.map((diff, index) => (
                <div key={index} className="flex gap-2 mt-2">
                  <Input
                    value={diff}
                    onChange={(e) => updateField('competitive_differentiators', index, e.target.value)}
                    placeholder="What makes you different?"
                  />
                  {formData.competitive_differentiators.length > 1 && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => removeField('competitive_differentiators', index)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ))}
              <Button
                variant="outline"
                size="sm"
                onClick={() => addField('competitive_differentiators')}
                className="mt-2"
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Differentiator
              </Button>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => {
                setShowCreateForm(false);
                setEditingId(null);
                resetForm();
              }}>
                Cancel
              </Button>
              <Button onClick={handleSubmit}>
                {editingId ? 'Update' : 'Create'} Messaging
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Messaging List */}
      <div className="space-y-4">
        {messaging.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <div className="space-y-4">
                <Wand2 className="h-12 w-12 mx-auto text-muted-foreground" />
                <div>
                  <h3 className="text-lg font-medium">No messaging frameworks yet</h3>
                  <p className="text-muted-foreground">Create your first messaging framework to get started</p>
                </div>
                <Button onClick={() => setShowCreateForm(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Create Messaging Framework
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          messaging.map((msg) => (
            <Card key={msg.id}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      {msg.name}
                      <Badge variant={
                        msg.status === 'approved' ? 'default' :
                        msg.status === 'review' ? 'secondary' : 'outline'
                      }>
                        {msg.status}
                      </Badge>
                    </CardTitle>
                    <p className="text-sm text-muted-foreground">Version {msg.version}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm">
                      <Copy className="h-4 w-4" />
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => {
                      setEditingId(msg.id);
                      setFormData({
                        name: msg.name,
                        core_value_proposition: msg.core_value_proposition || '',
                        key_benefits: Array.isArray(msg.key_benefits) ? msg.key_benefits : [''],
                        competitive_differentiators: msg.competitive_differentiators || [''],
                        taglines: msg.taglines || [''],
                        channel_snippets: msg.channel_snippets || {},
                        status: msg.status,
                        owner_id: msg.owner_id || user?.id,
                        review_date: msg.review_date || ''
                      });
                    }}>
                      <Edit className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {msg.core_value_proposition && (
                    <div>
                      <h4 className="font-medium text-sm">Core Value Proposition</h4>
                      <p className="text-sm text-muted-foreground mt-1">{msg.core_value_proposition}</p>
                    </div>
                  )}
                  
                  {msg.key_benefits && msg.key_benefits.length > 0 && (
                    <div>
                      <h4 className="font-medium text-sm">Key Benefits</h4>
                      <ul className="list-disc list-inside text-sm text-muted-foreground mt-1 space-y-1">
                        {msg.key_benefits.map((benefit: string, index: number) => (
                          <li key={index}>{benefit}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  
                  {msg.competitive_differentiators && msg.competitive_differentiators.length > 0 && (
                    <div>
                      <h4 className="font-medium text-sm">Competitive Differentiators</h4>
                      <ul className="list-disc list-inside text-sm text-muted-foreground mt-1 space-y-1">
                        {msg.competitive_differentiators.map((diff: string, index: number) => (
                          <li key={index}>{diff}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}