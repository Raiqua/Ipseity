import { Router } from 'express';
import mongoose from 'mongoose';
import Goal from '../models/Goal.js';
import auth from '../middleware/auth.js';

const router = Router();
router.use(auth);

const MAX = 1e9;

const present = (g) => ({
  _id: g._id,
  name: g.name,
  targetAmount: g.targetAmount,
  savedAmount: g.savedAmount,
  deadline: g.deadline ? g.deadline.toISOString().slice(0, 10) : null,
  percent: Math.min(100, Math.floor((g.savedAmount / g.targetAmount) * 100)),
  completed: g.savedAmount >= g.targetAmount,
});

router.get('/', async (req, res) => {
  const goals = (await Goal.find({ user: req.userId }).sort({ createdAt: 1 })).map(present);
  const total = goals.length;
  res.json({
    goals,
    summary: {
      total,
      completed: goals.filter((g) => g.completed).length,
      averagePercent: total ? Math.round(goals.reduce((s, g) => s + g.percent, 0) / total) : 0,
      totalSaved: goals.reduce((s, g) => s + g.savedAmount, 0),
      totalTarget: goals.reduce((s, g) => s + g.targetAmount, 0),
    },
  });
});

router.post('/', async (req, res) => {
  const name = String(req.body?.name ?? '').trim();
  const targetAmount = Number(req.body?.targetAmount);
  const savedAmount = Number(req.body?.savedAmount || 0);
  const deadline = req.body?.deadline;

  if (!name) return res.status(400).json({ message: 'Goal name is required' });
  if (name.length > 60) return res.status(400).json({ message: 'Name is too long (max 60)' });
  if (!Number.isFinite(targetAmount) || targetAmount <= 0 || targetAmount > MAX)
    return res.status(400).json({ message: 'Target amount must be more than 0' });
  if (!Number.isFinite(savedAmount) || savedAmount < 0 || savedAmount > MAX)
    return res.status(400).json({ message: 'Already saved must be 0 or more' });
  if (deadline && (!/^\d{4}-\d{2}-\d{2}$/.test(String(deadline)) || isNaN(new Date(deadline))))
    return res.status(400).json({ message: 'Choose a valid deadline' });
  if ((await Goal.countDocuments({ user: req.userId })) >= 20)
    return res.status(400).json({ message: 'You can have up to 20 goals' });

  const goal = await Goal.create({
    user: req.userId,
    name,
    targetAmount,
    savedAmount,
    deadline: deadline ? new Date(deadline) : null,
  });
  res.status(201).json(present(goal));
});

// Add money (positive amount) or take money out (negative amount).
router.post('/:id/contribute', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid id' });
  const amount = Number(req.body?.amount);
  if (!Number.isFinite(amount) || amount === 0 || Math.abs(amount) > MAX)
    return res.status(400).json({ message: 'Enter an amount above 0' });

  const goal = await Goal.findOne({ _id: req.params.id, user: req.userId });
  if (!goal) return res.status(404).json({ message: 'Goal not found' });

  goal.savedAmount = Math.max(0, goal.savedAmount + amount);
  await goal.save();
  res.json(present(goal));
});

router.delete('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid id' });
  const g = await Goal.findOneAndDelete({ _id: req.params.id, user: req.userId });
  if (!g) return res.status(404).json({ message: 'Goal not found' });
  res.json({ message: 'Deleted' });
});

export default router;