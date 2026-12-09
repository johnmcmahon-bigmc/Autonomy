import { FileText, Download } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatCurrencyCents } from '@/lib/billing/planCatalogue';
import type { Invoice } from '@/lib/billing/types';

interface InvoicesCardProps {
  invoices: Invoice[];
  loading?: boolean;
}

function formatIssuedAt(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return iso;
  }
}

function statusBadge(status: string) {
  const lower = (status ?? '').toLowerCase();
  if (lower === 'paid') {
    return (
      <Badge className="border-0 bg-[#E0F4EA] text-[#1F7A4D] font-medium">Paid</Badge>
    );
  }
  if (lower === 'open' || lower === 'draft') {
    return (
      <Badge className="border-0 bg-[#FFF3D6] text-[#9A6B00] font-medium">{lower === 'open' ? 'Open' : 'Draft'}</Badge>
    );
  }
  if (lower === 'uncollectible' || lower === 'void') {
    return (
      <Badge className="border-0 bg-[#FBE4E2] text-[#A11E1E] font-medium capitalize">{lower}</Badge>
    );
  }
  return <Badge variant="outline" className="capitalize">{lower || 'unknown'}</Badge>;
}

export function InvoicesCard({ invoices, loading }: InvoicesCardProps) {
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center gap-2 border-b border-[#E1DBFF] px-5 py-4">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F5F3FF] text-[#594CE8]">
          <FileText className="h-3.5 w-3.5" />
        </span>
        <h3 className="text-sm font-semibold text-[#10141A]">Invoices</h3>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] font-semibold uppercase tracking-[0.08em] text-[#676597]">
              <th className="px-5 py-3">Date</th>
              <th className="px-5 py-3">Amount</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3 text-right">Invoice</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={4} className="px-5 py-8 text-center text-[#676597]">Loading…</td></tr>
            ) : invoices.length === 0 ? (
              <tr><td colSpan={4} className="px-5 py-8 text-center text-[#676597]">No invoices yet.</td></tr>
            ) : (
              invoices.map((inv) => (
                <tr key={inv.id} className="border-t border-[#E1DBFF]/60 hover:bg-[#F5F3FF]/50">
                  <td className="px-5 py-3 text-[#10141A]">{formatIssuedAt(inv.issued_at)}</td>
                  <td className="px-5 py-3 font-medium text-[#10141A]">
                    {formatCurrencyCents(inv.amount_cents, inv.currency)}
                  </td>
                  <td className="px-5 py-3">{statusBadge(inv.status)}</td>
                  <td className="px-5 py-3 text-right">
                    {inv.pdf_url || inv.hosted_invoice_url ? (
                      <a
                        href={inv.pdf_url ?? inv.hosted_invoice_url ?? '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-[#594CE8] hover:text-[#3F35B7]"
                      >
                        <span>Download</span>
                        <Download className="h-3.5 w-3.5" />
                      </a>
                    ) : (
                      <span className="text-[#9A98B8]">—</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="border-t border-[#E1DBFF] px-5 py-3 text-xs text-[#676597]">
        All invoices are in USD.
      </div>
    </Card>
  );
}
