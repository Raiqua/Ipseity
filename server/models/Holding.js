import mongoose from 'mongoose';

const holdingSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    kind: { type: String, enum: ['investment', 'asset'], required: true },
    category: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0.01 }, // current value
    date: { type: Date, required: true }, // when you got it
  },
  { timestamps: true }
);

export default mongoose.model('Holding', holdingSchema);