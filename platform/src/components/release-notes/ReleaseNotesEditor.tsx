import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { TipTapEditor } from '@/components/editor/TipTapEditor'
import { RichTextArea } from '@/components/ui/rich-text-area'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Wand2, Save, Download, Eye, Clock, Send, FileText, History, Trash2 } from "@/components/icons/ds";
import { MoreVertical, Share } from "lucide-react";
import { VeeCircleCheck } from '@/components/icons/VeeIcons';
import { useReleaseNotes, ReleaseNotesVersion } from '@/hooks/useReleaseNotes'
import { EditorHint } from './EditorHint'
import { cn } from '@/lib/utils'

interface ReleaseNotesEditorProps {
  launchId: string
  launchName: string
}

export function ReleaseNotesEditor({ launchId, launchName }: ReleaseNotesEditorProps) {
  const {
    document,
    currentVersion,
    versions,
    audits,
    isLoading,
    isGenerating,
    isSaving,
    generateReleaseNotes,
    createManualReleaseNotes,
    saveContent,
    updateStatus,
    previewContent,
    exportContent,
    loadVersion,
    deleteReleaseNotes
  } = useReleaseNotes(launchId)
  const { toast } = useToast()

  const [content, setContent] = useState('')
  const [title, setTitle] = useState('')
  const [showGenerateDialog, setShowGenerateDialog] = useState(false)
  const [showVersionHistory, setShowVersionHistory] = useState(false)
  const [generateOptions, setGenerateOptions] = useState({
    tone: 'professional',
    target_audience: 'customers'
  })
  const [previewFormat, setPreviewFormat] = useState<string>('linkedin')
  const [previewData, setPreviewData] = useState<string | null>(null)
  const [isLoadingPreview, setIsLoadingPreview] = useState(false)

  // Auto-save every 5 seconds
  useEffect(() => {
    if (!content || !document || !currentVersion) return

    const timer = setTimeout(() => {
      saveContent(content, title, false) // autosave
    }, 5000)

    return () => clearTimeout(timer)
  }, [content, title, document, currentVersion, saveContent])

  // Load current version content
  useEffect(() => {
    if (currentVersion) {
      setContent(currentVersion.content_html || '')
      setTitle(currentVersion.title || launchName)
    }
  }, [currentVersion, launchName])

  const handleGenerate = async () => {
    console.log('handleGenerate called')
    toast({ title: 'Generating release notes...', description: 'This can take up to 20 seconds.', duration: 3000 })
    await generateReleaseNotes(generateOptions.tone, generateOptions.target_audience)
    setShowGenerateDialog(false)
  }

  const handleSaveVersion = () => {
    saveContent(content, title, true) // create version
  }

  const handlePreview = async (format: string) => {
    setPreviewFormat(format)
    setIsLoadingPreview(true)
    
    try {
      const preview = await previewContent(format as any)
      setPreviewData(preview)
    } catch (error) {
      console.error('Preview error:', error)
    } finally {
      setIsLoadingPreview(false)
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'draft': return 'bg-secondary text-secondary-foreground'
      case 'in_review': return 'bg-primary/10 text-primary'
      case 'approved': return 'bg-[#52c49d] text-[#F8F8FF]'
      case 'published': return 'bg-[#594CE8] text-[#F8F8FF]'
      default: return 'bg-secondary'
    }
  }

  const canEdit = document?.status === 'draft' || document?.status === 'in_review'
  const canApprove = document?.status === 'in_review'
  const canPublish = document?.status === 'approved'

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <Clock className="w-8 h-8 animate-spin text-muted-foreground mx-auto mb-2" />
          <p className="text-muted-foreground">Loading release notes...</p>
        </div>
      </div>
    )
  }

  if (!document && !isGenerating) {
    return (
      <div className="text-center py-12 select-none">
        <FileText className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
        <h3 className="text-lg font-semibold mb-2">No release notes yet</h3>
        <p className="text-muted-foreground mb-6">
          Generate AI-powered release notes from your synced features and improvements.
        </p>
        <div className="flex items-center justify-center gap-3">
          <Button onClick={() => setShowGenerateDialog(true)} disabled={isGenerating}>
            <Wand2 className="w-4 h-4 mr-2" />
            {isGenerating ? 'Generating...' : 'Generate'}
          </Button>
          <Button variant="outline" onClick={() => createManualReleaseNotes(launchName)} disabled={isSaving}>
            <FileText className="w-4 h-4 mr-2" />
            Add
          </Button>
        </div>

        {/* Generate Dialog (rendered in empty state as well) */}
        <Dialog open={showGenerateDialog} onOpenChange={setShowGenerateDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Generate Release Notes</DialogTitle>
              <DialogDescription>
                Configure how AI should generate your release notes content.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <div>
                <Label htmlFor="tone">Tone</Label>
                <Select
                  value={generateOptions.tone}
                  onValueChange={(value) => setGenerateOptions(prev => ({ ...prev, tone: value }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="professional">Professional</SelectItem>
                    <SelectItem value="casual">Casual & Friendly</SelectItem>
                    <SelectItem value="technical">Technical</SelectItem>
                    <SelectItem value="marketing">Marketing-focused</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="audience">Target Audience</Label>
                <Select
                  value={generateOptions.target_audience}
                  onValueChange={(value) => setGenerateOptions(prev => ({ ...prev, target_audience: value }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="customers">Customers</SelectItem>
                    <SelectItem value="technical_users">Technical Users</SelectItem>
                    <SelectItem value="internal_team">Internal Team</SelectItem>
                    <SelectItem value="partners">Partners</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setShowGenerateDialog(false)}>
                Cancel
              </Button>
              <Button onClick={handleGenerate} disabled={isGenerating}>
                <Wand2 className="w-4 h-4 mr-2" />
                {isGenerating ? 'Generating...' : 'Generate'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-4">
        <div className="w-full">
          <h2 className="text-2xl font-semibold w-full">Release Notes</h2>
          <p className="text-muted-foreground w-full">
            Create and manage release notes for {launchName}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-wrap">
            {document && (
              <Badge className={getStatusColor(document.status)}>
                {document.status.replace('_', ' ')}
              </Badge>
            )}
            {isSaving && (
              <Badge variant="outline" className="animate-pulse">
                <Clock className="w-3 h-3 mr-1" />
                Saving...
              </Badge>
            )}
            {isGenerating && (
              <Badge variant="outline" className="animate-pulse">
                <Wand2 className="w-3 h-3 mr-1" />
                Generating...
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              onClick={() => setShowVersionHistory(true)}
              disabled={!versions.length}
              size="sm"
            >
              <History className="w-4 h-4 mr-2" />
              History ({versions.filter(v => !v.is_autosave).length})
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon">
                  <MoreVertical className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onClick={() => setShowGenerateDialog(true)} disabled={isGenerating}>
                  <Wand2 className="w-4 h-4 mr-2" />
                  Regenerate
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => exportContent('markdown')}>
                  <Download className="w-4 h-4 mr-2" />
                  Export Markdown
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => exportContent('pdf')}>
                  <Download className="w-4 h-4 mr-2" />
                  Export PDF
                </DropdownMenuItem>
                <DropdownMenuItem 
                  onClick={deleteReleaseNotes}
                  className="text-destructive focus:text-destructive"
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  Delete
                </DropdownMenuItem>
                {document?.status === 'approved' && (
                  <DropdownMenuItem onClick={() => updateStatus('published')}>
                    <Send className="w-4 h-4 mr-2" />
                    Mark as Published
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>

            {canEdit && (
              <Button onClick={handleSaveVersion} disabled={!content || isSaving} size="sm">
                <Save className="w-4 h-4 mr-2" />
                Save Version
              </Button>
            )}

            {canApprove && (
              <Button onClick={() => updateStatus('approved')} size="sm">
                <VeeCircleCheck className="w-4 h-4 mr-2" />
                Approve
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Editor */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <Label htmlFor="title">Title</Label>
              <Input
                id="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                disabled={!canEdit}
                placeholder="Release notes title"
                className="text-lg font-medium"
              />
            </div>
            {document?.status && (
              <Select
                value={document.status}
                onValueChange={(value: any) => updateStatus(value)}
              >
                <SelectTrigger className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="in_review">In Review</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="published">Published</SelectItem>
                </SelectContent>
              </Select>
            )}
          </div>
          
          <div className="relative">
            <TipTapEditor
              content={content}
              onChange={setContent}
              placeholder="Start writing your release notes... Type '/' for formatting or Ctrl-/ (Cmd-/) for AI assistance."
              editable={canEdit}
              context={{ launch_id: launchId }}
              className="min-h-[500px] border-0 focus:ring-0 bg-transparent p-0"
            />
            <EditorHint />
          </div>
        </div>

        {/* Preview */}
        <div>
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Eye className="w-4 h-4" />
                  Preview
                </CardTitle>
                <Select
                  value={previewFormat}
                  onValueChange={handlePreview}
                >
                  <SelectTrigger className="w-28">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="linkedin">LinkedIn</SelectItem>
                    <SelectItem value="twitter">X/Twitter</SelectItem>
                    <SelectItem value="markdown">Markdown</SelectItem>
                    <SelectItem value="gamma">Gamma</SelectItem>
                    <SelectItem value="ppt">PowerPoint</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent>
              {isLoadingPreview ? (
                <div className="flex items-center justify-center h-32">
                  <Clock className="w-6 h-6 animate-spin text-muted-foreground" />
                </div>
              ) : previewData ? (
                <div className="text-sm">
                  <pre className="whitespace-pre-wrap text-xs bg-muted p-3 rounded overflow-auto max-h-64">
                    {previewData}
                  </pre>
                </div>
              ) : (
                <p className="text-muted-foreground text-sm">
                  Select a format to preview
                </p>
              )}
            </CardContent>
          </Card>

          {/* Version Info */}
          {currentVersion && (
            <Card className="mt-4">
              <CardHeader>
                <CardTitle className="text-sm">Version Info</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Version:</span>
                  <span>{currentVersion.version || 'Autosave'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Created:</span>
                  <span>{new Date(currentVersion.created_at).toLocaleDateString()}</span>
                </div>
                {currentVersion.ai_model && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">AI Model:</span>
                    <span>{currentVersion.ai_model}</span>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Generate Dialog */}
      <Dialog open={showGenerateDialog} onOpenChange={setShowGenerateDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Generate Release Notes</DialogTitle>
            <DialogDescription>
              Configure how AI should generate your release notes content.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <Label htmlFor="tone">Tone</Label>
              <Select
                value={generateOptions.tone}
                onValueChange={(value) => setGenerateOptions(prev => ({ ...prev, tone: value }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="professional">Professional</SelectItem>
                  <SelectItem value="casual">Casual & Friendly</SelectItem>
                  <SelectItem value="technical">Technical</SelectItem>
                  <SelectItem value="marketing">Marketing-focused</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="audience">Target Audience</Label>
              <Select
                value={generateOptions.target_audience}
                onValueChange={(value) => setGenerateOptions(prev => ({ ...prev, target_audience: value }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="customers">Customers</SelectItem>
                  <SelectItem value="technical_users">Technical Users</SelectItem>
                  <SelectItem value="internal_team">Internal Team</SelectItem>
                  <SelectItem value="partners">Partners</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowGenerateDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleGenerate} disabled={isGenerating}>
              <Wand2 className="w-4 h-4 mr-2" />
              {isGenerating ? 'Generating...' : 'Generate'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Version History Dialog */}
      <Dialog open={showVersionHistory} onOpenChange={setShowVersionHistory}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Version History</DialogTitle>
            <DialogDescription>
              View and restore previous versions of your release notes.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2 max-h-64 overflow-y-auto">
            {versions.filter(v => !v.is_autosave).map((version) => (
              <div
                key={version.id}
                className={cn(
                  "flex items-center justify-between p-3 rounded-ds-8 border cursor-pointer hover:bg-accent",
                  currentVersion?.id === version.id && "bg-accent border-primary"
                )}
                onClick={() => {
                  loadVersion(version)
                  setShowVersionHistory(false)
                }}
              >
                <div>
                  <div className="font-medium">Version {version.version}</div>
                  <div className="text-sm text-muted-foreground">
                    {new Date(version.created_at).toLocaleString()}
                  </div>
                </div>
                {currentVersion?.id === version.id && (
                  <Badge>Current</Badge>
                )}
              </div>
            ))}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowVersionHistory(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}