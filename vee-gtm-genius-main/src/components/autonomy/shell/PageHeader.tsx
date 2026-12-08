import type { ReactNode } from 'react';

/** Canonical responsive page header. */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  tabs,
}: {
  eyebrow?: ReactNode;
  title: string;
  description?: string;
  actions?: ReactNode;
  tabs?: ReactNode;
}) {
  return (
    <header className="mb-6 md:mb-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          {eyebrow && (
            <div className="mb-1.5 flex flex-wrap items-center gap-2 text-[12px] font-medium text-mt-ink-muted">
              {eyebrow}
            </div>
          )}
          <h1 className="app-page-title text-mt-ink">{title}</h1>
          {description && (
            <p className="mt-2 max-w-3xl text-sm leading-6 text-mt-ink-muted sm:text-[15px]">{description}</p>
          )}
        </div>
        {actions && <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:shrink-0 sm:justify-end">{actions}</div>}
      </div>
      {tabs && <div className="mt-5">{tabs}</div>}
    </header>
  );
}
