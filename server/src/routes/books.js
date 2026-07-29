import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import {
  listBooks,
  getBookById,
  createBook,
  updateBook,
  softDeleteBook,
  restoreBook,
  listTrash,
} from '../services/books.js';
import { logCreate, logUpdateDiff, logDelete, logRestore } from '../services/audit.js';

const router = Router();
router.use(requireAuth);

const bookSchema = z.object({
  AuthorName: z.string().min(1, 'Author name is required'),
  PenName: z.string().optional().default(''),
  ContributorName: z.string().optional().default(''),
  BookTitle: z.string().min(1, 'Book title is required'),
  Subtitle: z.string().optional().default(''),
  Language: z.string().optional().default('English'),
  Genre: z.string().optional().default(''),
  Subcategories: z.string().optional().default(''),
  TargetAudience: z.string().min(1, 'Target audience is required'),
  PublishingType: z.string().min(1, 'Publishing type is required'),
  TrimSize: z.string().optional().default(''),
  AboutTheBook: z.string().optional().default(''),
  AboutTheAuthor: z.string().optional().default(''),
  AuthorInstructions: z.string().optional().default(''),
  Status: z.string().optional().default('Draft'),
});

// Deliberately not bookSchema.partial(): several bookSchema fields carry
// .default(''), and .partial() only relaxes required-ness — it doesn't drop
// the default. An omitted field would still get parsed in as '' and silently
// clobber the existing value on a partial PUT (e.g. a status-only update).
// This schema has no defaults, so an omitted key stays absent from
// parsed.data and updateBook's merge leaves the existing value untouched.
const updateSchema = z.object({
  AuthorName: z.string().min(1, 'Author name is required').optional(),
  PenName: z.string().optional(),
  ContributorName: z.string().optional(),
  BookTitle: z.string().min(1, 'Book title is required').optional(),
  Subtitle: z.string().optional(),
  Language: z.string().optional(),
  Genre: z.string().optional(),
  Subcategories: z.string().optional(),
  TargetAudience: z.string().min(1, 'Target audience is required').optional(),
  PublishingType: z.string().min(1, 'Publishing type is required').optional(),
  TrimSize: z.string().optional(),
  AboutTheBook: z.string().optional(),
  AboutTheAuthor: z.string().optional(),
  AuthorInstructions: z.string().optional(),
  Status: z.string().optional(),
  expectedUpdatedAt: z.string().optional(),
});

router.get('/trash', requireRole('Admin'), async (req, res) => {
  try {
    const records = await listTrash();
    res.json({ records });
  } catch (err) {
    console.error('List trash error:', err);
    res.status(500).json({ error: 'Failed to load trash' });
  }
});

router.get('/', async (req, res) => {
  try {
    const { q, language, genre, targetAudience, publishingType, status, dateFrom, dateTo, sortBy, sortDir } =
      req.query;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const pageSize = Math.min(5000, Math.max(1, parseInt(req.query.pageSize, 10) || 25));
    const result = await listBooks({
      q,
      language,
      genre,
      targetAudience,
      publishingType,
      status,
      dateFrom,
      dateTo,
      page,
      pageSize,
      sortBy: sortBy || 'CreatedAt',
      sortDir: sortDir === 'asc' ? 'asc' : 'desc',
    });
    res.json(result);
  } catch (err) {
    console.error('List books error:', err);
    res.status(500).json({ error: 'Failed to load records' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const record = await getBookById(req.params.id);
    if (!record) return res.status(404).json({ error: 'Record not found' });
    res.json({ record });
  } catch (err) {
    console.error('Get book error:', err);
    res.status(500).json({ error: 'Failed to load record' });
  }
});

router.post('/', requireRole('Editor', 'Admin'), async (req, res) => {
  const parsed = bookSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid input' });
  }
  try {
    const record = await createBook(parsed.data, req.user.email);
    await logCreate(req.user.email, record.RecordID, record);
    res.status(201).json({ record });
  } catch (err) {
    console.error('Create book error:', err);
    res.status(500).json({ error: 'Failed to create record' });
  }
});

router.put('/:id', requireRole('Editor', 'Admin'), async (req, res) => {
  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid input' });
  }
  const { expectedUpdatedAt, ...fields } = parsed.data;

  try {
    const before = await getBookById(req.params.id);
    if (!before) return res.status(404).json({ error: 'Record not found' });

    if (expectedUpdatedAt && before.UpdatedAt && expectedUpdatedAt !== before.UpdatedAt) {
      return res.status(409).json({
        error: 'This record was edited by someone else since you loaded it. Refresh and try again.',
        current: before,
      });
    }

    const after = await updateBook(req.params.id, fields, req.user.email);
    await logUpdateDiff(req.user.email, req.params.id, before, after, [
      'UpdatedAt',
      'UpdatedBy',
      'RecordID',
    ]);
    res.json({ record: after });
  } catch (err) {
    console.error('Update book error:', err);
    res.status(500).json({ error: 'Failed to update record' });
  }
});

router.delete('/:id', requireRole('Editor', 'Admin'), async (req, res) => {
  try {
    const existing = await getBookById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Record not found' });
    await softDeleteBook(req.params.id, req.user.email);
    await logDelete(req.user.email, req.params.id);
    res.json({ ok: true });
  } catch (err) {
    console.error('Delete book error:', err);
    res.status(500).json({ error: 'Failed to delete record' });
  }
});

router.post('/:id/restore', requireRole('Admin'), async (req, res) => {
  try {
    const existing = await getBookById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Record not found' });
    const restored = await restoreBook(req.params.id, req.user.email);
    await logRestore(req.user.email, req.params.id);
    res.json({ record: restored });
  } catch (err) {
    console.error('Restore book error:', err);
    res.status(500).json({ error: 'Failed to restore record' });
  }
});

export default router;
