import { useNavigate } from 'react-router-dom';
import type { ReactNode } from 'react';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right' | 'center';
  render: (row: T) => ReactNode;
  width?: string;
}

/** PRD §6.5 DataTable — compact, row-click navigation, semantic headers. */
export function DataTable<T extends { id: string }>({
  columns,
  rows,
  rowHref,
  empty,
}: {
  columns: DataTableColumn<T>[];
  rows: T[];
  rowHref?: (row: T) => string;
  empty?: ReactNode;
}) {
  const navigate = useNavigate();
  if (rows.length === 0 && empty) {
    return <div className="rounded-ds-16 border border-mt-border bg-mt-surface p-8">{empty}</div>;
  }
  return (
    <div className="rounded-ds-16 border border-mt-border bg-mt-surface overflow-hidden">
      <table className="w-full text-sm">
        <thead className="bg-mt-surface-sunken">
          <tr>
            {columns.map((c) => (
              <th
                key={c.key}
                style={{ width: c.width }}
                className={`px-4 py-2.5 text-[11px] font-medium uppercase tracking-wide text-mt-ink-muted ${
                  c.align === 'right' ? 'text-right' : c.align === 'center' ? 'text-center' : 'text-left'
                }`}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.id}
              className={`border-t border-mt-border ${rowHref ? 'cursor-pointer hover:bg-mt-surface-sunken' : ''}`}
              onClick={rowHref ? () => navigate(rowHref(row)) : undefined}
              tabIndex={rowHref ? 0 : undefined}
              onKeyDown={
                rowHref
                  ? (e) => {
                      if (e.key === 'Enter') navigate(rowHref(row));
                    }
                  : undefined
              }
            >
              {columns.map((c) => (
                <td
                  key={c.key}
                  className={`px-4 py-3 text-mt-ink ${
                    c.align === 'right' ? 'text-right' : c.align === 'center' ? 'text-center' : 'text-left'
                  }`}
                >
                  {c.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
