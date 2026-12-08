import React, { useState, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { RichTextArea } from '@/components/ui/rich-text-area';
import { Badge } from '@/components/ui/badge';
import { Plus, X, GripVertical, Target, Building, User, Lightbulb, Star, Award } from "@/components/icons/ds";
import { CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { PositioningCanvasData } from '@/hooks/usePositioningCanvas';

interface PositioningCanvasEditorProps {
  canvas: PositioningCanvasData | null;
  onSave: (canvas: PositioningCanvasData) => void;
  readOnly?: boolean;
}

interface SortableArgumentProps {
  argument: PositioningCanvasData['arguments'][0];
  onUpdate: (argument: PositioningCanvasData['arguments'][0]) => void;
  onDelete: () => void;
  subProblems: PositioningCanvasData['problem']['sub_problems'];
  index: number;
  readOnly?: boolean;
}

const SortableArgument: React.FC<SortableArgumentProps> = ({
  argument,
  onUpdate,
  onDelete,
  subProblems,
  index,
  readOnly = false
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
  } = useSortable({ id: argument.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const handleFieldChange = (field: string, value: any) => {
    onUpdate({ ...argument, [field]: value });
  };

  const addCapability = () => {
    handleFieldChange('capabilities', [...argument.capabilities, '']);
  };

  const updateCapability = (index: number, value: string) => {
    const updated = [...argument.capabilities];
    updated[index] = value;
    handleFieldChange('capabilities', updated);
  };

  const removeCapability = (index: number) => {
    const updated = argument.capabilities.filter((_, i) => i !== index);
    handleFieldChange('capabilities', updated);
  };

  const addFeature = () => {
    handleFieldChange('features', [...argument.features, '']);
  };

  const updateFeature = (index: number, value: string) => {
    const updated = [...argument.features];
    updated[index] = value;
    handleFieldChange('features', updated);
  };

  const removeFeature = (index: number) => {
    const updated = argument.features.filter((_, i) => i !== index);
    handleFieldChange('features', updated);
  };

  const addBenefit = () => {
    handleFieldChange('benefits', [...argument.benefits, { text: '', proofs: [] }]);
  };

  const updateBenefit = (index: number, text: string) => {
    const updated = [...argument.benefits];
    updated[index] = { ...updated[index], text };
    handleFieldChange('benefits', updated);
  };

  const removeBenefit = (index: number) => {
    const updated = argument.benefits.filter((_, i) => i !== index);
    handleFieldChange('benefits', updated);
  };

  return (
    <div ref={setNodeRef} style={style} className="space-y-4">
      <Card className="border-2 border-dashed border-border/50 hover:border-primary/20 transition-colors">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-2">
            {!readOnly && (
              <div {...attributes} {...listeners} className="cursor-grab active:cursor-grabbing">
                <GripVertical className="h-4 w-4 text-muted-foreground" />
              </div>
            )}
            <CardTitle className="text-sm font-medium">Argument {argument.label || (index + 1)}</CardTitle>
            {!readOnly && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onDelete}
                className="ml-auto p-1 h-6 w-6"
              >
                <X className="h-3 w-3" />
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Label */}
          <div>
            <label className="text-xs font-medium text-muted-foreground">Label</label>
            <Input
              value={argument.label || ''}
              onChange={(e) => handleFieldChange('label', e.target.value)}
              placeholder="e.g., Signals-In"
              className="mt-1"
              readOnly={readOnly}
            />
          </div>

          {/* Sub-problem Reference */}
          <div>
            <label className="text-xs font-medium text-muted-foreground">Sub-Problem Reference</label>
            <select
              value={argument.sub_problem_ref}
              onChange={(e) => handleFieldChange('sub_problem_ref', e.target.value)}
              className="mt-1 w-full px-3 py-2 text-sm border border-input bg-background rounded-md focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent"
              disabled={readOnly}
            >
              <option value="">Select a sub-problem...</option>
              {subProblems.map((sp) => (
                <option key={sp.id} value={sp.id}>
                  {sp.text}
                </option>
              ))}
            </select>
          </div>

          {/* Pillar */}
          <div>
            <label className="text-xs font-medium text-muted-foreground flex items-center gap-1">
              <Lightbulb className="h-3 w-3" />
              Pillar
            </label>
            <Input
              value={argument.pillar}
              onChange={(e) => handleFieldChange('pillar', e.target.value)}
              placeholder="e.g., Signals-In Engine"
              className="mt-1"
              readOnly={readOnly}
            />
          </div>

          {/* Capabilities */}
          <div>
            <label className="text-xs font-medium text-muted-foreground flex items-center gap-1">
              <CustomBoltIcon className="h-3 w-3" color="currentColor" />
              Capabilities
            </label>
            <div className="mt-2 space-y-2">
              {argument.capabilities.map((capability, index) => (
                <div key={index} className="flex gap-2">
                  <Input
                    value={capability}
                    onChange={(e) => updateCapability(index, e.target.value)}
                    placeholder="Enter capability..."
                    className="flex-1"
                    readOnly={readOnly}
                  />
                  {!readOnly && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeCapability(index)}
                      className="p-2"
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  )}
                </div>
              ))}
              {!readOnly && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={addCapability}
                  className="w-full"
                >
                  <Plus className="h-3 w-3 mr-1" />
                  Add Capability
                </Button>
              )}
            </div>
          </div>

          {/* Features */}
          <div>
            <label className="text-xs font-medium text-muted-foreground flex items-center gap-1">
              <Star className="h-3 w-3" />
              Features
            </label>
            <div className="mt-2 space-y-2">
              {argument.features.map((feature, index) => (
                <div key={index} className="flex gap-2">
                  <Input
                    value={feature}
                    onChange={(e) => updateFeature(index, e.target.value)}
                    placeholder="Enter feature..."
                    className="flex-1"
                    readOnly={readOnly}
                  />
                  {!readOnly && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeFeature(index)}
                      className="p-2"
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  )}
                </div>
              ))}
              {!readOnly && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={addFeature}
                  className="w-full"
                >
                  <Plus className="h-3 w-3 mr-1" />
                  Add Feature
                </Button>
              )}
            </div>
          </div>

          {/* Benefits */}
          <div>
            <label className="text-xs font-medium text-muted-foreground flex items-center gap-1">
              <Award className="h-3 w-3" />
              Benefits
            </label>
            <div className="mt-2 space-y-2">
              {argument.benefits.map((benefit, index) => (
                <div key={index} className="flex gap-2">
                  <RichTextArea
                    value={benefit.text}
                    onChange={(html) => updateBenefit(index, html)}
                    placeholder="Enter benefit..."
                    className="flex-1"
                    minHeight="80px"
                    disabled={readOnly}
                  />
                  {!readOnly && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeBenefit(index)}
                      className="p-2 self-start"
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  )}
                </div>
              ))}
              {!readOnly && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={addBenefit}
                  className="w-full"
                >
                  <Plus className="h-3 w-3 mr-1" />
                  Add Benefit
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export const PositioningCanvasEditor: React.FC<PositioningCanvasEditorProps> = ({
  canvas,
  onSave,
  readOnly = false
}) => {
  const [localCanvas, setLocalCanvas] = useState<PositioningCanvasData>(() => 
    canvas || {
      id: '',
      product_id: '',
      anchors: {
        primary: { category: '', use_case: '', alternative: '' },
        secondary: { company: '', persona: '' }
      },
      problem: { summary: '', sub_problems: [] },
      arguments: [],
      differentiation_summary: '',
      narratives: {},
      meta: {
        status: 'draft',
        version: 1,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        created_by: '',
        updated_by: ''
      }
    }
  );

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleFieldChange = useCallback((path: string, value: any) => {
    setLocalCanvas(prev => {
      const updated = { ...prev };
      const pathParts = path.split('.');
      let current: any = updated;
      
      for (let i = 0; i < pathParts.length - 1; i++) {
        if (!current[pathParts[i]]) current[pathParts[i]] = {};
        current = current[pathParts[i]];
      }
      current[pathParts[pathParts.length - 1]] = value;
      
      return updated;
    });
  }, []);

  const handleSave = () => {
    if (!readOnly) {
      onSave(localCanvas);
    }
  };

  const addSubProblem = () => {
    const newSubProblem = {
      id: `sp_${Date.now()}`,
      text: '',
      evidence_links: []
    };
    handleFieldChange('problem.sub_problems', [...localCanvas.problem.sub_problems, newSubProblem]);
  };

  const updateSubProblem = (index: number, text: string) => {
    const updated = [...localCanvas.problem.sub_problems];
    updated[index].text = text;
    handleFieldChange('problem.sub_problems', updated);
  };

  const removeSubProblem = (index: number) => {
    const updated = localCanvas.problem.sub_problems.filter((_, i) => i !== index);
    handleFieldChange('problem.sub_problems', updated);
  };

  const addArgument = () => {
    const newArgument = {
      id: `arg_${Date.now()}`,
      sub_problem_ref: '',
      pillar: '',
      capabilities: [],
      features: [],
      benefits: []
    };
    handleFieldChange('arguments', [...localCanvas.arguments, newArgument]);
  };

  const updateArgument = (index: number, updatedArgument: PositioningCanvasData['arguments'][0]) => {
    const updated = [...localCanvas.arguments];
    updated[index] = updatedArgument;
    handleFieldChange('arguments', updated);
  };

  const removeArgument = (index: number) => {
    const updated = localCanvas.arguments.filter((_, i) => i !== index);
    handleFieldChange('arguments', updated);
  };

  const handleDragEnd = (event: any) => {
    const { active, over } = event;

    if (active.id !== over.id) {
      const oldIndex = localCanvas.arguments.findIndex(arg => arg.id === active.id);
      const newIndex = localCanvas.arguments.findIndex(arg => arg.id === over.id);
      
      const reorderedArguments = arrayMove(localCanvas.arguments, oldIndex, newIndex);
      handleFieldChange('arguments', reorderedArguments);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Actions */}
      {!readOnly && (
        <div className="flex justify-end">
          <Button onClick={handleSave} variant="default">
            Save Canvas
          </Button>
        </div>
      )}

      {/* Anchors Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Target className="h-5 w-5" />
            Anchors
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="text-sm font-medium text-muted-foreground">Category</label>
              <Input
                value={localCanvas.anchors.primary.category}
                onChange={(e) => handleFieldChange('anchors.primary.category', e.target.value)}
                placeholder="e.g., AI-native GTM platform"
                className="mt-1"
                readOnly={readOnly}
              />
            </div>
            <div>
              <label className="text-sm font-medium text-muted-foreground">Use Case</label>
              <Input
                value={localCanvas.anchors.primary.use_case}
                onChange={(e) => handleFieldChange('anchors.primary.use_case', e.target.value)}
                placeholder="e.g., Auto-generate GTM assets"
                className="mt-1"
                readOnly={readOnly}
              />
            </div>
            <div>
              <label className="text-sm font-medium text-muted-foreground">Alternative</label>
              <Input
                value={localCanvas.anchors.primary.alternative}
                onChange={(e) => handleFieldChange('anchors.primary.alternative', e.target.value)}
                placeholder="e.g., Point tools + manual ops"
                className="mt-1"
                readOnly={readOnly}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-muted-foreground flex items-center gap-1">
                <Building className="h-4 w-4" />
                Company
              </label>
              <Input
                value={localCanvas.anchors.secondary.company}
                onChange={(e) => handleFieldChange('anchors.secondary.company', e.target.value)}
                placeholder="e.g., B2B software companies"
                className="mt-1"
                readOnly={readOnly}
              />
            </div>
            <div>
              <label className="text-sm font-medium text-muted-foreground flex items-center gap-1">
                <User className="h-4 w-4" />
                Persona
              </label>
              <Input
                value={localCanvas.anchors.secondary.persona}
                onChange={(e) => handleFieldChange('anchors.secondary.persona', e.target.value)}
                placeholder="e.g., Product Marketing Leaders"
                className="mt-1"
                readOnly={readOnly}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Problem Section */}
      <Card>
        <CardHeader>
          <CardTitle>Problem</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="text-sm font-medium text-muted-foreground">Problem Summary</label>
            <RichTextArea
              value={localCanvas.problem.summary}
              onChange={(html) => handleFieldChange('problem.summary', html)}
              placeholder="Describe the core problem your product solves..."
              minHeight="100px"
              disabled={readOnly}
            />
          </div>
          
          <div>
            <label className="text-sm font-medium text-muted-foreground">Sub-Problems</label>
            <div className="mt-2 space-y-2">
              {localCanvas.problem.sub_problems.map((subProblem, index) => (
                <div key={subProblem.id} className="flex gap-2">
                  <Badge variant="outline" className="px-2 py-1 text-xs">
                    Supporting Problem {index + 1}
                  </Badge>
                  <Input
                    value={subProblem.text}
                    onChange={(e) => updateSubProblem(index, e.target.value)}
                    placeholder="Describe a specific sub-problem..."
                    className="flex-1"
                    readOnly={readOnly}
                  />
                  {!readOnly && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeSubProblem(index)}
                      className="p-2"
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  )}
                </div>
              ))}
              {!readOnly && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={addSubProblem}
                  className="w-full"
                >
                  <Plus className="h-3 w-3 mr-1" />
                  Add Sub-Problem
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Arguments Section */}
      <Card>
        <CardHeader>
          <CardTitle>Arguments</CardTitle>
        </CardHeader>
        <CardContent>
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={localCanvas.arguments.map(arg => arg.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="space-y-4">
                {localCanvas.arguments.map((argument, index) => (
                  <SortableArgument
                    key={argument.id}
                    argument={argument}
                    onUpdate={(updatedArgument) => updateArgument(index, updatedArgument)}
                    onDelete={() => removeArgument(index)}
                    subProblems={localCanvas.problem.sub_problems}
                    index={index}
                    readOnly={readOnly}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
          
          {!readOnly && (
            <Button
              variant="outline"
              onClick={addArgument}
              className="w-full mt-4"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Argument
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Differentiation Summary */}
      <Card>
        <CardHeader>
          <CardTitle>Differentiation Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <RichTextArea
            value={localCanvas.differentiation_summary}
            onChange={(html) => handleFieldChange('differentiation_summary', html)}
            placeholder="Summarize your key differentiation points..."
            minHeight="120px"
            disabled={readOnly}
          />
        </CardContent>
      </Card>
    </div>
  );
};