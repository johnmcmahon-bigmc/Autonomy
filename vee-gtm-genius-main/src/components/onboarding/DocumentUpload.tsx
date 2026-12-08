import { useState } from 'react';
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useOnboarding } from '@/hooks/useOnboarding';
import { Upload, X, FileText } from "@/components/icons/ds";

export function DocumentUpload() {
  const [dragActive, setDragActive] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();
  const { updateProgress, refreshProgress, goToStep } = useOnboarding();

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
      const newFiles = Array.from(e.dataTransfer.files);
      setFiles(prev => [...prev, ...newFiles]);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const newFiles = Array.from(e.target.files);
      setFiles(prev => [...prev, ...newFiles]);
    }
  };

  const removeFile = (index: number) => {
    setFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handleGoBack = () => {
    // Use the onboarding hook to go back to step 1
    goToStep(1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Simulate file upload process
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Update onboarding progress
      await updateProgress({ document_upload: true });
      await refreshProgress();

      toast({
        title: "Documents uploaded!",
        description: "Your files have been processed successfully.",
      });

      // Navigate to next step
      goToStep(3);

    } catch (error: any) {
      console.error('Error uploading documents:', error);
      toast({
        title: "Upload failed",
        description: "Failed to upload documents. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F8F8FF] to-[#F5F3FF] flex">
      {/* Left side with illustration */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-[#F5F3FF] to-[#E1DBFF] items-center justify-center p-12">
        <div className="max-w-md">
          <div className="mb-8">
            <div className="w-48 h-48 mx-auto mb-8 relative">
              {/* Magic Import illustration */}
              <div className="absolute inset-0">
                {/* Cloud with sparkles */}
                <div className="w-32 h-20 bg-gradient-to-r from-[#594CE8] to-[#594CE8] rounded-full mx-auto mb-4 relative">
                  <div className="absolute -top-2 left-4 w-3 h-3 bg-[#594CE8] transform rotate-45"></div>
                  <div className="absolute top-6 -right-2 w-2 h-2 bg-[#594CE8] rounded-full"></div>
                  <div className="absolute bottom-2 left-8 text-[#594CE8] text-xs">+</div>
                  <div className="absolute bottom-4 right-6 text-[#594CE8] text-xs">+</div>
                </div>
                {/* Progress bar */}
                <div className="w-40 h-3 bg-gradient-to-r from-[#594CE8] to-[#0D4BA8] rounded-full mx-auto"></div>
              </div>
            </div>
          </div>
          <div className="space-y-4">
            <div className="flex items-center space-x-2 text-sm text-[#676597]">
              <span className="text-[#0D4BA8] font-semibold">MAGIC FLOW - STEP 2</span>
            </div>
            <h2 className="text-3xl font-bold text-[#0c0c1d]">Magic Import</h2>
            <p className="text-[#676597]">Upload product / service documents to provide context.</p>
            <div className="flex space-x-2 mt-6">
              <div className="w-4 h-2 bg-[#0D4BA8] rounded-full"></div>
              <div className="w-16 h-2 bg-[#0D4BA8] rounded-full"></div>
              <div className="w-4 h-2 bg-[#C7C7DF] rounded-full"></div>
              <div className="w-4 h-2 bg-[#C7C7DF] rounded-full"></div>
            </div>
          </div>
        </div>
      </div>

      {/* Right side with upload */}
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-2xl">
          <div className="mb-8">
            <h1 className="text-2xl font-bold text-[#0c0c1d] mb-4">
              Get value from the moment you log in. Upload some docs that relate to your core product or service. Think user guides, flyers, sales enablement, technical docs.
            </h1>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Upload area */}
            <div
              className={`border-2 border-dashed rounded-ds-8 p-12 text-center transition-colors relative ${
                dragActive 
                  ? 'border-[#0D4BA8] bg-[#ECF5FF]' 
                  : 'border-[#0D4BA8] bg-[#ECF5FF]/50'
              }`}
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
            >
              <input
                type="file"
                multiple
                accept=".pdf,.docx,.pptx,.png"
                onChange={handleFileSelect}
                className="hidden"
                id="file-upload"
              />
              <label 
                htmlFor="file-upload"
                className="cursor-pointer block"
              >
                <Upload className="h-12 w-12 text-[#0D4BA8] mx-auto mb-4" />
                <p className="text-[#0D4BA8] font-medium mb-2">
                  Drag & Drop or Click The Cloud to choose files
                </p>
                <p className="text-sm text-muted-foreground mb-4">
                  Supported formats: PDF, DOCX, PPTX, PNG
                </p>
                <p className="text-xs text-muted-foreground">Max File Size: 25MB</p>
              </label>
            </div>

            {/* File list */}
            {files.length > 0 && (
              <div className="space-y-3">
                {files.map((file, index) => (
                  <div key={index} className="flex items-center justify-between p-4 bg-white rounded-ds-8 border">
                    <div className="flex items-center space-x-3">
                      <div className="w-8 h-8 bg-[#F5F3FF] rounded flex items-center justify-center">
                        <FileText className="h-4 w-4 text-[#c9201d]" />
                      </div>
                      <div>
                        <p className="font-medium text-[#0c0c1d]">{file.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {(file.size / (1024 * 1024)).toFixed(1)}MB
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      {loading && <div className="text-sm text-muted-foreground">97%</div>}
                      {loading && <div className="w-16 h-2 bg-[#E1DBFF] rounded-full overflow-hidden">
                        <div className="w-15/16 h-full bg-[#0D4BA8] rounded-full"></div>
                      </div>}
                      <button
                        type="button"
                        onClick={() => removeFile(index)}
                        className="p-1 hover:bg-[#F5F3FF] rounded"
                      >
                        <X className="h-4 w-4 text-muted-foreground" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-between pt-8">
              <Button type="button" variant="outline" className="px-8" onClick={handleGoBack}>
                ← Previous Step
              </Button>
              <Button 
                type="submit" 
                disabled={loading}
                className="bg-[#0D4BA8] hover:bg-[#0D4BA8] px-8"
              >
                {loading ? "Processing..." : "Next Step →"}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}