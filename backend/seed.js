import { Product } from './models/Product.js';
import { Customer } from './models/Customer.js';
import { Order } from './models/Order.js';

export async function seedDatabaseIfEmpty() {
  const [productCount, customerCount] = await Promise.all([
    Product.countDocuments(),
    Customer.countDocuments(),
  ]);

  if (productCount > 0 || customerCount > 0) {
    return;
  }

  const products = await Product.insertMany([
    {
      name: 'XYZ',
      aliases: ['xyz', 'x y z', 'ek swai zee', 'ex why zed', 'এক্স ওয়াই জেড'],
      unit: 'pcs',
      default_price: 5000,
      stock_quantity: 12,
      low_stock_threshold: 5,
    },
    {
      name: 'ABC',
      aliases: ['abc', 'a b c', 'ay bee see', 'এ বি সি'],
      unit: 'pcs',
      default_price: 1666.67,
      stock_quantity: 18,
      low_stock_threshold: 5,
    },
    {
      name: 'Y',
      aliases: ['y', 'why', 'wai', 'ওয়াই'],
      unit: 'pcs',
      default_price: 1000,
      stock_quantity: 4,
      low_stock_threshold: 5,
    },
    {
      name: 'Basmati Rice',
      aliases: [
        'basmati',
        'chawal',
        'rice',
        'chal',
        'dawat rice',
        'বাসমতী চাল',
        'চাল',
        'চাউল',
        'बासमती चावल',
        'चावल',
      ],
      unit: 'kg',
      default_price: 110,
      stock_quantity: 45,
      low_stock_threshold: 10,
    },
    {
      name: 'Mustard Oil',
      aliases: [
        'sarso tel',
        'sarson ka tel',
        'shorsher tel',
        'mustard',
        'oil',
        'tel',
        'সরষের তেল',
        'সরিষার তেল',
        'তেল',
        'सरसों का तेल',
        'तेल',
      ],
      unit: 'L',
      default_price: 165,
      stock_quantity: 8,
      low_stock_threshold: 6,
    },
  ]);

  const customers = await Customer.insertMany([
    {
      customer_code: 'C-101',
      name: 'Ram',
      tag_or_location: 'Sharma',
      phone_number: '919876543210',
      signed_balance: -3500,
      next_due_date: '2026-12-10',
      pending_dates_count: 1,
    },
    {
      customer_code: 'C-102',
      name: 'Ram',
      tag_or_location: 'Station Road',
      phone_number: null,
      signed_balance: -1200,
      next_due_date: '2026-12-05',
      pending_dates_count: 1,
    },
    {
      customer_code: 'C-103',
      name: 'Suresh',
      tag_or_location: 'Market',
      phone_number: '919811223344',
      signed_balance: 5000,
      next_due_date: null,
      pending_dates_count: 0,
    },
    {
      customer_code: 'C-104',
      name: 'Anita',
      tag_or_location: 'Nehru Nagar',
      phone_number: null,
      signed_balance: 0,
      next_due_date: null,
      pending_dates_count: 0,
    },
  ]);

  const [ramSharma, ramStation] = customers;
  const [, , prodY, prodRice, prodOil] = products;

  await Order.insertMany([
    {
      invoice_number: 'INV-2026-0001',
      customer_id: String(ramSharma._id),
      type: 'SALE_CREDIT',
      subtotal_amount: 3500,
      discount_amount: 0,
      advance_used: 0,
      amount_paid_now: 0,
      credit_added: 3500,
      due_date: '2026-12-10',
      is_cleared: false,
      raw_voice_transcript:
        'Ram Sharma took 20 kg Basmati Rice and 8 L Mustard Oil on credit due Dec 10',
      items: [
        {
          product_id: String(prodRice._id),
          product_name_snapshot: 'Basmati Rice',
          quantity: 20,
          line_total: 2200,
        },
        {
          product_id: String(prodOil._id),
          product_name_snapshot: 'Mustard Oil',
          quantity: 8,
          line_total: 1300,
        },
      ],
    },
    {
      invoice_number: 'INV-2026-0002',
      customer_id: String(ramStation._id),
      type: 'SALE_CREDIT',
      subtotal_amount: 1200,
      discount_amount: 0,
      advance_used: 0,
      amount_paid_now: 0,
      credit_added: 1200,
      due_date: '2026-12-05',
      is_cleared: false,
      raw_voice_transcript: 'Station Road wale Ram ko 1200 ka udhaar diya',
      items: [
        {
          product_id: String(prodY._id),
          product_name_snapshot: 'Y',
          quantity: 1.2,
          line_total: 1200,
        },
      ],
    },
  ]);

  console.log('Seeded initial KhataBol products, customers, and sample orders into MongoDB.');
}
