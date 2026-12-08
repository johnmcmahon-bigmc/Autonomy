
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Plus, X } from "@/components/icons/ds";

interface EditableBadgeGroupProps {
  items: string[];
  onUpdate: (items: string[]) => void;
  placeholder?: string;
  maxItems?: number;
}

export function EditableBadgeGroup({ 
  items, 
  onUpdate, 
  placeholder = "Add new item...",
  maxItems = 10 
}: EditableBadgeGroupProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [newItem, setNewItem] = useState('');

  const handleAdd = () => {
    if (newItem.trim() && !items.includes(newItem.trim()) && items.length < maxItems) {
      onUpdate([...items, newItem.trim()]);
      setNewItem('');
      setIsAdding(false);
    }
  };

  const handleRemove = (index: number) => {
    onUpdate(items.filter((_, i) => i !== index));
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleAdd();
    } else if (e.key === 'Escape') {
      setIsAdding(false);
      setNewItem('');
    }
  };

  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item, index) => (
        <Badge 
          key={index} 
          variant="secondary" 
          className="group relative pr-8 hover:bg-secondary/80"
        >
          {item}
          <Button
            variant="ghost"
            size="sm"
            className="absolute right-1 top-0 h-full w-6 p-0 opacity-0 group-hover:opacity-100 hover:bg-destructive hover:text-destructive-foreground"
            onClick={() => handleRemove(index)}
          >
            <X className="h-3 w-3" />
          </Button>
        </Badge>
      ))}
      
      {isAdding ? (
        <div className="flex gap-1">
          <Input
            value={newItem}
            onChange={(e) => setNewItem(e.target.value)}
            onKeyDown={handleKeyPress}
            onBlur={handleAdd}
            placeholder={placeholder}
            className="h-6 w-32 text-xs"
            autoFocus
          />
        </div>
      ) : (
        items.length < maxItems && (
          <Button
            variant="outline"
            size="sm"
            className="h-6 px-2 text-xs"
            onClick={() => setIsAdding(true)}
          >
            <Plus className="h-3 w-3 mr-1" />
            Add
          </Button>
        )
      )}
    </div>
  );
}
