import { useState, useEffect, useCallback } from 'react'
import { supabase } from '@/integrations/supabase/client'
import { useUser } from '@clerk/clerk-react'
import { useToast } from '@/hooks/use-toast'
import { ensureRLSContext } from '@/lib/supabaseRLS'

export interface ReleaseNotesDocument {
  id: string
  launch_id: string
  status: 'draft' | 'in_review' | 'approved' | 'published'
  current_version: number
  generated_from_hash?: string
  created_by?: string
  updated_by?: string
  created_at: string
  updated_at: string
}

export interface ReleaseNotesVersion {
  id: string
  document_id: string
  version?: number
  is_autosave: boolean
  title?: string
  sections: any
  content_html?: string
  content_md?: string
  ai_model?: string
  prompt?: string
  input_hash?: string
  created_by?: string
  created_at: string
  updated_at: string
}

export interface ReleaseNotesAudit {
  id: string
  document_id: string
  version?: number
  action: string
  actor_user_id?: string
  metadata: any
  created_at: string
}

export function useReleaseNotes(launchId: string) {
  const [document, setDocument] = useState<ReleaseNotesDocument | null>(null)
  const [currentVersion, setCurrentVersion] = useState<ReleaseNotesVersion | null>(null)
  const [versions, setVersions] = useState<ReleaseNotesVersion[]>([])
  const [audits, setAudits] = useState<ReleaseNotesAudit[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const { user } = useUser()
  const { toast } = useToast()

  // Fetch document and related data
  const fetchReleaseNotes = useCallback(async () => {
    if (!user || !launchId) return

    try {
      setIsLoading(true)
      await ensureRLSContext(user.id)

      // Get document
      const { data: doc } = await supabase
        .from('release_notes_documents')
        .select('*')
        .eq('launch_id', launchId)
        .maybeSingle()

      setDocument(doc as ReleaseNotesDocument)

      if (doc) {
        // Get versions
        const { data: versionsData } = await supabase
          .from('release_notes_versions')
          .select('*')
          .eq('document_id', doc.id)
          .order('created_at', { ascending: false })

        setVersions(versionsData || [])

        // Get current version (latest non-autosave or autosave if no versions)
        const current = versionsData?.find(v => !v.is_autosave) || versionsData?.[0]
        setCurrentVersion(current || null)

        // Get audit trail
        const { data: auditsData } = await supabase
          .from('release_notes_audits')
          .select('*')
          .eq('document_id', doc.id)
          .order('created_at', { ascending: false })

        setAudits(auditsData || [])
      }
    } catch (error) {
      console.error('Error fetching release notes:', error)
      toast({
        title: "Error",
        description: "Failed to load release notes",
        variant: "destructive"
      })
    } finally {
      setIsLoading(false)
    }
  }, [user, launchId, toast])

  // Generate new release notes
  const generateReleaseNotes = useCallback(async (tone = 'professional', target_audience = 'customers') => {
    console.log('Generate called with:', { launchId, user: !!user, tone, target_audience })
    
    if (!launchId) {
      console.log('Missing launch ID')
      toast({ title: "Missing launch context", description: "No launch selected.", variant: "destructive" })
      return
    }

    console.log('Proceeding with generation...')

    try {
      setIsGenerating(true)
      
      // Only set RLS context if user is present
      if (user) {
        await ensureRLSContext(user.id)
      }

      const response = await supabase.functions.invoke('release-notes', {
        body: {
          action: 'generate',
          launch_id: launchId,
          tone,
          target_audience,
          user_id: user?.id,
        }
      })

      console.log('Release notes response:', { data: response.data, error: response.error })

      // Check for function-level errors first
      if (response.error) {
        console.error('Supabase function error:', response.error)
        throw new Error(response.error.message || 'Failed to call release notes function')
      }

      // Check for application-level errors in the response
      if (response.data?.error) {
        console.error('Release notes generation error:', response.data.error)
        throw new Error(response.data.error)
      }

      if (!response.data?.document && !response.data?.cached) {
        console.error('Unexpected response format:', response.data)
        throw new Error('Failed to generate release notes - unexpected response format')
      }

      const { document: newDoc, version: newVersion, cached } = response.data

      setDocument(newDoc)
      setCurrentVersion(newVersion)
      
      if (!cached) {
        await fetchReleaseNotes() // Refresh to get updated versions and audits
        toast({
          title: "Success",
          description: "Release notes generated successfully"
        })
      } else {
        toast({
          title: "Loaded from cache",
          description: "Using previously generated content"
        })
      }
    } catch (error) {
      console.error('Error generating release notes:', error)
      toast({
        title: "Error",
        description: "An unexpected error occurred. Please try again.",
        variant: "destructive"
      })
    } finally {
      setIsGenerating(false)
    }
  }, [user, launchId, toast, fetchReleaseNotes])

  // Create a manual release notes draft
  const createManualReleaseNotes = useCallback(async (title?: string) => {
    if (!user || !launchId) {
      toast({ title: "Missing context", description: "Please sign in and select a launch.", variant: "destructive" })
      return
    }
    try {
      setIsSaving(true)
      await ensureRLSContext(user.id)

      const { data: newDoc, error: docErr } = await supabase
        .from('release_notes_documents')
        .insert({
          launch_id: launchId,
          status: 'draft',
          created_by: user.id
        })
        .select()
        .single()
      if (docErr) throw docErr

      const { data: newVersion, error: verErr } = await supabase
        .from('release_notes_versions')
        .insert({
          document_id: newDoc.id,
          is_autosave: false,
          title: title || 'Release Notes',
          sections: {},
          content_html: '',
          content_md: '',
          created_by: user.id
        })
        .select()
        .single()
      if (verErr) throw verErr

      setDocument(newDoc as ReleaseNotesDocument)
      setCurrentVersion(newVersion as ReleaseNotesVersion)
      setVersions([newVersion as ReleaseNotesVersion])

      await supabase.from('release_notes_audits').insert({
        document_id: newDoc.id,
        version: newVersion.version,
        action: 'created',
        actor_user_id: user.id,
        metadata: { method: 'manual' }
      })

      toast({ title: "Draft created", description: "You can now edit your release notes." })
    } catch (error) {
      console.error('Error creating manual release notes:', error)
      toast({ title: "Error", description: "Failed to create draft", variant: "destructive" })
    } finally {
      setIsSaving(false)
    }
  }, [user, launchId, toast])

  // Save current content (autosave or version)
  const saveContent = useCallback(async (content_html: string, title?: string, createVersion = false) => {
    if (!user || !document) return

    try {
      setIsSaving(true)
      await ensureRLSContext(user.id)

      if (createVersion) {
        // Save as new version
        const { data: newVersion } = await supabase
          .from('release_notes_versions')
          .insert({
            document_id: document.id,
            title: title || currentVersion?.title,
            sections: currentVersion?.sections || {},
            content_html,
            content_md: '', // Will be generated server-side if needed
            created_by: user.id
          })
          .select()
          .single()

        setCurrentVersion(newVersion)
        await fetchReleaseNotes() // Refresh versions list
        
        toast({
          title: "Success",
          description: "Version saved successfully"
        })
      } else {
        // Autosave
        const { data: existing } = await supabase
          .from('release_notes_versions')
          .select('id')
          .eq('document_id', document.id)
          .eq('is_autosave', true)
          .maybeSingle()

        if (existing) {
          // Update existing autosave
          await supabase
            .from('release_notes_versions')
            .update({
              title: title || currentVersion?.title,
              content_html,
              updated_at: new Date().toISOString()
            })
            .eq('id', existing.id)
        } else {
          // Create new autosave
          await supabase
            .from('release_notes_versions')
            .insert({
              document_id: document.id,
              is_autosave: true,
              title: title || currentVersion?.title,
              sections: currentVersion?.sections || {},
              content_html,
              created_by: user.id
            })
        }
      }
    } catch (error) {
      console.error('Error saving content:', error)
      if (createVersion) {
        toast({
          title: "Error",
          description: "Failed to save version",
          variant: "destructive"
        })
      }
    } finally {
      setIsSaving(false)
    }
  }, [user, document, currentVersion, toast, fetchReleaseNotes])

  // Update document status
  const updateStatus = useCallback(async (status: ReleaseNotesDocument['status']) => {
    if (!user || !document) return

    try {
      await ensureRLSContext(user.id)

      await supabase
        .from('release_notes_documents')
        .update({ status, updated_by: user.id })
        .eq('id', document.id)

      setDocument(prev => prev ? { ...prev, status } : null)

      // Log status change
      await supabase
        .from('release_notes_audits')
        .insert({
          document_id: document.id,
          version: currentVersion?.version,
          action: status,
          actor_user_id: user.id,
          metadata: { previous_status: document.status }
        })

      toast({
        title: "Success",
        description: `Status updated to ${status}`
      })
    } catch (error) {
      console.error('Error updating status:', error)
      toast({
        title: "Error",
        description: "Failed to update status",
        variant: "destructive"
      })
    }
  }, [user, document, currentVersion, toast])

  const deleteReleaseNotes = useCallback(async () => {
    if (!document || !user) {
      console.log('No document to delete or user not found')
      return
    }

    try {
      await ensureRLSContext(user.id)

      // Delete all versions first
      const { error: versionsError } = await supabase
        .from('release_notes_versions')
        .delete()
        .eq('document_id', document.id)

      if (versionsError) throw versionsError

      // Delete the document
      const { error: documentError } = await supabase
        .from('release_notes_documents')
        .delete()
        .eq('id', document.id)

      if (documentError) throw documentError

      // Reset state
      setDocument(null)
      setCurrentVersion(null)
      setVersions([])
      setAudits([])

      toast({
        title: "Success",
        description: "Release notes deleted successfully",
      })
    } catch (error) {
      console.error('Error deleting release notes:', error)
      toast({
        title: "Error",
        description: "Failed to delete release notes",
        variant: "destructive"
      })
    }
  }, [document, user, toast])

  // Preview in different formats
  const previewContent = useCallback(async (format: 'linkedin' | 'twitter' | 'markdown' | 'pdf' | 'gamma' | 'ppt') => {
    if (!currentVersion?.content_html) return null

    if (!user) {
      toast({ title: "Sign in required", description: "Please sign in to preview.", variant: "destructive" })
      return null
    }

    try {
      const response = await supabase.functions.invoke('release-notes', {
        body: {
          action: 'preview',
          content_html: currentVersion.content_html,
          format,
          user_id: user.id,
        }
      })

      if (response.error) {
        console.error('Error generating preview:', response.error)
        throw new Error(response.error.message || 'Failed to generate preview')
      }

      if (response.data?.error) {
        console.error('Preview generation error:', response.data.error)
        throw new Error(response.data.error)
      }

      return response.data?.content || response.data
    } catch (error) {
      console.error('Error generating preview:', error)
      toast({
        title: "Error",
        description: "Failed to generate preview",
        variant: "destructive"
      })
      return null
    }
  }, [currentVersion, toast, user])

  // Export content
  const exportContent = useCallback(async (format: 'markdown' | 'pdf') => {
    if (!user || !currentVersion) return

    try {
      await ensureRLSContext(user.id)

      const response = await supabase.functions.invoke('release-notes', {
        body: {
          action: 'export',
          document_id: document?.id,
          version_id: currentVersion.id,
          format,
          user_id: user.id,
        }
      })

      if (response.error) throw response.error

      const { content, filename } = response.data
      
      // Create download
      const blob = new Blob([content], { type: 'text/plain' })
      const url = URL.createObjectURL(blob)
      const link = window.document.createElement('a')
      link.href = url
      link.download = filename
      window.document.body.appendChild(link)
      link.click()
      window.document.body.removeChild(link)
      URL.revokeObjectURL(url)

      toast({
        title: "Success",
        description: `Exported as ${format}`
      })
    } catch (error) {
      console.error('Error exporting:', error)
      toast({
        title: "Error",
        description: "Failed to export content",
        variant: "destructive"
      })
    }
  }, [user, document, currentVersion, toast])

  // Load specific version
  const loadVersion = useCallback((version: ReleaseNotesVersion) => {
    setCurrentVersion(version)
  }, [])

  useEffect(() => {
    fetchReleaseNotes()
  }, [fetchReleaseNotes])

  return {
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
    deleteReleaseNotes,
    refresh: fetchReleaseNotes
  }
}