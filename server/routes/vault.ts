import express from 'express';
import { createVaultItem, getVaultItemsByUsername } from '../lib/store.js';
import { authMiddleware } from '../middleware/authMiddleware.js';

const router = express.Router();

function normalizeString(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

router.get('/', authMiddleware, async (req, res) => {
  const username = req.auth!.username;

  try {
    const data = await getVaultItemsByUsername(username);
    res.json(data);
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

router.post('/', authMiddleware, async (req, res) => {
  const username = req.auth!.username;
  const title = normalizeString(req.body.title);
  const encryptedData = normalizeString(req.body.encryptedData);
  const iv = normalizeString(req.body.iv);

  if (!title || !encryptedData || !iv) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  try {
    await createVaultItem({
      username, 
      title, 
      encrypted_data: encryptedData, 
      iv 
    });
    res.json({ success: true });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

export default router;
