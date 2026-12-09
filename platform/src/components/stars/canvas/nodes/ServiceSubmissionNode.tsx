import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { CheckCircle2, FileUp, LockKeyhole, Send, TriangleAlert } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { ServiceSubmissionNodeData } from '../serviceSubmissionNode';

function ServiceSubmissionNodeComponent({ data, selected }: NodeProps) {
  const d = data as ServiceSubmissionNodeData;
  const ready = d.mappingStatus === 'ready';
  const StatusIcon = ready ? CheckCircle2 : TriangleAlert;

  return (
    <div
      className={`vee-glass-node min-w-[250px] max-w-[290px] p-4 transition-all ${selected ? 'ring-2 ring-[#00866A] shadow-card shadow-[#00866A]/20' : ''}`}
      data-system-managed-node="service-submission"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <span className="inline-flex items-center gap-1 text-[9px] font-semibold uppercase tracking-[0.16em] text-[#00866A]">
            <LockKeyhole className="h-3 w-3" /> Starts from Service
          </span>
          <p className="mt-1.5 text-xs font-semibold leading-5 text-foreground">{d.label}</p>
          <p className="mt-1 text-[10px] text-muted-foreground">Starts {d.procedureKey}</p>
        </div>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E8F7F2] text-[#00866A]">
          <Send className="h-4 w-4" />
        </span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <div className="rounded-lg border border-border/70 bg-white/70 px-2.5 py-2">
          <p className="text-[9px] uppercase tracking-wide text-muted-foreground">Data passed</p>
          <p className="mt-0.5 text-xs font-semibold">{d.factCount} facts</p>
        </div>
        <div className="rounded-lg border border-border/70 bg-white/70 px-2.5 py-2">
          <p className="text-[9px] uppercase tracking-wide text-muted-foreground">Evidence</p>
          <p className="mt-0.5 flex items-center gap-1 text-xs font-semibold"><FileUp className="h-3 w-3" />{d.evidenceCount}</p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <Badge variant="outline" className="h-auto border-[#00866A]/20 bg-transparent px-2 text-[10px] text-[#00866A] hover:bg-transparent">
          {d.contractVersion ? `Submission v${d.contractVersion}` : 'Submission not ready'}
        </Badge>
        <Badge variant="outline" className={`h-auto px-2 text-[10px] ${ready ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>
          <StatusIcon className="mr-1 h-3 w-3" />{ready ? 'Data ready' : d.mappingStatus.replaceAll('_', ' ')}
        </Badge>
      </div>

      <p className="mt-3 text-[10px] leading-4 text-muted-foreground">Move for layout. Select to inspect exactly what enters the Procedure here.</p>
      <Handle type="source" position={Position.Right} style={{ backgroundColor: '#00866A' }} />
    </div>
  );
}

export const ServiceSubmissionNode = memo(ServiceSubmissionNodeComponent);
