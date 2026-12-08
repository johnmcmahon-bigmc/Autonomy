import { Badge } from "@/components/ui/badge";

interface ConnectedTagProps {
  className?: string;
}

export function ConnectedTag({ className }: ConnectedTagProps) {
  return (
    <Badge 
      className={`bg-[#52c49d] text-[#F8F8FF] text-xs font-semibold px-2 py-1 rounded border-0 uppercase tracking-wide ${className || ''}`}
    >
      CONNECTED
    </Badge>
  );
}