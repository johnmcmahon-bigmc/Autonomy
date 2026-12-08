
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Plus, Search } from "@/components/icons/ds";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { TechStackCard } from './TechStackCard';

interface TechStackSelectorProps {
  selectedTools: string[];
  onUpdate: (tools: string[]) => void;
}

const availableTools = [
  'HubSpot', 'Salesforce', 'Linear', 'Pipedrive', 'Segment', 
  'Jira', 'Trello', 'Azure', 'AWS', 'Slack', 'Microsoft Teams',
  'Notion', 'Asana', 'Monday.com', 'Zendesk', 'Intercom'
];

export function TechStackSelector({ selectedTools, onUpdate }: TechStackSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const filteredTools = availableTools.filter(tool => 
    !selectedTools.includes(tool) && 
    tool.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleAddTool = (tool: string) => {
    onUpdate([...selectedTools, tool]);
    setIsOpen(false);
    setSearchTerm('');
  };

  const handleRemoveTool = (tool: string) => {
    onUpdate(selectedTools.filter(t => t !== tool));
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {selectedTools.map((tool) => (
          <TechStackCard
            key={tool}
            name={tool}
            onRemove={() => handleRemoveTool(tool)}
          />
        ))}
      </div>

      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm">
            <Plus className="h-4 w-4 mr-2" />
            Add Technology
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-80">
          <div className="space-y-3">
            <div className="relative">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search technologies..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8"
              />
            </div>
            <div className="max-h-60 overflow-y-auto space-y-1">
              {filteredTools.map((tool) => (
                <Button
                  key={tool}
                  variant="ghost"
                  className="w-full justify-start"
                  onClick={() => handleAddTool(tool)}
                >
                  {tool}
                </Button>
              ))}
              {filteredTools.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No technologies found
                </p>
              )}
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
