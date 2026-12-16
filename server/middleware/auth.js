import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export default async function auth(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ message: 'Not logged in' });

  let id;
  try {
    id = jwt.verify(token, process.env.JWT_SECRET).id;
  } catch {
    return res.status(401).json({ message: 'Session expired, please log in again' });
  }

  const user = await User.findById(id).select('role disabled');
  if (!user) return res.status(401).json({ message: 'Account not found' });
  if (user.disabled) return res.status(403).json({ message: 'This account has been blocked' });

  req.userId = id;
  req.userRole = user.role;
  next();
}