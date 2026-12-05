import { query } from '../db/pool.js';

// Gestão do bar: o "caderno" do dono no sistema. Entradas (vendas do dia, outros recebimentos)
// e saídas (compras, contas, funcionários), com o resumo do mês.

const round = (n) => Math.round(n * 100) / 100;

const toEntry = (r) => ({
  id: r.id,
  kind: r.kind,
  category: r.category,
  description: r.description,
  amount: Number(r.amount),
  method: r.method,
  date: r.entry_date,
  createdBy: r.created_by_name,
  createdAt: r.created_at,
});

const COLUMNS = `id, kind, category, description, amount, method, to_char(entry_date, 'YYYY-MM-DD') AS entry_date,
                 created_by_name, created_at`;

/** Primeiro e último dia de um mês "AAAA-MM". */
export function monthRange(month) {
  const [y, m] = month.split('-').map(Number);
  const first = `${month}-01`;
  const last = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  return { first, last };
}

const previousMonth = (month) => {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 2, 1));
  return d.toISOString().slice(0, 7);
};

async function totals(first, last) {
  const { rows } = await query(
    `SELECT kind, coalesce(sum(amount), 0)::float AS total FROM ledger_entries
      WHERE entry_date BETWEEN $1 AND $2 GROUP BY kind`,
    [first, last],
  );
  const get = (k) => round(rows.find((r) => r.kind === k)?.total || 0);
  const entradas = get('entrada');
  const saidas = get('saida');
  return { entradas, saidas, saldo: round(entradas - saidas) };
}

/** Lançamentos e resumo de um mês. */
export async function monthSummary(month) {
  const { first, last } = monthRange(month);
  const [{ rows: entries }, { rows: byCategory }, { rows: byDay }, current, previous] = await Promise.all([
    query(`SELECT ${COLUMNS} FROM ledger_entries WHERE entry_date BETWEEN $1 AND $2 ORDER BY entry_date DESC, id DESC`, [first, last]),
    query(
      `SELECT kind, category, sum(amount)::float AS total, count(*)::int AS lancamentos FROM ledger_entries
        WHERE entry_date BETWEEN $1 AND $2 GROUP BY kind, category ORDER BY total DESC`,
      [first, last],
    ),
    query(
      `SELECT to_char(entry_date, 'YYYY-MM-DD') AS dia,
              coalesce(sum(amount) FILTER (WHERE kind = 'entrada'), 0)::float AS entradas,
              coalesce(sum(amount) FILTER (WHERE kind = 'saida'), 0)::float AS saidas
         FROM ledger_entries WHERE entry_date BETWEEN $1 AND $2 GROUP BY entry_date ORDER BY entry_date`,
      [first, last],
    ),
    totals(first, last),
    totals(...Object.values(monthRange(previousMonth(month)))),
  ]);

  const melhorDia = byDay.filter((d) => d.entradas > 0).sort((a, b) => b.entradas - a.entradas)[0] || null;
  const diasComVenda = byDay.filter((d) => d.entradas > 0).length;

  return {
    month,
    ...current,
    mesAnterior: previous,
    mediaPorDia: diasComVenda ? round(current.entradas / diasComVenda) : 0,
    diasComVenda,
    melhorDia: melhorDia && { dia: melhorDia.dia, valor: round(melhorDia.entradas) },
    porCategoria: byCategory.map((c) => ({ kind: c.kind, category: c.category, total: round(c.total), count: c.lancamentos })),
    porDia: byDay.map((d) => ({ dia: d.dia, entradas: round(d.entradas), saidas: round(d.saidas) })),
    lancamentos: entries.map(toEntry),
  };
}

export async function createEntry(data, admin) {
  const { rows } = await query(
    `INSERT INTO ledger_entries (kind, category, description, amount, method, entry_date, created_by, created_by_name)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING ${COLUMNS}`,
    [data.kind, data.category, data.description, data.amount, data.method, data.date, admin.id, admin.name],
  );
  return toEntry(rows[0]);
}

export async function updateEntry(id, data) {
  const { rows } = await query(
    `UPDATE ledger_entries SET kind = $2, category = $3, description = $4, amount = $5, method = $6, entry_date = $7, updated_at = now()
      WHERE id = $1 RETURNING ${COLUMNS}`,
    [id, data.kind, data.category, data.description, data.amount, data.method, data.date],
  );
  return rows[0] ? toEntry(rows[0]) : null;
}

export async function deleteEntry(id) {
  const { rowCount } = await query('DELETE FROM ledger_entries WHERE id = $1', [id]);
  return rowCount > 0;
}

/** Todos os lançamentos de um mês em CSV (abre no Excel), para o contador. */
export async function monthCsv(month) {
  const { first, last } = monthRange(month);
  const { rows } = await query(
    `SELECT ${COLUMNS} FROM ledger_entries WHERE entry_date BETWEEN $1 AND $2 ORDER BY entry_date, id`,
    [first, last],
  );
  const cell = (v) => {
    const s = String(v ?? '');
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [['Data', 'Tipo', 'Categoria', 'Descrição', 'Forma de pagamento', 'Valor'].join(';')];
  for (const r of rows) {
    const [y, m, d] = r.entry_date.split('-');
    lines.push(
      [`${d}/${m}/${y}`, r.kind === 'entrada' ? 'Entrada' : 'Saída', r.category, r.description, r.method, Number(r.amount).toFixed(2).replace('.', ',')]
        .map(cell)
        .join(';'),
    );
  }
  return `﻿${lines.join('\r\n')}\r\n`;
}
