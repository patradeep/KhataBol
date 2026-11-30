import mongoose from 'mongoose';

const orderItemSchema = new mongoose.Schema(
  {
    product_id: { type: String, default: null },
    product_name_snapshot: { type: String, required: true },
    quantity: { type: Number, required: true },
    line_total: { type: Number, required: true },
  },
  {
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (_doc, ret) => {
        ret.id = String(ret._id);
        delete ret._id;
        return ret;
      },
    },
  }
);

const orderSchema = new mongoose.Schema(
  {
    invoice_number: { type: String, required: true, unique: true },
    customer_id: { type: String, default: null },
    type: {
      type: String,
      required: true,
      enum: [
        'SALE_PAID',
        'SALE_CREDIT',
        'SALE_PARTIAL',
        'ADVANCE_DEPOSIT',
        'CREDIT_SETTLEMENT',
        'RESTOCK',
      ],
    },
    subtotal_amount: { type: Number, default: 0 },
    discount_amount: { type: Number, default: 0 },
    advance_used: { type: Number, default: 0 },
    amount_paid_now: { type: Number, default: 0 },
    credit_added: { type: Number, default: 0 },
    due_date: { type: String, default: null },
    is_cleared: { type: Boolean, default: false },
    raw_voice_transcript: { type: String, required: true },
    items: { type: [orderItemSchema], default: [] },
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: false },
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (_doc, ret) => {
        ret.id = String(ret._id);
        delete ret._id;
        return ret;
      },
    },
  }
);

export const Order = mongoose.model('Order', orderSchema);
