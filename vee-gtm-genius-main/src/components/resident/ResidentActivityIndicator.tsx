import { useEffect, useMemo, useState } from 'react';
import { useResidentTheme } from './ThemeContext';
import { CamdenMark } from './BrandMarks';
import './ResidentActivityIndicator.css';

export interface ResidentActivityIndicatorProps {
  labels?: string[];
  minimumVisibleMs?: number;
  compact?: boolean;
}

const DEFAULT_LABELS = ['Thinking', 'Analysing', 'Understanding'];

export function ResidentActivityIndicator({
  labels = DEFAULT_LABELS,
  minimumVisibleMs = 700,
  compact = false,
}: ResidentActivityIndicatorProps) {
  const t = useResidentTheme();
  const safeLabels = useMemo(() => labels.length > 0 ? labels : DEFAULT_LABELS, [labels]);
  const [labelIndex, setLabelIndex] = useState(0);

  useEffect(() => {
    setLabelIndex(0);
    const interval = window.setInterval(() => setLabelIndex((current) => (current + 1) % safeLabels.length), Math.max(650, minimumVisibleMs));
    return () => window.clearInterval(interval);
  }, [safeLabels, minimumVisibleMs]);

  const label = safeLabels[labelIndex];

  return (
    <div
      className={`resident-activity ${compact ? 'resident-activity--compact' : ''}`}
      aria-live="polite"
      aria-label={`Camden Housing assistant is ${label.toLowerCase()}`}
      style={{ backgroundColor: t.card, border: `1px solid ${t.line}`, color: t.inkMuted, boxShadow: t.shadowCard }}
    >
      <CamdenMark size={32} className="resident-activity__mark" />
      <span className="resident-activity__label" key={label}>{label}</span>
      <span className="resident-activity__wave" aria-hidden="true" />
    </div>
  );
}
