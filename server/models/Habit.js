import mongoose from 'mongoose';

const habitSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    frequency: { type: String, enum: ['daily', 'weekly', 'monthly'], default: 'daily' },
    completions: { type: [String], default: [] }, // dates like '2026-12-15'
  },
  { timestamps: true }
);

export default mongoose.model('Habit', habitSchema);