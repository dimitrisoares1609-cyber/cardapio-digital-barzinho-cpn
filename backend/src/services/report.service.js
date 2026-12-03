import { query } from '../db/pool.js';
import { config } from '../config.js';

// O "dia do bar" vai das 6h até as 6h do dia seguinte (o movimento passa da meia-noite).
const TZ = 'America/Sao_Paulo';
const VIRADA = '6 hours';
const BUSINESS_DATE = `((o.created_at AT TIME ZONE '${TZ}') - interval '${VIRADA}')::date`;

const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const brl = (v) => money.format(Number(v) || 0);
const WEEKDAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

/** Data (AAAA-MM-DD) do dia do bar em andamento, ou do dia em que `at` caiu. */
export function businessDate(at = new Date()) {
  const local = new Date(at.toLocaleString('en-US', { timeZone: TZ }));
  local.setHours(local.getHours() - 6);
  const p = (n) => String(n).padStart(2, '0');
  return `${local.getFullYear()}-${p(local.getMonth() + 1)}-${p(local.getDate())}`;
}

function shiftDate(date, days) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

async function totals(date) {
  const { rows } = await query(
    `SELECT count(*) FILTER (WHERE o.status <> 'cancelado')::int                 AS pedidos,
            coalesce(sum(o.total) FILTER (WHERE o.status <> 'cancelado'), 0)::float AS faturamento,
            count(*) FILTER (WHERE o.status = 'cancelado')::int                  AS cancelados
       FROM orders o
      WHERE ${BUSINESS_DATE} = $1::date`,
    [date],
  );
  return rows[0];
}

/** Relatório de um dia do bar: faturamento, pedidos, mais vendidos e horário de pico. */
export async function dailyReport(date = businessDate()) {
  const lastWeek = shiftDate(date, -7);
  const [dia, semanaPassada, itens, horas, mesas, topMesas, atencao] = await Promise.all([
    totals(date),
    totals(lastWeek),
    query(
      `SELECT oi.item_name AS nome, sum(oi.quantity)::int AS quantidade, sum(oi.subtotal)::float AS valor
         FROM order_items oi JOIN orders o ON o.id = oi.order_id
        WHERE o.status <> 'cancelado' AND ${BUSINESS_DATE} = $1::date
        GROUP BY oi.item_name
        ORDER BY quantidade DESC, valor DESC
        LIMIT 10`,
      [date],
    ),
    query(
      `SELECT extract(hour FROM o.created_at AT TIME ZONE '${TZ}')::int AS hora,
              count(*)::int AS pedidos, sum(o.total)::float AS valor
         FROM orders o
        WHERE o.status <> 'cancelado' AND ${BUSINESS_DATE} = $1::date
        GROUP BY 1`,
      [date],
    ),
    query(
      `SELECT count(DISTINCT o.table_number)::int AS mesas,
              count(DISTINCT lower(trim(o.customer_name)) || '|' || o.table_number)::int AS clientes
         FROM orders o
        WHERE o.status <> 'cancelado' AND ${BUSINESS_DATE} = $1::date`,
      [date],
    ),
    query(
      `SELECT o.table_number AS mesa, count(*)::int AS pedidos, sum(o.total)::float AS valor
         FROM orders o
        WHERE o.status <> 'cancelado' AND ${BUSINESS_DATE} = $1::date
        GROUP BY 1 ORDER BY valor DESC LIMIT 5`,
      [date],
    ),
    // Pontos de atenção: cancelados e pedidos que ficaram sem marcar como entregue
    query(
      `SELECT o.id, o.status, o.table_number AS mesa, o.customer_name AS cliente, o.total::float AS valor,
              to_char(o.created_at AT TIME ZONE '${TZ}', 'HH24:MI') AS hora
         FROM orders o
        WHERE o.status IN ('cancelado', 'recebido', 'em_preparo', 'pronto') AND ${BUSINESS_DATE} = $1::date
        ORDER BY o.created_at`,
      [date],
    ),
  ]);

  // Horas em ordem do dia do bar (6h ... 23h, 0h ... 5h)
  const porHora = horas.rows.sort((a, b) => ((a.hora + 18) % 24) - ((b.hora + 18) % 24));
  const pico = [...porHora].sort((a, b) => b.valor - a.valor || b.pedidos - a.pedidos)[0] || null;
  const variacao =
    semanaPassada.faturamento > 0
      ? Math.round(((dia.faturamento - semanaPassada.faturamento) / semanaPassada.faturamento) * 100)
      : null;

  const report = {
    data: date,
    diaDaSemana: WEEKDAYS[new Date(`${date}T12:00:00Z`).getUTCDay()],
    faturamento: dia.faturamento,
    pedidos: dia.pedidos,
    ticketMedio: dia.pedidos ? dia.faturamento / dia.pedidos : 0,
    cancelados: dia.cancelados,
    mesasAtendidas: mesas.rows[0].mesas,
    clientes: mesas.rows[0].clientes,
    topMesas: topMesas.rows,
    canceladosLista: atencao.rows.filter((o) => o.status === 'cancelado'),
    emAberto: atencao.rows.filter((o) => o.status !== 'cancelado'),
    semanaPassada: { data: lastWeek, faturamento: semanaPassada.faturamento, pedidos: semanaPassada.pedidos },
    variacao,
    maisVendidos: itens.rows,
    porHora,
    pico,
  };
  report.mensagem = formatMessage(report);
  return report;
}

