import React, { useState, useEffect, useRef } from 'react';
import { Card, CardHeader, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Progress } from '@/components/ui/progress';
import { toast } from 'sonner';
import { Send, Filter, Search, Edit, Trash2, AlertTriangle, MessageSquare, Info, Megaphone, Clock, User, Tag, Paperclip, Download, Eye, EyeOff, ChevronDown, ChevronRight, Plus, Hash, Calendar, Users, Star, Lightbulb, Target } from "@/components/icons/ds";
import { MoreVertical, Reply, HelpCircle, AtSign, BookmarkPlus } from "lucide-react";
import { VeeActivity, VeeCircleCheck, VeeTrendingUp } from '@/components/icons/VeeIcons';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@clerk/clerk-react';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { formatDistanceToNow } from 'date-fns';

interface EnhancedMessageboardProps {
  launchId: string;
}

interface LaunchMessage {
  id: string;
  launch_id: string;
  title?: string | null;
  content: string;
  type: 'announcement' | 'decision' | 'update' | 'question' | 'blocker' | 'comment' | string;
  visibility: 'team_only' | 'stakeholders' | 'public' | string;
  author_id: string;
  tags: string[] | null;
  status: string;
  include_in_digest: boolean;
  ai_summary?: string | null;
  extracted_actions: any;
  attachments: any;
  reactions: { [key: string]: string[] };
  created_at: string;
  updated_at: string;
  edited_at?: string | null;
  edit_count: number | null;
  launch_post_replies?: LaunchReply[];
  launch_post_tasks?: LaunchTask[];
  replies?: LaunchReply[];
  tasks?: LaunchTask[];
}

interface LaunchReply {
  id: string;
  message_id: string;
  parent_reply_id?: string | null;
  author_id: string;
  content: string;
  created_at: string;
  updated_at: string;
  edited_at?: string | null;
  edit_count: number | null;
  attachments: any;
  replies?: LaunchReply[];
}

interface LaunchTask {
  id: string;
  message_id: string;
  title: string;
  description?: string;
  assignee_id?: string;
  assignee_role?: string;
  status: 'open' | 'in_progress' | 'completed' | 'cancelled';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  due_date?: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

const messageTypes = [
  { value: 'announcement', label: 'Announcement', icon: Megaphone, color: 'bg-[#0D4BA8]', description: 'Important updates for the team' },
  { value: 'decision', label: 'Decision', icon: VeeCircleCheck, color: 'bg-[#52c49d]', description: 'Final decisions made' },
  { value: 'update', label: 'Update', icon: VeeActivity, color: 'bg-[#594CE8]', description: 'Progress updates' },
  { value: 'question', label: 'Question', icon: HelpCircle, color: 'bg-[#594CE8]', description: 'Questions needing answers' },
  { value: 'blocker', label: 'Blocker', icon: AlertTriangle, color: 'bg-[#c9201d]', description: 'Issues blocking progress' },
  { value: 'comment', label: 'Comment', icon: MessageSquare, color: 'bg-[#676597]', description: 'General discussion' }
];

const visibilityOptions = [
  { value: 'team_only', label: 'Team Only', icon: Users, description: 'Visible to team members only' },
  { value: 'stakeholders', label: 'Stakeholders', icon: Eye, description: 'Visible to stakeholders' },
  { value: 'public', label: 'Public', icon: Users, description: 'Visible to entire organization' }
];

const reactionEmojis = ['👍', '👎', '❤️', '🚀', '👀', '🎉', '🤔', '💡'];

export const EnhancedMessageboard: React.FC<EnhancedMessageboardProps> = ({ launchId }) => {
  const { userId } = useAuth();
  const [messages, setMessages] = useState<LaunchMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [newMessage, setNewMessage] = useState({
    title: '',
    content: '',
    type: 'comment' as LaunchMessage['type'],
    visibility: 'team_only' as LaunchMessage['visibility'],
    tags: [] as string[],
    include_in_digest: false
  });
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [tagInput, setTagInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [visibilityFilter, setVisibilityFilter] = useState<string>('');
  const [selectedMessage, setSelectedMessage] = useState<LaunchMessage | null>(null);
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState('');
  const [expandedMessages, setExpandedMessages] = useState<Set<string>>(new Set());
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchMessages();
  }, [launchId]);

