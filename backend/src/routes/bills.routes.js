import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { HttpError } from '../utils/http-error.js';
import { closeBill, getBill, listOpenBills } from '../services/bills.service.js';
import { emitBillClosed, emitWaiterResolved } from '../realtime/socket.js';

const router = Router();
router.use(requireAuth);

const tableParam = z.object({ table: z.string().trim().min(1).max(10) });

// Mesas com conta aberta (resumo)
router.get('/', async (_req, res) => {
  res.json({ bills: await listOpenBills() });
});

// Conta detalhada de uma mesa
router.get('/:table', validate(tableParam, 'params'), async (req, res) => {
  const bill = await getBill(req.valid.params.table);
  if (!bill) throw new HttpError(404, 'NOT_FOUND', 'Essa mesa não tem conta aberta');
  res.json({ bill });
});

// Fechar a conta (cliente pagou)
router.post('/:table/close', validate(tableParam, 'params'), async (req, res) => {
  const { table } = req.valid.params;
  const result = await closeBill(table);
  if (!result.closed) throw new HttpError(404, 'NOT_FOUND', 'Essa mesa não tem conta aberta');
  result.resolvedCalls.forEach(emitWaiterResolved);
  emitBillClosed({ table, total: result.total });
  res.json({ closed: result.closed, total: result.total });
});

export default router;
