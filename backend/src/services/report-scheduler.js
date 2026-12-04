import { query } from '../db/pool.js';
import { businessDate, dailyReport, weeklyReport } from './report.service.js';

/**
 * Envio automático do relatório diário pelo WhatsApp (CallMeBot, gratuito).
 *
 * Configurado pelo painel (Relatório → Envio automático) e salvo na tabela settings.
 * Cada número precisa liberar o envio uma vez: mandar "I allow callmebot to send me messages"
 * para o WhatsApp do CallMeBot (+34 644 66 32 62). A resposta traz a APIKEY daquele número.
 */
const KEY = 'relatorio_whatsapp';
const PADRAO = { ativo: false, semanal: true, horario: '03:00', destinatarios: [] };

export async function getReportSettings() {
  const { rows } = await query('SELECT value FROM settings WHERE key = $1', [KEY]);
  return { ...PADRAO, ...(rows[0]?.value || {}) };
}

export async function saveReportSettings(value) {
  await query(
    `INSERT INTO settings (key, value) VALUES ($1, $2)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
    [KEY, JSON.stringify(value)],
  );
}

/** Versão para mostrar no painel: a APIKEY nunca volta inteira. */
export function publicSettings(s) {
  return {
    ativo: s.ativo,
    semanal: s.semanal !== false,
    horario: s.horario,
    destinatarios: s.destinatarios.map((d) => ({ phone: d.phone, apikey: d.apikey ? `••••${d.apikey.slice(-2)}` : '' })),
  };
}

export async function sendWhatsApp(text, destinatarios) {
  const resultados = [];
  for (const d of destinatarios) {
    const url = `https://api.callmebot.com/whatsapp.php?phone=${d.phone}&apikey=${encodeURIComponent(d.apikey)}&text=${encodeURIComponent(text)}`;
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
      const body = await res.text();
      const ok = res.ok && !/error|invalid/i.test(body.slice(0, 300));
      resultados.push({ phone: `…${d.phone.slice(-4)}`, ok });
    } catch (err) {
      resultados.push({ phone: `…${d.phone.slice(-4)}`, ok: false, erro: err.message });
    }
  }
  return resultados;
}

const agoraEmBrasilia = () =>
  new Date().toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' });

export function startReportScheduler() {
  let ultimoEnvio = null;
  setInterval(async () => {
    try {
      const s = await getReportSettings();
      if (!s.ativo || !s.destinatarios.length || agoraEmBrasilia() !== s.horario) return;
      const dia = businessDate(new Date());
      if (ultimoEnvio === dia) return;
      ultimoEnvio = dia;
      const report = await dailyReport(dia);
      const res = await sendWhatsApp(report.mensagem, s.destinatarios);
      console.log('[relatório] enviado', dia, JSON.stringify(res));
      // Domingo é o último dia da semana do bar: o envio que fecha o domingo (madrugada de segunda) leva o resumo da semana
      const domingo = new Date(`${dia}T12:00:00Z`).getUTCDay() === 0;
      if (domingo && s.semanal !== false) {
        const semana = await weeklyReport(dia);
        console.log('[relatório] semana enviada', dia, JSON.stringify(await sendWhatsApp(semana.mensagem, s.destinatarios)));
      }
    } catch (err) {
      console.error('[relatório] falha no envio automático:', err.message);
    }
  }, 20 * 1000).unref();
}