  const fetchMessages = async () => {
    if (!userId) return;
    
    try {
      setLoading(true);
      await ensureRLSContext(userId);

      // Fetch messages with replies and tasks
      const { data: messagesData, error: messagesError } = await supabase
        .from('launch_messages')
        .select(`
          *,
          launch_post_replies:launch_post_replies(*),
          launch_post_tasks:launch_post_tasks(*)
        `)
        .eq('launch_id', launchId)
        .order('created_at', { ascending: false });

      if (messagesError) throw messagesError;

      // Transform the data to match our interface
      const transformedMessages: LaunchMessage[] = (messagesData || []).map((msg: any) => ({
        ...msg,
        type: msg.type || 'comment', // Default to comment if type is missing
        tags: msg.tags || [],
        reactions: msg.reactions || {},
        replies: msg.launch_post_replies || [],
        tasks: msg.launch_post_tasks || []
      }));

      setMessages(transformedMessages);
    } catch (error) {
      console.error('Error fetching messages:', error);
      toast.error('Failed to load messages');
    } finally {
      setLoading(false);
    }
  };

  const postMessage = async () => {
    if (!userId || !newMessage.content.trim()) return;

    try {
      await ensureRLSContext(userId);

      const messageData = {
        launch_id: launchId,
        title: newMessage.title.trim() || null,
        content: newMessage.content.trim(),
        type: newMessage.type,
        visibility: newMessage.visibility,
        author_id: userId,
        tags: newMessage.tags,
        include_in_digest: newMessage.include_in_digest,
        reactions: {}
      };

      const { data, error } = await supabase
        .from('launch_messages')
        .insert([messageData])
        .select()
        .single();

      if (error) throw error;

      // Transform the returned data to match our interface
      const insertedMessage: LaunchMessage = {
        ...data,
        type: (data as any).type || 'comment',
        tags: (data as any).tags || [],
        reactions: typeof (data as any).reactions === 'object' ? (data as any).reactions : {},
        replies: [],
        tasks: []
      };

      // Add to messages list
      setMessages(prev => [insertedMessage, ...prev]);
      
      // Reset form
      setNewMessage({
        title: '',
        content: '',
        type: 'comment',
        visibility: 'team_only',
        tags: [],
        include_in_digest: false
      });
      setTagInput('');
      setIsComposerOpen(false);
      
      toast.success('Message posted successfully');
      
      // TODO: Send notifications for mentions
      // TODO: Generate AI summary if needed
      
    } catch (error) {
      console.error('Error posting message:', error);
      toast.error('Failed to post message');
    }
  };

  const addReaction = async (messageId: string, emoji: string) => {
    if (!userId) return;

    try {
      await ensureRLSContext(userId);
      
      const message = messages.find(m => m.id === messageId);
      if (!message) return;

      const reactions = { ...message.reactions };
      if (!reactions[emoji]) reactions[emoji] = [];
      
      const userIndex = reactions[emoji].indexOf(userId);
      if (userIndex > -1) {
        reactions[emoji].splice(userIndex, 1);
        if (reactions[emoji].length === 0) delete reactions[emoji];
      } else {
        reactions[emoji].push(userId);
      }

      const { error } = await supabase
        .from('launch_messages')
        .update({ reactions })
        .eq('id', messageId);

      if (error) throw error;

      setMessages(prev => prev.map(m => 
        m.id === messageId ? { ...m, reactions } : m
      ));
    } catch (error) {
      console.error('Error adding reaction:', error);
      toast.error('Failed to add reaction');
    }
  };

  const postReply = async (messageId: string) => {
    if (!userId || !replyContent.trim()) return;

    try {
      await ensureRLSContext(userId);

      const replyData = {
        message_id: messageId,
        author_id: userId,
        content: replyContent.trim(),
        attachments: []
      };

      const { data, error } = await supabase
        .from('launch_post_replies')
        .insert([replyData])
        .select()
        .single();

      if (error) throw error;

      // Update messages with new reply
      setMessages(prev => prev.map(m => 
        m.id === messageId 
          ? { ...m, replies: [...(m.replies || []), data] }
          : m
      ));
      
      setReplyContent('');
      setReplyingTo(null);
      toast.success('Reply posted successfully');
      
    } catch (error) {
      console.error('Error posting reply:', error);
      toast.error('Failed to post reply');
    }
  };

