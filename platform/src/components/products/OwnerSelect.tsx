import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useWorkspaceMembers } from '@/hooks/useWorkspaceMembers';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

interface Props {
  value: string | null;
  onChange: (next: string | null) => void;
  placeholder?: string;
}

function initials(name: string | null | undefined, email: string | null | undefined): string {
  const source = name?.trim() || email?.trim() || '';
  if (!source) return '?';
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

export function OwnerSelect({ value, onChange, placeholder = 'Select owner' }: Props) {
  const { data: members, isLoading } = useWorkspaceMembers();

  const active = (members ?? []).filter((m) => !m.suspended);

  return (
    <Select value={value ?? undefined} onValueChange={(v) => onChange(v || null)}>
      <SelectTrigger>
        <SelectValue placeholder={isLoading ? 'Loading…' : placeholder} />
      </SelectTrigger>
      <SelectContent>
        {active.map((m) => (
          <SelectItem key={m.user_id} value={m.user_id}>
            <span className="flex items-center gap-2">
              <Avatar className="h-5 w-5">
                {m.avatar_url && <AvatarImage src={m.avatar_url} alt={m.full_name ?? ''} />}
                <AvatarFallback className="text-[9px]">
                  {initials(m.full_name, m.email)}
                </AvatarFallback>
              </Avatar>
              <span className="truncate">{m.full_name || m.email || 'Unnamed'}</span>
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
