import { Router } from 'express';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Transaction from '../models/Transaction.js';
import Habit from '../models/Habit.js';
import Goal from '../models/Goal.js';
import Holding from '../models/Holding.js';
import Feedback from '../models/Feedback.js';
import auth from '../middleware/auth.js';
import { periodKey } from '../utils/habits.js';
import { lastMonths } from '../utils/wealth.js';

const router = Router();
router.use(auth, (req, res, next) =>
  req.userRole === 'admin' ? next() : res.status(403).json({ message: 'Admins only' })
);

const DAY = 86400000;
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

async function computeStats() {
  const today = new Date().toISOString().slice(0, 10);
  const monthStart = new Date(`${today.slice(0, 7)}-01T00:00:00.000Z`);
  const months = lastMonths(today, 6);
  const since = new Date(`${months[0]}-01T00:00:00.000Z`);
  const byMonth = (Model) =>
    Model.aggregate([
      { $match: { createdAt: { $gte: since } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }, n: { $sum: 1 } } },
    ]);

  const [totalUsers, activeUsers, weeklyActive, newUsersThisMonth, totalEntries, entriesThisMonth, openFeedback, habits, goals, signups, entries] =
    await Promise.all([
      User.countDocuments(),
      User.countDocuments({ lastActiveAt: { $gte: new Date(Date.now() - 30 * DAY) } }),
      User.countDocuments({ lastActiveAt: { $gte: new Date(Date.now() - 7 * DAY) } }),
      User.countDocuments({ createdAt: { $gte: monthStart } }),
      Transaction.countDocuments(),
      Transaction.countDocuments({ createdAt: { $gte: monthStart } }),
      Feedback.countDocuments({ status: 'open' }),
      Habit.find({}, 'frequency completions').lean(),
      Goal.find({}, 'savedAmount targetAmount').lean(),
      byMonth(User),
      byMonth(Transaction),
    ]);

  const habitsDone = habits.filter((h) => {
    const key = periodKey(h.frequency, today);
    return h.completions.some((d) => periodKey(h.frequency, d) === key);
  }).length;
  const goalPercents = goals.map((g) => Math.min(100, (g.savedAmount / g.targetAmount) * 100));
  const lookup = (rows) => Object.fromEntries(rows.map((r) => [r._id, r.n]));
  const s = lookup(signups);
  const e = lookup(entries);

  return {
    totalUsers,
    activeUsers,
    newUsersThisMonth,
    weeklyEngagement: pct(weeklyActive, totalUsers),
    totalEntries,
    entriesThisMonth,
    habitCompletionRate: pct(habitsDone, habits.length),
    avgGoalCompletion: goalPercents.length
      ? Math.round(goalPercents.reduce((a, b) => a + b, 0) / goalPercents.length)
      : 0,
    openFeedback,
    monthly: months.map((m) => ({ month: m, signups: s[m] || 0, entries: e[m] || 0 })),
  };
}

async function userRows(search = '') {
  const filter = {};
  const q = String(search).trim().slice(0, 50);
  if (q) {
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: rx }, { email: rx }];
  }
  const users = await User.find(filter).sort({ createdAt: -1 }).limit(500).lean();
  const ids = users.map((u) => u._id);
  const counts = async (Model) =>
    Object.fromEntries(
      (await Model.aggregate([{ $match: { user: { $in: ids } } }, { $group: { _id: '$user', n: { $sum: 1 } } }])).map(
        (r) => [String(r._id), r.n]
      )
    );
  const [entries, habits, goals] = await Promise.all([counts(Transaction), counts(Habit), counts(Goal)]);

  return users.map((u) => ({
    _id: u._id,
    name: u.name,
    email: u.email,
    role: u.role,
    disabled: !!u.disabled,
    createdAt: u.createdAt,
    lastActiveAt: u.lastActiveAt || null,
    entries: entries[String(u._id)] || 0,
    habits: habits[String(u._id)] || 0,
    goals: goals[String(u._id)] || 0,
  }));
}

router.get('/stats', async (req, res) => res.json(await computeStats()));

