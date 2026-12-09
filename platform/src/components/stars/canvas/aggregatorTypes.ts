export type SeparatorType = 'none' | 'newline' | 'hr' | 'bullet';

export type TextSegment = { type: 'text'; value: string };
export type PillSegment = {
  type: 'pill';
  variableId: string;
  label: string;
  sourceGroup: string;
  sampleValue?: string;
};
export type Segment = TextSegment | PillSegment;

export interface AssemblyRow {
  id: string;
  segments: Segment[];
  separator: SeparatorType;
}

export interface CanvasVariable {
  id: string;
  label: string;
  sourceGroup: string;
  sampleValue?: string;
}

export interface AggregatorNodeData {
  label: string;
  rows: AssemblyRow[];
  outputKey: string;
}
