import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { RichTextArea } from '@/components/ui/rich-text-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Calendar, Clock, MapPin, Users, Video, Wand2, ExternalLink } from "@/components/icons/ds";
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@clerk/clerk-react';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { format } from 'date-fns';

interface EventsProps {
  launchId: string;
}

interface LaunchEvent {
  id: string;
  title: string;
  event_type: string;
  event_date?: string;
  duration_minutes?: number;
  format: string;
  location?: string;
  max_attendees?: number;
  run_of_show?: string;
  target_personas: string[];
  target_icps: string[];
  calendar_sync_id?: string;
  owner_id?: string;
  status: string;
}

const eventTypes = [
  { value: 'webinar', label: 'Webinar', icon: Video },
  { value: 'conference', label: 'Conference', icon: Users },
  { value: 'roadshow', label: 'Roadshow', icon: MapPin },
  { value: 'demo', label: 'Product Demo', icon: Video },
  { value: 'workshop', label: 'Workshop', icon: Users },
  { value: 'panel', label: 'Panel Discussion', icon: Users },
  { value: 'product_launch', label: 'Product Launch', icon: Calendar }
];

const eventFormats = [
  { value: 'virtual', label: 'Virtual' },
  { value: 'in_person', label: 'In-Person' },
  { value: 'hybrid', label: 'Hybrid' }
];

