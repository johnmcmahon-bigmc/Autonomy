import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RichTextArea } from '@/components/ui/rich-text-area';
import { Badge } from '@/components/ui/badge';
import { X, Plus, Upload } from "@/components/icons/ds";
import { sanitizeText, validatePersonaData, rateLimit } from '@/lib/security';
import { useToast } from '@/hooks/use-toast';
import { FieldAssistButton } from '@/components/gtm-hq/FieldAssistButton';
import { Loader2 } from 'lucide-react';

function SparkleIcon() { return null; }
function SparkleLoader() { return <Loader2 className="h-3.5 w-3.5 animate-spin" />; }

interface Persona {
  id: string;
  name: string;
  role_title: string;
  description?: string;
  industry?: string;
  company_size?: string;
  experience_years?: number;
  goals?: string[];
  pain_points?: string[];
  responsibilities?: string[];
  preferred_channels?: string[];
  image_url?: string;
  buyer_type?: string;
}

interface PersonaFormProps {
  persona?: Persona | null;
  onSave: (persona: Omit<Persona, 'id'>) => void;
  onCancel: () => void;
}

export function PersonaForm({ persona, onSave, onCancel }: PersonaFormProps) {
  const { toast } = useToast();
  const [formData, setFormData] = useState({
    name: '',
    role_title: '',
    description: '',
    industry: '',
    company_size: '',
    experience_years: '', // Changed to string to prevent leading zeros
    goals: [] as string[],
    pain_points: [] as string[],
    responsibilities: [] as string[],
    preferred_channels: [] as string[],
    image_url: '',
    buyer_type: '',
  });

  const [newGoal, setNewGoal] = useState('');
  const [newPainPoint, setNewPainPoint] = useState('');
  const [newResponsibility, setNewResponsibility] = useState('');
  const [newChannel, setNewChannel] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);

  useEffect(() => {
    if (persona) {
      setFormData({
        name: persona.name || '',
        role_title: persona.role_title || '',
        description: persona.description || '',
        industry: persona.industry || '',
        company_size: persona.company_size || '',
        experience_years: persona.experience_years ? persona.experience_years.toString() : '', // Convert to string
        goals: persona.goals || [],
        pain_points: persona.pain_points || [],
        responsibilities: persona.responsibilities || [],
        preferred_channels: persona.preferred_channels || [],
        image_url: persona.image_url || '',
        buyer_type: persona.buyer_type || '',
      });
    }
  }, [persona]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Rate limiting
    if (!rateLimit.isAllowed('persona-form', 3, 60000)) {
      toast({
        title: "Too many attempts",
        description: "Please wait a moment before submitting again.",
        variant: "destructive"
      });
      return;
    }
    
    // Sanitize and validate data
    const sanitizedData = {
      ...formData,
      name: sanitizeText(formData.name),
      role_title: sanitizeText(formData.role_title),
      description: sanitizeText(formData.description),
      industry: sanitizeText(formData.industry),
      company_size: sanitizeText(formData.company_size),
      buyer_type: sanitizeText(formData.buyer_type),
      // Parse experience_years as integer, handle empty string
      experience_years: formData.experience_years ? parseInt(formData.experience_years) || 0 : 0,
      goals: formData.goals.map(goal => sanitizeText(goal)),
      pain_points: formData.pain_points.map(point => sanitizeText(point)),
      responsibilities: formData.responsibilities.map(resp => sanitizeText(resp)),
      preferred_channels: formData.preferred_channels.map(channel => sanitizeText(channel)),
      image_url: sanitizeText(formData.image_url)
    };
    
    // Validate the sanitized data
    const { valid, errors } = validatePersonaData(sanitizedData);
    
    if (!valid) {
      toast({
        title: "Validation Error",
        description: errors.join(', '),
        variant: "destructive"
      });
      return;
    }
    
    onSave(sanitizedData);
  };

  const handleInputChange = (field: string, value: string | number) => {
    // Basic sanitization on input (full sanitization happens on submit)
    const sanitizedValue = typeof value === 'string' ? value.substring(0, 500) : value;
    setFormData(prev => ({ ...prev, [field]: sanitizedValue }));
  };

  const handleImageUpload = async (file: File) => {
    setUploadingImage(true);
    try {
      const { uploadPersonaImage } = await import('@/services/personaImageService');
      const imageUrl = await uploadPersonaImage(file, formData.name || 'persona');
      
      if (imageUrl) {
        setFormData(prev => ({ ...prev, image_url: imageUrl }));
        toast({
          title: "Success",
          description: "Image uploaded successfully",
        });
      } else {
        throw new Error('Failed to upload image');
      }
    } catch (error) {
      console.error('Image upload error:', error);
      toast({
        title: "Upload failed",
        description: "Failed to upload image. Please try again.",
        variant: "destructive"
      });
    } finally {
      setUploadingImage(false);
    }
  };

  const addArrayItem = (field: keyof typeof formData, value: string, setter: (value: string) => void) => {
    const trimmedValue = value.trim();
    if (trimmedValue) {
      // Limit array length for security
      const currentArray = formData[field] as string[];
      if (currentArray.length >= 20) {
        toast({
          title: "Limit reached",
          description: "You can only add up to 20 items.",
          variant: "destructive"
        });
        return;
      }
      
      // Sanitize the value
      const sanitizedValue = sanitizeText(trimmedValue);
      if (sanitizedValue.length > 200) {
        toast({
          title: "Item too long",
          description: "Each item must be less than 200 characters.",
          variant: "destructive"
        });
        return;
      }
      
      setFormData(prev => ({
        ...prev,
        [field]: [...(prev[field] as string[]), sanitizedValue]
      }));
      setter('');
    }
  };

  const appendArrayItems = (field: keyof typeof formData, items: string[]) => {
    setFormData((prev) => {
      const current = (prev[field] as string[]) ?? [];
      const merged = [...current];
      for (const raw of items) {
        const sanitized = sanitizeText(raw.trim()).slice(0, 200);
        if (sanitized && !merged.includes(sanitized) && merged.length < 20) {
          merged.push(sanitized);
        }
      }
      return { ...prev, [field]: merged };
    });
  };

  const applyAllPersonaSuggestions = (sets: {
    goals?: string[];
    pain_points?: string[];
    responsibilities?: string[];
    preferred_channels?: string[];
  }) => {
    if (sets.goals) appendArrayItems('goals', sets.goals);
    if (sets.pain_points) appendArrayItems('pain_points', sets.pain_points);
    if (sets.responsibilities) appendArrayItems('responsibilities', sets.responsibilities);
    if (sets.preferred_channels) appendArrayItems('preferred_channels', sets.preferred_channels);
  };

  const removeArrayItem = (field: keyof typeof formData, index: number) => {
    setFormData(prev => ({
      ...prev,
      [field]: (prev[field] as string[]).filter((_, i) => i !== index)
    }));
  };

  const companySizeOptions = [
    'Startup (1-50)',
    'Small (51-200)',
    'Medium (201-1000)',
    'Large (1001-5000)',
    'Enterprise (5000+)'
  ];

  const buyerTypeOptions = [
    'Economic Buyer',
    'User Buyer', 
    'Technical Buyer',
    'Coach',
    'Influencer'
  ];

  const channelOptions = [
    'Email',
    'LinkedIn',
    'Phone',
    'In-person meetings',
    'Webinars',
    'Industry events',
    'Social media',
    'Content marketing'
  ];

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* AI primary CTA */}
      <PersonaAIPrimaryCTA onApply={applyAllPersonaSuggestions} />

      {/* Basic Information */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="name">Name *</Label>
          <Input
            id="name"
            value={formData.name}
            onChange={(e) => handleInputChange('name', e.target.value)}
            placeholder="e.g., Sarah Johnson"
            required
          />
        </div>
        <div>
          <Label htmlFor="role_title">Job Title *</Label>
          <Input
            id="role_title"
            value={formData.role_title}
            onChange={(e) => handleInputChange('role_title', e.target.value)}
            placeholder="e.g., VP of Marketing"
            required
          />
        </div>
      </div>

      <div>
        <Label htmlFor="description">Description</Label>
        <RichTextArea
          value={formData.description}
          onChange={(html) => handleInputChange('description', html)}
          placeholder="Brief description of this persona..."
          minHeight="100px"
        />
      </div>

      {/* Professional Details */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="industry">Industry</Label>
          <Input
            id="industry"
            value={formData.industry}
            onChange={(e) => handleInputChange('industry', e.target.value)}
            placeholder="e.g., SaaS, Healthcare, Finance"
          />
        </div>
        <div>
          <Label htmlFor="experience_years">Years of Experience</Label>
          <Input
            id="experience_years"
            type="number"
            inputMode="numeric"
            value={formData.experience_years}
            onChange={(e) => {
              // Strip leading zeros and prevent negative values
              const value = e.target.value.replace(/^0+/, '') || '';
              handleInputChange('experience_years', value);
            }}
            placeholder="5"
            min="0"
            step="1"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="company_size">Company Size</Label>
          <select
            id="company_size"
            value={formData.company_size}
            onChange={(e) => handleInputChange('company_size', e.target.value)}
            className="w-full p-2 border border-input rounded-md bg-background"
          >
            <option value="">Select company size</option>
            {companySizeOptions.map(size => (
              <option key={size} value={size}>{size}</option>
            ))}
          </select>
        </div>
        <div>
          <Label htmlFor="buyer_type">Buyer Type</Label>
          <select
            id="buyer_type"
            value={formData.buyer_type}
            onChange={(e) => handleInputChange('buyer_type', e.target.value)}
            className="w-full p-2 border border-input rounded-md bg-background"
          >
            <option value="">Select buyer type</option>
            {buyerTypeOptions.map(type => (
              <option key={type} value={type}>{type}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Image Upload Section — URL on left, drag-and-drop on right */}
      <div>
        <Label>Persona Image</Label>
        <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr_auto] items-center gap-3 mt-2 rounded-ds-12 border border-border/40 bg-background/40 p-3">
          <div className="space-y-1">
            <Label htmlFor="image_url" className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Image URL <span className="font-normal normal-case text-muted-foreground/70">(optional)</span>
            </Label>
            <Input
              id="image_url"
              value={formData.image_url}
              onChange={(e) => handleInputChange('image_url', e.target.value)}
              placeholder="https://example.com/image.jpg"
              className="h-9"
            />
          </div>
          <div className="hidden md:flex items-center justify-center">
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground/70 font-semibold">OR</span>
          </div>
          <DragDropImageUpload
            onFile={handleImageUpload}
            uploading={uploadingImage}
          />
          <div className="flex items-center justify-center">
            {formData.image_url ? (
              <img
                src={formData.image_url}
                alt="Preview"
                className="w-16 h-16 rounded-full object-cover border border-border/40"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            ) : (
              <div className="w-16 h-16 rounded-full bg-corp-violet-light/60 border border-border/40 flex items-center justify-center" />
            )}
          </div>
        </div>
      </div>

      {/* Goals */}
      <div>
        <div className="flex items-center justify-between">
          <Label>Goals</Label>
          <FieldAssistButton
            request={{ artefact: 'persona', field: 'goals' }}
            onApply={(items) => appendArrayItems('goals', items)}
          />
        </div>
        <div className="flex gap-2 mt-2">
          <Input
            value={newGoal}
            onChange={(e) => setNewGoal(e.target.value)}
            placeholder="Add a goal..."
            onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addArrayItem('goals', newGoal, setNewGoal))}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => addArrayItem('goals', newGoal, setNewGoal)}
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        <div className="flex flex-wrap gap-2 mt-2">
          {formData.goals.map((goal, index) => (
            <Badge key={index} variant="secondary" className="flex items-center gap-1">
              {goal}
              <X
                className="h-3 w-3 cursor-pointer"
                onClick={() => removeArrayItem('goals', index)}
              />
            </Badge>
          ))}
        </div>
      </div>

      {/* Pain Points */}
      <div>
        <div className="flex items-center justify-between">
          <Label>Pain Points</Label>
          <FieldAssistButton
            request={{ artefact: 'persona', field: 'pain_points' }}
            onApply={(items) => appendArrayItems('pain_points', items)}
          />
        </div>
        <div className="flex gap-2 mt-2">
          <Input
            value={newPainPoint}
            onChange={(e) => setNewPainPoint(e.target.value)}
            placeholder="Add a pain point..."
            onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addArrayItem('pain_points', newPainPoint, setNewPainPoint))}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => addArrayItem('pain_points', newPainPoint, setNewPainPoint)}
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        <div className="flex flex-wrap gap-2 mt-2">
          {formData.pain_points.map((pain, index) => (
            <Badge key={index} variant="destructive" className="flex items-center gap-1">
              {pain}
              <X
                className="h-3 w-3 cursor-pointer"
                onClick={() => removeArrayItem('pain_points', index)}
              />
            </Badge>
          ))}
        </div>
      </div>

      {/* Responsibilities */}
      <div>
        <div className="flex items-center justify-between">
          <Label>Key Responsibilities</Label>
          <FieldAssistButton
            request={{ artefact: 'persona', field: 'responsibilities' }}
            onApply={(items) => appendArrayItems('responsibilities', items)}
          />
        </div>
        <div className="flex gap-2 mt-2">
          <Input
            value={newResponsibility}
            onChange={(e) => setNewResponsibility(e.target.value)}
            placeholder="Add a responsibility..."
            onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addArrayItem('responsibilities', newResponsibility, setNewResponsibility))}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => addArrayItem('responsibilities', newResponsibility, setNewResponsibility)}
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        <div className="flex flex-wrap gap-2 mt-2">
          {formData.responsibilities.map((resp, index) => (
            <Badge key={index} variant="outline" className="flex items-center gap-1">
              {resp}
              <X
                className="h-3 w-3 cursor-pointer"
                onClick={() => removeArrayItem('responsibilities', index)}
              />
            </Badge>
          ))}
        </div>
      </div>

      {/* Preferred Channels */}
      <div>
        <div className="flex items-center justify-between">
          <Label>Preferred Communication Channels</Label>
          <FieldAssistButton
            request={{ artefact: 'persona', field: 'preferred_channels' }}
            onApply={(items) => appendArrayItems('preferred_channels', items)}
          />
        </div>
        <div className="flex gap-2 mt-2">
          <select
            value={newChannel}
            onChange={(e) => setNewChannel(e.target.value)}
            className="flex-1 p-2 border border-input rounded-md bg-background"
          >
            <option value="">Select a channel</option>
            {channelOptions.filter(option => !formData.preferred_channels.includes(option)).map(channel => (
              <option key={channel} value={channel}>{channel}</option>
            ))}
          </select>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => addArrayItem('preferred_channels', newChannel, setNewChannel)}
            disabled={!newChannel}
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        <div className="flex flex-wrap gap-2 mt-2">
          {formData.preferred_channels.map((channel, index) => (
            <Badge key={index} variant="secondary" className="flex items-center gap-1">
              {channel}
              <X
                className="h-3 w-3 cursor-pointer"
                onClick={() => removeArrayItem('preferred_channels', index)}
              />
            </Badge>
          ))}
        </div>
      </div>

      {/* Form Actions */}
      <div className="flex justify-end gap-2 pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit">
          {persona ? 'Update Persona' : 'Create Persona'}
        </Button>
      </div>
    </form>
  );
}

