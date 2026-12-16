import mongoose from 'mongoose';

const feedbackSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: ['feedback', 'complaint'], default: 'feedback' },
    message: { type: String, required: true, trim: true, maxlength: 1000 },
    status: { type: String, enum: ['open', 'resolved'], default: 'open' },
    reply: { type: String, default: '', trim: true, maxlength: 1000 },
  },
  { timestamps: true }
);

export default mongoose.model('Feedback', feedbackSchema);