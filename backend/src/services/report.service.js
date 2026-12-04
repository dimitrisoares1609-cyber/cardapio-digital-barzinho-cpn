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

// ======================= Relatório da semana =======================
// 7 dias do bar terminando em `ate` (padrão: hoje). Ajuda a decidir o que comprar e o que tirar do cardápio.

const IN_RANGE = `${BUSINESS_DATE} BETWEEN $1::date AND $2::date`;
// Bebidas vão para a lista de compras separada das comidas
const BEBIDA = `(c.slug IN ('cervejas', 'refrigerantes-e-aguas', 'sucos', 'drinks') OR c.name ~* '(cervej|refri|água|agua|suco|drink|bebida|chopp)')`;
// Nome com a escolha (ex.: "Original · Garrafa 600 ml"), porque é assim que se compra
const NOME_COM_OPCAO = `oi.item_name || coalesce(' · ' || (SELECT string_agg(x->>'choice', ', ') FROM jsonb_array_elements(oi.options) x), '')`;

async function rangeTotals(de, ate) {
  const { rows } = await query(
    `SELECT count(*) FILTER (WHERE o.status <> 'cancelado')::int                 AS pedidos,
            coalesce(sum(o.total) FILTER (WHERE o.status <> 'cancelado'), 0)::float AS faturamento,
            count(*) FILTER (WHERE o.status = 'cancelado')::int                  AS cancelados
       FROM orders o
      WHERE ${IN_RANGE}`,
    [de, ate],
  );
  return rows[0];
}

/** Relatório de 7 dias do bar: melhor dia, mais vendidos (bebidas e comidas) e o que quase não sai. */
export async function weeklyReport(ate = businessDate()) {
  const de = shiftDate(ate, -6);
  const antes = { de: shiftDate(de, -7), ate: shiftDate(de, -1) };
  const [semana, anterior, dias, vendidos, categorias, parados] = await Promise.all([
    rangeTotals(de, ate),
    rangeTotals(antes.de, antes.ate),
    query(
      `SELECT to_char(${BUSINESS_DATE}, 'YYYY-MM-DD') AS data, count(*)::int AS pedidos, sum(o.total)::float AS faturamento
         FROM orders o
        WHERE o.status <> 'cancelado' AND ${IN_RANGE}
        GROUP BY 1`,
      [de, ate],
    ),
    query(
      `SELECT ${NOME_COM_OPCAO} AS nome, bool_or(coalesce(${BEBIDA}, false)) AS bebida,
              sum(oi.quantity)::int AS quantidade, sum(oi.subtotal)::float AS valor
         FROM order_items oi
         JOIN orders o ON o.id = oi.order_id
         LEFT JOIN menu_items mi ON mi.id = oi.menu_item_id
         LEFT JOIN categories c ON c.id = mi.category_id
        WHERE o.status <> 'cancelado' AND ${IN_RANGE}
        GROUP BY 1
        ORDER BY quantidade DESC, valor DESC`,
      [de, ate],
    ),
    query(
      `SELECT coalesce(c.name, 'Itens removidos') AS categoria, sum(oi.quantity)::int AS quantidade, sum(oi.subtotal)::float AS valor
         FROM order_items oi
         JOIN orders o ON o.id = oi.order_id
         LEFT JOIN menu_items mi ON mi.id = oi.menu_item_id
         LEFT JOIN categories c ON c.id = mi.category_id
        WHERE o.status <> 'cancelado' AND ${IN_RANGE}
        GROUP BY 1
        ORDER BY valor DESC`,
      [de, ate],
    ),
    // Itens à venda que venderam 2 unidades ou menos na semana (inclui os que não saíram nenhuma vez)
    query(
      `SELECT mi.name AS nome, c.name AS categoria,
              coalesce(sum(oi.quantity) FILTER (WHERE o.id IS NOT NULL), 0)::int AS quantidade
         FROM menu_items mi
         JOIN categories c ON c.id = mi.category_id AND c.active
         LEFT JOIN order_items oi ON oi.menu_item_id = mi.id
         LEFT JOIN orders o ON o.id = oi.order_id AND o.status <> 'cancelado' AND ${IN_RANGE}
        WHERE mi.available AND mi.created_at < ($1::date)::timestamp AT TIME ZONE '${TZ}'
        GROUP BY mi.id, mi.name, c.name, c.sort_order, mi.sort_order
       HAVING coalesce(sum(oi.quantity) FILTER (WHERE o.id IS NOT NULL), 0) <= 2
        ORDER BY quantidade, c.sort_order, mi.sort_order`,
      [de, ate],
    ),
  ]);

  // Os 7 dias, inclusive os sem movimento (bar fechado ou sem pedido pelo cardápio)
  const porDia = Array.from({ length: 7 }, (_, i) => {
    const data = shiftDate(de, i);
    const d = dias.rows.find((r) => r.data === data);
    return {
      data,
      diaDaSemana: WEEKDAYS[new Date(`${data}T12:00:00Z`).getUTCDay()],
      pedidos: d?.pedidos ?? 0,
      faturamento: d?.faturamento ?? 0,
    };
  });
  const abertos = porDia.filter((d) => d.pedidos > 0);
  const ordenados = [...abertos].sort((a, b) => b.faturamento - a.faturamento);
  // Sem pedido na semana não tem comparação nem "quase não sai" (seria o cardápio inteiro)
  const semPedidos = semana.pedidos === 0;
  const variacao =
    !semPedidos && anterior.faturamento > 0
      ? Math.round(((semana.faturamento - anterior.faturamento) / anterior.faturamento) * 100)
      : null;

  const report = {
    de,
    ate,
    faturamento: semana.faturamento,
    pedidos: semana.pedidos,
    cancelados: semana.cancelados,
    ticketMedio: semana.pedidos ? semana.faturamento / semana.pedidos : 0,
    diasComMovimento: abertos.length,
    mediaPorDia: abertos.length ? semana.faturamento / abertos.length : 0,
    semanaAnterior: { ...antes, faturamento: anterior.faturamento, pedidos: anterior.pedidos },
    variacao,
    porDia,
    melhorDia: ordenados[0] ?? null,
    piorDia: ordenados.length > 1 ? ordenados[ordenados.length - 1] : null,
    bebidas: vendidos.rows.filter((v) => v.bebida).slice(0, 10),
    comidas: vendidos.rows.filter((v) => !v.bebida).slice(0, 10),
    porCategoria: categorias.rows,
    quaseNaoSai: semPedidos ? [] : parados.rows,
    // Com pouco movimento registrado, "não saiu" pode ser só falta de dados
    poucosDados: semana.pedidos < 30,
  };
  report.mensagem = formatWeeklyMessage(report);
  return report;
}

