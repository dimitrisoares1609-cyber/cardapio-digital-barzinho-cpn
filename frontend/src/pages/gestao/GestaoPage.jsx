import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BellRing, ChevronLeft, ChevronRight, Download, Pencil, Trash2, X } from 'lucide-react';
import { useToast } from '../../context/ToastContext.jsx';
import { api, API_URL } from '../../lib/api.js';
import { useGestao } from './GestaoContext.jsx';
import { formatPrice } from '../../lib/format.js';
import { useTitle } from '../../lib/useTitle.js';
import { load, save } from '../../lib/storage.js';

const CATEGORIES = {
  entrada: ['Vendas do dia', 'Outros recebimentos'],
  saida: ['Bebidas', 'Comida e insumos', 'Gelo e carvão', 'Limpeza e descartáveis', 'Funcionários', 'Contas fixas', 'Manutenção', 'Outros gastos'],
};
// "Outros" abre um campo para escrever o que foi (vira a categoria do lançamento)
const OTHER = { entrada: 'Outros recebimentos', saida: 'Outros gastos' };
const isListed = (kind, category) => CATEGORIES[kind].includes(category);

const METHODS = {
  entrada: ['Dinheiro', 'Pix', 'Cartão', 'Tudo junto'],
  saida: ['Dinheiro', 'Pix', 'Cartão', 'Boleto'],
};

// Dia do bar: das 6h às 6h do dia seguinte (a venda da madrugada conta no dia que abriu)
const today = () => {
  const d = new Date();
  d.setHours(d.getHours() - 6);
  return d.toLocaleDateString('sv-SE');
};

const shiftDay = (date, delta) => {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + delta);
  return d.toLocaleDateString('sv-SE');
};

// Dias em que o dono marcou "bar fechado" (o lembrete da venda não aparece mais para eles)
const CLOSED_KEY = 'barzinho:gestao-dias-fechados';

