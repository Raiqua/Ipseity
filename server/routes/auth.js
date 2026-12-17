import { Router } from 'express';
import crypto from 'crypto';
import { rateLimit } from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import auth from '../middleware/auth.js';
import { sendMail } from '../utils/mail.js';

const router = Router();

const createToken = (user) =>
  jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });

const publicUser = (u) => ({
  id: u._id,
  name: u.name,
  email: u.email,
  role: u.role,
  occupation: u.occupation,
  monthlyIncome: u.monthlyIncome,
  financialGoal: u.financialGoal,
  avatar: u.avatar,
});

router.post('/register', async (req, res) => {
  const name = String(req.body?.name ?? '').trim();
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');

  if (!name) return res.status(400).json({ message: 'Name is required' });
  if (!/^\S+@\S+\.\S+$/.test(email))
    return res.status(400).json({ message: 'Enter a valid email' });
  if (password.length < 8)
    return res.status(400).json({ message: 'Password must be at least 8 characters' });
  if (await User.findOne({ email }))
    return res.status(409).json({ message: 'Email is already registered' });

  const user = await User.create({ name, email, password: await bcrypt.hash(password, 10) });
  res.status(201).json({ token: createToken(user), user: publicUser(user) });
});

router.post('/login', async (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');

  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await bcrypt.compare(password, user.password)))
    return res.status(401).json({ message: 'Wrong email or password' });
  if (user.disabled) return res.status(403).json({ message: 'This account has been blocked' });

  await User.updateOne({ _id: user._id }, { lastActiveAt: new Date() });
  res.json({ token: createToken(user), user: publicUser(user) });
});

// ---- Forgot / reset password ----
const resetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: { message: 'Too many attempts. Please try again in a few minutes.' },
});
const sha256 = (v) => crypto.createHash('sha256').update(v).digest('hex');

router.post('/forgot', resetLimiter, async (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const reply = { message: 'If that email is registered, a reset link is on its way. It works for 15 minutes.' };
  if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ message: 'Enter a valid email' });

  const user = await User.findOne({ email });
  if (user && !user.disabled) {
    const token = crypto.randomBytes(32).toString('hex');
    // Only a hash is stored, so a database leak does not expose working reset links
    await User.updateOne(
      { _id: user._id },
      { resetTokenHash: sha256(token), resetExpires: new Date(Date.now() + 15 * 60 * 1000) }
    );
    const base = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');
    const link = `${base}/reset/${token}`;
    try {
      await sendMail({
        to: user.email,
        subject: 'Reset your Ipseity password',
        text: `Hi ${user.name},\n\nUse this link to set a new password (valid for 15 minutes):\n${link}\n\nIf you did not ask for this, you can ignore this email.`,
        html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#2a1417">
          <h2 style="font-weight:400">Reset your password</h2>
          <p>Hi ${user.name.replace(/[<>&]/g, '')}, click the button to set a new password. The link works for 15 minutes.</p>
          <p><a href="${link}" style="display:inline-block;background:#7a2a33;color:#fff;padding:12px 22px;border-radius:10px;text-decoration:none">Set new password</a></p>
          <p style="font-size:12px;color:#7d726b">If you did not ask for this, you can ignore this email.</p></div>`,
      });
    } catch (err) {
      console.error('Reset email failed:', err.message);
    }
  }
  // Same answer whether or not the email exists, so nobody can check who has an account
  res.json(reply);
});

router.post('/reset', resetLimiter, async (req, res) => {
  const token = String(req.body?.token ?? '');
  const password = String(req.body?.password ?? '');
  if (password.length < 8)
    return res.status(400).json({ message: 'Password must be at least 8 characters' });
  if (!/^[a-f0-9]{64}$/.test(token))
    return res.status(400).json({ message: 'This reset link is invalid or has expired' });

  const user = await User.findOne({ resetTokenHash: sha256(token), resetExpires: { $gt: new Date() } });
  if (!user) return res.status(400).json({ message: 'This reset link is invalid or has expired' });

  await User.updateOne(
    { _id: user._id },
    { password: await bcrypt.hash(password, 10), $unset: { resetTokenHash: 1, resetExpires: 1 } }
  );
  res.json({ message: 'Password changed. You can log in now.' });
});

router.get('/me', auth, async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) return res.status(404).json({ message: 'User not found' });
  // Record activity at most once an hour (also fills it in for older accounts)
  await User.updateOne(
    { _id: user._id, $or: [{ lastActiveAt: { $lt: new Date(Date.now() - 3600 * 1000) } }, { lastActiveAt: { $exists: false } }] },
    { lastActiveAt: new Date() }
  );
  res.json(publicUser(user));
});

router.put('/me', auth, async (req, res) => {
  const { occupation = '', monthlyIncome = 0, financialGoal = '' } = req.body ?? {};
  const income = Number(monthlyIncome);
  if (!Number.isFinite(income) || income < 0)
    return res.status(400).json({ message: 'Income must be 0 or more' });

  const user = await User.findByIdAndUpdate(
    req.userId,
    { occupation: String(occupation), monthlyIncome: income, financialGoal: String(financialGoal) },
    { returnDocument: 'after', runValidators: true }
  );
  if (!user) return res.status(404).json({ message: 'User not found' });
  res.json(publicUser(user));
});

// Profile photo: the website sends a small JPEG as a data URL. An empty string removes it.
router.put('/me/avatar', auth, async (req, res) => {
  const avatar = String(req.body?.avatar ?? '');
  if (avatar && (avatar.length > 80000 || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(avatar)))
    return res.status(400).json({ message: 'Invalid photo' });

  const user = await User.findByIdAndUpdate(req.userId, { avatar }, { returnDocument: 'after' });
  if (!user) return res.status(404).json({ message: 'User not found' });
  res.json(publicUser(user));
});

export default router;
