import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { HttpError } from '../utils/http-error.js';
import { businessDate, dailyReport, weeklyReport } from '../services/report.service.js';
import { getReportSettings, publicSettings, saveReportSettings, sendWhatsApp } from '../services/report-scheduler.js';

const router = Router();
router.use(requireAuth);

function dateFrom(req) {
  const date = req.query.date || req.body?.date || businessDate();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Data inválida (use AAAA-MM-DD)');
  }
  return date;
}

// Relatório de um dia do bar (das 6h às 6h do dia seguinte)
router.get('/daily', async (req, res) => {
  const [report, s] = await Promise.all([dailyReport(dateFrom(req)), getReportSettings()]);
  res.json({ report, whatsappAutomatico: s.ativo && s.destinatarios.length > 0 });
});

// Envia agora o relatório para os números cadastrados no envio automático
router.post('/daily/send', async (req, res) => {
  const s = await getReportSettings();
  if (!s.destinatarios.length) throw new HttpError(409, 'NOT_CONFIGURED', 'Cadastre um número no envio automático primeiro');
  const report = await dailyReport(dateFrom(req));
  res.json({ enviados: await sendWhatsApp(report.mensagem, s.destinatarios) });
});

// Relatório de 7 dias do bar terminando na data pedida (padrão: hoje)
router.get('/weekly', async (req, res) => {
  const [report, s] = await Promise.all([weeklyReport(dateFrom(req)), getReportSettings()]);
  res.json({ report, whatsappAutomatico: s.ativo && s.destinatarios.length > 0 });
});

router.post('/weekly/send', async (req, res) => {
  const s = await getReportSettings();
  if (!s.destinatarios.length) throw new HttpError(409, 'NOT_CONFIGURED', 'Cadastre um número no envio automático primeiro');
  const report = await weeklyReport(dateFrom(req));
  res.json({ enviados: await sendWhatsApp(report.mensagem, s.destinatarios) });
});

// ----- Configuração do envio automático -----

router.get('/settings', async (_req, res) => {
  res.json({ settings: publicSettings(await getReportSettings()) });
});

const settingsBody = z.object({
  ativo: z.boolean(),
  // Toda segunda, junto com o do dia, manda o resumo da semana que terminou
  semanal: z.boolean().optional().default(true),
  horario: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Horário inválido (HH:MM)'),
  destinatarios: z
    .array(
      z.object({
        phone: z.string().transform((v) => v.replace(/\D/g, '')).pipe(z.string().min(12, 'Número com DDI e DDD, ex.: 5535999999999').max(13)),
        // vazio ou mascarado (••••12) = manter a chave já salva para esse número
        apikey: z.string().max(40).regex(/^[A-Za-z0-9•]*$/, 'APIKEY inválida').optional().default(''),
      }),
    )
    .max(5),
});

router.put('/settings', validate(settingsBody), async (req, res) => {
  const atual = await getReportSettings();
  const destinatarios = req.valid.body.destinatarios.map((d) => {
    const anterior = atual.destinatarios.find((a) => a.phone === d.phone);
    const apikey = !d.apikey || d.apikey.includes('•') ? anterior?.apikey : d.apikey;
    if (!apikey) throw new HttpError(400, 'VALIDATION_ERROR', `Falta a APIKEY do número ${d.phone}`);
    return { phone: d.phone, apikey };
  });
  const value = { ativo: req.valid.body.ativo, semanal: req.valid.body.semanal, horario: req.valid.body.horario, destinatarios };
  await saveReportSettings(value);
  res.json({ settings: publicSettings(value) });
});

export default router;
