import { FileDown, MessageCircle, ReceiptText } from 'lucide-react';
import { ORDER_TYPE_BADGES } from '../lib/constants.js';
import { buildWhatsAppShareUrl, generateInvoicePdf } from '../lib/pdfGenerator.js';

export function InvoicesTab({ orders, customers }) {
  const customerById = new Map(customers.map((c) => [c.id, c]));

  if (orders.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
        <ReceiptText className="mx-auto h-8 w-8 text-slate-300" />
        <p className="mt-2 text-sm font-medium text-slate-600">No invoices yet</p>
        <p className="text-xs text-slate-400">
          Speak an order to generate an itemized bill and PDF receipt.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {orders.map((order) => {
        const customer = order.customer_id
          ? customerById.get(order.customer_id) ?? order.customer ?? null
          : null;
        const badge = ORDER_TYPE_BADGES[order.type];
        const whatsappUrl = buildWhatsAppShareUrl(order, customer);
        const items = order.items ?? [];

        return (
          <div
            key={order.id}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-slate-500">
                    {order.invoice_number}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${badge.classes}`}
                  >
                    {badge.label}
                  </span>
                  {order.is_cleared && order.credit_added > 0 && (
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                      Cleared
                    </span>
                  )}
                </div>
                <h3 className="mt-1 text-base font-bold text-slate-900">
                  {customer
                    ? `${customer.name}${customer.tag_or_location ? ` (${customer.tag_or_location})` : ''}`
                    : order.type === 'RESTOCK'
                      ? 'Inventory Restock'
                      : 'Walk-in Customer'}
                </h3>
                <p className="text-[11px] text-slate-400">
                  {new Date(order.created_at).toLocaleString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>

              <div className="text-right">
                <div className="text-lg font-extrabold text-slate-900">
                  ₹
                  {Math.max(
                    0,
                    Number(order.subtotal_amount) - Number(order.discount_amount ?? 0)
                  ).toLocaleString('en-IN')}
                </div>
                {Number(order.discount_amount ?? 0) > 0 && (
                  <div className="text-[10px] font-semibold text-emerald-700">
                    Saved ₹{Number(order.discount_amount).toLocaleString('en-IN')} discount
                  </div>
                )}
                {order.due_date && (
                  <div className="mt-0.5 text-[11px] font-semibold text-red-600">
                    Due: {order.due_date}
                  </div>
                )}
              </div>
            </div>

            {items.length > 0 && (
              <div className="mt-3 divide-y divide-slate-100 rounded-xl bg-slate-50 px-3 py-1.5">
                {items.map((item, idx) => (
                  <div
                    key={item.id || idx}
                    className="flex items-center justify-between py-1.5 text-xs"
                  >
                    <span className="font-medium text-slate-700">
                      {item.product_name_snapshot}{' '}
                      <span className="text-slate-400">× {item.quantity}</span>
                    </span>
                    <span className="font-semibold text-slate-900">
                      ₹{Number(item.line_total).toLocaleString('en-IN')}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {(Number(order.discount_amount ?? 0) > 0 ||
              order.advance_used > 0 ||
              order.amount_paid_now > 0 ||
              order.credit_added > 0) && (
              <div className="mt-2.5 flex flex-wrap gap-2 text-[11px]">
                {Number(order.discount_amount ?? 0) > 0 && (
                  <span className="rounded-md bg-teal-50 px-2 py-1 font-semibold text-teal-800">
                    Discount: -₹{Number(order.discount_amount).toLocaleString('en-IN')}
                  </span>
                )}
                {order.advance_used > 0 && (
                  <span className="rounded-md bg-emerald-50 px-2 py-1 font-semibold text-emerald-700">
                    Advance Used: ₹{order.advance_used.toLocaleString('en-IN')}
                  </span>
                )}
                {order.amount_paid_now > 0 && (
                  <span className="rounded-md bg-blue-50 px-2 py-1 font-semibold text-blue-700">
                    Paid: ₹{order.amount_paid_now.toLocaleString('en-IN')}
                  </span>
                )}
                {order.credit_added > 0 && (
                  <span className="rounded-md bg-red-50 px-2 py-1 font-semibold text-red-700">
                    Udhaar: ₹{order.credit_added.toLocaleString('en-IN')}
                  </span>
                )}
              </div>
            )}

            <p className="mt-2 truncate text-[11px] italic text-slate-400">
              &ldquo;{order.raw_voice_transcript}&rdquo;
            </p>

            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() => generateInvoicePdf(order, customer)}
                className="inline-flex flex-1 min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 active:scale-95"
              >
                <FileDown className="h-4 w-4 text-teal-700" />
                <span>Download PDF</span>
              </button>

              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex flex-1 min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 active:scale-95"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>Send on WhatsApp</span>
                </a>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