const shiftMonth = (month, delta) => {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const monthLabel = (month) => {
  const text = new Date(`${month}-15T12:00:00`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  return text.charAt(0).toUpperCase() + text.slice(1);
};

const dayLabel = (date) =>
  new Date(`${date}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }).replace('.', '');

// Aceita "1.234,56", "1234,56", "12.5" e "R$ 30"
function parseAmount(text) {
  let s = String(text).replace(/[^\d,.]/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
}

const emptyForm = (kind = 'entrada') => ({
  id: null,
  kind,
  amount: '',
  category: CATEGORIES[kind][0],
  custom: '',
  method: '',
  description: '',
  date: today(),
});

/** Gestão do bar: entradas e saídas do dia a dia e o resumo do mês. */
export default function GestaoPage() {
  useTitle('Gestão do bar');
  const toast = useToast();
  const { token, signOut } = useGestao();
  // Chamadas da gestão usam o login da gestão; sessão vencida volta para a tela de login
  const call = useCallback(
    async (path, opts = {}) => {
      try {
        return await api(path, { ...opts, auth: true, token });
      } catch (err) {
        if (err.status === 401 || err.status === 403) signOut();
        throw err;
      }
    },
    [token, signOut],
  );
  const [month, setMonth] = useState(() => today().slice(0, 7));
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(emptyForm());
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState(null);
  const [closedDays, setClosedDays] = useState(() => load(CLOSED_KEY, []));
  const amountRef = useRef(null);
  const formRef = useRef(null);

  const reload = useCallback(
    (signal) =>
      call(`/api/ledger?month=${month}`, { signal })
        .then((data) => setSummary(data.summary))
        .catch((err) => err.name !== 'AbortError' && toast.show(err.message, { type: 'error' }))
        .finally(() => setLoading(false)),
    [month, toast, call],
  );

  useEffect(() => setFilter(null), [month]);

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    reload(ctrl.signal);
    return () => ctrl.abort();
  }, [reload]);

  const set = (patch) => {
    setForm((f) => ({ ...f, ...patch }));
    setErrors((e) => {
      const next = { ...e };
      Object.keys(patch).forEach((k) => delete next[k]);
      return next;
    });
  };

  const switchKind = (kind) => {
    if (kind === form.kind) return;
    set({ kind, category: CATEGORIES[kind][0], custom: '', method: '' });
  };

  const submit = async (e) => {
    e.preventDefault();
    const amount = parseAmount(form.amount);
    const found = {};
    if (!(amount > 0)) found.amount = 'Informe o valor';
    if (!form.date) found.date = 'Informe a data';
    const isOther = form.category === OTHER[form.kind];
    if (isOther && form.custom.trim().length > 40) found.custom = 'Use no máximo 40 caracteres';
    setErrors(found);
    if (Object.keys(found).length) {
      amountRef.current?.focus();
      return;
    }
    setSaving(true);
    try {
      const body = {
        kind: form.kind,
        amount,
        category: isOther ? form.custom.trim() || OTHER[form.kind] : form.category,
        method: form.method || null,
        description: form.description.trim() || null,
        date: form.date,
      };
      if (form.id) await call(`/api/ledger/${form.id}`, { method: 'PUT', body });
      else await call('/api/ledger', { method: 'POST', body });
      toast.show(form.id ? 'Lançamento alterado' : `${form.kind === 'entrada' ? 'Entrada' : 'Saída'} de ${formatPrice(amount)} lançada`, {
        type: 'success',
      });
      // Mantém tipo, categoria e data: facilita lançar várias compras do mesmo dia em sequência
      setForm((f) => ({ ...emptyForm(f.kind), category: f.category, custom: f.custom, date: f.date }));
      if (form.date.slice(0, 7) !== month) setMonth(form.date.slice(0, 7));
      else reload();
      amountRef.current?.focus();
    } catch (err) {
      if (err.status === 400) setErrors(err.fieldErrors());
      toast.show(err.message, { type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const edit = (entry) => {
    setForm({
      id: entry.id,
      kind: entry.kind,
      amount: entry.amount.toFixed(2).replace('.', ','),
      category: isListed(entry.kind, entry.category) ? entry.category : OTHER[entry.kind],
      custom: isListed(entry.kind, entry.category) || entry.category === OTHER[entry.kind] ? '' : entry.category,
      method: entry.method || '',
      description: entry.description || '',
      date: entry.date,
    });
    setErrors({});
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const remove = async (entry) => {
    const what = `${entry.category} de ${formatPrice(entry.amount)} (${dayLabel(entry.date)})`;
    if (!window.confirm(`Apagar o lançamento ${what}?`)) return;
    try {
      await call(`/api/ledger/${entry.id}`, { method: 'DELETE' });
      if (form.id === entry.id) setForm(emptyForm(form.kind));
      toast.show('Lançamento apagado');
      reload();
    } catch (err) {
      toast.show(err.message, { type: 'error' });
    }
  };

  const exportCsv = async () => {
    try {
      const res = await fetch(`${API_URL}/api/ledger/export?month=${month}`, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error('Não foi possível gerar a planilha');
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = `caixa-bar-cpn-${month}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (err) {
      toast.show(err.message, { type: 'error' });
    }
  };

  const days = useMemo(() => {
    const map = new Map();
    for (const e of summary?.lancamentos || []) {
      if (filter && e.category !== filter) continue;
      const day = map.get(e.date) || { date: e.date, entradas: 0, saidas: 0, items: [] };
      day.items.push(e);
      if (e.kind === 'entrada') day.entradas += e.amount;
      else day.saidas += e.amount;
      map.set(e.date, day);
    }
    return [...map.values()];
  }, [summary, filter]);

  // Lembrete: a venda de ontem ainda não foi lançada (o dono costuma lançar no dia seguinte)
  const yesterday = shiftDay(today(), -1);
  const missingYesterday =
    summary &&
    yesterday.slice(0, 7) === month &&
    !closedDays.includes(yesterday) &&
    !summary.lancamentos.some((e) => e.kind === 'entrada' && e.date === yesterday);

  const launchYesterday = () => {
    setForm({ ...emptyForm('entrada'), date: yesterday });
    setErrors({});
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(() => amountRef.current?.focus(), 300);
  };

  const markClosed = () => {
    const next = [...closedDays, yesterday].slice(-60);
    setClosedDays(next);
    save(CLOSED_KEY, next);
  };

  const gastos = (summary?.porCategoria || []).filter((c) => c.kind === 'saida');
  const maxGasto = gastos[0]?.total || 1;
  const prev = summary?.mesAnterior;
  const isCurrentMonth = month >= today().slice(0, 7);
  const empty = summary && summary.lancamentos.length === 0;

  return (
    <div className="admin-page gestao-page">
      <div className="admin-page__head">
        <div>
          <h1>Gestão do bar</h1>
          <p className="muted">O caderno do bar: o que entrou e o que saiu, e quanto sobrou no mês.</p>
        </div>
        <div className="admin-page__tools gestao-month">
          <button type="button" className="icon-btn" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Mês anterior">
            <ChevronLeft size={20} />
          </button>
          <strong>{monthLabel(month)}</strong>
          <button type="button" className="icon-btn" onClick={() => setMonth(shiftMonth(month, 1))} disabled={isCurrentMonth} aria-label="Próximo mês">
            <ChevronRight size={20} />
          </button>
        </div>
      </div>

      <div className="report-stats gestao-stats">
        <div className="report-stat report-stat--main">
          <span>Sobrou no mês</span>
          <b className={summary && summary.saldo < 0 ? 'negative' : ''}>{summary ? formatPrice(summary.saldo) : '—'}</b>
          {summary?.saldo < 0 ? (
            <small>Saiu mais do que entrou</small>
          ) : (
            summary?.entradas > 0 && <small>{Math.round((summary.saldo / summary.entradas) * 100)}% do que entrou</small>
          )}
          {prev && (prev.entradas > 0 || prev.saidas > 0) && <small>Mês anterior: {formatPrice(prev.saldo)}</small>}
        </div>
        <div className="report-stat">
          <span>Entrou</span>
          <b className="gestao-in">{summary ? formatPrice(summary.entradas) : '—'}</b>
          {summary?.diasComVenda > 0 && <small>Média de {formatPrice(summary.mediaPorDia)} por dia aberto</small>}
        </div>
        <div className="report-stat">
          <span>Saiu</span>
          <b className="gestao-out">{summary ? formatPrice(summary.saidas) : '—'}</b>
          {gastos[0] && <small>Maior gasto: {gastos[0].category}</small>}
        </div>
        <div className="report-stat">
          <span>Melhor dia</span>
          <b>{summary?.melhorDia ? formatPrice(summary.melhorDia.valor) : '—'}</b>
          {summary?.melhorDia && <small>{dayLabel(summary.melhorDia.dia)}</small>}
        </div>
      </div>

      {missingYesterday && (
        <div className="gestao-reminder" role="status">
          <BellRing size={20} aria-hidden="true" />
          <p>
            A venda de <b>ontem ({dayLabel(yesterday)})</b> ainda não foi lançada.
          </p>
          <div className="gestao-reminder__actions">
            <button type="button" className="btn btn--sm btn--primary" onClick={launchYesterday}>
              Lançar agora
            </button>
            <button type="button" className="btn btn--sm btn--ghost" onClick={markClosed}>
              Bar fechou
            </button>
          </div>
        </div>
      )}

      <div className="gestao-grid">
        <form ref={formRef} className={`report-card gestao-form gestao-form--${form.kind}`} onSubmit={submit} noValidate>
          <div className="gestao-form__head">
            <h2>{form.id ? 'Alterar lançamento' : 'Novo lançamento'}</h2>
            {form.id && (
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => setForm(emptyForm(form.kind))}>
                <X size={16} /> Cancelar
              </button>
            )}
          </div>

          <div className="gestao-kind" role="radiogroup" aria-label="Tipo de lançamento">
            {[
              ['entrada', 'Entrou dinheiro'],
              ['saida', 'Saiu dinheiro'],
            ].map(([kind, text]) => (
              <button
                key={kind}
                type="button"
                role="radio"
                aria-checked={form.kind === kind}
                className={`gestao-kind__btn gestao-kind__btn--${kind} ${form.kind === kind ? 'is-active' : ''}`}
                onClick={() => switchKind(kind)}
              >
                {text}
              </button>
            ))}
          </div>

          <div className="field-row">
            <label className={`field ${errors.amount ? 'field--error' : ''}`}>
              <span className="field__label">Valor (R$)</span>
              <input
                ref={amountRef}
                className="gestao-amount"
                inputMode="decimal"
                autoComplete="off"
                placeholder="0,00"
                value={form.amount}
                onChange={(e) => set({ amount: e.target.value })}
              />
              {errors.amount && <span className="field__error">{errors.amount}</span>}
            </label>
            <label className={`field field--small ${errors.date ? 'field--error' : ''}`}>
              <span className="field__label">Dia</span>
              <input type="date" value={form.date} max={today()} onChange={(e) => set({ date: e.target.value })} />
              {errors.date && <span className="field__error">{errors.date}</span>}
            </label>
          </div>

          <fieldset className="gestao-chips">
            <legend className="field__label">{form.kind === 'entrada' ? 'De onde veio' : 'Com o quê'}</legend>
            {CATEGORIES[form.kind].map((c) => (
              <button key={c} type="button" className={`chip ${form.category === c ? 'is-active' : ''}`} aria-pressed={form.category === c} onClick={() => set({ category: c })}>
                {c}
              </button>
            ))}
          </fieldset>

          {form.category === OTHER[form.kind] && (
            <label className={`field ${errors.custom ? 'field--error' : ''}`}>
              <span className="field__label">{form.kind === 'entrada' ? 'Que recebimento foi?' : 'Que gasto foi?'}</span>
              <input
                maxLength={40}
                autoFocus
                value={form.custom}
                onChange={(e) => set({ custom: e.target.value })}
                placeholder={form.kind === 'entrada' ? 'Ex.: aluguel do espaço, evento fechado' : 'Ex.: conserto da geladeira'}
              />
              {errors.custom && <span className="field__error">{errors.custom}</span>}
            </label>
          )}

          <fieldset className="gestao-chips">
            <legend className="field__label">Forma de pagamento (opcional)</legend>
            {METHODS[form.kind].map((m) => (
              <button key={m} type="button" className={`chip chip--sm ${form.method === m ? 'is-active' : ''}`} aria-pressed={form.method === m} onClick={() => set({ method: form.method === m ? '' : m })}>
                {m}
              </button>
            ))}
          </fieldset>

          <label className="field">
            <span className="field__label">Anotação (opcional)</span>
            <input
              maxLength={160}
              value={form.description}
              onChange={(e) => set({ description: e.target.value })}
              placeholder={form.kind === 'entrada' ? 'Ex.: sexta com show ao vivo' : 'Ex.: Atacadão, 10 fardos de cerveja'}
            />
          </label>

          <button type="submit" className="btn btn--primary btn--block btn--lg" disabled={saving}>
            {saving ? 'Salvando...' : form.id ? 'Salvar alteração' : form.kind === 'entrada' ? 'Lançar entrada' : 'Lançar saída'}
          </button>
        </form>

        <section className="report-card gestao-cats">
          <h2>Para onde foi o dinheiro</h2>
          {gastos.length === 0 ? (
            <p className="muted">Nenhuma saída lançada neste mês.</p>
          ) : (
            <ul className="gestao-bars">
              {gastos.map((g) => (
                <li key={g.category}>
                  <button
                    type="button"
                    className={`gestao-bars__row ${filter === g.category ? 'is-active' : ''}`}
                    aria-pressed={filter === g.category}
                    onClick={() => setFilter(filter === g.category ? null : g.category)}
                    title="Ver só esses lançamentos"
                  >
                    <span className="gestao-bars__label">
                      {g.category} <small>({g.count})</small>
                    </span>
                    <span className="gestao-bars__bar">
                      <i style={{ width: `${Math.max(4, (g.total / maxGasto) * 100)}%` }} />
                    </span>
                    <span className="gestao-bars__value">{formatPrice(g.total)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="gestao-list">
        <div className="gestao-list__head">
          <h2>Lançamentos de {monthLabel(month).toLowerCase()}</h2>
          {filter && (
            <button type="button" className="chip is-active gestao-filter" onClick={() => setFilter(null)} aria-label={`Mostrar todos (tirar filtro ${filter})`}>
              Só {filter} <X size={14} aria-hidden="true" />
            </button>
          )}
          {!empty && summary && (
            <button type="button" className="btn btn--outline btn--sm" onClick={exportCsv}>
              <Download size={16} /> Baixar planilha
            </button>
          )}
        </div>

        {loading && !summary ? (
          <p className="muted">Carregando...</p>
        ) : empty ? (
          <p className="muted gestao-empty">Nada lançado neste mês ainda. Comece pela venda de hoje no formulário acima.</p>
        ) : (
          days.map((day) => (
            <div key={day.date} className="gestao-day">
              <div className="gestao-day__head">
                <strong>{dayLabel(day.date)}</strong>
                <span>
                  {day.entradas > 0 && <span className="gestao-in">+{formatPrice(day.entradas)}</span>}
                  {day.saidas > 0 && <span className="gestao-out">−{formatPrice(day.saidas)}</span>}
                </span>
              </div>
              <ul>
                {day.items.map((e) => (
                  <li key={e.id} className={`gestao-entry ${form.id === e.id ? 'is-editing' : ''}`}>
                    <div className="gestao-entry__info">
                      <b>{e.category}</b>
                      {(e.description || e.method) && <small>{[e.description, e.method].filter(Boolean).join(' · ')}</small>}
                    </div>
                    <span className={`gestao-entry__value ${e.kind === 'entrada' ? 'gestao-in' : 'gestao-out'}`}>
                      {e.kind === 'entrada' ? '+' : '−'}
                      {formatPrice(e.amount)}
                    </span>
                    <button type="button" className="icon-btn" onClick={() => edit(e)} aria-label={`Alterar ${e.category}`} title="Alterar">
                      <Pencil size={16} />
                    </button>
                    <button type="button" className="icon-btn" onClick={() => remove(e)} aria-label={`Apagar ${e.category}`} title="Apagar">
                      <Trash2 size={16} />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
