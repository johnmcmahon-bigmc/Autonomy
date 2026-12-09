import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Bell, Send, Users, Clock, AlertCircle, Mail, MessageSquare, Calendar } from "@/components/icons/ds";
import { VeeCircleCheck, VeeSettings } from '@/components/icons/VeeIcons';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

interface StakeholderNotificationCenterProps {
  launchId: string;
}

interface NotificationRule {
  id: string;
  trigger_event: string;
  stakeholder_roles: string[];
  notification_channels: string[];
  message_template: string;
  is_active: boolean;
}

interface Stakeholder {
  id: string;
  name: string;
  email: string;
  role: string;
  notification_preferences: {
    email: boolean;
    slack: boolean;
    teams: boolean;
  };
}

export const StakeholderNotificationCenter: React.FC<StakeholderNotificationCenterProps> = ({ launchId }) => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [stakeholders, setStakeholders] = useState<Stakeholder[]>([]);
  const [notificationRules, setNotificationRules] = useState<NotificationRule[]>([]);
  const [recentNotifications, setRecentNotifications] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState('overview');

  // Form states
  const [newNotification, setNewNotification] = useState({
    recipient_type: 'all',
    specific_stakeholders: [] as string[],
    subject: '',
    message: '',
    channels: ['email'] as string[],
    send_immediately: true,
    scheduled_time: ''
  });

  useEffect(() => {
    fetchNotificationData();
  }, [launchId]);

  const fetchNotificationData = async () => {
    try {
      setLoading(true);

      // Mock stakeholders data until database tables are created
      const mockStakeholders: Stakeholder[] = [
        {
          id: 'user1',
          name: 'Product Manager',
          email: 'pm@example.com',
          role: 'Product Manager',
          notification_preferences: { email: true, slack: true, teams: false }
        },
        {
          id: 'user2',
          name: 'Marketing Lead',
          email: 'marketing@example.com',
          role: 'Marketing',
          notification_preferences: { email: true, slack: false, teams: true }
        },
        {
          id: 'user3',
          name: 'Engineering Lead',
          email: 'eng@example.com',
          role: 'Engineering',
          notification_preferences: { email: true, slack: true, teams: false }
        }
      ];

      setStakeholders(mockStakeholders);

      // Mock notification rules
      const mockRules: NotificationRule[] = [
        {
          id: 'rule1',
          trigger_event: 'task_completed',
          stakeholder_roles: ['Product Manager', 'Engineering'],
          notification_channels: ['email', 'slack'],
          message_template: 'Task "{task_name}" has been completed for {launch_name}',
          is_active: true
        },
        {
          id: 'rule2',
          trigger_event: 'milestone_reached',
          stakeholder_roles: ['Marketing', 'Product Manager'],
          notification_channels: ['email'],
          message_template: 'Milestone reached for {launch_name}',
          is_active: true
        }
      ];

      setNotificationRules(mockRules);

      // Mock recent notifications
      const mockNotifications = [
        {
          id: 'notif1',
          subject: 'Launch Review Complete',
          status: 'sent',
          channel: 'email',
          recipient_count: 3,
          created_at: new Date().toISOString()
        },
        {
          id: 'notif2',
          subject: 'Beta Testing Started',
          status: 'sent',
          channel: 'slack',
          recipient_count: 5,
          created_at: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
        }
      ];

      setRecentNotifications(mockNotifications);

    } catch (error) {
      console.error('Error fetching notification data:', error);
      toast({
        title: "Error",
        description: "Failed to fetch notification data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const sendNotification = async () => {
    try {
      const { error } = await supabase.functions.invoke('launch-notifications', {
        body: {
          action: 'send',
          launch_id: launchId,
          notification_data: newNotification
        }
      });

      if (error) throw error;

      toast({
        title: "Success",
        description: "Notification sent successfully",
      });

      // Reset form
      setNewNotification({
        recipient_type: 'all',
        specific_stakeholders: [],
        subject: '',
        message: '',
        channels: ['email'],
        send_immediately: true,
        scheduled_time: ''
      });

      // Refresh notifications
      fetchNotificationData();

    } catch (error) {
      console.error('Error sending notification:', error);
      toast({
        title: "Error",
        description: "Failed to send notification",
        variant: "destructive",
      });
    }
  };

  const createNotificationRule = async (ruleData: Partial<NotificationRule>) => {
    try {
      const { error } = await supabase.functions.invoke('launch-notifications', {
        body: {
          action: 'create_rule',
          launch_id: launchId,
          rule_data: ruleData
        }
      });

      if (error) throw error;

      toast({
        title: "Success",
        description: "Notification rule created",
      });

      fetchNotificationData();

    } catch (error) {
      console.error('Error creating notification rule:', error);
      toast({
        title: "Error",
        description: "Failed to create notification rule",
        variant: "destructive",
      });
    }
  };

  const getChannelIcon = (channel: string) => {
    switch (channel) {
      case 'email': return <Mail className="h-4 w-4" />;
      case 'slack': return <MessageSquare className="h-4 w-4" />;
      case 'teams': return <Users className="h-4 w-4" />;
      default: return <Bell className="h-4 w-4" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'sent': return 'bg-[#52c49d] text-[#F8F8FF]';
      case 'pending': return 'text-[#594CE8] bg-[#F5F3FF]';
      case 'failed': return 'text-[#c9201d] bg-[#F5F3FF]';
      default: return 'text-[#676597] bg-[#F5F3FF]';
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="send">Send Notification</TabsTrigger>
          <TabsTrigger value="rules">Automation Rules</TabsTrigger>
          <TabsTrigger value="stakeholders">Stakeholders</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          {/* Quick Stats */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center space-x-2">
                  <Users className="h-5 w-5 text-primary" />
                  <div>
                    <p className="text-sm font-medium">Stakeholders</p>
                    <p className="text-2xl font-bold">{stakeholders.length}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center space-x-2">
                  <Bell className="h-5 w-5 text-[#0D4BA8]" />
                  <div>
                    <p className="text-sm font-medium">Active Rules</p>
                    <p className="text-2xl font-bold">{notificationRules.filter(r => r.is_active).length}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center space-x-2">
                  <Send className="h-5 w-5 text-[#52c49d]" />
                  <div>
                    <p className="text-sm font-medium">Sent Today</p>
                    <p className="text-2xl font-bold">
                      {recentNotifications.filter(n => 
                        new Date(n.created_at).toDateString() === new Date().toDateString()
                      ).length}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Recent Notifications */}
          <Card>
            <CardHeader>
              <CardTitle>Recent Notifications</CardTitle>
            </CardHeader>
            <CardContent>
              {recentNotifications.length > 0 ? (
                <div className="space-y-3">
                  {recentNotifications.slice(0, 5).map((notification, index) => (
                    <div key={index} className="flex items-center justify-between p-3 border rounded-ds-8">
                      <div className="flex items-center space-x-3">
                        {getChannelIcon(notification.channel)}
                        <div>
                          <p className="text-sm font-medium">{notification.subject}</p>
                          <p className="text-xs text-muted-foreground">
                            To: {notification.recipient_count} recipients • {new Date(notification.created_at).toLocaleString()}
                          </p>
                        </div>
                      </div>
                      <Badge className={getStatusColor(notification.status)}>
                        {notification.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-muted-foreground text-center py-8">
                  No notifications sent yet
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="send" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Send Notification</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="recipient-type">Recipients</Label>
                  <Select 
                    value={newNotification.recipient_type} 
                    onValueChange={(value) => setNewNotification(prev => ({ ...prev, recipient_type: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select recipients" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Stakeholders</SelectItem>
                      <SelectItem value="role">By Role</SelectItem>
                      <SelectItem value="specific">Specific People</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label>Channels</Label>
                  <div className="flex space-x-4 mt-2">
                    {['email', 'slack', 'teams'].map(channel => (
                      <div key={channel} className="flex items-center space-x-2">
                        <input
                          type="checkbox"
                          id={channel}
                          checked={newNotification.channels.includes(channel)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setNewNotification(prev => ({ 
                                ...prev, 
                                channels: [...prev.channels, channel] 
                              }));
                            } else {
                              setNewNotification(prev => ({ 
                                ...prev, 
                                channels: prev.channels.filter(c => c !== channel) 
                              }));
                            }
                          }}
                        />
                        <Label htmlFor={channel} className="capitalize">{channel}</Label>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <Label htmlFor="subject">Subject</Label>
                <Input
                  id="subject"
                  value={newNotification.subject}
                  onChange={(e) => setNewNotification(prev => ({ ...prev, subject: e.target.value }))}
                  placeholder="Enter notification subject"
                />
              </div>

              <div>
                <Label htmlFor="message">Message</Label>
                <Textarea
                  id="message"
                  value={newNotification.message}
                  onChange={(e) => setNewNotification(prev => ({ ...prev, message: e.target.value }))}
                  placeholder="Enter your message"
                  rows={4}
                />
              </div>

              <div className="flex items-center space-x-2">
                <Switch
                  id="send-immediately"
                  checked={newNotification.send_immediately}
                  onCheckedChange={(checked) => setNewNotification(prev => ({ ...prev, send_immediately: checked }))}
                />
                <Label htmlFor="send-immediately">Send immediately</Label>
              </div>

              <Button onClick={sendNotification} className="w-full">
                <Send className="h-4 w-4 mr-2" />
                Send Notification
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="rules" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Automation Rules</CardTitle>
            </CardHeader>
            <CardContent>
              {notificationRules.length > 0 ? (
                <div className="space-y-3">
                  {notificationRules.map((rule, index) => (
                    <div key={index} className="p-4 border rounded-ds-8">
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="font-medium">
                          When: {rule.trigger_event.replace('_', ' ')}
                        </h3>
                        <Switch checked={rule.is_active} />
                      </div>
                      <p className="text-sm text-muted-foreground mb-2">
                        Notify: {rule.stakeholder_roles.join(', ')}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        Via: {rule.notification_channels.join(', ')}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <p className="text-muted-foreground mb-4">No automation rules configured</p>
                  <Button 
                    onClick={() => createNotificationRule({
                      trigger_event: 'task_completed',
                      stakeholder_roles: ['owner'],
                      notification_channels: ['email'],
                      message_template: 'A task has been completed for {launch_name}',
                      is_active: true
                    })}
                  >
                    Create Default Rules
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="stakeholders" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Stakeholder Directory</CardTitle>
            </CardHeader>
            <CardContent>
              {stakeholders.length > 0 ? (
                <div className="space-y-3">
                  {stakeholders.map((stakeholder, index) => (
                    <div key={index} className="flex items-center justify-between p-3 border rounded-ds-8">
                      <div className="flex items-center space-x-3">
                        <Users className="h-5 w-5 text-primary" />
                        <div>
                          <p className="text-sm font-medium">{stakeholder.name}</p>
                          <p className="text-xs text-muted-foreground">{stakeholder.email}</p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Badge variant="outline">{stakeholder.role}</Badge>
                        <div className="flex space-x-1">
                          {stakeholder.notification_preferences.email && (
                            <Mail className="h-4 w-4 text-[#52c49d]" />
                          )}
                          {stakeholder.notification_preferences.slack && (
                            <MessageSquare className="h-4 w-4 text-[#0D4BA8]" />
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-muted-foreground text-center py-8">
                  No stakeholders found
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};