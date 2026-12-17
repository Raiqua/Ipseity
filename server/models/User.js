import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    disabled: { type: Boolean, default: false },
    lastActiveAt: { type: Date, default: Date.now },
    avatar: { type: String, default: '' },
    resetTokenHash: { type: String, select: false },
    resetExpires: { type: Date, select: false },
    occupation: { type: String, default: '', trim: true },
    monthlyIncome: { type: Number, default: 0, min: 0 },
    financialGoal: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

export default mongoose.model('User', userSchema);
