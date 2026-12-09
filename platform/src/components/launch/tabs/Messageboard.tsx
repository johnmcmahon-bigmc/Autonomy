import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { RichTextArea } from '@/components/ui/rich-text-area';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { MessageSquare, Send, Filter, Users, Eye } from "@/components/icons/ds";
import { Heart, ThumbsUp, Smile } from "lucide-react";
import { VeeSettings } from '@/components/icons/VeeIcons';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@clerk/clerk-react';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { formatDistanceToNow } from 'date-fns';

interface MessageboardProps {
  launchId: string;
}

interface LaunchMessage {
  id: string;
  message_type: string;
  content: string;
  author_id?: string;
  visibility: string;
  related_task_id?: string;
  related_stage?: string;
  related_channel_id?: string;
  sentiment_score?: number;
  reactions: any;
  thread_parent_id?: string;
  created_at: string;
  updated_at: string;
}

const messageTypes = [
  { value: 'comment', label: 'Comment', icon: MessageSquare },
  { value: 'decision', label: 'Decision', icon: VeeSettings },
  { value: 'update', label: 'Update', icon: Users },
  { value: 'system', label: 'System', icon: VeeSettings }
];

const visibilityOptions = [
  { value: 'team', label: 'Team Only' },
  { value: 'customer_facing', label: 'Customer Facing' },
  { value: 'system', label: 'System' }
];

const reactionEmojis = ['👍', '❤️', '🎉', '🚀', '💡', '⚠️'];

