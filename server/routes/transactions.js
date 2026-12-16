import { Router } from 'express';
import mongoose from 'mongoose';
import Transaction from '../models/Transaction.js';
import auth from '../middleware/auth.js';

const router = Router();
router.use(auth);

const CATEGORIES = {
  expense: ['Food', 'Transport', 'Rent', 'Bills', 'Shopping', 'Health', 'Entertainment', 'Education', 'Other'],
  income: ['Salary', 'Pocket money', 'Freelance', 'Gift', 'Other'],
};

const currentMonth = () => new Date().toISOString().slice(0, 7);

// GET /api/transactions?month=2026-12  -> list + monthly summary
router.get('/', async (req, res) => {
  let month = String(req.query.month ?? '');
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) month = currentMonth();

  const start = new Date(`${month}-01T00:00:00.000Z`);
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + 1);

  const transactions = await Transaction.find({
    user: req.userId,
    date: { $gte: start, $lt: end },
  }).sort({ date: -1, createdAt: -1 });

  let income = 0;
  let expense = 0;
  const byCat = {};
  for (const t of transactions) {
    if (t.type === 'income') income += t.amount;
    else {
      expense += t.amount;
      byCat[t.category] = (byCat[t.category] || 0) + t.amount;
    }
  }
  const byCategory = Object.entries(byCat)
    .map(([category, total]) => ({ category, total }))
    .sort((a, b) => b.total - a.total);

  res.json({ transactions, summary: { income, expense, savings: income - expense, byCategory } });
});

router.post('/', async (req, res) => {
  const { type, category, date } = req.body ?? {};
  const amount = Number(req.body?.amount);
  const note = String(req.body?.note ?? '').trim().slice(0, 200);

  if (!CATEGORIES[type]) return res.status(400).json({ message: 'Type must be income or expense' });
  if (!Number.isFinite(amount) || amount <= 0)
    return res.status(400).json({ message: 'Amount must be more than 0' });
  if (!CATEGORIES[type].includes(category))
    return res.status(400).json({ message: 'Choose a valid category' });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date)) || isNaN(new Date(date)))
    return res.status(400).json({ message: 'Choose a valid date' });

  const t = await Transaction.create({ user: req.userId, type, amount, category, date: new Date(date), note });
  res.status(201).json(t);
});

router.delete('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid id' });
  const t = await Transaction.findOneAndDelete({ _id: req.params.id, user: req.userId });
  if (!t) return res.status(404).json({ message: 'Entry not found' });
  res.json({ message: 'Deleted' });
});

export default router;