  const createTaskFromMessage = async (message: LaunchMessage) => {
    // TODO: Open task creation dialog
    toast.info('Task creation feature coming soon');
  };

  const addTag = () => {
    if (tagInput.trim() && !newMessage.tags.includes(tagInput.trim())) {
      setNewMessage(prev => ({
        ...prev,
        tags: [...prev.tags, tagInput.trim()]
      }));
      setTagInput('');
    }
  };

  const removeTag = (tagToRemove: string) => {
    setNewMessage(prev => ({
      ...prev,
      tags: prev.tags.filter(tag => tag !== tagToRemove)
    }));
  };

  const getMessageTypeInfo = (type: string) => {
    return messageTypes.find(t => t.value === type) || messageTypes[0];
  };

  const getVisibilityInfo = (visibility: string) => {
    return visibilityOptions.find(v => v.value === visibility) || visibilityOptions[0];
  };

  const filteredMessages = messages.filter(message => {
    if (!message) return false;
    
    const messageTitle = message.title || '';
    const messageContent = message.content || '';
    const messageTags = Array.isArray(message.tags) ? message.tags : [];
    
    const matchesSearch = !searchQuery || 
      messageTitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
      messageContent.toLowerCase().includes(searchQuery.toLowerCase()) ||
      messageTags.some(tag => tag && tag.toLowerCase().includes(searchQuery.toLowerCase()));
    
    const matchesType = !typeFilter || message.type === typeFilter;
    const matchesVisibility = !visibilityFilter || message.visibility === visibilityFilter;
    
    return matchesSearch && matchesType && matchesVisibility;
  });