export function Messageboard({ launchId }: MessageboardProps) {
  const { user } = useUser();
  const { toast } = useToast();
  const [messages, setMessages] = useState<LaunchMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [newMessage, setNewMessage] = useState('');
  const [messageType, setMessageType] = useState('comment');
  const [visibility, setVisibility] = useState('team');
  const [filterType, setFilterType] = useState<string>('all');
  const [filterVisibility, setFilterVisibility] = useState<string>('all');

  useEffect(() => {
    fetchMessages();
  }, [launchId, user]);

  const fetchMessages = async () => {
    if (!user) return;
    
    try {
      setLoading(true);
      await ensureRLSContext(user.id);

      const { data, error } = await supabase
        .from('launch_messages')
        .select('*')
        .eq('launch_id', launchId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setMessages(data || []);
    } catch (error) {
      console.error('Error fetching messages:', error);
      toast({
        title: "Error",
        description: "Failed to load messages",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const postMessage = async () => {
    if (!user || !newMessage.trim()) return;

    try {
      console.log('Posting message:', { launchId, messageType, visibility, userId: user.id });
      await ensureRLSContext(user.id);

      const messageData = {
        launch_id: launchId,
        message_type: messageType,
        content: newMessage.trim(),
        author_id: user.id,
        visibility: visibility,
        reactions: {}
      };
      
      console.log('Message data:', messageData);
      
      const { error } = await supabase
        .from('launch_messages')
        .insert(messageData);

      if (error) {
        console.error('Insert error:', error);
        throw error;
      }

      setNewMessage('');
      toast({
        title: "Message Posted",
        description: "Your message has been added to the messageboard",
      });

      fetchMessages();
    } catch (error) {
      console.error('Error posting message:', error);
      toast({
        title: "Error",
        description: "Failed to post message",
        variant: "destructive",
      });
    }
  };

  const addReaction = async (messageId: string, emoji: string) => {
    if (!user) return;

    try {
      await ensureRLSContext(user.id);

      const message = messages.find(m => m.id === messageId);
      if (!message) return;

      const reactions = message.reactions || {};
      const userReactions = reactions[user.id] || [];
      
      let newUserReactions;
      if (userReactions.includes(emoji)) {
        newUserReactions = userReactions.filter((r: string) => r !== emoji);
      } else {
        newUserReactions = [...userReactions, emoji];
      }

      const newReactions = { ...reactions, [user.id]: newUserReactions };

      const { error } = await supabase
        .from('launch_messages')
        .update({ reactions: newReactions })
        .eq('id', messageId);

      if (error) throw error;

      fetchMessages();
    } catch (error) {
      console.error('Error adding reaction:', error);
      toast({
        title: "Error",
        description: "Failed to add reaction",
        variant: "destructive",
      });
    }
  };

  const generateDailyDigest = async () => {
    toast({
      title: "Daily Digest",
      description: "Generating AI-powered daily digest coming soon!",
    });
  };

  const getMessageTypeIcon = (type: string) => {
    const messageType = messageTypes.find(t => t.value === type);
    const IconComponent = messageType?.icon || MessageSquare;
    return <IconComponent className="h-4 w-4" />;
  };

  const getVisibilityColor = (visibility: string) => {
    switch (visibility) {
      case 'team':
        return 'bg-[#594CE8] text-[#F8F8FF]';
      case 'customer_facing':
        return 'bg-[#52c49d] text-[#F8F8FF]';
      case 'system':
        return 'bg-[#F5F3FF] text-[#323052]';
      default:
        return 'bg-[#F5F3FF] text-[#323052]';
    }
  };

  const getSentimentColor = (score?: number) => {
    if (!score) return 'text-[#676597]';
    if (score > 0.1) return 'text-[#52c49d]';
    if (score < -0.1) return 'text-[#c9201d]';
    return 'text-[#594CE8]';
  };

  const filteredMessages = messages.filter(message => {
    const matchesType = filterType === 'all' || message.message_type === filterType;
    const matchesVisibility = filterVisibility === 'all' || message.visibility === filterVisibility;
    return matchesType && matchesVisibility;
  });

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map(i => (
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
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Launch Messageboard</h2>
          <p className="text-muted-foreground">Team communications and updates</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={generateDailyDigest} variant="outline">
            Generate Digest
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col md:flex-row gap-4">
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className="w-full md:w-[180px]">
                <SelectValue placeholder="Message Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                {messageTypes.map((type) => (
                  <SelectItem key={type.value} value={type.value}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterVisibility} onValueChange={setFilterVisibility}>
              <SelectTrigger className="w-full md:w-[180px]">
                <SelectValue placeholder="Visibility" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Visibility</SelectItem>
                {visibilityOptions.map((visibility) => (
                  <SelectItem key={visibility.value} value={visibility.value}>
                    {visibility.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* New Message */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Post Update</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Select value={messageType} onValueChange={setMessageType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {messageTypes.filter(t => t.value !== 'system').map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={visibility} onValueChange={setVisibility}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {visibilityOptions.filter(v => v.value !== 'system').map((visibility) => (
                    <SelectItem key={visibility.value} value={visibility.value}>
                      {visibility.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <RichTextArea
              value={newMessage}
              onChange={setNewMessage}
              placeholder="Share an update, decision, or comment..."
              minHeight="100px"
            />
            <div className="flex justify-end">
              <Button onClick={postMessage} disabled={!newMessage.trim()}>
                <Send className="h-4 w-4 mr-2" />
                Post Message
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Messages Feed */}
      <div className="space-y-4">
        {filteredMessages.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <div className="space-y-4">
                <MessageSquare className="h-12 w-12 mx-auto text-muted-foreground" />
                <div>
                  <h3 className="text-lg font-medium">
                    {messages.length === 0 ? 'No messages yet' : 'No messages match your filters'}
                  </h3>
                  <p className="text-muted-foreground">
                    {messages.length === 0 
                      ? 'Start the conversation with your first message'
                      : 'Try adjusting your filters'
                    }
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        ) : (
          filteredMessages.map((message) => (
            <Card key={message.id}>
              <CardContent className="p-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <Avatar className="h-8 w-8">
                        <AvatarFallback className="text-xs">
                          {message.author_id?.slice(0, 2).toUpperCase() || 'SY'}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex items-center gap-2">
                        {getMessageTypeIcon(message.message_type)}
                        <span className="font-medium text-sm">
                          {messageTypes.find(t => t.value === message.message_type)?.label}
                        </span>
                        <Badge className={`${getVisibilityColor(message.visibility)} text-xs`}>
                          {visibilityOptions.find(v => v.value === message.visibility)?.label}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(message.created_at), { addSuffix: true })}
                        </span>
                      </div>
                    </div>
                    {message.sentiment_score && (
                      <span className={`text-xs ${getSentimentColor(message.sentiment_score)}`}>
                        Sentiment: {message.sentiment_score > 0 ? '😊' : message.sentiment_score < 0 ? '😟' : '😐'}
                      </span>
                    )}
                  </div>
                  
                  <div className="pl-11">
                    <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                    
                    {/* Reactions */}
                    <div className="flex items-center gap-2 mt-3">
                      <div className="flex gap-1">
                        {reactionEmojis.map((emoji) => {
                          const userReacted = message.reactions && message.reactions[user?.id]?.includes(emoji);
                          const reactionCount = message.reactions ? 
                            Object.values(message.reactions).flat().filter((r: any) => r === emoji).length : 0;
                          
                          return (
                            <Button
                              key={emoji}
                              variant={userReacted ? "default" : "outline"}
                              size="sm"
                              className="h-6 px-2 text-xs"
                              onClick={() => addReaction(message.id, emoji)}
                            >
                              {emoji} {reactionCount > 0 && reactionCount}
                            </Button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}