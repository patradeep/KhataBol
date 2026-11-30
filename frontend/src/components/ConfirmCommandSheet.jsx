import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Plus,
  RefreshCw,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';

const INTENT_LABELS = {
  CREATE_ORDER: 'Create Bill / Invoice',
  ADVANCE_DEPOSIT: 'Advance Deposit',
  CREDIT_SETTLEMENT: 'Credit (Udhaar) Payment',
  RESTOCK: 'Inventory Restock',
  QUERY_STOCK: 'Stock Check (Read-Only)',
  QUERY_CUSTOMER: 'Customer Balance Check (Read-Only)',
  UNKNOWN: 'Unrecognized — Edit & Re-parse',
};

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

export function ConfirmCommandSheet({
  open,
  initialPayload,
  candidates,
  matchedCustomer,
  sttProvider,
  products,
  customers,
  busy,
  onReparseText,
  onConfirm,
  onCancel,
}) {
  const [draftTranscript, setDraftTranscript] = useState('');
  const [payload, setPayload] = useState(null);

  useEffect(() => {
    if (!initialPayload) {
      setPayload(null);
      setDraftTranscript('');
      return;
    }
    setDraftTranscript(initialPayload.raw_transcript);
    setPayload({
      ...initialPayload,
      discount_amount: initialPayload.discount_amount ?? 0,
      items: (initialPayload.items ?? []).map((item) => ({ ...item })),
    });
  }, [initialPayload]);

  if (!open || !payload) return null;

  const selectedCustomer =
    customers.find((c) => c.id === payload.resolved_customer_id) ??
    matchedCustomer ??
    null;

  const isOrder = payload.intent === 'CREATE_ORDER';
  const isRestock = payload.intent === 'RESTOCK';
  const isMoneyEntry =
    payload.intent === 'ADVANCE_DEPOSIT' || payload.intent === 'CREDIT_SETTLEMENT';
  const isReadOnly =
    payload.intent === 'QUERY_STOCK' || payload.intent === 'QUERY_CUSTOMER';

  const items = payload.items ?? [];
  const grossSubtotal = round2(
    items.reduce((sum, item) => sum + Number(item.line_total ?? 0), 0)
  );
  const discount = round2(
    Math.min(grossSubtotal, Math.max(0, Number(payload.discount_amount ?? 0)))
  );
  const finalPayable = round2(Math.max(0, grossSubtotal - discount));

  const cashNow =
    payload.payment_mode === 'PAID'
      ? finalPayable
      : payload.payment_mode === 'PARTIAL'
        ? Math.min(finalPayable, Math.max(0, Number(payload.amount_paid_now ?? 0)))
        : 0;
  const unpaid = round2(Math.max(0, finalPayable - cashNow));
  const advanceAvailable = Math.max(0, Number(selectedCustomer?.signed_balance ?? 0));
  const advanceUsed = round2(Math.min(advanceAvailable, unpaid));
  const creditAdded = round2(Math.max(0, unpaid - advanceUsed));

  const transcriptEdited =
    draftTranscript.trim() !== payload.raw_transcript.trim();

  function updateItem(index, patch) {
    setPayload((prev) => {
      if (!prev) return prev;
      const nextItems = [...(prev.items ?? [])];
      const current = nextItems[index];
      if (!current) return prev;
      const updated = { ...current, ...patch };
      const qty = Number(updated.quantity || 0);
      if ('unit_price' in patch || ('quantity' in patch && !('line_total' in patch))) {
        const unitPrice = Number(updated.unit_price ?? 0);
        updated.line_total = round2(qty * unitPrice);
      } else if ('line_total' in patch && qty > 0) {
        updated.unit_price = round2(Number(updated.line_total ?? 0) / qty);
      }
      nextItems[index] = updated;
      return { ...prev, items: nextItems };
    });
  }

  function handleSelectProduct(index, productId) {
    const prod = products.find((p) => p.id === productId);
    if (!prod) return;
    const qty = Number(items[index]?.quantity || 1);
    updateItem(index, {
      product_id: prod.id,
      product_name: prod.name,
      unit_price: prod.default_price,
      line_total: round2(qty * prod.default_price),
    });
  }

  function addBlankItem() {
    const firstProd = products[0];
    if (!firstProd) return;
    setPayload((prev) =>
      prev
        ? {
            ...prev,
            items: [
              ...(prev.items ?? []),
              {
                product_id: firstProd.id,
                product_name: firstProd.name,
                quantity: 1,
                unit_price: firstProd.default_price,
                line_total: firstProd.default_price,
              },
            ],
          }
        : prev
    );
  }

  function removeItem(index) {
    setPayload((prev) => {
      if (!prev) return prev;
      const next = [...(prev.items ?? [])];
      next.splice(index, 1);
      return { ...prev, items: next };
    });
  }

  const currentNameLower = (payload.customer_name || '').trim().toLowerCase();
  const duplicateCandidatesActive =
    candidates.length >= 2 &&
    candidates.some((c) => c.name.toLowerCase() === currentNameLower);

  const needsCustomerChoice =
    (isOrder || isMoneyEntry || payload.intent === 'QUERY_CUSTOMER') &&
    duplicateCandidatesActive &&
    !payload.resolved_customer_id &&
    !(payload.customer_tag || '').trim();

  const needsCustomerName =
    (isOrder || isMoneyEntry) &&
    !payload.resolved_customer_id &&
    !(payload.customer_name || '').trim();

  const hasStockWarning =
    isOrder &&
    items.some((item) => {
      const prod = products.find((p) => p.id === item.product_id);
      return prod ? Number(item.quantity) > prod.stock_quantity : false;
    });

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/65 backdrop-blur-[1px]">
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-4 pb-safe shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-full bg-teal-100 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-teal-800">
                Verify Before Saving
              </span>
              {sttProvider && (
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                  {sttProvider === 'wispr-flow'
                    ? 'Wispr Flow STT'
                    : sttProvider === 'groq-whisper'
                      ? 'Whisper STT'
                      : 'Text Input'}
                </span>
              )}
            </div>
            <h2 className="mt-1 text-base font-extrabold text-slate-900">
              {INTENT_LABELS[payload.intent]}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-3 space-y-3.5">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                1. Verify Spoken Transcription
              </label>
              <button
                type="button"
                disabled={busy || !draftTranscript.trim()}
                onClick={() => void onReparseText(draftTranscript.trim())}
                className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-teal-700 shadow-xs ring-1 ring-teal-200 active:scale-95 disabled:opacity-50"
              >
                <RefreshCw className="h-3 w-3" />
                <span>{transcriptEdited ? 'Apply & Re-parse' : 'Re-parse'}</span>
              </button>
            </div>
            <textarea
              rows={2}
              value={draftTranscript}
              onChange={(e) => setDraftTranscript(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-teal-600 focus:outline-none"
            />
            {transcriptEdited && (
              <p className="mt-1 text-[11px] font-semibold text-amber-700">
                You edited the text — tap &ldquo;Apply &amp; Re-parse&rdquo; to update the fields below.
              </p>
            )}
          </div>

          {(isOrder || isMoneyEntry || payload.intent === 'QUERY_CUSTOMER') && (
            <div className="rounded-2xl border border-slate-200 bg-white p-3">
              <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-500">
                2. Customer
              </label>

              {candidates.length >= 2 && (
                <div className="mt-2 space-y-1.5">
                  <p className="text-xs font-semibold text-amber-800">
                    Multiple customers named &ldquo;{payload.customer_name}&rdquo; found — tap one:
                  </p>
                  <div className="grid grid-cols-1 gap-1.5">
                    {candidates.map((c) => {
                      const active = payload.resolved_customer_id === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() =>
                            setPayload((p) =>
                              p
                                ? {
                                    ...p,
                                    resolved_customer_id: c.id,
                                    customer_name: c.name,
                                    customer_tag: c.tag_or_location,
                                  }
                                : p
                            )
                          }
                          className={`flex items-center justify-between rounded-xl border-2 px-3 py-2 text-left text-xs transition ${
                            active
                              ? 'border-teal-600 bg-teal-50'
                              : 'border-slate-200 bg-white hover:border-teal-300'
                          }`}
                        >
                          <div>
                            <span className="font-mono font-bold text-slate-500">
                              {c.customer_code}
                            </span>{' '}
                            <span className="font-bold text-slate-900">
                              {c.name} {c.tag_or_location ?? ''}
                            </span>
                          </div>
                          <span className="inline-flex items-center gap-1 font-bold text-teal-700">
                            <UserCheck className="h-3.5 w-3.5" />
                            {c.signed_balance < 0
                              ? `Owes ₹${Math.abs(c.signed_balance)}`
                              : c.signed_balance > 0
                                ? `Adv ₹${c.signed_balance}`
                                : '₹0'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="mt-2 flex items-center gap-2">
                <select
                  value={payload.resolved_customer_id ?? ''}
                  onChange={(e) => {
                    const id = e.target.value;
                    if (!id) {
                      setPayload((p) =>
                        p ? { ...p, resolved_customer_id: null } : p
                      );
                      return;
                    }
                    const found = customers.find((c) => c.id === id);
                    if (found) {
                      setPayload((p) =>
                        p
                          ? {
                              ...p,
                              resolved_customer_id: found.id,
                              customer_name: found.name,
                              customer_tag: found.tag_or_location,
                            }
                          : p
                      );
                    }
                  }}
                  className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-teal-600 focus:outline-none"
                >
                  <option value="">
                    + New Customer (Type Name Below)
                  </option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.customer_code} — {c.name}
                      {c.tag_or_location ? ` (${c.tag_or_location})` : ''}
                    </option>
                  ))}
                </select>

                {payload.resolved_customer_id && (
                  <button
                    type="button"
                    onClick={() =>
                      setPayload((p) =>
                        p
                          ? {
                              ...p,
                              resolved_customer_id: null,
                            }
                          : p
                      )
                    }
                    className="shrink-0 rounded-xl border border-teal-200 bg-teal-50 px-2.5 py-2 text-[11px] font-bold text-teal-800 hover:bg-teal-100 active:scale-95"
                  >
                    + New / Edit
                  </button>
                )}
              </div>

              {!payload.resolved_customer_id && (
                <div className="mt-2.5 grid grid-cols-2 gap-2 rounded-xl border border-teal-200 bg-teal-50/40 p-2.5">
                  <div>
                    <label className="block text-[10px] font-bold text-teal-900">
                      Customer Name *
                    </label>
                    <input
                      type="text"
                      value={payload.customer_name ?? ''}
                      onChange={(e) =>
                        setPayload((p) =>
                          p
                            ? {
                                ...p,
                                resolved_customer_id: null,
                                customer_name: e.target.value,
                              }
                            : p
                        )
                      }
                      placeholder="Type customer name..."
                      className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900 focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600">
                      Tag / Area (Optional)
                    </label>
                    <input
                      type="text"
                      value={payload.customer_tag ?? ''}
                      onChange={(e) =>
                        setPayload((p) =>
                          p
                            ? {
                                ...p,
                                resolved_customer_id: null,
                                customer_tag: e.target.value || null,
                              }
                            : p
                        )
                      }
                      placeholder="e.g., Station Road"
                      className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {isOrder && (
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  3. Items &amp; Current Rate (₹)
                </span>
                <button
                  type="button"
                  onClick={addBlankItem}
                  className="inline-flex items-center gap-1 rounded-lg bg-teal-50 px-2 py-1 text-[11px] font-bold text-teal-800"
                >
                  <Plus className="h-3 w-3" />
                  <span>Add Item</span>
                </button>
              </div>

              <div className="space-y-2.5">
                {items.map((item, idx) => {
                  const matchedProd = products.find((p) => p.id === item.product_id);
                  const lowStock =
                    matchedProd && Number(item.quantity) > matchedProd.stock_quantity;
                  return (
                    <div
                      key={`${idx}-${item.product_id ?? item.product_name}`}
                      className={`rounded-xl border p-2.5 ${
                        lowStock
                          ? 'border-red-300 bg-red-50/40'
                          : 'border-slate-200 bg-slate-50/60'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <select
                          value={item.product_id ?? ''}
                          onChange={(e) => handleSelectProduct(idx, e.target.value)}
                          className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900"
                        >
                          {!item.product_id && (
                            <option value="">{item.product_name} (Unmatched)</option>
                          )}
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({p.stock_quantity} {p.unit} left)
                            </option>
                          ))}
                        </select>
                        {items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeItem(idx)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="mt-2 grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[10px] font-semibold text-slate-500">
                            Qty {matchedProd ? `(${matchedProd.unit})` : ''}
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            min="0.01"
                            value={item.quantity}
                            onChange={(e) =>
                              updateItem(idx, { quantity: Number(e.target.value) || 0 })
                            }
                            className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-bold"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold text-slate-500">
                            Rate (₹/{matchedProd?.unit ?? 'unit'})
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={item.unit_price ?? 0}
                            onChange={(e) =>
                              updateItem(idx, { unit_price: Number(e.target.value) || 0 })
                            }
                            className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-bold"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold text-slate-500">
                            Total (₹)
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={item.line_total ?? 0}
                            onChange={(e) =>
                              updateItem(idx, { line_total: Number(e.target.value) || 0 })
                            }
                            className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-extrabold text-teal-800"
                          />
                        </div>
                      </div>

                      {lowStock && matchedProd && (
                        <p className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-red-700">
                          <AlertCircle className="h-3 w-3" />
                          Only {matchedProd.stock_quantity} {matchedProd.unit} in stock!
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-3 gap-1.5 pt-1">
                {['PAID', 'CREDIT', 'PARTIAL'].map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() =>
                      setPayload((p) => (p ? { ...p, payment_mode: mode } : p))
                    }
                    className={`rounded-xl py-2 text-xs font-bold transition ${
                      (payload.payment_mode ?? 'CREDIT') === mode
                        ? 'bg-teal-700 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {mode === 'PAID' ? 'Paid Full' : mode === 'CREDIT' ? 'Udhaar' : 'Partial'}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2">
                {payload.payment_mode === 'PARTIAL' && (
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500">
                      Paid Now (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={payload.amount_paid_now ?? 0}
                      onChange={(e) =>
                        setPayload((p) =>
                          p
                            ? { ...p, amount_paid_now: Number(e.target.value) || 0 }
                            : p
                        )
                      }
                      className="mt-0.5 w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-bold"
                    />
                  </div>
                )}

                {payload.payment_mode !== 'PAID' && (
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500">
                      Due Date (Optional)
                    </label>
                    <input
                      type="date"
                      value={payload.due_date ?? ''}
                      onChange={(e) =>
                        setPayload((p) =>
                          p ? { ...p, due_date: e.target.value || null } : p
                        )
                      }
                      className="mt-0.5 w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-[10px] font-semibold text-emerald-700">
                    Shop Discount (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max={grossSubtotal}
                    step="1"
                    value={payload.discount_amount ?? 0}
                    onChange={(e) =>
                      setPayload((p) =>
                        p
                          ? {
                              ...p,
                              discount_amount: Math.max(0, Number(e.target.value) || 0),
                            }
                          : p
                      )
                    }
                    className="mt-0.5 w-full rounded-xl border border-emerald-200 bg-emerald-50/40 px-2.5 py-1.5 text-xs font-extrabold text-emerald-900 focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1 rounded-xl bg-slate-900 p-3 text-xs text-white">
                <div className="flex justify-between text-slate-300">
                  <span>Items Subtotal</span>
                  <span>₹{grossSubtotal.toLocaleString('en-IN')}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-emerald-300">
                    <span>Shopkeeper Discount</span>
                    <span>- ₹{discount.toLocaleString('en-IN')}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-white/15 pt-1 text-sm font-extrabold">
                  <span>Final Bill Total</span>
                  <span>₹{finalPayable.toLocaleString('en-IN')}</span>
                </div>
                {advanceUsed > 0 && (
                  <div className="flex justify-between text-[11px] text-teal-300">
                    <span>Advance Auto-Deducted</span>
                    <span>- ₹{advanceUsed.toLocaleString('en-IN')}</span>
                  </div>
                )}
                {creditAdded > 0 && (
                  <div className="flex justify-between text-[11px] text-amber-300">
                    <span>Udhaar Added</span>
                    <span>₹{creditAdded.toLocaleString('en-IN')}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {isMoneyEntry && (
            <div className="rounded-2xl border border-slate-200 bg-white p-3">
              <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-500">
                3. Amount (₹)
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={
                  payload.intent === 'ADVANCE_DEPOSIT'
                    ? payload.deposit_amount ?? 0
                    : payload.amount_paid_now ?? 0
                }
                onChange={(e) => {
                  const val = Number(e.target.value) || 0;
                  setPayload((p) =>
                    p
                      ? p.intent === 'ADVANCE_DEPOSIT'
                        ? { ...p, deposit_amount: val }
                        : { ...p, amount_paid_now: val }
                      : p
                  );
                }}
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-base font-extrabold text-slate-900"
              />
            </div>
          )}

          {isRestock && items[0] && (
            <div className="grid grid-cols-3 gap-2 rounded-2xl border border-slate-200 bg-white p-3">
              <div className="col-span-3">
                <label className="block text-[10px] font-bold uppercase text-slate-500">
                  Product to Restock
                </label>
                <input
                  type="text"
                  value={items[0].product_name}
                  onChange={(e) => updateItem(0, { product_name: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-500">Qty</label>
                <input
                  type="number"
                  value={items[0].quantity}
                  onChange={(e) =>
                    updateItem(0, { quantity: Number(e.target.value) || 0 })
                  }
                  className="mt-0.5 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-bold"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-[10px] font-semibold text-slate-500">
                  Updated Rate per Unit (₹)
                </label>
                <input
                  type="number"
                  value={items[0].unit_price ?? 0}
                  onChange={(e) =>
                    updateItem(0, { unit_price: Number(e.target.value) || 0 })
                  }
                  className="mt-0.5 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-bold"
                />
              </div>
            </div>
          )}

          {isReadOnly && (
            <div className="rounded-2xl border border-teal-200 bg-teal-50 px-3 py-2.5 text-xs font-medium text-teal-900">
              Verified read-only check — tap &ldquo;Run Query&rdquo; to view the answer.
            </div>
          )}
        </div>

        <div className="mt-4 flex items-center gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 active:scale-95"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={
              busy ||
              needsCustomerChoice ||
              needsCustomerName ||
              hasStockWarning ||
              payload.intent === 'UNKNOWN'
            }
            onClick={() =>
              void onConfirm({
                ...payload,
                raw_transcript: draftTranscript.trim() || payload.raw_transcript,
                discount_amount: discount,
              })
            }
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-teal-700 px-4 py-3 text-sm font-extrabold text-white shadow-md active:scale-95 disabled:opacity-45"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>
              {isReadOnly
                ? 'Run Query'
                : needsCustomerChoice
                  ? 'Select Customer Above'
                  : needsCustomerName
                    ? 'Enter Customer Name'
                    : 'Confirm & Save'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
