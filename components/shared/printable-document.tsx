'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';
import { Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { QuorumLogo } from '@/components/shared/quorum-logo';
import { sanitizeHttpUrl } from '@/lib/sanitize-html';
import { cn } from '@/lib/utils';
import type { Organization } from '@/types/organization';

export interface PrintableOrgMeta {
  name: string;
  slug?: string;
  logoURL?: string | null;
  brandColor?: string | null;
  category?: string;
  country?: string;
  websiteUrl?: string;
  contactEmail?: string;
  contactPhone?: string;
  customFooter?: string;
}

export function toPrintableOrg(
  org: Partial<Organization> | null | undefined,
  fallbackName = 'Organization'
): PrintableOrgMeta {
  return {
    name: org?.name || fallbackName,
    slug: org?.slug,
    logoURL: org?.logoURL ?? null,
    brandColor: org?.brandColor ?? null,
    category: org?.category,
    country: org?.country,
    websiteUrl: org?.websiteUrl ?? undefined,
    contactEmail: org?.contactEmail ?? undefined,
    contactPhone: org?.contactPhone ?? undefined,
    customFooter: org?.footerText ?? undefined,
  };
}

export interface PrintableDocumentData {
  docType: string;
  docNumber: string;
  issuedAt: string;
  status?: string;
  subtitle?: string;
  org: PrintableOrgMeta;
  billTo?: {
    label: string;
    name: string;
    email?: string;
    meta?: string[];
  };
  metadata?: Array<{ label: string; value: string }>;
  summaryMetrics?: Array<{
    label: string;
    value: string;
    tone?: 'default' | 'success' | 'danger' | 'warning';
  }>;
  lineItems?: Array<{
    description: string;
    detail?: string;
    quantity?: string;
    amount: string;
  }>;
  totals?: Array<{
    label: string;
    value: string;
    bold?: boolean;
  }>;
  table?: {
    title?: string;
    columns: Array<{ label: string; align?: 'left' | 'right' }>;
    rows: Array<Array<string>>;
  };
  notes?: string[];
}

export function PrintableDocumentSheet({ data }: { data: PrintableDocumentData }) {
  const accent = data.org.brandColor || '#FF0000';
  const safeLogoUrl = sanitizeHttpUrl(data.org.logoURL);
  const safeWebsiteUrl = sanitizeHttpUrl(data.org.websiteUrl);
  const orgSubline = [data.org.category, data.org.country].filter(Boolean).join(' · ');
  const contactLine = [
    safeWebsiteUrl,
    data.org.contactEmail,
    data.org.contactPhone,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <article className="bg-white text-neutral-900 p-6 sm:p-8 print:p-0 text-[13px] leading-relaxed">
      {/* Top Organization White-Label Header */}
      <header
        className="flex flex-col gap-4 border-b-2 pb-5 sm:flex-row sm:items-start sm:justify-between"
        style={{ borderColor: accent }}
      >
        <div className="flex items-start gap-3.5 min-w-0">
          {safeLogoUrl ? (
            <img
              src={safeLogoUrl}
              alt={data.org.name}
              referrerPolicy="no-referrer"
              className="size-12 shrink-0 rounded-lg border border-neutral-200 bg-white object-cover"
            />
          ) : (
            <div
              className="flex size-12 shrink-0 items-center justify-center rounded-lg font-display text-lg font-bold text-white"
              style={{ backgroundColor: accent }}
            >
              {data.org.name.charAt(0).toUpperCase()}
            </div>
          )}

          <div className="min-w-0">
            <h1 className="font-display text-xl font-bold tracking-tight text-neutral-950">
              {data.org.name}
            </h1>
            {orgSubline && (
              <p className="text-xs font-medium text-neutral-600">{orgSubline}</p>
            )}
            {contactLine && (
              <p className="mt-0.5 text-[11px] text-neutral-500 break-words">
                {contactLine}
              </p>
            )}
          </div>
        </div>

        <div className="shrink-0 sm:text-right">
          <p
            className="text-[11px] font-bold uppercase tracking-[0.14em]"
            style={{ color: accent }}
          >
            {data.docType}
          </p>
          <p className="mt-1 font-mono text-xs font-semibold text-neutral-900 tabular-nums">
            {data.docNumber}
          </p>
          <p className="mt-0.5 text-xs text-neutral-500 tabular-nums">
            Issued {data.issuedAt}
          </p>
          {data.status && (
            <span className="mt-1.5 inline-block rounded border border-neutral-300 bg-neutral-50 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-neutral-800">
              {data.status}
            </span>
          )}
        </div>
      </header>

      {data.subtitle && (
        <p className="mt-4 text-xs font-medium text-neutral-600">{data.subtitle}</p>
      )}

      {/* Recipient & Document Metadata */}
      {(data.billTo || (data.metadata && data.metadata.length > 0)) && (
        <section className="mt-5 grid gap-4 rounded-lg border border-neutral-200 bg-neutral-50/70 p-4 sm:grid-cols-2 print-avoid-break">
          {data.billTo && (
            <div className="space-y-0.5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-neutral-500">
                {data.billTo.label}
              </p>
              <p className="text-sm font-semibold text-neutral-950">{data.billTo.name}</p>
              {data.billTo.email && (
                <p className="text-xs text-neutral-600">{data.billTo.email}</p>
              )}
              {data.billTo.meta?.map((line, i) => (
                <p key={i} className="text-xs text-neutral-500">
                  {line}
                </p>
              ))}
            </div>
          )}

          {data.metadata && data.metadata.length > 0 && (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
              {data.metadata.map((item) => (
                <div key={item.label}>
                  <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-neutral-500">
                    {item.label}
                  </dt>
                  <dd className="mt-0.5 font-medium text-neutral-900 tabular-nums break-words">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </section>
      )}

      {/* Executive Summary Metrics */}
      {data.summaryMetrics && data.summaryMetrics.length > 0 && (
        <section className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4 print-avoid-break">
          {data.summaryMetrics.map((metric) => (
            <div
              key={metric.label}
              className="rounded-lg border border-neutral-200 bg-white px-3.5 py-2.5"
            >
              <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-neutral-500">
                {metric.label}
              </p>
              <p
                className={cn(
                  'mt-1 font-display text-base font-bold tabular-nums',
                  metric.tone === 'success'
                    ? 'text-emerald-700'
                    : metric.tone === 'danger'
                      ? 'text-red-700'
                      : metric.tone === 'warning'
                        ? 'text-amber-700'
                        : 'text-neutral-950'
                )}
              >
                {metric.value}
              </p>
            </div>
          ))}
        </section>
      )}

      {/* Invoice / Receipt Line Items */}
      {data.lineItems && data.lineItems.length > 0 && (
        <section className="mt-6 print-avoid-break">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-neutral-300 text-[10px] font-semibold uppercase tracking-[0.1em] text-neutral-500">
                <th className="py-2 pr-3">Description</th>
                <th className="py-2 px-2 text-right">Qty / Term</th>
                <th className="py-2 pl-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {data.lineItems.map((item, idx) => (
                <tr key={idx}>
                  <td className="py-3 pr-3 align-top">
                    <p className="font-medium text-neutral-950">{item.description}</p>
                    {item.detail && (
                      <p className="mt-0.5 text-xs text-neutral-500">{item.detail}</p>
                    )}
                  </td>
                  <td className="py-3 px-2 text-right align-top text-xs text-neutral-600 tabular-nums">
                    {item.quantity || '1'}
                  </td>
                  <td className="py-3 pl-3 text-right align-top font-mono font-semibold text-neutral-950 tabular-nums">
                    {item.amount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {data.totals && data.totals.length > 0 && (
            <div className="mt-4 flex justify-end">
              <dl className="w-full max-w-xs space-y-1.5 border-t border-neutral-200 pt-3 text-xs">
                {data.totals.map((row) => (
                  <div
                    key={row.label}
                    className={cn(
                      'flex items-center justify-between gap-4',
                      row.bold
                        ? 'border-t border-neutral-300 pt-2 text-sm font-bold text-neutral-950'
                        : 'text-neutral-600'
                    )}
                  >
                    <dt>{row.label}</dt>
                    <dd className="font-mono tabular-nums">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </section>
      )}

      {/* Tabular Report Data */}
      {data.table && (
        <section className="mt-6">
          {data.table.title && (
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-neutral-600">
              {data.table.title}
            </h2>
          )}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-neutral-300 bg-neutral-100/80 text-[10px] font-semibold uppercase tracking-[0.1em] text-neutral-600">
                  {data.table.columns.map((col, idx) => (
                    <th
                      key={idx}
                      className={cn(
                        'px-2.5 py-2',
                        col.align === 'right' ? 'text-right' : 'text-left'
                      )}
                    >
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {data.table.rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={data.table.columns.length}
                      className="px-2.5 py-6 text-center text-neutral-500"
                    >
                      No records included in this report.
                    </td>
                  </tr>
                ) : (
                  data.table.rows.map((row, rowIdx) => (
                    <tr key={rowIdx} className="even:bg-neutral-50/60">
                      {row.map((cell, cellIdx) => (
                        <td
                          key={cellIdx}
                          className={cn(
                            'px-2.5 py-2 align-top text-neutral-800',
                            data.table?.columns[cellIdx]?.align === 'right'
                              ? 'text-right font-mono tabular-nums whitespace-nowrap'
                              : 'text-left'
                          )}
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Notes */}
      {data.notes && data.notes.length > 0 && (
        <section className="mt-5 rounded-lg border border-neutral-200 bg-neutral-50/70 p-3.5 text-xs text-neutral-600 print-avoid-break">
          <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-neutral-500">
            Notes
          </p>
          <ul className="mt-1 space-y-1">
            {data.notes.map((note, idx) => (
              <li key={idx}>{note}</li>
            ))}
          </ul>
        </section>
      )}

      {/* Bottom Quorum Platform Attribution */}
      <footer className="mt-8 flex flex-col gap-2 border-t border-neutral-200 pt-4 text-[11px] text-neutral-500 sm:flex-row sm:items-center sm:justify-between print-avoid-break">
        <div className="space-y-0.5">
          {data.org.customFooter ? (
            <p className="text-neutral-600">{data.org.customFooter}</p>
          ) : (
            <p className="text-neutral-600">
              Issued by {data.org.name} · Ref {data.docNumber}
            </p>
          )}
        </div>

        <div className="inline-flex items-center gap-1.5 whitespace-nowrap text-neutral-600">
          <span>Powered by</span>
          <QuorumLogo size="xs" wordmarkClassName="text-neutral-950" />
        </div>
      </footer>
    </article>
  );
}

interface PrintPreviewDialogProps {
  document: PrintableDocumentData | null;
  onClose: () => void;
}

export function PrintPreviewDialog({ document: doc, onClose }: PrintPreviewDialogProps) {
  const [displayDoc, setDisplayDoc] = React.useState<PrintableDocumentData | null>(doc);

  if (doc && doc !== displayDoc) {
    setDisplayDoc(doc);
  }

  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  return (
    <>
      <Dialog
        open={!!doc}
        onOpenChange={(open) => !open && onClose()}
        onExitComplete={() => {
          if (!doc) setDisplayDoc(null);
        }}
      >
        <DialogContent
          overlayClassName="print:hidden"
          className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl print:hidden"
        >
          <DialogHeader>
            <DialogTitle>{displayDoc?.docType || 'Document Preview'}</DialogTitle>
            <DialogDescription>
              Branded with {displayDoc?.org.name || 'organization'} details at the top and Quorum attribution at the bottom.
            </DialogDescription>
          </DialogHeader>

          {displayDoc && (
            <div className="overflow-hidden rounded-lg border border-border shadow-xs">
              <PrintableDocumentSheet data={displayDoc} />
            </div>
          )}

          <DialogFooter showCloseButton>
            <Button type="button" onClick={handlePrint} className="whitespace-nowrap">
              <Printer className="size-4" />
              Print / Save PDF
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {doc &&
        typeof window !== 'undefined' &&
        typeof window.document !== 'undefined' &&
        createPortal(
          <div id="quorum-print-root" className="hidden print:block">
            <PrintableDocumentSheet data={doc} />
          </div>,
          window.document.body
        )}
    </>
  );
}