router.get('/users', async (req, res) => res.json(await userRows(req.query.search)));

// Block / unblock, or promote / demote
router.patch('/users/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid id' });
  if (req.params.id === req.userId)
    return res.status(400).json({ message: 'You cannot change your own account here' });

  const update = {};
  if (req.body?.role !== undefined) {
    if (!['user', 'admin'].includes(req.body.role)) return res.status(400).json({ message: 'Invalid role' });
    update.role = req.body.role;
  }
  if (req.body?.disabled !== undefined) update.disabled = req.body.disabled === true;
  if (!Object.keys(update).length) return res.status(400).json({ message: 'Nothing to update' });

  const u = await User.findByIdAndUpdate(req.params.id, update, { returnDocument: 'after' });
  if (!u) return res.status(404).json({ message: 'User not found' });
  res.json({ _id: u._id, role: u.role, disabled: !!u.disabled });
});

// Deletes the user and everything they saved
router.delete('/users/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid id' });
  if (req.params.id === req.userId) return res.status(400).json({ message: 'You cannot delete your own account' });

  const u = await User.findByIdAndDelete(req.params.id);
  if (!u) return res.status(404).json({ message: 'User not found' });
  await Promise.all(
    [Transaction, Habit, Goal, Holding, Feedback].map((Model) => Model.deleteMany({ user: u._id }))
  );
  res.json({ message: 'Deleted' });
});

router.get('/feedback', async (req, res) => {
  const filter = ['open', 'resolved'].includes(req.query.status) ? { status: req.query.status } : {};
  res.json(await Feedback.find(filter).populate('user', 'name email').sort({ createdAt: -1 }).limit(200));
});

router.patch('/feedback/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid id' });
  const update = {};
  if (req.body?.status !== undefined) {
    if (!['open', 'resolved'].includes(req.body.status)) return res.status(400).json({ message: 'Invalid status' });
    update.status = req.body.status;
  }
  if (req.body?.reply !== undefined) {
    const reply = String(req.body.reply).trim();
    if (reply.length > 1000) return res.status(400).json({ message: 'Reply is too long (max 1000)' });
    update.reply = reply;
  }
  if (!Object.keys(update).length) return res.status(400).json({ message: 'Nothing to update' });

  const f = await Feedback.findByIdAndUpdate(req.params.id, update, { returnDocument: 'after' }).populate('user', 'name email');
  if (!f) return res.status(404).json({ message: 'Not found' });
  res.json(f);
});

// CSV analytics report. Values starting with = + - @ are prefixed so Excel can't run them as formulas.
const cell = (v) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

router.get('/report', async (req, res) => {
  const [stats, users] = await Promise.all([computeStats(), userRows()]);
  const rows = [
    ['Ipseity analytics report', new Date().toISOString().slice(0, 10)],
    [],
    ['Metric', 'Value'],
    ['Total users', stats.totalUsers],
    ['Active users (30 days)', stats.activeUsers],
    ['New users this month', stats.newUsersThisMonth],
    ['Weekly engagement rate %', stats.weeklyEngagement],
    ['Entries this month', stats.entriesThisMonth],
    ['Habit completion rate %', stats.habitCompletionRate],
    ['Average goal completion %', stats.avgGoalCompletion],
    ['Open feedback', stats.openFeedback],
    [],
    ['Month', 'New users', 'Entries added'],
    ...stats.monthly.map((m) => [m.month, m.signups, m.entries]),
    [],
    ['Name', 'Email', 'Role', 'Status', 'Joined', 'Last active', 'Entries', 'Habits', 'Goals'],
    ...users.map((u) => [
      u.name, u.email, u.role, u.disabled ? 'Blocked' : 'Active',
      new Date(u.createdAt).toISOString().slice(0, 10),
      u.lastActiveAt ? new Date(u.lastActiveAt).toISOString().slice(0, 10) : '',
      u.entries, u.habits, u.goals,
    ]),
  ];
  res.type('text/csv').send(rows.map((r) => r.map(cell).join(',')).join('\n'));
});

export default router;