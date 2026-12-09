
import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { RichTextArea } from '@/components/ui/rich-text-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Plus, FileText, Video, Image, Download, Upload, Filter, Search, Wand2, X } from "@/components/icons/ds";
import { CalendarIcon } from "lucide-react";
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@clerk/clerk-react';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';

interface AssetsProps {
  launchId: string;
}

interface LaunchAsset {
  id: string;
  name: string;
  asset_type: string;
  file_url?: string;
  file_size?: number;
  description?: string;
  target_personas: string[];
  target_icps: string[];
  associated_channels: string[];
  associated_stage?: string;
  approval_status: string;
  owner_id?: string;
  due_date?: string;
  created_at: string;
}

const assetTypes = [
  { value: 'deck', label: 'Presentation Deck', icon: FileText },
  { value: 'document', label: 'Document', icon: FileText },
  { value: 'video', label: 'Video', icon: Video },
  { value: 'image', label: 'Image', icon: Image },
  { value: 'template', label: 'Template', icon: FileText },
  { value: 'checklist', label: 'Checklist', icon: FileText },
  { value: 'script', label: 'Script', icon: FileText },
  { value: 'email', label: 'Email Template', icon: FileText },
  { value: 'social_post', label: 'Social Post', icon: FileText },
  { value: 'press_release', label: 'Press Release', icon: FileText }
];

