import { useState } from 'react';
import { AlertTriangle, Edit3, Package, Plus, Search, X } from 'lucide-react';

export function StockTab({ products, onAddProduct, onUpdateProduct }) {
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [editingProduct, setEditingProduct] = useState(null);
  const [editPrice, setEditPrice] = useState('');
  const [editStock, setEditStock] = useState('');
  const [editThreshold, setEditThreshold] = useState('');
  const [editUnit, setEditUnit] = useState('pcs');
  const [editAliases, setEditAliases] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const [name, setName] = useState('');
  const [unit, setUnit] = useState('pcs');
  const [defaultPrice, setDefaultPrice] = useState('');
  const [stockQty, setStockQty] = useState('');
  const [lowThreshold, setLowThreshold] = useState('5');
  const [aliasesRaw, setAliasesRaw] = useState('');

  const filtered = products.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      p.aliases.some((a) => a.toLowerCase().includes(q))
    );
  });

  async function handleSubmit(e) {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    try {
      const aliases = aliasesRaw
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
      if (!aliases.includes(name.trim().toLowerCase())) {
        aliases.unshift(name.trim().toLowerCase());
      }
      await onAddProduct({
        name: name.trim(),
        unit: unit.trim() || 'pcs',
        default_price: Number(defaultPrice) || 0,
        stock_quantity: Number(stockQty) || 0,
        low_stock_threshold: Number(lowThreshold) || 5,
        aliases,
      });
      setName('');
      setUnit('pcs');
      setDefaultPrice('');
      setStockQty('');
      setLowThreshold('5');
      setAliasesRaw('');
      setShowModal(false);
    } finally {
      setSubmitting(false);
    }
  }

  function openEditModal(product) {
    setEditingProduct(product);
    setEditPrice(String(product.default_price));
    setEditStock(String(product.stock_quantity));
    setEditThreshold(String(product.low_stock_threshold));
    setEditUnit(product.unit);
    setEditAliases(product.aliases.join(', '));
  }

  async function handleSaveEdit(e) {
    e.preventDefault();
    if (!editingProduct) return;
    setSavingEdit(true);
    try {
      const aliases = editAliases
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
      await onUpdateProduct(editingProduct.id, {
        default_price: Number(editPrice) || 0,
        stock_quantity: Math.max(0, Number(editStock) || 0),
        low_stock_threshold: Math.max(0, Number(editThreshold) || 0),
        unit: editUnit.trim() || 'pcs',
        aliases,
      });
      setEditingProduct(null);
    } finally {
      setSavingEdit(false);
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
            placeholder="Search stock item..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-sm font-semibold text-white shadow-sm active:scale-95"
        >
          <Plus className="h-4 w-4" />
          <span>Add</span>
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <Package className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-2 text-sm font-medium text-slate-600">No products found</p>
          <p className="text-xs text-slate-400">
            Tap &ldquo;Add&rdquo; or speak &ldquo;Add 20 pieces of Sugar at ₹45 each&rdquo;
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((product) => {
            const isOut = product.stock_quantity <= 0;
            const isLow = product.stock_quantity <= product.low_stock_threshold;
            return (
              <div
                key={product.id}
                className={`rounded-2xl border bg-white p-4 shadow-xs transition ${
                  isOut
                    ? 'border-red-200 bg-red-50/30'
                    : isLow
                      ? 'border-amber-200 bg-amber-50/20'
                      : 'border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-slate-900">{product.name}</h3>
                      {isOut ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-700">
                          <AlertTriangle className="h-3 w-3" />
                          Out of Stock
                        </span>
                      ) : isLow ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                          <AlertTriangle className="h-3 w-3" />
                          Low Stock
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-sm font-medium text-slate-600">
                      ₹{Number(product.default_price).toLocaleString('en-IN')}{' '}
                      <span className="text-xs font-normal text-slate-400">
                        per {product.unit}
                      </span>
                    </p>
                    {product.aliases.length > 0 && (
                      <p className="mt-1.5 truncate text-[11px] text-slate-400">
                        Voice tags: {product.aliases.slice(0, 4).join(', ')}
                      </p>
                    )}

                    <button
                      type="button"
                      onClick={() => openEditModal(product)}
                      className="mt-2 inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-teal-50 hover:text-teal-800 active:scale-95"
                    >
                      <Edit3 className="h-3 w-3" />
                      <span>Update Price / Stock</span>
                    </button>
                  </div>

                  <div className="shrink-0 rounded-xl bg-slate-100 px-3 py-2 text-right">
                    <div
                      className={`text-xl font-extrabold leading-none ${
                        isOut
                          ? 'text-red-600'
                          : isLow
                            ? 'text-amber-700'
                            : 'text-slate-900'
                      }`}
                    >
                      {product.stock_quantity}
                    </div>
                    <div className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      {product.unit} left
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-3xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold text-slate-900">Add New Product</h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Product Name *
                </label>
                <input
                  required
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Toor Dal, Cement Bag"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Unit
                  </label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                  >
                    <option value="pcs">pcs</option>
                    <option value="kg">kg</option>
                    <option value="L">L</option>
                    <option value="pkt">pkt</option>
                    <option value="bag">bag</option>
                    <option value="box">box</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Price per Unit (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={defaultPrice}
                    onChange={(e) => setDefaultPrice(e.target.value)}
                    placeholder="120"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Opening Stock
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={stockQty}
                    onChange={(e) => setStockQty(e.target.value)}
                    placeholder="25"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Low Stock Alert At
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    value={lowThreshold}
                    onChange={(e) => setLowThreshold(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Spoken Aliases (comma separated)
                </label>
                <input
                  type="text"
                  value={aliasesRaw}
                  onChange={(e) => setAliasesRaw(e.target.value)}
                  placeholder="e.g., arhar dal, yellow dal"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="mt-2 w-full rounded-xl bg-teal-700 py-3 text-sm font-bold text-white shadow-sm disabled:opacity-50"
              >
                {submitting ? 'Saving...' : 'Save Product'}
              </button>
            </form>
          </div>
        </div>
      )}

      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-3xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Update {editingProduct.name}
                </h2>
                <p className="text-xs text-slate-500">
                  Change daily rate, stock count, or voice tags
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Price per Unit (₹)
                  </label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="0"
                    value={editPrice}
                    onChange={(e) => setEditPrice(e.target.value)}
                    className="w-full rounded-xl border border-teal-300 bg-teal-50/30 px-3 py-2.5 text-sm font-bold text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Unit
                  </label>
                  <select
                    value={editUnit}
                    onChange={(e) => setEditUnit(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                  >
                    <option value="pcs">pcs</option>
                    <option value="kg">kg</option>
                    <option value="L">L</option>
                    <option value="pkt">pkt</option>
                    <option value="bag">bag</option>
                    <option value="box">box</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Current Stock
                  </label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="0"
                    value={editStock}
                    onChange={(e) => setEditStock(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Low Stock Alert At
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    value={editThreshold}
                    onChange={(e) => setEditThreshold(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Voice Aliases (comma separated)
                </label>
                <input
                  type="text"
                  value={editAliases}
                  onChange={(e) => setEditAliases(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={savingEdit}
                className="mt-2 w-full rounded-xl bg-teal-700 py-3 text-sm font-bold text-white shadow-sm disabled:opacity-50"
              >
                {savingEdit ? 'Updating...' : 'Save Changes'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
