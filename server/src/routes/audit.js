import { Router } from 'express';
import { readTab, TABS } from '../services/sheets.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireRole('Admin'));

router.get('/', async (req, res) => {
  try {
    const { actor, action, recordId, from, to } = req.query;
    const { rows } = await readTab(TABS.AUDIT);
    let entries = rows.map((r) => r.values);

    if (actor) entries = entries.filter((e) => e.ActorEmail.toLowerCase().includes(actor.toLowerCase()));
    if (action) entries = entries.filter((e) => e.Action === action);
    if (recordId) entries = entries.filter((e) => e.RecordID === recordId);
    if (from) entries = entries.filter((e) => e.Timestamp >= from);
    if (to) entries = entries.filter((e) => e.Timestamp <= to);

    entries.sort((a, b) => (a.Timestamp < b.Timestamp ? 1 : -1));

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const pageSize = Math.min(500, Math.max(1, parseInt(req.query.pageSize, 10) || 50));
    const start = (page - 1) * pageSize;
    const pageEntries = entries.slice(start, start + pageSize);

    res.json({ total: entries.length, page, pageSize, entries: pageEntries });
  } catch (err) {
    console.error('Audit log error:', err);
    res.status(500).json({ error: 'Failed to load audit log' });
  }
});

export default router;
