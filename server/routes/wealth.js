import { Router } from 'express';
import mongoose from 'mongoose';
import Holding from '../models/Holding.js';
import Transaction from '../models/Transaction.js';
import auth from '../middleware/auth.js';
import { buildWealth } from '../utils/wealth.js';

const router = Router();
router.use(auth);

const MAX = 1e10;
const CATEGORIES = {
  investment: ['Stocks', 'Mutual funds', 'SIP', 'Fixed deposit', 'Gold', 'Other'],
  asset: ['Property', 'Vehicle', 'Jewellery', 'Cash in hand', 'Other'],
};
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s)) && !isNaN(new Date(`${s}T00:00:00Z`));

const present = (h) => ({
  _id: h._id,
  name: h.name,
  kind: h.kind,
  category: h.category,
  amount: h.amount,
  date: h.date.toISOString().slice(0, 10),
});

// GET /api/wealth?today=2026-12-15 -> holdings, totals, net worth per month
router.get('/', async (req, res) => {
  const today = isDate(req.query.today) ? req.query.today : new Date().toISOString().slice(0, 10);

  const rows = await Transaction.aggregate([
    { $match: { user: new mongoose.Types.ObjectId(req.userId) } },
    { $group: { _id: { m: { $dateToString: { format: '%Y-%m', date: '$date' } }, type: '$type' }, total: { $sum: '$amount' } } },
  ]);
  const net = {};
  for (const r of rows) net[r._id.m] = (net[r._id.m] || 0) + (r._id.type === 'income' ? r.total : -r.total);

  const holdings = await Holding.find({ user: req.userId }).sort({ createdAt: 1 });
  const { totals, history } = buildWealth(
    net,
    holdings.map((h) => ({ kind: h.kind, amount: h.amount, month: h.date.toISOString().slice(0, 7) })),
    today
  );
  res.json({ holdings: holdings.map(present), totals, history });
});

router.post('/holdings', async (req, res) => {
  const name = String(req.body?.name ?? '').trim();
  const { kind, category, date } = req.body ?? {};
  const amount = Number(req.body?.amount);

  if (!name) return res.status(400).json({ message: 'Name is required' });
  if (name.length > 60) return res.status(400).json({ message: 'Name is too long (max 60)' });
  if (!CATEGORIES[kind]) return res.status(400).json({ message: 'Choose investment or asset' });
  if (!CATEGORIES[kind].includes(category)) return res.status(400).json({ message: 'Choose a valid type' });
  if (!Number.isFinite(amount) || amount <= 0 || amount > MAX)
    return res.status(400).json({ message: 'Value must be more than 0' });
  const limit = new Date(Date.now() + 36 * 3600 * 1000).toISOString().slice(0, 10);
  if (!isDate(date) || date > limit) return res.status(400).json({ message: 'Choose a valid date (not in the future)' });
  if ((await Holding.countDocuments({ user: req.userId })) >= 50)
    return res.status(400).json({ message: 'You can track up to 50 holdings' });

  const h = await Holding.create({ user: req.userId, name, kind, category, amount, date: new Date(date) });
  res.status(201).json(present(h));
});

// Update the current value of a holding
router.put('/holdings/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid id' });
  const amount = Number(req.body?.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > MAX)
    return res.status(400).json({ message: 'Value must be more than 0' });

  const h = await Holding.findOneAndUpdate(
    { _id: req.params.id, user: req.userId },
    { amount },
    { returnDocument: 'after', runValidators: true }
  );
  if (!h) return res.status(404).json({ message: 'Holding not found' });
  res.json(present(h));
});

router.delete('/holdings/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid id' });
  const h = await Holding.findOneAndDelete({ _id: req.params.id, user: req.userId });
  if (!h) return res.status(404).json({ message: 'Holding not found' });
  res.json({ message: 'Deleted' });
});

export default router;