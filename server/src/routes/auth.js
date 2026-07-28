import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { getUserByEmail, isActive } from '../services/users.js';
import { logLogin } from '../services/audit.js';
import { issueTokenCookie, clearTokenCookie, requireAuth } from '../middleware/auth.js';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Please try again later.' },
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

router.post('/login', loginLimiter, async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Email and password are required' });
  }
  const { email, password } = parsed.data;
  const normalizedEmail = email.trim().toLowerCase();

  try {
    const user = await getUserByEmail(normalizedEmail);
    if (!user || !isActive(user)) {
      await logLogin(normalizedEmail, false);
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const valid = await bcrypt.compare(password, user.PasswordHash);
    if (!valid) {
      await logLogin(normalizedEmail, false);
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    issueTokenCookie(res, {
      email: user.Email,
      role: user.Role,
      fullName: user.FullName,
    });
    await logLogin(normalizedEmail, true);

    res.json({
      email: user.Email,
      role: user.Role,
      fullName: user.FullName,
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Login failed. Please try again.' });
  }
});

router.post('/logout', (req, res) => {
  clearTokenCookie(res);
  res.json({ ok: true });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ email: req.user.email, role: req.user.role, fullName: req.user.fullName });
});

export default router;