export function Events({ launchId }: EventsProps) {
  const { user } = useUser();
  const { toast } = useToast();
  const [events, setEvents] = useState<LaunchEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    event_type: 'webinar',
    event_date: '',
    duration_minutes: 60,
    format: 'virtual',
    location: '',
    max_attendees: 100,
    run_of_show: '',
    status: 'planned'
  });

  useEffect(() => {
    fetchEvents();
  }, [launchId, user]);

  const fetchEvents = async () => {
    if (!user) return;
    
    try {
      setLoading(true);
      await ensureRLSContext(user.id);

      const { data, error } = await supabase
        .from('launch_events')
        .select('*')
        .eq('launch_id', launchId)
        .order('event_date', { ascending: true });

      if (error) throw error;
      setEvents(data || []);
    } catch (error) {
      console.error('Error fetching events:', error);
      toast({
        title: "Error",
        description: "Failed to load events",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!user || !formData.title) return;

    try {
      await ensureRLSContext(user.id);

      const { error } = await supabase
        .from('launch_events')
        .insert({
          launch_id: launchId,
          ...formData,
          event_date: formData.event_date ? new Date(formData.event_date).toISOString() : null,
          target_personas: [],
          target_icps: [],
          owner_id: user.id
        });

      if (error) throw error;

      toast({
        title: "Event Created",
        description: "Successfully created launch event",
      });

      setShowCreateForm(false);
      resetForm();
      fetchEvents();
    } catch (error) {
      console.error('Error creating event:', error);
      toast({
        title: "Error",
        description: "Failed to create event",
        variant: "destructive",
      });
    }
  };

  const resetForm = () => {
    setFormData({
      title: '',
      event_type: 'webinar',
      event_date: '',
      duration_minutes: 60,
      format: 'virtual',
      location: '',
      max_attendees: 100,
      run_of_show: '',
      status: 'planned'
    });
  };

  const generateEventPlan = async () => {
    toast({
      title: "AI Generation",
      description: "AI-powered event planning coming soon!",
    });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'planned':
        return 'bg-[#594CE8] text-[#F8F8FF]';
      case 'confirmed':
        return 'bg-[#52c49d] text-[#F8F8FF]';
      case 'in_progress':
        return 'bg-[#F5F3FF] text-[#594CE8]';
      case 'completed':
        return 'bg-[#F5F3FF] text-[#323052]';
      case 'cancelled':
        return 'bg-[#F5F3FF] text-[#c9201d]';
      default:
        return 'bg-[#F5F3FF] text-[#323052]';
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
          <h2 className="text-2xl font-bold">Launch Events</h2>
          <p className="text-muted-foreground">Plan and manage events for your launch</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <Button onClick={generateEventPlan} variant="outline" className="flex items-center gap-2 w-full sm:w-auto">
            <Wand2 className="h-4 w-4" />
            Generate Plan
          </Button>
          <Button onClick={() => setShowCreateForm(true)} className="flex items-center gap-2 w-full sm:w-auto">
            <Plus className="h-4 w-4" />
            New Event
          </Button>
        </div>
      </div>

      {/* Create Form */}
      {showCreateForm && (
        <Card>
          <CardHeader>
            <CardTitle>Create New Event</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Event Title</label>
                <Input
                  value={formData.title}
                  onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                  placeholder="e.g., Product Launch Webinar"
                />
              </div>
              <div>
                <label className="text-sm font-medium">Event Type</label>
                <Select value={formData.event_type} onValueChange={(value) => setFormData(prev => ({ ...prev, event_type: value }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {eventTypes.map((type) => (
                      <SelectItem key={type.value} value={type.value}>
                        {type.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="text-sm font-medium">Date & Time</label>
                <Input
                  type="datetime-local"
                  value={formData.event_date}
                  onChange={(e) => setFormData(prev => ({ ...prev, event_date: e.target.value }))}
                />
              </div>
              <div>
                <label className="text-sm font-medium">Duration (minutes)</label>
                <Input
                  type="number"
                  value={formData.duration_minutes}
                  onChange={(e) => setFormData(prev => ({ ...prev, duration_minutes: parseInt(e.target.value) }))}
                />
              </div>
              <div>
                <label className="text-sm font-medium">Format</label>
                <Select value={formData.format} onValueChange={(value) => setFormData(prev => ({ ...prev, format: value }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {eventFormats.map((format) => (
                      <SelectItem key={format.value} value={format.value}>
                        {format.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Location</label>
                <Input
                  value={formData.location}
                  onChange={(e) => setFormData(prev => ({ ...prev, location: e.target.value }))}
                  placeholder="e.g., Zoom link or venue address"
                />
              </div>
              <div>
                <label className="text-sm font-medium">Max Attendees</label>
                <Input
                  type="number"
                  value={formData.max_attendees}
                  onChange={(e) => setFormData(prev => ({ ...prev, max_attendees: parseInt(e.target.value) }))}
                />
              </div>
            </div>

            <div>
              <label className="text-sm font-medium">Run of Show</label>
              <RichTextArea
                value={formData.run_of_show}
                onChange={(html) => setFormData(prev => ({ ...prev, run_of_show: html }))}
                placeholder="Outline the event agenda and key activities..."
                minHeight="120px"
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => {
                setShowCreateForm(false);
                resetForm();
              }}>
                Cancel
              </Button>
              <Button onClick={handleSubmit} disabled={!formData.title}>
                Create Event
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Events List */}
      <div className="space-y-4">
        {events.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <div className="space-y-4">
                <Calendar className="h-12 w-12 mx-auto text-muted-foreground" />
                <div>
                  <h3 className="text-lg font-medium">No events scheduled</h3>
                  <p className="text-muted-foreground">Create your first launch event to get started</p>
                </div>
                <Button onClick={() => setShowCreateForm(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Create Event
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          events.map((event) => {
            const eventType = eventTypes.find(t => t.value === event.event_type);
            const IconComponent = eventType?.icon || Calendar;
            
            return (
              <Card key={event.id}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-ds-8 bg-primary/10">
                        <IconComponent className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <CardTitle className="text-lg">{event.title}</CardTitle>
                        <p className="text-sm text-muted-foreground">
                          {eventType?.label} • {event.format}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className={getStatusColor(event.status)}>
                        {event.status.replace('_', ' ')}
                      </Badge>
                      {event.calendar_sync_id && (
                        <Button variant="outline" size="sm">
                          <ExternalLink className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                      {event.event_date && (
                        <div className="flex items-center gap-2">
                          <Calendar className="h-4 w-4 text-muted-foreground" />
                          <span>{format(new Date(event.event_date), 'MMM dd, yyyy')}</span>
                        </div>
                      )}
                      {event.duration_minutes && (
                        <div className="flex items-center gap-2">
                          <Clock className="h-4 w-4 text-muted-foreground" />
                          <span>{event.duration_minutes} minutes</span>
                        </div>
                      )}
                      {event.max_attendees && (
                        <div className="flex items-center gap-2">
                          <Users className="h-4 w-4 text-muted-foreground" />
                          <span>Max {event.max_attendees} attendees</span>
                        </div>
                      )}
                    </div>

                    {event.location && (
                      <div className="flex items-center gap-2 text-sm">
                        <MapPin className="h-4 w-4 text-muted-foreground" />
                        <span>{event.location}</span>
                      </div>
                    )}

                    {event.run_of_show && (
                      <div>
                        <h4 className="font-medium text-sm mb-2">Run of Show</h4>
                        <p className="text-sm text-muted-foreground bg-muted/50 p-3 rounded">
                          {event.run_of_show}
                        </p>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t">
                      <div className="text-xs text-muted-foreground">
                        {event.target_personas.length > 0 && (
                          <span>{event.target_personas.length} personas targeted</span>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm">
                          Edit
                        </Button>
                        <Button variant="outline" size="sm">
                          Calendar
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}