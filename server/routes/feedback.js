import { Router } from 'express';
import Feedback from '../models/Feedback.js';
import auth from '../middleware/auth.js';

const router = Router();
router.use(auth);

router.post('/', async (req, res) => {
  const type = req.body?.type ?? 'feedback';
  const message = String(req.body?.message ?? '').trim();

  if (!['feedback', 'complaint'].includes(type)) return res.status(400).json({ message: 'Invalid type' });
  if (message.length < 5) return res.status(400).json({ message: 'Please write at least 5 characters' });
  if (message.length > 1000) return res.status(400).json({ message: 'Message is too long (max 1000)' });
  if ((await Feedback.countDocuments({ user: req.userId })) >= 50)
    return res.status(400).json({ message: 'You have reached the feedback limit' });

  res.status(201).json(await Feedback.create({ user: req.userId, type, message }));
});

router.get('/mine', async (req, res) => {
  res.json(await Feedback.find({ user: req.userId }).sort({ createdAt: -1 }).limit(50));
});

export default router;