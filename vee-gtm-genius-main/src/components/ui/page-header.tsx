import { useSetPageTitle } from "@/hooks/usePageTitle";
import LayoutPageHeader from "@/components/layout/PageHeader";

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  /** Right-aligned action row (buttons, filters). */
  actions?: React.ReactNode;
  /** Back-compat: callers that passed action buttons as children continue to work. */
  children?: React.ReactNode;
}

export function PageHeader({ title, subtitle, actions, children }: PageHeaderProps) {
  useSetPageTitle(title, subtitle);
  return (
    <LayoutPageHeader
      title={title}
      subtitle={subtitle}
      actions={actions ?? children}
    />
  );
}

// Hook version for pages that don't need visible headers
export function usePageHeader(title: string, subtitle?: string) {
  useSetPageTitle(title, subtitle);
}