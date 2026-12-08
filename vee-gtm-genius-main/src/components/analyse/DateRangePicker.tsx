import { useState } from 'react';
import { format, subDays, subMonths } from 'date-fns';
import { Calendar as CalendarIcon, ChevronDown } from '@/components/icons/ds';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { DATE_RANGE_PRESETS } from './demoData';
import type { DateRange } from './types';

interface Props {
  value: DateRange;
  onChange: (range: DateRange) => void;
}

function formatRange(range: DateRange): string {
  const sameYear = range.from.getFullYear() === range.to.getFullYear();
  const fromFmt = sameYear ? 'MMM d' : 'MMM d, yyyy';
  return `${format(range.from, fromFmt)} – ${format(range.to, 'MMM d, yyyy')}`;
}

function presetRange(days: number): DateRange {
  const to = new Date();
  const from = days >= 365 ? subMonths(to, 12) : subDays(to, days);
  return { from, to };
}

export default function DateRangePicker({ value, onChange }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center gap-2 h-10 px-3 rounded-ds-12 border border-input bg-white text-sm font-medium text-foreground hover:bg-[#F8F8FF] transition-colors"
        >
          <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[#F5F3FF]">
            <CalendarIcon className="h-3.5 w-3.5 text-[#594CE8]" />
          </span>
          <span>{formatRange(value)}</span>
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-auto p-3">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-1.5">
            {DATE_RANGE_PRESETS.map((preset) => (
              <Button
                key={preset.value}
                size="sm"
                variant="outline"
                className="h-7 text-xs"
                onClick={() => {
                  onChange(presetRange(preset.days));
                  setOpen(false);
                }}
              >
                {preset.label}
              </Button>
            ))}
          </div>
          <Calendar
            mode="range"
            defaultMonth={value.from}
            selected={{ from: value.from, to: value.to }}
            onSelect={(range) => {
              if (range?.from && range?.to) {
                onChange({ from: range.from, to: range.to });
              }
            }}
            numberOfMonths={2}
          />
        </div>
      </PopoverContent>
    </Popover>
  );
}
