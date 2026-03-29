import express from 'express';
import {
  addGuardian,
  approveRecoveryRequest,
  createRecoveryRequest,
  findGuardianByContact,
  getGuardiansByUsername,
  getRecoveryRequestById,
} from '../lib/store.js';
import { authMiddleware } from '../middleware/authMiddleware.js';

const router = express.Router();

function normalizeString(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

router.get('/guardians', authMiddleware, async (req, res) => {
  try {
    const guardians = await getGuardiansByUsername(req.auth!.username);
    res.json(guardians);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to load guardians' });
  }
});

router.post('/add-guardian', authMiddleware, async (req, res) => {
  try {
    const guardianName = normalizeString(req.body.guardianName);
    const guardianContact = normalizeString(req.body.guardianContact);

    if (!guardianName || !guardianContact) {
      return res.status(400).json({ error: 'Guardian name and contact are required' });
    }

    const existing = await findGuardianByContact(req.auth!.username, guardianContact);
    if (existing) {
      return res.status(400).json({ error: 'Guardian already added' });
    }

    const guardian = await addGuardian({
      username: req.auth!.username,
      guardian_name: guardianName,
      guardian_contact: guardianContact,
      status: 'confirmed',
    });

    res.json({ success: true, guardian });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to add guardian' });
  }
});

router.post('/initiate', async (req, res) => {
  try {
    const username = normalizeString(req.body.username);
    if (!username) {
      return res.status(400).json({ error: 'Username is required' });
    }

    const guardians = await getGuardiansByUsername(username);
    const approvalsRequired = Math.min(2, Math.max(1, guardians.length));
    const request = await createRecoveryRequest(username, approvalsRequired);

    res.json({
      recoveryId: request.id,
      message: `Recovery request created. ${approvalsRequired} guardian approval(s) required.`,
      approvalsRequired,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to start recovery' });
  }
});

router.post('/approve', async (req, res) => {
  try {
    const recoveryId = normalizeString(req.body.recoveryId);
    const guardianContact = normalizeString(req.body.guardianContact);

    if (!recoveryId || !guardianContact) {
      return res.status(400).json({ error: 'Recovery ID and guardian contact are required' });
    }

    const request = await getRecoveryRequestById(recoveryId);
    if (!request) {
      return res.status(404).json({ error: 'Recovery request not found' });
    }

    const guardian = await findGuardianByContact(request.username, guardianContact);
    if (!guardian) {
      return res.status(404).json({ error: 'Guardian not found for this wallet' });
    }

    const updated = await approveRecoveryRequest(recoveryId, guardian.id);
    res.json({
      success: true,
      approvalsCount: updated?.approvalsCount ?? 0,
      approvalsRequired: updated?.approvalsRequired ?? 0,
      status: updated?.status ?? 'pending',
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to approve recovery request' });
  }
});

export default router;
