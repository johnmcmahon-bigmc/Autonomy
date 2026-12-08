import React, { forwardRef, useEffect, useImperativeHandle, useState } from 'react';
import { Command, CommandEmpty, CommandItem, CommandList } from '@/components/ui/command';
import { List, Minus } from "@/components/icons/ds";
import { Heading1, Heading2, Heading3, ListOrdered, Bold, Italic, Quote } from "lucide-react";

export interface SlashCommandProps {
  items: Array<{
    title: string;
    description: string;
    icon: React.ReactNode;
    command: () => void;
  }>;
  command: (item: any) => void;
}

export const SlashCommand = forwardRef<
  { onKeyDown: (props: { event: KeyboardEvent }) => boolean },
  SlashCommandProps
>((props, ref) => {
  const [selectedIndex, setSelectedIndex] = useState(0);

  const selectItem = (index: number) => {
    const item = props.items[index];
    if (item) {
      props.command(item);
    }
  };

  const upHandler = () => {
    setSelectedIndex((selectedIndex + props.items.length - 1) % props.items.length);
  };

  const downHandler = () => {
    setSelectedIndex((selectedIndex + 1) % props.items.length);
  };

  const enterHandler = () => {
    selectItem(selectedIndex);
  };

  useEffect(() => setSelectedIndex(0), [props.items]);

  useImperativeHandle(ref, () => ({
    onKeyDown: ({ event }: { event: KeyboardEvent }) => {
      if (event.key === 'ArrowUp') {
        upHandler();
        return true;
      }

      if (event.key === 'ArrowDown') {
        downHandler();
        return true;
      }

      if (event.key === 'Enter') {
        enterHandler();
        return true;
      }

      return false;
    },
  }));

  return (
    <div className="z-50 bg-background border rounded-ds-8 shadow-card p-1 max-w-sm">
      <Command>
        <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>
          {props.items.map((item, index) => (
            <CommandItem
              key={index}
              onSelect={() => selectItem(index)}
              className={`flex items-center gap-2 px-2 py-1.5 cursor-pointer rounded ${
                index === selectedIndex ? 'bg-accent' : ''
              }`}
            >
              <div className="w-4 h-4 flex-shrink-0">
                {item.icon}
              </div>
              <div>
                <div className="font-medium text-sm">{item.title}</div>
                <div className="text-xs text-muted-foreground">{item.description}</div>
              </div>
            </CommandItem>
          ))}
        </CommandList>
      </Command>
    </div>
  );
});

SlashCommand.displayName = 'SlashCommand';

export const getSlashCommandItems = (editor: any, range: any) => [
  {
    title: 'Heading 1',
    description: 'Big section heading',
    icon: <Heading1 className="w-4 h-4" />,
    command: () => {
      editor.chain().focus().deleteRange(range).toggleHeading({ level: 1 }).run();
    },
  },
  {
    title: 'Heading 2',
    description: 'Medium section heading',
    icon: <Heading2 className="w-4 h-4" />,
    command: () => {
      editor.chain().focus().deleteRange(range).toggleHeading({ level: 2 }).run();
    },
  },
  {
    title: 'Heading 3',
    description: 'Small section heading',
    icon: <Heading3 className="w-4 h-4" />,
    command: () => {
      editor.chain().focus().deleteRange(range).toggleHeading({ level: 3 }).run();
    },
  },
  {
    title: 'Bullet List',
    description: 'Create a bullet list',
    icon: <List className="w-4 h-4" />,
    command: () => {
      editor.chain().focus().deleteRange(range).toggleBulletList().run();
    },
  },
  {
    title: 'Numbered List',
    description: 'Create a numbered list',
    icon: <ListOrdered className="w-4 h-4" />,
    command: () => {
      editor.chain().focus().deleteRange(range).toggleOrderedList().run();
    },
  },
  {
    title: 'Bold',
    description: 'Make text bold',
    icon: <Bold className="w-4 h-4" />,
    command: () => {
      editor.chain().focus().deleteRange(range).toggleBold().run();
    },
  },
  {
    title: 'Italic',
    description: 'Make text italic',
    icon: <Italic className="w-4 h-4" />,
    command: () => {
      editor.chain().focus().deleteRange(range).toggleItalic().run();
    },
  },
  {
    title: 'Quote',
    description: 'Add a blockquote',
    icon: <Quote className="w-4 h-4" />,
    command: () => {
      editor.chain().focus().deleteRange(range).toggleBlockquote().run();
    },
  },
  {
    title: 'Divider',
    description: 'Add a horizontal rule',
    icon: <Minus className="w-4 h-4" />,
    command: () => {
      editor.chain().focus().deleteRange(range).setHorizontalRule().run();
    },
  },
];