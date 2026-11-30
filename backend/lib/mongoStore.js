import { Product } from '../models/Product.js';
import { Customer } from '../models/Customer.js';
import { Order } from '../models/Order.js';

export function createMongoStore() {
  return {
    async getProducts() {
      const docs = await Product.find().sort({ name: 1 });
      return docs.map((d) => d.toJSON());
    },

    async getCustomers() {
      const docs = await Customer.find().sort({ customer_code: 1 });
      return docs.map((d) => d.toJSON());
    },

    async getOrders() {
      const [orderDocs, customerDocs] = await Promise.all([
        Order.find().sort({ created_at: -1 }),
        Customer.find(),
      ]);
      const customerById = new Map(
        customerDocs.map((c) => {
          const json = c.toJSON();
          return [json.id, json];
        })
      );
      return orderDocs.map((d) => {
        const order = d.toJSON();
        order.customer = order.customer_id
          ? customerById.get(order.customer_id) ?? null
          : null;
        return order;
      });
    },

    async createProduct(input) {
      const doc = await Product.create(input);
      return doc.toJSON();
    },

    async updateProduct(id, patch) {
      const doc = await Product.findByIdAndUpdate(id, patch, { new: true });
      if (!doc) throw new Error('Product not found');
      return doc.toJSON();
    },

    async createCustomer(input) {
      const doc = await Customer.create(input);
      return doc.toJSON();
    },

    async updateCustomer(id, patch) {
      const doc = await Customer.findByIdAndUpdate(id, patch, { new: true });
      if (!doc) throw new Error('Customer not found');
      return doc.toJSON();
    },

    async createOrder(orderInput, items) {
      const doc = await Order.create({
        ...orderInput,
        items: items ?? [],
      });
      return doc.toJSON();
    },

    async updateOrdersForCustomer(customerId, patch, onlyUncleared = false) {
      const filter = { customer_id: customerId };
      if (onlyUncleared) filter.is_cleared = false;
      await Order.updateMany(filter, patch);
    },

    async deleteOrder(orderId) {
      await Order.findByIdAndDelete(orderId);
    },

    async getNextInvoiceNumber() {
      const year = new Date().getFullYear();
      const prefix = `INV-${year}-`;
      const docs = await Order.find({
        invoice_number: { $regex: `^${prefix}` },
      }).select('invoice_number');

      let maxNum = 0;
      for (const doc of docs) {
        const parts = String(doc.invoice_number).split('-');
        const num = Number(parts[2]);
        if (!Number.isNaN(num) && num > maxNum) maxNum = num;
      }
      return `${prefix}${String(maxNum + 1).padStart(4, '0')}`;
    },

    async getNextCustomerCode() {
      const docs = await Customer.find().select('customer_code');
      let maxCode = 100;
      for (const doc of docs) {
        const num = Number(String(doc.customer_code).replace(/^C-/i, ''));
        if (!Number.isNaN(num) && num > maxCode) maxCode = num;
      }
      return `C-${maxCode + 1}`;
    },
  };
}