function PersonaAIPrimaryCTA({
  onApply,
}: {
  onApply: (sets: {
    goals?: string[];
    pain_points?: string[];
    responsibilities?: string[];
    preferred_channels?: string[];
  }) => void;
}) {
  const [busy, setBusy] = useState(false);
  const handleClick = async () => {
    setBusy(true);
    try {
      const { generateFieldSuggestions } = await import('@/lib/aiAssist');
      const [goals, pain_points, responsibilities, preferred_channels] = await Promise.all([
        generateFieldSuggestions({ artefact: 'persona', field: 'goals' }),
        generateFieldSuggestions({ artefact: 'persona', field: 'pain_points' }),
        generateFieldSuggestions({ artefact: 'persona', field: 'responsibilities' }),
        generateFieldSuggestions({ artefact: 'persona', field: 'preferred_channels' }),
      ]);
      onApply({ goals, pain_points, responsibilities, preferred_channels });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex items-center justify-between gap-3 rounded-ds-12 border border-border/40 bg-corp-violet-light/40 p-3">
      <div className="min-w-0">
        <p className="text-sm font-semibold">Use AI to suggest details based on ICP</p>
        <p className="text-[11px] text-muted-foreground">
          Vee fills goals, pains, responsibilities and channels from your ICP.
        </p>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={handleClick}
        disabled={busy}
        className="gap-2 shrink-0"
      >
        {busy ? <SparkleLoader /> : <SparkleIcon />}
        Generate from ICP
      </Button>
    </div>
  );
}

function DragDropImageUpload({ onFile, uploading }: { onFile: (file: File) => void; uploading: boolean }) {
  const [dragActive, setDragActive] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    onFile(files[0]);
  };

  return (
    <div className="space-y-1">
      <Label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        Upload an image
      </Label>
      <div
        onDragEnter={(e) => { e.preventDefault(); setDragActive(true); }}
        onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
        onDragLeave={(e) => { e.preventDefault(); setDragActive(false); }}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          handleFiles(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        className={`relative cursor-pointer rounded-ds-12 border-2 border-dashed p-3 text-center transition-colors ${
          dragActive ? 'border-corp-accent bg-corp-violet-light/40' : 'border-border/60 bg-background/30 hover:bg-background/60'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
          disabled={uploading}
        />
        <Upload className="h-4 w-4 text-corp-accent mx-auto" />
        <p className="text-[11px] mt-1">
          <span className="text-corp-accent font-semibold">Drag and drop</span> or
          <span className="text-corp-accent font-semibold"> Choose file</span>
        </p>
        <p className="text-[9px] text-muted-foreground mt-0.5">PNG, JPG or WEBP (max. 5MB)</p>
        {uploading && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/60 rounded-ds-12">
            <Loader2 className="h-4 w-4 animate-spin text-corp-accent" />
          </div>
        )}
      </div>
    </div>
  );
}
