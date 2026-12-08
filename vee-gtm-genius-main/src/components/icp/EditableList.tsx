
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Plus, X, Check } from "@/components/icons/ds";
import { Edit2 } from "lucide-react";

interface EditableListProps {
  items: string[];
  onUpdate: (items: string[]) => void;
  placeholder?: string;
  maxItems?: number;
}

export function EditableList({ 
  items, 
  onUpdate, 
  placeholder = "Add new item...",
  maxItems = 10 
}: EditableListProps) {
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editValue, setEditValue] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [newItem, setNewItem] = useState('');

  const handleEdit = (index: number) => {
    setEditingIndex(index);
    setEditValue(items[index]);
  };

  const handleSaveEdit = () => {
    if (editingIndex !== null && editValue.trim()) {
      const updatedItems = [...items];
      updatedItems[editingIndex] = editValue.trim();
      onUpdate(updatedItems);
    }
    setEditingIndex(null);
    setEditValue('');
  };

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

  const handleKeyPress = (e: React.KeyboardEvent, isEdit = false) => {
    if (e.key === 'Enter') {
      if (isEdit) {
        handleSaveEdit();
      } else {
        handleAdd();
      }
    } else if (e.key === 'Escape') {
      if (isEdit) {
        setEditingIndex(null);
        setEditValue('');
      } else {
        setIsAdding(false);
        setNewItem('');
      }
    }
  };

  return (
    <ul className="space-y-2">
      {items.map((item, index) => (
        <li key={index} className="flex items-center gap-2 group">
          {editingIndex === index ? (
            <div className="flex items-center gap-2 flex-1">
              <span className="text-sm">•</span>
              <Input
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                onKeyDown={(e) => handleKeyPress(e, true)}
                onBlur={handleSaveEdit}
                className="h-6 text-sm flex-1"
                autoFocus
              />
              <Button
                variant="ghost"
                size="sm"
                className="h-6 w-6 p-0"
                onClick={handleSaveEdit}
              >
                <Check className="h-3 w-3" />
              </Button>
            </div>
          ) : (
            <>
              <span className="text-sm">•</span>
              <span 
                className="text-sm flex-1 cursor-pointer hover:text-primary"
                onClick={() => handleEdit(index)}
              >
                {item}
              </span>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 w-6 p-0 opacity-0 group-hover:opacity-100"
                onClick={() => handleEdit(index)}
              >
                <Edit2 className="h-3 w-3" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 w-6 p-0 opacity-0 group-hover:opacity-100 hover:bg-destructive hover:text-destructive-foreground"
                onClick={() => handleRemove(index)}
              >
                <X className="h-3 w-3" />
              </Button>
            </>
          )}
        </li>
      ))}
      
      {isAdding ? (
        <li className="flex items-center gap-2">
          <span className="text-sm">•</span>
          <Input
            value={newItem}
            onChange={(e) => setNewItem(e.target.value)}
            onKeyDown={(e) => handleKeyPress(e)}
            onBlur={handleAdd}
            placeholder={placeholder}
            className="h-6 text-sm flex-1"
            autoFocus
          />
        </li>
      ) : (
        items.length < maxItems && (
          <li>
            <Button
              variant="outline"
              size="sm"
              className="h-6 px-2 text-xs"
              onClick={() => setIsAdding(true)}
            >
              <Plus className="h-3 w-3 mr-1" />
              Add item
            </Button>
          </li>
        )
      )}
    </ul>
  );
}
