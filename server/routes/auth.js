import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import auth from '../middleware/auth.js';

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
  avatar: u.avatar,
  financialGoal: u.financialGoal,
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


router.put('/me/avatar', auth, async (req, res) => {
  const avatar = String(req.body?.avatar ?? '');
  if (avatar && (avatar.length > 80000 || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(avatar)))
    return res.status(400).json({ message: 'Invalid photo' });

  const user = await User.findByIdAndUpdate(req.userId, { avatar }, { returnDocument: 'after' });
  if (!user) return res.status(404).json({ message: 'User not found' });
  res.json(publicUser(user));
});

export default router;