  const toggleMessageExpansion = (messageId: string) => {
    setExpandedMessages(prev => {
      const newSet = new Set(prev);
      if (newSet.has(messageId)) {
        newSet.delete(messageId);
      } else {
        newSet.add(messageId);
      }
      return newSet;
    });
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold">Messageboard</h3>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[1, 2, 3].map(i => (
              <div key={i} className="animate-pulse">
                <div className="h-4 bg-muted rounded w-3/4 mb-2"></div>
                <div className="h-16 bg-muted rounded"></div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="mb-4">
          <h3 className="text-lg font-semibold">Messageboard</h3>
          <p className="text-sm text-muted-foreground">
            Structured communication hub for your launch
          </p>
        </div>
        <Button onClick={() => setIsComposerOpen(true)} className="w-full mb-4">
          <Plus className="h-4 w-4 mr-2" />
          New Post
        </Button>
        
        {/* Search and Filters */}
        <div className="flex gap-3 items-center flex-wrap">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="h-4 w-4 absolute left-3 top-3 text-muted-foreground" />
            <Input
              placeholder="Search messages..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          
          <Select value={typeFilter} onValueChange={(v) => setTypeFilter(v === 'all' ? '' : v)}>
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="All Types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              {messageTypes.map(type => (
                <SelectItem key={type.value} value={type.value}>
                  <div className="flex items-center gap-2">
                    <type.icon className="h-4 w-4" />
                    {type.label}
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          
          <Select value={visibilityFilter} onValueChange={(v) => setVisibilityFilter(v === 'all' ? '' : v)}>
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="All Visibility" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Visibility</SelectItem>
              {visibilityOptions.map(visibility => (
                <SelectItem key={visibility.value} value={visibility.value}>
                  <div className="flex items-center gap-2">
                    <visibility.icon className="h-4 w-4" />
                    {visibility.label}
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </CardHeader>
      
      <CardContent>
        {/* Message Composer Dialog */}
        <Dialog open={isComposerOpen} onOpenChange={setIsComposerOpen}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Create New Post</DialogTitle>
            </DialogHeader>
            
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="message-type">Type</Label>
                  <Select 
                    value={newMessage.type} 
                    onValueChange={(value: LaunchMessage['type']) => 
                      setNewMessage(prev => ({ ...prev, type: value }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {messageTypes.map(type => (
                        <SelectItem key={type.value} value={type.value}>
                          <div className="flex items-center gap-2">
                            <div className={`w-2 h-2 rounded-full ${type.color}`} />
                            <type.icon className="h-4 w-4" />
                            <div>
                              <div className="font-medium">{type.label}</div>
                              <div className="text-xs text-muted-foreground">{type.description}</div>
                            </div>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                <div>
                  <Label htmlFor="message-visibility">Visibility</Label>
                  <Select 
                    value={newMessage.visibility} 
                    onValueChange={(value: LaunchMessage['visibility']) => 
                      setNewMessage(prev => ({ ...prev, visibility: value }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {visibilityOptions.map(visibility => (
                        <SelectItem key={visibility.value} value={visibility.value}>
                          <div className="flex items-center gap-2">
                            <visibility.icon className="h-4 w-4" />
                            <div>
                              <div className="font-medium">{visibility.label}</div>
                              <div className="text-xs text-muted-foreground">{visibility.description}</div>
                            </div>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              
              <div>
                <Label htmlFor="message-title">Title (Optional)</Label>
                <Input
                  id="message-title"
                  placeholder="Enter a title for your post..."
                  value={newMessage.title}
                  onChange={(e) => setNewMessage(prev => ({ ...prev, title: e.target.value }))}
                />
              </div>
              
              <div>
                <Label htmlFor="message-content">Content</Label>
                <Textarea
                  id="message-content"
                  placeholder="Write your message..."
                  value={newMessage.content}
                  onChange={(e) => setNewMessage(prev => ({ ...prev, content: e.target.value }))}
                  rows={6}
                />
              </div>
              
              <div>
                <Label>Tags</Label>
                <div className="flex gap-2 mb-2 flex-wrap">
                  {newMessage.tags.map(tag => (
                    <Badge key={tag} variant="secondary" className="gap-1">
                      <Hash className="h-3 w-3" />
                      {tag}
                      <button
                        onClick={() => removeTag(tag)}
                        className="ml-1 hover:text-destructive"
                      >
                        ×
                      </button>
                    </Badge>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Input
                    placeholder="Add tags..."
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addTag())}
                  />
                  <Button variant="outline" onClick={addTag}>
                    <Tag className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Switch
                    id="include-digest"
                    checked={newMessage.include_in_digest}
                    onCheckedChange={(checked) => 
                      setNewMessage(prev => ({ ...prev, include_in_digest: checked }))
                    }
                  />
                  <Label htmlFor="include-digest">Include in Daily Digest</Label>
                </div>
                
                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => setIsComposerOpen(false)}>
                    Cancel
                  </Button>
                  <Button onClick={postMessage} disabled={!newMessage.content.trim()}>
                    <Send className="h-4 w-4 mr-2" />
                    Post
                  </Button>
                </div>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Messages Feed */}
        <div className="space-y-4">
          {filteredMessages.length === 0 ? (
            <div className="text-center py-8">
              <MessageSquare className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">No messages yet</h3>
              <p className="text-muted-foreground">
                Start the conversation by posting the first message.
              </p>
            </div>
          ) : (
            filteredMessages.map(message => {
              const typeInfo = getMessageTypeInfo(message.type);
              const visibilityInfo = getVisibilityInfo(message.visibility);
              const isExpanded = expandedMessages.has(message.id);
              
              return (
                <Card key={message.id} className="relative">
                  <CardContent className="p-4">
                    <div className="flex gap-3">
                       <Avatar className="w-8 h-8">
                         <AvatarFallback>
                           {message.author_id ? message.author_id.slice(0, 2).toUpperCase() : 'UK'}
                         </AvatarFallback>
                       </Avatar>
                      
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <div className={`w-2 h-2 rounded-full ${typeInfo.color}`} />
                          <typeInfo.icon className="h-4 w-4" />
                          <span className="font-medium">{typeInfo.label}</span>
                          
                          <visibilityInfo.icon className="h-3 w-3 text-muted-foreground" />
                          <span className="text-xs text-muted-foreground">
                            {visibilityInfo.label}
                          </span>
                          
                           <span className="text-xs text-muted-foreground">
                             {message.created_at ? formatDistanceToNow(new Date(message.created_at), { addSuffix: true }) : 'Unknown time'}
                           </span>
                          
                          {message.include_in_digest && (
                            <Badge variant="secondary" className="text-xs">
                              <Star className="h-3 w-3 mr-1" />
                              Digest
                            </Badge>
                          )}
                        </div>
                        
                        {message.title && (
                          <h4 className="font-medium mb-2">{message.title}</h4>
                        )}
                        
                        <div className="prose prose-sm max-w-none">
                          {message.content}
                        </div>
                        
                        {message.tags.length > 0 && (
                          <div className="flex gap-1 mt-2 flex-wrap">
                            {message.tags.map(tag => (
                              <Badge key={tag} variant="outline" className="text-xs">
                                <Hash className="h-3 w-3 mr-1" />
                                {tag}
                              </Badge>
                            ))}
                          </div>
                        )}
                        
                        {/* Reactions */}
                        <div className="flex items-center gap-2 mt-3">
                          <div className="flex gap-1">
                            {reactionEmojis.map(emoji => (
                              <Button
                                key={emoji}
                                variant="ghost"
                                size="sm"
                                className="h-6 px-2 text-xs"
                                onClick={() => addReaction(message.id, emoji)}
                              >
                                {emoji}
                                {message.reactions[emoji]?.length > 0 && (
                                  <span className="ml-1">
                                    {message.reactions[emoji].length}
                                  </span>
                                )}
                              </Button>
                            ))}
                          </div>
                          
                          <Separator orientation="vertical" className="h-4" />
                          
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setReplyingTo(message.id)}
                          >
                            <Reply className="h-4 w-4 mr-1" />
                            Reply
                          </Button>
                          
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => createTaskFromMessage(message)}
                          >
                            <Target className="h-4 w-4 mr-1" />
                            Create Task
                          </Button>
                          
                          {message.replies && message.replies.length > 0 && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => toggleMessageExpansion(message.id)}
                            >
                              {isExpanded ? (
                                <ChevronDown className="h-4 w-4 mr-1" />
                              ) : (
                                <ChevronRight className="h-4 w-4 mr-1" />
                              )}
                              {message.replies.length} {message.replies.length === 1 ? 'reply' : 'replies'}
                            </Button>
                          )}
                        </div>
                        
                        {/* Reply Form */}
                        {replyingTo === message.id && (
                          <div className="mt-3 p-3 bg-muted rounded-ds-8">
                            <Textarea
                              placeholder="Write a reply..."
                              value={replyContent}
                              onChange={(e) => setReplyContent(e.target.value)}
                              rows={3}
                            />
                            <div className="flex gap-2 mt-2">
                              <Button
                                size="sm"
                                onClick={() => postReply(message.id)}
                                disabled={!replyContent.trim()}
                              >
                                <Send className="h-4 w-4 mr-1" />
                                Reply
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setReplyingTo(null);
                                  setReplyContent('');
                                }}
                              >
                                Cancel
                              </Button>
                            </div>
                          </div>
                        )}
                        
                        {/* Replies */}
                        {isExpanded && message.replies && message.replies.length > 0 && (
                          <div className="mt-3 space-y-3 border-l-2 border-muted pl-4">
                            {message.replies.map(reply => (
                              <div key={reply.id} className="flex gap-2">
                                <Avatar className="w-6 h-6">
                                  <AvatarFallback className="text-xs">
                                    {reply.author_id.slice(0, 2).toUpperCase()}
                                  </AvatarFallback>
                                </Avatar>
                                <div className="flex-1">
                                  <div className="text-xs text-muted-foreground mb-1">
                                    {formatDistanceToNow(new Date(reply.created_at), { addSuffix: true })}
                                  </div>
                                  <div className="text-sm">{reply.content}</div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                        
                        {/* Tasks */}
                        {message.tasks && message.tasks.length > 0 && (
                          <div className="mt-3 space-y-2">
                            <h5 className="text-sm font-medium text-muted-foreground">
                              Tasks ({message.tasks.length})
                            </h5>
                            {message.tasks.map(task => (
                              <div key={task.id} className="flex items-center gap-2 p-2 bg-muted rounded">
                                <div className={`w-2 h-2 rounded-full ${
                                  task.status === 'completed' ? 'bg-[#52c49d]' :
                                  task.status === 'in_progress' ? 'bg-[#594CE8]' :
                                  task.status === 'cancelled' ? 'bg-[#676597]' : 'bg-[#0D4BA8]'
                                }`} />
                                <span className="text-sm flex-1">{task.title}</span>
                                <Badge variant="outline" className="text-xs">
                                  {task.priority}
                                </Badge>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      </CardContent>
    </Card>
  );
};