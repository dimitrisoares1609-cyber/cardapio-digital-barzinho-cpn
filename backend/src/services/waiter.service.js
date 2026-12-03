import { query } from '../db/pool.js';

const toCall = (r) => ({ id: r.id, table: r.table_number, reason: r.reason, createdAt: r.created_at });

/** Abre um chamado. Se a mesa já chamou pelo mesmo motivo e ninguém atendeu, reaproveita o chamado. */
export async function openCall(table, reason) {
  const { rows: existing } = await query(
    `SELECT * FROM waiter_calls
      WHERE table_number = $1 AND reason = $2 AND resolved_at IS NULL AND created_at > now() - interval '2 hours'
      ORDER BY id DESC LIMIT 1`,
    [table, reason],
  );
  if (existing[0]) return { call: toCall(existing[0]), isNew: false };
  const { rows } = await query('INSERT INTO waiter_calls (table_number, reason) VALUES ($1, $2) RETURNING *', [table, reason]);
  return { call: toCall(rows[0]), isNew: true };
}

/** Chamados em aberto das últimas horas (os antigos esquecidos não ficam piscando no painel). */
export async function listOpenCalls() {
  const { rows } = await query(
    `SELECT * FROM waiter_calls WHERE resolved_at IS NULL AND created_at > now() - interval '6 hours' ORDER BY created_at`,
  );
  return rows.map(toCall);
}

export async function resolveCall(id) {
  const { rows } = await query('UPDATE waiter_calls SET resolved_at = now() WHERE id = $1 AND resolved_at IS NULL RETURNING *', [id]);
  return rows[0] ? toCall(rows[0]) : null;
}