/** Texto pronto para o WhatsApp (negrito com *...*). */
export function formatMessage(r) {
  const [, m, d] = r.data.split('-');
  const linhas = [`*${config.establishmentName} — ${r.diaDaSemana}, ${d}/${m}*`, ''];

  if (!r.pedidos) {
    linhas.push('Nenhum pedido pelo cardápio digital neste dia.');
    if (r.cancelados) linhas.push(...atencao(r));
    return linhas.join('\n');
  }

  linhas.push(`💰 *Faturamento:* ${brl(r.faturamento)}`);
  linhas.push(`🧾 ${r.pedidos} pedido${r.pedidos > 1 ? 's' : ''} · ${r.mesasAtendidas} mesa${r.mesasAtendidas > 1 ? 's' : ''} · ${r.clientes} cliente${r.clientes > 1 ? 's' : ''}`);
  linhas.push(`💳 Ticket médio por pedido: ${brl(r.ticketMedio)}`);
  if (r.variacao !== null) {
    const sinal = r.variacao > 0 ? '+' : '';
    const comparado = ['sábado', 'domingo'].includes(r.diaDaSemana) ? `ao ${r.diaDaSemana} passado` : `à ${r.diaDaSemana} passada`;
    linhas.push(`📊 ${sinal}${r.variacao}% em relação ${comparado} (${brl(r.semanaPassada.faturamento)})`);
  }
  if (r.pico) {
    const fim = (r.pico.hora + 1) % 24;
    linhas.push(`⏰ *Pico:* ${r.pico.hora}h às ${fim}h (${brl(r.pico.valor)}, ${r.pico.pedidos} pedido${r.pico.pedidos > 1 ? 's' : ''})`);
  }
  linhas.push('', '🏆 *Mais vendidos:*');
  r.maisVendidos.slice(0, 5).forEach((item, i) => {
    linhas.push(`${i + 1}. ${item.nome} — ${item.quantidade} un (${brl(item.valor)})`);
  });
  if (r.topMesas.length > 1) {
    linhas.push('', `🪑 *Mesas que mais gastaram:* ${r.topMesas.slice(0, 3).map((m) => `mesa ${m.mesa} (${brl(m.valor)})`).join(', ')}`);
  }
  linhas.push(...atencao(r));
  return linhas.join('\n');
}

// Cancelados e pedidos que ficaram sem marcar como entregue (podem ser trote ou conta esquecida)
function atencao(r) {
  if (!r.canceladosLista.length && !r.emAberto.length) return ['', '✅ Nenhum pedido cancelado ou esquecido em aberto.'];
  const linhas = ['', '⚠️ *Atenção:*'];
  r.canceladosLista.forEach((o) => linhas.push(`• Cancelado: pedido ${o.id}, mesa ${o.mesa}, ${o.hora}, ${brl(o.valor)}`));
  r.emAberto.forEach((o) => linhas.push(`• Não marcado como entregue: pedido ${o.id}, mesa ${o.mesa}, ${o.hora}, ${brl(o.valor)}`));
  return linhas;
}
