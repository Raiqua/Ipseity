import { Router } from 'express';
import mongoose from 'mongoose';
import Habit from '../models/Habit.js';
import auth from '../middleware/auth.js';
import { periodKey, currentStreak } from '../utils/habits.js';

const router = Router();
router.use(auth);

const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s)) && !isNaN(new Date(`${s}T00:00:00Z`));
const todayFrom = (s) => (isDate(s) ? s : new Date().toISOString().slice(0, 10));

const present = (h, today) => {
  const key = periodKey(h.frequency, today);
  return {
    _id: h._id,
    name: h.name,
    frequency: h.frequency,
    streak: currentStreak(h.frequency, h.completions, today),
    doneNow: h.completions.some((d) => periodKey(h.frequency, d) === key),
    totalDone: h.completions.length,
  };
};

router.get('/', async (req, res) => {
  const today = todayFrom(req.query.today);
  const habits = (await Habit.find({ user: req.userId }).sort({ createdAt: 1 })).map((h) => present(h, today));
  const done = habits.filter((h) => h.doneNow).length;
  res.json({
    habits,
    summary: { total: habits.length, done, rate: habits.length ? Math.round((done / habits.length) * 100) : 0 },
  });
});

router.post('/', async (req, res) => {
  const name = String(req.body?.name ?? '').trim();
  const frequency = req.body?.frequency ?? 'daily';
  if (!name) return res.status(400).json({ message: 'Habit name is required' });
  if (name.length > 60) return res.status(400).json({ message: 'Name is too long (max 60)' });
  if (!['daily', 'weekly', 'monthly'].includes(frequency))
    return res.status(400).json({ message: 'Frequency must be daily, weekly or monthly' });
  if ((await Habit.countDocuments({ user: req.userId })) >= 30)
    return res.status(400).json({ message: 'You can track up to 30 habits' });

  const habit = await Habit.create({ user: req.userId, name, frequency });
  res.status(201).json(present(habit, todayFrom(req.body?.today)));
});

// Tick or untick the habit for the period that contains `date`.
router.post('/:id/toggle', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid id' });
  const date = req.body?.date;
  if (!isDate(date)) return res.status(400).json({ message: 'Valid date required' });
  const limit = new Date(Date.now() + 36 * 3600 * 1000).toISOString().slice(0, 10);
  if (date > limit) return res.status(400).json({ message: 'You cannot complete a habit in the future' });

  const habit = await Habit.findOne({ _id: req.params.id, user: req.userId });
  if (!habit) return res.status(404).json({ message: 'Habit not found' });

  const key = periodKey(habit.frequency, date);
  const already = habit.completions.some((d) => periodKey(habit.frequency, d) === key);
  habit.completions = already
    ? habit.completions.filter((d) => periodKey(habit.frequency, d) !== key)
    : [...habit.completions, date];
  await habit.save();
  res.json(present(habit, date));
});

router.delete('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid id' });
  const h = await Habit.findOneAndDelete({ _id: req.params.id, user: req.userId });
  if (!h) return res.status(404).json({ message: 'Habit not found' });
  res.json({ message: 'Deleted' });
});

export default router;