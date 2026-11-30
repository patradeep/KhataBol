import { useState } from 'react';
import {
  Calendar,
  ChevronRight,
  Edit3,
  Phone,
  Plus,
  Search,
  Users,
  X,
} from 'lucide-react';
import { CustomerLedgerSheet } from './CustomerLedgerSheet.jsx';

export function CustomersTab({ customers, orders, onUpdatePhone, onAddCustomer }) {
  const [search, setSearch] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState(null);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [phoneInput, setPhoneInput] = useState('');
  const [savingPhone, setSavingPhone] = useState(false);

  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newTag, setNewTag] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [addingCustomer, setAddingCustomer] = useState(false);

  const filtered = customers.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      (c.tag_or_location ?? '').toLowerCase().includes(q) ||
      c.customer_code.toLowerCase().includes(q) ||
      (c.phone_number ?? '').includes(q)
    );
  });

  function openPhoneModal(customer) {
    setEditingCustomer(customer);
    setPhoneInput(customer.phone_number ?? '');
  }

  async function handleSavePhone(e) {
    e.preventDefault();
    if (!editingCustomer) return;
    setSavingPhone(true);
    try {
      await onUpdatePhone(editingCustomer.id, phoneInput.trim() || null);
      setEditingCustomer(null);
    } finally {
      setSavingPhone(false);
    }
  }

  async function handleCreateCustomer(e) {
    e.preventDefault();
    if (!newName.trim()) return;
    setAddingCustomer(true);
    try {
      await onAddCustomer({
        name: newName.trim(),
        tag_or_location: newTag.trim() || null,
        phone_number: newPhone.trim() || null,
      });
      setNewName('');
      setNewTag('');
      setNewPhone('');
      setShowAddModal(false);
    } finally {
      setAddingCustomer(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customer, tag, or code..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-sm font-semibold text-white shadow-sm active:scale-95"
        >
          <Plus className="h-4 w-4" />
          <span>Add</span>
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <Users className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-2 text-sm font-medium text-slate-600">No customers found</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((customer) => {
            const owes = customer.signed_balance < 0;
            const hasAdvance = customer.signed_balance > 0;
            const balanceLabel = owes
              ? `Owes ₹${Math.abs(customer.signed_balance).toLocaleString('en-IN')}`
              : hasAdvance
                ? `Advance ₹${customer.signed_balance.toLocaleString('en-IN')}`
                : 'Settled ₹0';

            const pillClasses = owes
              ? 'bg-red-100 text-red-700 border-red-200'
              : hasAdvance
                ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
                : 'bg-slate-100 text-slate-600 border-slate-200';

            const txnCount = orders.filter((o) => o.customer_id === customer.id).length;

            return (
              <div
                key={customer.id}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedCustomerId(customer.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedCustomerId(customer.id);
                  }
                }}
                className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-teal-400 active:scale-[0.99]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="text-base font-bold text-slate-900">
                        {customer.name}
                      </h3>
                      {customer.tag_or_location && (
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                          {customer.tag_or_location}
                        </span>
                      )}
                      <span className="text-xs font-mono font-semibold text-slate-400">
                        {customer.customer_code}
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {customer.phone_number ? (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-teal-50 px-2 py-1 text-xs font-medium text-teal-800">
                          <Phone className="h-3 w-3" />+{customer.phone_number}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-xs font-medium text-slate-500">
                          No Phone
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openPhoneModal(customer);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 active:scale-95"
                      >
                        <Edit3 className="h-3 w-3" />
                        <span>{customer.phone_number ? 'Edit Phone' : 'Add Phone'}</span>
                      </button>

                      <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-teal-700">
                        <span>
                          {txnCount} {txnCount === 1 ? 'txn' : 'txns'}
                        </span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </div>

                  <span
                    className={`shrink-0 rounded-full border px-3 py-1 text-xs font-bold ${pillClasses}`}
                  >
                    {balanceLabel}
                  </span>
                </div>

                {(customer.pending_dates_count > 0 || customer.next_due_date) && (
                  <div className="mt-3 flex items-center justify-between rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    <span className="font-semibold">
                      Pending Dates: {customer.pending_dates_count}
                    </span>
                    {customer.next_due_date && (
                      <span className="inline-flex items-center gap-1 font-bold">
                        <Calendar className="h-3.5 w-3.5" />
                        Next Due: {customer.next_due_date}
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {editingCustomer && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-3xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {editingCustomer.phone_number ? 'Edit Phone Number' : 'Add Phone Number'}
                </h2>
                <p className="text-xs text-slate-500">
                  {editingCustomer.name}
                  {editingCustomer.tag_or_location
                    ? ` (${editingCustomer.tag_or_location})`
                    : ''}{' '}
                  • {editingCustomer.customer_code}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingCustomer(null)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSavePhone} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Mobile Number (10-digit Indian or with 91)
                </label>
                <input
                  type="tel"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="9876543210 (leave blank to remove)"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-base font-medium focus:border-teal-600 focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-slate-400">
                  WhatsApp share buttons automatically appear once a valid number is saved.
                </p>
              </div>

              <div className="flex gap-2">
                {editingCustomer.phone_number && (
                  <button
                    type="button"
                    disabled={savingPhone}
                    onClick={async () => {
                      setSavingPhone(true);
                      try {
                        await onUpdatePhone(editingCustomer.id, null);
                        setEditingCustomer(null);
                      } finally {
                        setSavingPhone(false);
                      }
                    }}
                    className="rounded-xl border border-red-200 px-4 py-3 text-sm font-bold text-red-600"
                  >
                    Remove
                  </button>
                )}
                <button
                  type="submit"
                  disabled={savingPhone}
                  className="flex-1 rounded-xl bg-teal-700 py-3 text-sm font-bold text-white shadow-sm disabled:opacity-50"
                >
                  {savingPhone ? 'Saving...' : 'Save Phone Number'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-3xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold text-slate-900">Add Customer</h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateCustomer} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Customer Name *
                </label>
                <input
                  required
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g., Mohan"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Tag / Location (for disambiguation)
                </label>
                <input
                  type="text"
                  value={newTag}
                  onChange={(e) => setNewTag(e.target.value)}
                  placeholder="e.g., Gupta, Main Market"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Mobile Number (Optional)
                </label>
                <input
                  type="tel"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="9876543210"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={addingCustomer}
                className="mt-2 w-full rounded-xl bg-teal-700 py-3 text-sm font-bold text-white shadow-sm disabled:opacity-50"
              >
                {addingCustomer ? 'Adding...' : 'Save Customer'}
              </button>
            </form>
          </div>
        </div>
      )}

      <CustomerLedgerSheet
        customer={customers.find((c) => c.id === selectedCustomerId) ?? null}
        orders={orders}
        onClose={() => setSelectedCustomerId(null)}
      />
    </div>
  );
}
