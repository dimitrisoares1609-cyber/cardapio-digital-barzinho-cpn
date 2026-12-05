import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireGestao } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { HttpError } from '../utils/http-error.js';
import { idParam } from '../schemas.js';
import { createEntry, deleteEntry, monthCsv, monthSummary, updateEntry } from '../services/ledger.service.js';

const router = Router();
router.use(requireAuth, requireGestao);

const isoDate = z
  .string({ error: 'Informe a data' })
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida')
  .refine((v) => !Number.isNaN(Date.parse(v)), 'Data inválida');

const entryBody = z.object({
  kind: z.enum(['entrada', 'saida'], { error: 'Escolha entrada ou saída' }),
  category: z.string({ error: 'Escolha uma categoria' }).trim().min(1, 'Escolha uma categoria').max(40),
  description: z
    .string()
    .trim()
    .max(160, 'Use no máximo 160 caracteres')
    .nullish()
    .transform((v) => v || null),
  amount: z.coerce
    .number({ error: 'Informe o valor' })
    .positive('Informe um valor maior que zero')
    .max(9999999, 'Valor alto demais')
    .transform((v) => Math.round(v * 100) / 100),
  method: z
    .string()
    .trim()
    .max(20)
    .nullish()
    .transform((v) => v || null),
  date: isoDate,
});

const monthQuery = z.object({
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Mês inválido (use AAAA-MM)')
    .optional(),
});

const currentMonth = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }).slice(0, 7);

// Resumo e lançamentos do mês
router.get('/', validate(monthQuery, 'query'), async (req, res) => {
  res.json({ summary: await monthSummary(req.valid.query.month || currentMonth()) });
});

// Planilha do mês (CSV, abre no Excel)
router.get('/export', validate(monthQuery, 'query'), async (req, res) => {
  const month = req.valid.query.month || currentMonth();
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="caixa-bar-cpn-${month}.csv"`);
  res.send(await monthCsv(month));
});

router.post('/', validate(entryBody), async (req, res) => {
  res.status(201).json({ entry: await createEntry(req.valid.body, req.admin) });
});

router.put('/:id', validate(idParam, 'params'), validate(entryBody), async (req, res) => {
  const entry = await updateEntry(req.valid.params.id, req.valid.body);
  if (!entry) throw new HttpError(404, 'NOT_FOUND', 'Lançamento não encontrado');
  res.json({ entry });
});

router.delete('/:id', validate(idParam, 'params'), async (req, res) => {
  if (!(await deleteEntry(req.valid.params.id))) throw new HttpError(404, 'NOT_FOUND', 'Lançamento não encontrado');
  res.status(204).end();
});

export default router;
