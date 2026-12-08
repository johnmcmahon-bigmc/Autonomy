import { useState } from 'react';
import { Upload, X, AlertCircle } from "@/components/icons/ds";
import { File } from "lucide-react";
import { VeeCircleCheck } from '@/components/icons/VeeIcons';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { isValidFileType, isValidFileSize, sanitizeFilename, rateLimit } from '@/lib/security';
import { useAuth } from '@/contexts/AuthContext';
import { setRLSContext } from '@/lib/supabaseRLS';

interface UploadedFile {
  file: File;
  id: string;
  progress: number;
  status: 'uploading' | 'processing' | 'completed' | 'error';
  error?: string;
}

interface DocumentUploadProps {
  productId: string;
  onUploadComplete?: () => void;
}

export function DocumentUpload({ productId, onUploadComplete }: DocumentUploadProps) {
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const { toast } = useToast();
  const { user } = useAuth();
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFiles(Array.from(e.dataTransfer.files));
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      handleFiles(Array.from(e.target.files));
    }
  };

  const handleFiles = async (newFiles: File[]) => {
    // Rate limiting
    if (!rateLimit.isAllowed('file-upload', 5, 60000)) {
      toast({
        title: "Too many uploads",
        description: "Please wait a moment before uploading more files.",
        variant: "destructive"
      });
      return;
    }

    // Security validation
    const allowedTypes = ['.pdf', '.doc', '.docx', '.txt', '.md', '.csv', '.xlsx', '.ppt', '.pptx'];
    const maxFiles = 10;
    const maxSizeMB = 10;

    if (files.length + newFiles.length > maxFiles) {
      toast({
        title: "Too many files",
        description: `You can only upload up to ${maxFiles} files at once.`,
        variant: "destructive"
      });
      return;
    }

    const validFiles: File[] = [];
    const invalidFiles: string[] = [];

    newFiles.forEach(file => {
      if (!isValidFileType(file, allowedTypes)) {
        invalidFiles.push(`${file.name}: Invalid file type`);
      } else if (!isValidFileSize(file, maxSizeMB)) {
        invalidFiles.push(`${file.name}: File too large (max ${maxSizeMB}MB)`);
      } else if (file.name.length > 255) {
        invalidFiles.push(`${file.name}: Filename too long`);
      } else {
        validFiles.push(file);
      }
    });

    if (invalidFiles.length > 0) {
      toast({
        title: "Invalid files detected",
        description: invalidFiles.slice(0, 3).join(', '),
        variant: "destructive"
      });
    }

    if (validFiles.length === 0) return;

    const uploadedFiles: UploadedFile[] = validFiles.map(file => ({
      file,
      id: Math.random().toString(36).substr(2, 9),
      progress: 0,
      status: 'uploading'
    }));

    setFiles(prev => [...prev, ...uploadedFiles]);

    // Upload each file
    for (const uploadedFile of uploadedFiles) {
      await uploadFile(uploadedFile);
    }
  };

  const uploadFile = async (uploadedFile: UploadedFile) => {
    try {
      const { file } = uploadedFile;
      const fileExt = file.name.split('.').pop()?.toLowerCase();
      const sanitizedName = sanitizeFilename(file.name);

      if (!user?.id) {
        throw new Error('You must be logged in to upload documents.');
      }

      const filePath = `${user.id}/${productId}/${uploadedFile.id}.${fileExt}`;

      // Update progress to show upload starting
      setFiles(prev => prev.map(f => 
        f.id === uploadedFile.id 
          ? { ...f, progress: 10, status: 'uploading' }
          : f
      ));

      // Upload to Supabase Storage
      const { error: uploadError } = await supabase.storage
        .from('documents')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      // Update progress
      setFiles(prev => prev.map(f => 
        f.id === uploadedFile.id 
          ? { ...f, progress: 50, status: 'processing' }
          : f
      ));

      // Extract text content (basic implementation)
      const extractedText = await extractTextFromFile(file);

      // Ensure RLS context and create document record with sanitized data
      await setRLSContext(user.id);

      const { error: dbError } = await supabase
        .from('documents')
        .insert({
          product_id: productId,
          name: sanitizedName,
          file_path: filePath,
          file_type: file.type || 'application/octet-stream',
          file_size: file.size,
          extracted_text: extractedText?.substring(0, 10000), // Limit text length
          category: getFileCategory(sanitizedName, file.type),
          source_type: 'manual',
          processing_status: 'completed',
          metadata: {
            original_name: sanitizedName,
            upload_date: new Date().toISOString(),
            sanitized: true
          }
        });

      if (dbError) throw dbError;

      // Update to completed
      setFiles(prev => prev.map(f => 
        f.id === uploadedFile.id 
          ? { ...f, progress: 100, status: 'completed' }
          : f
      ));

      toast({
        title: "Upload successful",
        description: `${file.name} has been uploaded and processed.`,
      });

      onUploadComplete?.();

    } catch (error) {
      console.error('Upload error:', error);
      setFiles(prev => prev.map(f => 
        f.id === uploadedFile.id 
          ? { ...f, status: 'error', error: error instanceof Error ? error.message : 'Upload failed' }
          : f
      ));

      toast({
        title: "Upload failed",
        description: `Failed to upload ${uploadedFile.file.name}`,
        variant: "destructive",
      });
    }
  };

  const extractTextFromFile = async (file: File): Promise<string> => {
    // Basic text extraction - in a real implementation, you'd use proper document parsers
    if (file.type.startsWith('text/')) {
      return await file.text();
    }
    
    // For other file types, return metadata for now
    return `File: ${file.name}, Size: ${(file.size / 1024).toFixed(2)} KB, Type: ${file.type}`;
  };

  const getFileCategory = (fileName: string, fileType: string): string => {
    const name = fileName.toLowerCase();
    
    if (name.includes('competitor') || name.includes('competition')) return 'competitive';
    if (name.includes('persona') || name.includes('customer')) return 'personas';
    if (name.includes('feature') || name.includes('roadmap')) return 'product';
    if (name.includes('sales') || name.includes('marketing')) return 'sales';
    if (fileType.includes('pdf') || fileType.includes('document')) return 'documentation';
    
    return 'general';
  };

  const removeFile = (id: string) => {
    setFiles(prev => prev.filter(f => f.id !== id));
  };

  const getStatusIcon = (status: UploadedFile['status']) => {
    switch (status) {
      case 'completed':
        return <VeeCircleCheck className="h-4 w-4 text-[#52c49d]" />;
      case 'error':
        return <AlertCircle className="h-4 w-4 text-destructive" />;
      default:
        return <File className="h-4 w-4 text-muted-foreground" />;
    }
  };

  const getStatusBadge = (status: UploadedFile['status']) => {
    switch (status) {
      case 'uploading':
        return <Badge variant="secondary">Uploading...</Badge>;
      case 'processing':
        return <Badge variant="secondary">Processing...</Badge>;
      case 'completed':
        return <Badge variant="default">Completed</Badge>;
      case 'error':
        return <Badge variant="destructive">Error</Badge>;
      default:
        return null;
    }
  };

  return (
    <div className="space-y-4">
      {/* Upload Zone */}
      <Card
        className={`border-2 border-dashed p-8 text-center transition-colors ${
          dragActive 
            ? 'border-primary bg-primary/5' 
            : 'border-muted-foreground/25 hover:border-muted-foreground/50'
        }`}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
      >
        <Upload className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
        <h3 className="text-lg font-semibold mb-2">Upload Documents</h3>
        <p className="text-muted-foreground mb-4">
          Drop files here or click to browse. Supports PDFs, Word docs, text files, and more.
        </p>
          <Button asChild>
            <label htmlFor="file-input" className="cursor-pointer">
              Browse Files
              <input
                id="file-input"
                type="file"
                multiple
                accept=".pdf,.doc,.docx,.txt,.md,.csv,.xlsx,.ppt,.pptx"
                onChange={handleFileInput}
                className="hidden"
                max="10"
              />
            </label>
          </Button>
          <p className="text-xs text-muted-foreground mt-2">
            Max 10MB per file. Up to 10 files at once.
          </p>
      </Card>

      {/* File List */}
      {files.length > 0 && (
        <Card className="p-4">
          <h4 className="font-semibold mb-4">Upload Progress</h4>
          <div className="space-y-3">
            {files.map((file) => (
              <div key={file.id} className="flex items-center gap-3 p-3 bg-muted/50 rounded-ds-8">
                {getStatusIcon(file.status)}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{file.file.name}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-xs text-muted-foreground">
                      {(file.file.size / 1024).toFixed(2)} KB
                    </span>
                    {getStatusBadge(file.status)}
                  </div>
                  {file.status === 'uploading' || file.status === 'processing' ? (
                    <Progress value={file.progress} className="mt-2 h-1" />
                  ) : null}
                  {file.error && (
                    <p className="text-xs text-destructive mt-1">{file.error}</p>
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => removeFile(file.id)}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}