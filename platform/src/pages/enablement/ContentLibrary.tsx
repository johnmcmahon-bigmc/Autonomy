import { useState } from "react";
import { Search, Filter, Upload, Eye, Download, FileText, Image, Video, FolderOpen, Calendar, Users, ExternalLink } from "@/components/icons/ds";
import { File, Tags, Presentation } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import EmptyState from "@/components/ui/empty-state";
import SEO from "@/components/SEO";
import { usePageHeader } from "@/components/ui/page-header";
import { useEnablementAssets } from "@/hooks/useEnablementAssets";
import FileUpload from "@/components/enablement/FileUpload";

export default function ContentLibrary() {
  usePageHeader("Content Library", "Centralized asset management with intelligent tagging and performance tracking.");

  const [searchTerm, setSearchTerm] = useState("");
  const { data: assets = [], isLoading } = useEnablementAssets();
  
  const getFileIcon = (fileType: string) => {
    switch (fileType) {
      case 'document':
        return <FileText className="h-5 w-5 text-[#0D4BA8]" />;
      case 'video':
        return <Video className="h-5 w-5 text-[#594CE8]" />;
      case 'image':
        return <Image className="h-5 w-5 text-[#52c49d]" />;
      case 'link':
        return <File className="h-5 w-5 text-[#594CE8]" />;
      case 'presentation':
        return <Presentation className="h-5 w-5 text-[#594CE8]" />;
      default:
        return <FileText className="h-5 w-5 text-[#676597]" />;
    }
  };

  const filteredAssets = assets.filter(asset =>
    asset.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (asset.tags || []).some(tag => tag.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  if (isLoading) {
    return <div>Loading...</div>;
  }

  return (
    <div className="space-y-6">
      <SEO 
        title="Content Library" 
        description="Centralized asset management with intelligent tagging and performance tracking." 
      />

      {/* Header Actions */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div className="flex-1 max-w-md">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
            <Input
              placeholder="Search assets by title, tags, or content..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm">
            <Filter className="h-4 w-4 mr-2" />
            Filter
          </Button>
          <Button>
            <Upload className="h-4 w-4 mr-2" />
            Upload Asset
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Assets
            </CardTitle>
            <FolderOpen className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{assets.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Views
            </CardTitle>
            <Eye className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {assets.reduce((sum, asset) => sum + (asset.view_count || 0), 0)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Downloads
            </CardTitle>
            <Download className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {assets.reduce((sum, asset) => sum + (asset.download_count || 0), 0)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Avg. Engagement
            </CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">84%</div>
          </CardContent>
        </Card>
      </div>

      {/* Assets Grid */}
      {filteredAssets.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredAssets.map((asset) => (
            <Card key={asset.id} className="group hover:shadow-card transition-shadow">
              {/* Gamma thumbnail preview */}
              {asset.file_type === 'presentation' && asset.thumbnail_url && (
                <div className="relative overflow-hidden rounded-t-lg h-36 bg-muted">
                  <img
                    src={asset.thumbnail_url}
                    alt={asset.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute top-2 right-2">
                    <Badge className="bg-[#594CE8] text-corp-violet-white text-[10px] px-1.5 py-0.5 flex items-center gap-1">
                      <img src="/lovable-uploads/gamma-icon.png" alt="Gamma" className="h-3 w-3" />
                      Gamma
                    </Badge>
                  </div>
                </div>
              )}
              <CardHeader className={asset.file_type === 'presentation' && asset.thumbnail_url ? 'pt-3' : undefined}>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    {getFileIcon(asset.file_type)}
                    <div className="flex-1 min-w-0">
                      <CardTitle className="text-lg truncate">{asset.title}</CardTitle>
                      <CardDescription className="text-sm">
                        {asset.description}
                      </CardDescription>
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {/* Tags */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Tags className="h-3 w-3" />
                      Content Tags
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {(asset.tags || []).map((tag) => (
                        <Badge key={tag} variant="secondary" className="text-xs">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  {/* Persona Tags */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Users className="h-3 w-3" />
                      Personas
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {(asset.persona_tags || []).map((tag) => (
                        <Badge key={tag} variant="outline" className="text-xs">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  {/* Performance Metrics */}
                  <div className="flex justify-between text-sm text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <Eye className="h-3 w-3" />
                      {asset.view_count || 0} views
                    </div>
                    <div className="flex items-center gap-1">
                      <Download className="h-3 w-3" />
                      {asset.download_count || 0} downloads
                    </div>
                  </div>

                  {/* Metadata */}
                  <div className="flex justify-between items-center text-xs text-muted-foreground border-t pt-3">
                    <div className="flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {new Date(asset.created_at).toLocaleDateString()}
                    </div>
                    <div>{asset.file_size ? `${(asset.file_size / 1024 / 1024).toFixed(1)}MB` : 'N/A'}</div>
                  </div>

                  {/* Actions */}
                  <div className="flex gap-2 pt-2">
                    {asset.file_type === 'presentation' && asset.gamma_url ? (
                      <Button
                        size="sm"
                        className="flex-1 bg-[#594CE8] hover:bg-[#594CE8] text-corp-violet-white"
                        onClick={() => window.open(asset.gamma_url!, '_blank', 'noopener,noreferrer')}
                      >
                        <ExternalLink className="h-3 w-3 mr-1" />
                        View Presentation
                      </Button>
                    ) : (
                      <>
                        <Button variant="outline" size="sm" className="flex-1">
                          <Eye className="h-3 w-3 mr-1" />
                          View
                        </Button>
                        <Button variant="outline" size="sm" className="flex-1">
                          <Download className="h-3 w-3 mr-1" />
                          Download
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={FolderOpen}
          title="No Assets Found"
          description={searchTerm ? "No assets match your search criteria." : "Start building your enablement library by uploading your first asset."}
        >
          <Button>
            <Upload className="h-4 w-4 mr-2" />
            Upload First Asset
          </Button>
        </EmptyState>
      )}
    </div>
  );
}