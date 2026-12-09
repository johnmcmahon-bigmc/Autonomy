import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Plus, ChevronDown } from "@/components/icons/ds";
import { SlackUser } from "@/hooks/useSlackUsers";
import { UserAvatar } from "./UserAvatar";

interface OwnerAssignmentDropdownProps {
  currentOwner: SlackUser | null;
  users: SlackUser[];
  onAssign: (user: SlackUser | null) => void;
  placeholder?: string;
  disabled?: boolean;
}

export function OwnerAssignmentDropdown({ 
  currentOwner, 
  users, 
  onAssign, 
  placeholder = "Assign owner",
  disabled = false 
}: OwnerAssignmentDropdownProps) {
  const [open, setOpen] = useState(false);

  const handleSelect = (user: SlackUser | null) => {
    onAssign(user);
    setOpen(false);
  };

  if (currentOwner) {
    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button 
            variant="ghost" 
            size="sm" 
            className="h-auto p-1 hover:bg-muted"
            disabled={disabled}
          >
            <UserAvatar user={currentOwner} size="sm" showTooltip={false} />
            <ChevronDown className="h-3 w-3 ml-1 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-64 p-0" align="start">
          <Command>
            <CommandInput placeholder="Search users..." />
            <CommandList>
              <CommandEmpty>No users found.</CommandEmpty>
              <CommandGroup>
                <CommandItem onSelect={() => handleSelect(null)}>
                  <div className="flex items-center gap-2">
                    <div className="h-6 w-6 rounded-full border border-dashed border-muted-foreground flex items-center justify-center">
                      <span className="text-xs text-muted-foreground">×</span>
                    </div>
                    <span className="text-muted-foreground">Unassign</span>
                  </div>
                </CommandItem>
                {users.map((user) => (
                  <CommandItem
                    key={user.slack_user_id || user.id || user.display_name}
                    onSelect={() => handleSelect(user)}
                  >
                    <div className="flex items-center gap-2">
                      <UserAvatar user={user} size="sm" showTooltip={false} />
                      <div>
                        <p className="text-sm font-medium">{user.display_name}</p>
                        {user.email && (
                          <p className="text-xs text-muted-foreground">{user.email}</p>
                        )}
                      </div>
                    </div>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button 
          variant="ghost" 
          size="sm" 
          className="h-6 px-2 text-xs text-muted-foreground hover:text-foreground"
          disabled={disabled}
        >
          <Plus className="h-3 w-3 mr-1" />
          {placeholder}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-0" align="start">
        <Command>
          <CommandInput placeholder="Search users..." />
          <CommandList>
            <CommandEmpty>No users found.</CommandEmpty>
            <CommandGroup>
              {users.map((user) => (
                <CommandItem
                  key={user.slack_user_id || user.id || user.display_name}
                  onSelect={() => handleSelect(user)}
                >
                  <div className="flex items-center gap-2">
                    <UserAvatar user={user} size="sm" showTooltip={false} />
                    <div>
                      <p className="text-sm font-medium">{user.display_name}</p>
                      {user.email && (
                        <p className="text-xs text-muted-foreground">{user.email}</p>
                      )}
                    </div>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}