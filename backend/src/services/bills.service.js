import { query, withTransaction } from '../db/pool.js';

// Conta da mesa: soma os pedidos ainda não pagos de cada mesa.
// Só considera as últimas 24 h, para um pedido esquecido de outro dia não entrar na conta de hoje.
const OPEN = `o.bill_closed_at IS NULL AND o.status <> 'cancelado' AND o.created_at > now() - interval '24 hours'`;

const round = (n) => Math.round(n * 100) / 100;
const naturalTable = (a, b) => a.localeCompare(b, 'pt-BR', { numeric: true });

/** Resumo de todas as mesas com conta aberta. */
export async function listOpenBills() {
  const { rows } = await query(
    `SELECT o.table_number AS mesa, count(*)::int AS pedidos, sum(o.total)::float AS total,
            min(o.created_at) AS aberta_em, max(o.created_at) AS ultimo_pedido,
            count(*) FILTER (WHERE o.status <> 'entregue')::int AS em_andamento
       FROM orders o
      WHERE ${OPEN}
      GROUP BY o.table_number`,
  );
  return rows
    .map((r) => ({
      table: r.mesa,
      orders: r.pedidos,
      total: round(r.total),
      openedAt: r.aberta_em,
      lastOrderAt: r.ultimo_pedido,
      pending: r.em_andamento,
    }))
    .sort((a, b) => naturalTable(a.table, b.table));
}

/** Conta detalhada de uma mesa: itens somados (mesmo item + mesmas opções viram uma linha) e os pedidos. */
export async function getBill(table) {
  const { rows: orders } = await query(
    `SELECT o.id, o.customer_name, o.status, o.total::float AS total, o.created_at
       FROM orders o WHERE o.table_number = $1 AND ${OPEN} ORDER BY o.created_at`,
    [table],
  );
  if (!orders.length) return null;

  const { rows: items } = await query(
    `SELECT oi.item_name, oi.unit_price::float AS unit_price, oi.quantity, oi.subtotal::float AS subtotal, oi.options
       FROM order_items oi WHERE oi.order_id = ANY($1::int[]) ORDER BY oi.id`,
    [orders.map((o) => o.id)],
  );

  const lines = new Map();
  for (const i of items) {
    const opts = (i.options || []).map((o) => o.choice).filter(Boolean);
    const key = `${i.item_name}|${opts.join('|')}|${i.unit_price}`;
    const line = lines.get(key) || { name: i.item_name, options: opts, unitPrice: i.unit_price, quantity: 0, subtotal: 0 };
    line.quantity += i.quantity;
    line.subtotal = round(line.subtotal + i.subtotal);
    lines.set(key, line);
  }

  return {
    table,
    total: round(orders.reduce((s, o) => s + o.total, 0)),
    openedAt: orders[0].created_at,
    customers: [...new Set(orders.map((o) => o.customer_name.trim()))],
    orders: orders.map((o) => ({ id: o.id, number: o.id, customerName: o.customer_name, status: o.status, total: o.total, createdAt: o.created_at })),
    items: [...lines.values()],
  };
}

/** Fecha a conta: marca os pedidos como pagos e encerra o "pedir a conta" da mesa. */
export async function closeBill(table) {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `UPDATE orders o SET bill_closed_at = now() WHERE o.table_number = $1 AND ${OPEN} RETURNING o.id, o.total::float AS total`,
      [table],
    );
    const { rows: calls } = await client.query(
      `UPDATE waiter_calls SET resolved_at = now() WHERE table_number = $1 AND reason = 'conta' AND resolved_at IS NULL
       RETURNING id, table_number AS table, reason, created_at AS "createdAt"`,
      [table],
    );
    return { closed: rows.length, total: round(rows.reduce((s, o) => s + o.total, 0)), resolvedCalls: calls };
  });
}
