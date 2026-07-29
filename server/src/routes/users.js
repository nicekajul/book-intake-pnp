import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { listUsers, getUserByEmail, createUser, updateUser } from '../services/users.js';
import { logPasswordReset } from '../services/audit.js';

const router = Router();
router.use(requireAuth, requireRole('Admin'));

router.get('/', async (req, res) => {
  try {
    const users = await listUsers();
    res.json({
      users: users.map((u) => ({
        Email: u.Email,
        FullName: u.FullName,
        Role: u.Role,
        IsActive: String(u.IsActive).toUpperCase() === 'TRUE',
        CreatedAt: u.CreatedAt,
      })),
    });
  } catch (err) {
    console.error('List users error:', err);
    res.status(500).json({ error: 'Failed to load users' });
  }
});

const createSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  fullName: z.string().min(1),
  role: z.enum(['Admin', 'Editor', 'Viewer']),
});

router.post('/', async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid input' });
  }
  const { email, password, fullName, role } = parsed.data;
  const normalizedEmail = email.trim().toLowerCase();
  try {
    const existing = await getUserByEmail(normalizedEmail);
    if (existing) return res.status(409).json({ error: 'A user with that email already exists' });

    const rounds = Number(process.env.BCRYPT_ROUNDS || 12);
    const passwordHash = await bcrypt.hash(password, rounds);
    await createUser({
      Email: normalizedEmail,
      PasswordHash: passwordHash,
      FullName: fullName,
      Role: role,
      IsActive: true,
      CreatedAt: new Date().toISOString(),
    });
    res.status(201).json({ ok: true });
  } catch (err) {
    console.error('Create user error:', err);
    res.status(500).json({ error: 'Failed to create user' });
  }
});

const updateSchema = z.object({
  role: z.enum(['Admin', 'Editor', 'Viewer']).optional(),
  isActive: z.boolean().optional(),
});

router.patch('/:email', async (req, res) => {
  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid input' });
  }
  const email = req.params.email.trim().toLowerCase();
  try {
    const existing = await getUserByEmail(email);
    if (!existing) return res.status(404).json({ error: 'User not found' });

    const updates = {};
    if (parsed.data.role) updates.Role = parsed.data.role;
    if (parsed.data.isActive !== undefined) updates.IsActive = parsed.data.isActive;

    await updateUser(email, updates);
    res.json({ ok: true });
  } catch (err) {
    console.error('Update user error:', err);
    res.status(500).json({ error: 'Failed to update user' });
  }
});

const resetPasswordSchema = z.object({
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

router.post('/:email/reset-password', async (req, res) => {
  const parsed = resetPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid input' });
  }
  const email = req.params.email.trim().toLowerCase();
  try {
    const existing = await getUserByEmail(email);
    if (!existing) return res.status(404).json({ error: 'User not found' });

    const rounds = Number(process.env.BCRYPT_ROUNDS || 12);
    const passwordHash = await bcrypt.hash(parsed.data.password, rounds);
    await updateUser(email, { PasswordHash: passwordHash });
    await logPasswordReset(req.user.email, email);
    res.json({ ok: true });
  } catch (err) {
    console.error('Reset password error:', err);
    res.status(500).json({ error: 'Failed to reset password' });
  }
});

export default router;
