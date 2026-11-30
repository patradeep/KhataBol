import { isDatabaseConnected } from '../config/db.js';
import { createMongoStore } from '../lib/mongoStore.js';

const store = createMongoStore();

function normalizeIndianPhone(rawPhone) {
  const digits = rawPhone ? String(rawPhone).replace(/[^\d]/g, '') : '';
  if (!digits) return null;
  return digits.length === 10 ? `91${digits}` : digits;
}

export function getHealth(_req, res) {
  res.json({
    ok: true,
    database: isDatabaseConnected() ? 'connected' : 'disconnected',
    wispr_configured: Boolean(process.env.WISPR_FLOW_API_KEY),
  });
}

export async function getDashboard(_req, res) {
  try {
    const [products, customers, orders] = await Promise.all([
      store.getProducts(),
      store.getCustomers(),
      store.getOrders(),
    ]);
    res.json({ products, customers, orders });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

export async function createProduct(req, res) {
  try {
    const { name, unit, default_price, stock_quantity, low_stock_threshold, aliases } =
      req.body;
    const trimmedName = String(name || '').trim();
    const created = await store.createProduct({
      name: trimmedName,
      unit: String(unit || 'pcs').trim(),
      default_price: Number(default_price) || 0,
      stock_quantity: Number(stock_quantity) || 0,
      low_stock_threshold: Number(low_stock_threshold) || 5,
      aliases:
        Array.isArray(aliases) && aliases.length
          ? aliases
          : [trimmedName.toLowerCase()],
    });
    res.status(201).json(created);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
}

export async function updateProduct(req, res) {
  try {
    const updated = await store.updateProduct(req.params.id, req.body);
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
}

export async function createCustomer(req, res) {
  try {
    const { name, tag_or_location, phone_number } = req.body;
    const customer_code = await store.getNextCustomerCode();
    const created = await store.createCustomer({
      customer_code,
      name: String(name || '').trim(),
      tag_or_location: tag_or_location ? String(tag_or_location).trim() : null,
      phone_number: normalizeIndianPhone(phone_number),
      signed_balance: 0,
      next_due_date: null,
      pending_dates_count: 0,
    });
    res.status(201).json(created);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
}

export async function updateCustomerPhone(req, res) {
  try {
    const updated = await store.updateCustomer(req.params.id, {
      phone_number: normalizeIndianPhone(req.body.phone_number),
    });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
}