const ddmm = (date) => date.slice(8, 10) + '/' + date.slice(5, 7);

export function formatWeeklyMessage(r) {
  const linhas = [`*${config.establishmentName} — semana de ${ddmm(r.de)} a ${ddmm(r.ate)}*`, ''];
  if (!r.pedidos) {
    linhas.push('Nenhum pedido pelo cardápio digital nesses 7 dias.');
    return linhas.join('\n');
  }
  linhas.push(`💰 *Faturamento:* ${brl(r.faturamento)}`);
  linhas.push(`🧾 ${r.pedidos} pedidos em ${r.diasComMovimento} dia${r.diasComMovimento > 1 ? 's' : ''} · média de ${brl(r.mediaPorDia)} por dia`);
  if (r.variacao !== null) {
    linhas.push(`📊 ${r.variacao > 0 ? '+' : ''}${r.variacao}% em relação à semana anterior (${brl(r.semanaAnterior.faturamento)})`);
  }
  if (r.melhorDia) linhas.push(`🔥 *Melhor dia:* ${r.melhorDia.diaDaSemana} ${ddmm(r.melhorDia.data)} (${brl(r.melhorDia.faturamento)})`);
  if (r.piorDia) linhas.push(`🧊 Dia mais fraco: ${r.piorDia.diaDaSemana} ${ddmm(r.piorDia.data)} (${brl(r.piorDia.faturamento)})`);
  if (r.bebidas.length) {
    linhas.push('', '🍺 *Bebidas que mais saíram (pra compra):*');
    r.bebidas.slice(0, 6).forEach((b, i) => linhas.push(`${i + 1}. ${b.nome} — ${b.quantidade} un`));
  }
  if (r.comidas.length) {
    linhas.push('', '🍟 *Comidas que mais saíram:*');
    r.comidas.slice(0, 5).forEach((c, i) => linhas.push(`${i + 1}. ${c.nome} — ${c.quantidade} un`));
  }
  if (r.quaseNaoSai.length) {
    const zero = r.quaseNaoSai.filter((q) => q.quantidade === 0);
    const pouco = r.quaseNaoSai.filter((q) => q.quantidade > 0);
    linhas.push('', '🐢 *Quase não sai:*');
    if (zero.length) linhas.push(`Nenhuma venda: ${zero.slice(0, 12).map((q) => q.nome).join(', ')}${zero.length > 12 ? ` e mais ${zero.length - 12}` : ''}`);
    if (pouco.length) linhas.push(`1 ou 2 vendas: ${pouco.slice(0, 12).map((q) => q.nome).join(', ')}${pouco.length > 12 ? ` e mais ${pouco.length - 12}` : ''}`);
    if (r.poucosDados) linhas.push('_Ainda tem poucos pedidos registrados, então vale esperar mais umas semanas antes de tirar algo do cardápio._');
  }
  return linhas.join('\n');
}