const approvalStatuses = [
  { value: 'draft', label: 'Draft' },
  { value: 'review', label: 'In Review' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' }
];

export function Assets({ launchId }: AssetsProps) {
  const { user } = useUser();
  const { toast } = useToast();
  const [assets, setAssets] = useState<LaunchAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [filterType, setFilterType] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');

  const [formData, setFormData] = useState({
    name: '',
    asset_type: 'document',
    description: '',
    approval_status: 'draft',
    due_date: undefined as Date | undefined
  });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchAssets();
  }, [launchId, user]);

  const fetchAssets = async () => {
    if (!user) return;
    
    try {
      setLoading(true);
      await ensureRLSContext(user.id);

      const { data, error } = await supabase
        .from('launch_assets')
        .select('*')
        .eq('launch_id', launchId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setAssets(data || []);
    } catch (error) {
      console.error('Error fetching assets:', error);
      toast({
        title: "Error",
        description: "Failed to load assets",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!user || !formData.name) return;

    try {
      setUploading(true);
      console.log('Starting asset creation with user:', user.id, 'launch:', launchId);
      await ensureRLSContext(user.id);

      let fileUrl = null;
      let fileSize = null;

      // Upload file if selected
      if (selectedFile) {
        const fileExt = selectedFile.name.split('.').pop();
        const fileName = `${user.id}/${launchId}/${Date.now()}.${fileExt}`;
        
        const { data: uploadData, error: uploadError } = await supabase.storage
          .from('documents')
          .upload(fileName, selectedFile);

        if (uploadError) throw uploadError;

        // Store the storage path for later signed URL generation
        fileUrl = fileName;
        fileSize = selectedFile.size;
      }

      const { error } = await supabase
        .from('launch_assets')
        .insert({
          launch_id: launchId,
          name: formData.name,
          asset_type: formData.asset_type,
          description: formData.description,
          approval_status: formData.approval_status,
          due_date: formData.due_date?.toISOString().split('T')[0] || null,
          file_url: fileUrl,
          file_size: fileSize,
          target_personas: [],
          target_icps: [],
          associated_channels: [],
          owner_id: user.id
        });

      if (error) throw error;

      toast({
        title: "Asset Created",
        description: "Successfully created launch asset",
      });

      setShowCreateForm(false);
      resetForm();
      fetchAssets();
    } catch (error) {
      console.error('Error creating asset:', error);
      toast({
        title: "Error",
        description: "Failed to create asset",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      asset_type: 'document',
      description: '',
      approval_status: 'draft',
      due_date: undefined
    });
    setSelectedFile(null);
  };

  const getAcceptedFileTypes = (assetType: string) => {
    switch (assetType) {
      case 'image':
        return '.jpg,.jpeg,.png,.gif,.webp';
      case 'video':
        return '.mp4,.mov,.avi,.mkv';
      case 'deck':
        return '.ppt,.pptx,.pdf';
      case 'document':
        return '.pdf,.doc,.docx,.txt';
      default:
        return '.pdf,.doc,.docx,.ppt,.pptx,.jpg,.jpeg,.png,.gif,.mp4,.mov,.txt';
    }
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setSelectedFile(file);
    }
  };

  const handleDownload = async (asset: LaunchAsset) => {
    if (!asset.file_url) return;

    try {
      // Check if it's a storage path (no http/https) or external URL
      if (asset.file_url.startsWith('http')) {
        // External URL - open in new tab
        window.open(asset.file_url, '_blank');
      } else {
        // Storage path - create signed URL and download
        const { data, error } = await supabase.storage
          .from('documents')
          .createSignedUrl(asset.file_url, 3600); // 1 hour expiry

        if (error) throw error;

        const response = await fetch(data.signedUrl);
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = asset.name;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      }
    } catch (error) {
      console.error('Download failed:', error);
      toast({
        title: "Download Failed",
        description: "Unable to download the file",
        variant: "destructive",
      });
    }
  };

  const generateAssets = async () => {
    toast({
      title: "AI Generation",
      description: "AI-powered asset generation coming soon!",
    });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'draft':
        return 'bg-[#F5F3FF] text-[#323052]';
      case 'review':
        return 'bg-[#F5F3FF] text-[#594CE8]';
      case 'approved':
        return 'bg-[#52c49d] text-[#F8F8FF]';
      case 'rejected':
        return 'bg-[#F5F3FF] text-[#c9201d]';
      default:
        return 'bg-[#F5F3FF] text-[#323052]';
    }
  };

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return 'Unknown size';
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return Math.round(bytes / Math.pow(1024, i) * 100) / 100 + ' ' + sizes[i];
  };

  const filteredAssets = assets.filter(asset => {
    const matchesSearch = asset.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         asset.description?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType = filterType === 'all' || asset.asset_type === filterType;
    const matchesStatus = filterStatus === 'all' || asset.approval_status === filterStatus;
    
    return matchesSearch && matchesType && matchesStatus;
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
      <div className="space-y-4">
        <div className="w-full">
          <h2 className="text-2xl font-bold">Launch Assets</h2>
          <p className="text-muted-foreground">Manage all launch collateral and content</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <Button onClick={generateAssets} variant="outline" className="flex items-center gap-2 w-full sm:w-auto">
            <Wand2 className="h-4 w-4" />
            Generate Assets
          </Button>
          <Button onClick={() => setShowCreateForm(true)} className="flex items-center gap-2 w-full sm:w-auto">
            <Plus className="h-4 w-4" />
            Add Asset
          </Button>
        </div>
      </div>

      {/* Filters and Search */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search assets..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className="w-full md:w-[180px]">
                <SelectValue placeholder="Asset Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                {assetTypes.map((type) => (
                  <SelectItem key={type.value} value={type.value}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-full md:w-[180px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                {approvalStatuses.map((status) => (
                  <SelectItem key={status.value} value={status.value}>
                    {status.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Create Form */}
      {showCreateForm && (
        <Card>
          <CardHeader>
            <CardTitle>Add New Asset</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Asset Name</label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g., Product Launch Deck"
                />
              </div>
              <div>
                <label className="text-sm font-medium">Asset Type</label>
                <Select value={formData.asset_type} onValueChange={(value) => setFormData(prev => ({ ...prev, asset_type: value }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {assetTypes.map((type) => (
                      <SelectItem key={type.value} value={type.value}>
                        {type.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <label className="text-sm font-medium">Description</label>
              <RichTextArea
                value={formData.description}
                onChange={(html) => setFormData(prev => ({ ...prev, description: html }))}
                placeholder="Describe the asset and its purpose..."
                minHeight="120px"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Due Date</label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "w-full justify-start text-left font-normal",
                        !formData.due_date && "text-muted-foreground"
                      )}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {formData.due_date ? format(formData.due_date, "PPP") : "Pick a date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={formData.due_date}
                      onSelect={(date) => setFormData(prev => ({ ...prev, due_date: date }))}
                      initialFocus
                      className="p-3 pointer-events-auto"
                    />
                  </PopoverContent>
                </Popover>
              </div>
              <div>
                <label className="text-sm font-medium">Status</label>
                <Select value={formData.approval_status} onValueChange={(value) => setFormData(prev => ({ ...prev, approval_status: value }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {approvalStatuses.map((status) => (
                      <SelectItem key={status.value} value={status.value}>
                        {status.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* File Upload Section */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Upload File (Optional)</label>
              <div className="border-2 border-dashed border-muted-foreground/25 rounded-ds-8 p-4">
                {selectedFile ? (
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4" />
                      <span className="text-sm">{selectedFile.name}</span>
                      <span className="text-xs text-muted-foreground">
                        ({(selectedFile.size / 1024 / 1024).toFixed(2)} MB)
                      </span>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedFile(null)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ) : (
                  <div className="text-center">
                    <Upload className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                    <p className="text-sm text-muted-foreground mb-2">
                      Drop a file here or click to browse
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      Browse Files
                    </Button>
                  </div>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  onChange={handleFileSelect}
                  accept={getAcceptedFileTypes(formData.asset_type)}
                  className="hidden"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => {
                setShowCreateForm(false);
                resetForm();
              }}>
                Cancel
              </Button>
              <Button onClick={handleSubmit} disabled={!formData.name || uploading}>
                {uploading ? 'Creating...' : 'Add Asset'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Assets Grid */}
      <div className="space-y-4">
        {filteredAssets.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <div className="space-y-4">
                <FileText className="h-12 w-12 mx-auto text-muted-foreground" />
                <div>
                  <h3 className="text-lg font-medium">
                    {assets.length === 0 ? 'No assets yet' : 'No assets match your filters'}
                  </h3>
                  <p className="text-muted-foreground">
                    {assets.length === 0 
                      ? 'Add your first launch asset to get started'
                      : 'Try adjusting your search or filters'
                    }
                  </p>
                </div>
                {assets.length === 0 && (
                  <Button onClick={() => setShowCreateForm(true)}>
                    <Plus className="h-4 w-4 mr-2" />
                    Add Asset
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredAssets.map((asset) => {
              const assetType = assetTypes.find(t => t.value === asset.asset_type);
              const IconComponent = assetType?.icon || FileText;
              
              return (
                <Card key={asset.id} className="hover:shadow-card transition-shadow">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2">
                        <div className="p-2 rounded-ds-8 bg-primary/10">
                          <IconComponent className="h-4 w-4 text-primary" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <CardTitle className="text-sm truncate">{asset.name}</CardTitle>
                          <p className="text-xs text-muted-foreground">
                            {assetType?.label}
                          </p>
                        </div>
                      </div>
                      <Badge className={`${getStatusColor(asset.approval_status)} text-xs`}>
                        {asset.approval_status}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <div className="space-y-3">
                      {asset.description && (
                        <p className="text-sm text-muted-foreground line-clamp-2">
                          {asset.description}
                        </p>
                      )}
                      
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>{formatFileSize(asset.file_size)}</span>
                        {asset.due_date && (
                          <span>Due: {new Date(asset.due_date).toLocaleDateString()}</span>
                        )}
                      </div>

                      <div className="flex gap-2">
                        <Button 
                          variant="outline" 
                          size="sm" 
                          className="flex-1" 
                          disabled={!asset.file_url}
                          onClick={() => handleDownload(asset)}
                        >
                          <Download className="h-3 w-3 mr-1" />
                          Download
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

    </div>
  );
}
