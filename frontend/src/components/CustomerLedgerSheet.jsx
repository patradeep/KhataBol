import {
  Calendar,
  FileDown,
  MessageCircle,
  Phone,
  Printer,
  ReceiptText,
  X,
} from 'lucide-react';
import { ORDER_TYPE_BADGES } from '../lib/constants.js';
import {
  buildCustomerStatementWhatsAppUrl,
  buildWhatsAppShareUrl,
  downloadCustomerLedgerPdf,
  generateInvoicePdf,
  printCustomerLedgerPdf,
} from '../lib/pdfGenerator.js';

export function CustomerLedgerSheet({ customer, orders, onClose }) {
  if (!customer) return null;

  const customerOrders = orders
    .filter((o) => o.customer_id === customer.id)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const owes = customer.signed_balance < 0;
  const hasAdvance = customer.signed_balance > 0;
  const balanceText = owes
    ? `Owes ₹${Math.abs(customer.signed_balance).toLocaleString('en-IN')}`
    : hasAdvance
      ? `Advance ₹${customer.signed_balance.toLocaleString('en-IN')}`
      : 'Settled ₹0';
  const balanceColor = owes
    ? 'bg-red-100 text-red-800 border-red-200'
    : hasAdvance
      ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
      : 'bg-slate-100 text-slate-700 border-slate-200';

  const statementWhatsappUrl = buildCustomerStatementWhatsAppUrl(
    customer,
    customerOrders
  );

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 backdrop-blur-[1px]">
      <div className="flex max-h-[92vh] w-full max-w-md flex-col rounded-t-3xl bg-slate-50 shadow-2xl">
        <div className="rounded-t-3xl border-b border-slate-200 bg-white p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs font-bold text-slate-600">
                  {customer.customer_code}
                </span>
                <h2 className="text-lg font-extrabold text-slate-900">{customer.name}</h2>
                {customer.tag_or_location && (
                  <span className="rounded-md bg-teal-50 px-2 py-0.5 text-xs font-bold text-teal-800">
                    {customer.tag_or_location}
                  </span>
                )}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <Phone className="h-3 w-3" />
                  {customer.phone_number ? `+${customer.phone_number}` : 'No saved phone'}
                </span>
                <span>•</span>
                <span>{customerOrders.length} transactions</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="rounded-full p-2 text-slate-400 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span
              className={`rounded-full border px-3 py-1 text-xs font-extrabold ${balanceColor}`}
            >
              {balanceText}
            </span>
            {customer.next_due_date && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
                <Calendar className="h-3.5 w-3.5" />
                Next Due: {customer.next_due_date}
              </span>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => printCustomerLedgerPdf(customer, customerOrders)}
              className="inline-flex flex-1 min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-3 py-2 text-xs font-bold text-white shadow-xs active:scale-95"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print Statement</span>
            </button>

            <button
              type="button"
              onClick={() => downloadCustomerLedgerPdf(customer, customerOrders)}
              className="inline-flex flex-1 min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 active:scale-95"
            >
              <FileDown className="h-3.5 w-3.5 text-teal-700" />
              <span>Save PDF</span>
            </button>

            {statementWhatsappUrl && (
              <a
                href={statementWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-full min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white shadow-xs active:scale-95"
              >
                <MessageCircle className="h-4 w-4" />
                <span>Send Full Statement on WhatsApp</span>
              </a>
            )}
          </div>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-4 pb-safe">
          {customerOrders.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <ReceiptText className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm font-semibold text-slate-600">
                No transactions yet for {customer.name}
              </p>
              <p className="text-xs text-slate-400">
                Orders, udhaar entries, and payments will appear here.
              </p>
            </div>
          ) : (
            customerOrders.map((order) => {
              const badge = ORDER_TYPE_BADGES[order.type];
              const netBill = Math.max(
                0,
                Number(order.subtotal_amount) - Number(order.discount_amount ?? 0)
              );
              const items = order.items ?? [];
              const singleWhatsappUrl = buildWhatsAppShareUrl(order, customer);

              return (
                <div
                  key={order.id}
                  className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-bold text-slate-600">
                          {order.invoice_number}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${badge.classes}`}
                        >
                          {badge.label}
                        </span>
                        {order.is_cleared && order.credit_added > 0 && (
                          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                            Cleared
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {new Date(order.created_at).toLocaleString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>

                    <div className="text-right">
                      <div className="text-base font-extrabold text-slate-900">
                        ₹{netBill.toLocaleString('en-IN')}
                      </div>
                      {Number(order.discount_amount ?? 0) > 0 && (
                        <div className="text-[10px] font-semibold text-emerald-700">
                          Discount: -₹{Number(order.discount_amount).toLocaleString('en-IN')}
                        </div>
                      )}
                    </div>
                  </div>

                  {order.due_date && (
                    <div
                      className={`mt-2 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                        order.is_cleared
                          ? 'bg-slate-100 text-slate-500 line-through'
                          : 'bg-red-50 text-red-700 ring-1 ring-red-200'
                      }`}
                    >
                      <Calendar className="h-3.5 w-3.5" />
                      <span>Due Date: {order.due_date}</span>
                    </div>
                  )}

                  {items.length > 0 && (
                    <div className="mt-2 divide-y divide-slate-100 rounded-xl bg-slate-50 px-2.5 py-1">
                      {items.map((item, idx) => (
                        <div
                          key={item.id || idx}
                          className="flex items-center justify-between py-1 text-xs"
                        >
                          <span className="text-slate-700">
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

                  <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
                    {order.advance_used > 0 && (
                      <span className="rounded bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
                        Advance Used: ₹{order.advance_used.toLocaleString('en-IN')}
                      </span>
                    )}
                    {order.amount_paid_now > 0 && (
                      <span className="rounded bg-blue-50 px-2 py-0.5 font-semibold text-blue-700">
                        Paid: ₹{order.amount_paid_now.toLocaleString('en-IN')}
                      </span>
                    )}
                    {order.credit_added > 0 && (
                      <span className="rounded bg-red-50 px-2 py-0.5 font-semibold text-red-700">
                        Udhaar: ₹{order.credit_added.toLocaleString('en-IN')}
                      </span>
                    )}
                  </div>

                  <div className="mt-2.5 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => generateInvoicePdf(order, customer)}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 active:scale-95"
                    >
                      <FileDown className="h-3.5 w-3.5 text-teal-700" />
                      <span>Bill PDF</span>
                    </button>
                    {singleWhatsappUrl && (
                      <a
                        href={singleWhatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white active:scale-95"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>WhatsApp Bill</span>
                      </a>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
