import mongoose from 'mongoose';

const customerSchema = new mongoose.Schema(
  {
    customer_code: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true },
    tag_or_location: { type: String, default: null },
    phone_number: { type: String, default: null },
    // Negative (< 0) = owes udhaar; Positive (> 0) = advance deposit; 0 = settled
    signed_balance: { type: Number, default: 0 },
    next_due_date: { type: String, default: null },
    pending_dates_count: { type: Number, default: 0 },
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

export const Customer = mongoose.model('Customer', customerSchema);
