import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    aliases: { type: [String], default: [] },
    unit: { type: String, default: 'pcs' },
    default_price: { type: Number, default: 0 },
    stock_quantity: { type: Number, default: 0 },
    low_stock_threshold: { type: Number, default: 5 },
  },
  {
    timestamps: { createdAt: false, updatedAt: 'updated_at' },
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

export const Product = mongoose.model('Product', productSchema);
