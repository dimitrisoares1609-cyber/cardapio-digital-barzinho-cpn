import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { config } from '../config.js';
import { requireAuth } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { idParam, tablesBody } from '../schemas.js';
import { HttpError } from '../utils/http-error.js';
import { isValidTableToken, normalizeTable, tableToken } from '../services/tables.service.js';
import { listOpenCalls, openCall, resolveCall } from '../services/waiter.service.js';
import { emitWaiterCall, emitWaiterResolved } from '../realtime/socket.js';

const router = Router();

// Painel: devolve o código assinado de cada mesa, para montar e imprimir as plaquinhas
router.post('/qrcodes', requireAuth, validate(tablesBody), (req, res) => {
  const seen = new Set();
  const tables = [];
  for (const raw of req.valid.body.tables) {
    const table = raw.trim();
    const key = normalizeTable(table);
    if (seen.has(key)) continue;
    seen.add(key);
    tables.push({ table, token: tableToken(table) });
  }
  res.json({ tables });
});

// ----- Chamar garçom / pedir a conta pelo celular -----

const callLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (_req, res) =>
    res.status(429).json({ error: { code: 'TOO_MANY_REQUESTS', message: 'Muitos chamados seguidos. Aguarde um pouco.' } }),
});

const callBody = z.object({
  table: z.string().trim().min(1).max(10),
  token: z.string().trim().max(64).optional().nullable(),
  reason: z.enum(['garcom', 'conta']),
});

// Cliente (com o QR da mesa) chama o garçom ou pede a conta
router.post('/call', callLimiter, validate(callBody), async (req, res) => {
  const { table, token, reason } = req.valid.body;
  if (config.tables.required && !isValidTableToken(table, token)) {
    throw new HttpError(403, 'TABLE_QR_REQUIRED', 'Leia o QR code da mesa para chamar o garçom');
  }
  const { call, isNew } = await openCall(normalizeTable(table), reason);
  if (isNew) emitWaiterCall(call);
  res.status(isNew ? 201 : 200).json({ call });
});

// Painel: chamados em aberto e marcar como atendido
router.get('/calls', requireAuth, async (_req, res) => {
  res.json({ calls: await listOpenCalls() });
});

router.patch('/calls/:id/resolve', requireAuth, validate(idParam, 'params'), async (req, res) => {
  const call = await resolveCall(req.valid.params.id);
  if (call) emitWaiterResolved(call);
  res.json({ ok: true });
});

export default router;
