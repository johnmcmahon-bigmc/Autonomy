import { Badge } from "@/components/ui/badge";

interface ComingSoonTagProps {
  className?: string;
}

export function ComingSoonTag({ className }: ComingSoonTagProps) {
  return (
    <Badge 
      className={`bg-[#594CE8] text-white text-xs font-semibold px-2 py-1 rounded border-0 uppercase tracking-wide ${className || ''}`}
    >
      COMING SOON
    </Badge>
  );
}