import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Copy, MessageCircle, Send } from 'lucide-react';
import { useToast } from '../../context/ToastContext.jsx';
import { api } from '../../lib/api.js';
import { formatPrice } from '../../lib/format.js';
import { load, save } from '../../lib/storage.js';
import { useTitle } from '../../lib/useTitle.js';
import ReportAutoSend from './ReportAutoSend.jsx';
import WeeklyReport from './WeeklyReport.jsx';

const PHONE_KEY = 'barzinho:relatorio-whatsapp';

// Dia do bar: das 6h às 6h do dia seguinte
function todayBusinessDate() {
  const d = new Date();
  d.setHours(d.getHours() - 6);
  return d.toLocaleDateString('sv-SE');
}

function shift(date, days) {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString('sv-SE');
}

const label = (date) =>
  new Date(`${date}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' });

/** Relatório do dia: faturamento, mais vendidos e horário de pico, pronto para mandar no WhatsApp. */
export default function ReportPage() {
  // Dia ou semana (?ver=semana abre direto na semana)
  const [mode, setMode] = useState(() => (new URLSearchParams(window.location.search).get('ver') === 'semana' ? 'semana' : 'dia'));
  useTitle(mode === 'semana' ? 'Relatório da semana' : 'Relatório do dia');
  const toast = useToast();
  const [date, setDate] = useState(todayBusinessDate());
  const [report, setReport] = useState(null);
  const [auto, setAuto] = useState(false);
  const [loading, setLoading] = useState(true);
  const [phone, setPhone] = useState(load(PHONE_KEY, ''));
  const [sending, setSending] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api(`/api/reports/daily?date=${date}`, { auth: true })
      .then((data) => {
        if (!alive) return;
        setReport(data.report);
        setAuto(data.whatsappAutomatico);
      })
      .catch((err) => toast.show(err.message, { type: 'error' }))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [date, toast, reload]);

  const openWhatsApp = () => {
    const digits = phone.replace(/\D/g, '');
    save(PHONE_KEY, phone);
    const number = digits && digits.length <= 11 ? `55${digits}` : digits;
    window.open(`https://wa.me/${number}?text=${encodeURIComponent(report.mensagem)}`, '_blank', 'noopener');
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(report.mensagem);
      toast.show('Relatório copiado');
    } catch {
      toast.show('Não foi possível copiar', { type: 'error' });
    }
  };

  const sendNow = async () => {
    setSending(true);
    try {
      const data = await api('/api/reports/daily/send', { method: 'POST', auth: true, body: { date } });
      const ok = data.enviados.filter((e) => e.ok).length;
      toast.show(`Enviado para ${ok} de ${data.enviados.length} número(s)`, { type: ok ? 'success' : 'error' });
    } catch (err) {
      toast.show(err.message, { type: 'error' });
    } finally {
      setSending(false);
    }
  };

  const maxHora = report?.porHora.reduce((m, h) => Math.max(m, h.valor), 0) || 1;
  const isToday = date >= todayBusinessDate();

  return (
    <div className="admin-page report-page">
      <div className="admin-page__head">
        <div>
          <h1>{mode === 'semana' ? 'Relatório da semana' : 'Relatório do dia'}</h1>
          <p className="muted">
            {mode === 'semana'
              ? 'Os últimos 7 dias do bar: o que mais vende, o melhor dia e o que quase não sai.'
              : 'Pedidos feitos pelo cardápio digital. O dia do bar vai das 6h às 6h do dia seguinte.'}
          </p>
          <div className="segmented" role="tablist" aria-label="Período do relatório">
            {[
              ['dia', 'Dia'],
              ['semana', 'Semana'],
            ].map(([value, text]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={mode === value}
                className={`segmented__btn ${mode === value ? 'is-active' : ''}`}
                onClick={() => {
                  setMode(value);
                  window.history.replaceState(null, '', value === 'semana' ? '?ver=semana' : window.location.pathname);
                }}
              >
                {text}
              </button>
            ))}
          </div>
        </div>
        {mode === 'dia' && (
        <div className="admin-page__tools report-date">
          <button type="button" className="icon-btn" onClick={() => setDate(shift(date, -1))} aria-label="Dia anterior">
            <ChevronLeft size={20} />
          </button>
          <input type="date" value={date} max={todayBusinessDate()} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Dia" />
          <button type="button" className="icon-btn" onClick={() => setDate(shift(date, 1))} disabled={isToday} aria-label="Próximo dia">
            <ChevronRight size={20} />
          </button>
        </div>
        )}
      </div>

      {mode === 'semana' ? (
        <>
          <WeeklyReport />
          <ReportAutoSend onSaved={() => setReload((n) => n + 1)} />
        </>
      ) : (
      <>
      <h2 className="report-day">{label(date)}{isToday ? ' (em andamento)' : ''}</h2>

      {loading && !report ? (
        <p className="muted">Carregando...</p>
      ) : report ? (
        <>
          <div className="report-stats">
            <div className="report-stat report-stat--main">
              <span>Faturamento</span>
              <b>{formatPrice(report.faturamento)}</b>
              {report.variacao !== null && (
                <small className={report.variacao >= 0 ? 'up' : 'down'}>
                  {report.variacao > 0 ? '+' : ''}
                  {report.variacao}% vs. {report.diaDaSemana} {['sábado', 'domingo'].includes(report.diaDaSemana) ? 'passado' : 'passada'} ({formatPrice(report.semanaPassada.faturamento)})
                </small>
              )}
            </div>
            <div className="report-stat">
              <span>Pedidos</span>
              <b>{report.pedidos}</b>
              {report.cancelados > 0 && <small>{report.cancelados} cancelado(s)</small>}
            </div>
            <div className="report-stat">
              <span>Ticket médio</span>
              <b>{formatPrice(report.ticketMedio)}</b>
            </div>
            <div className="report-stat">
              <span>Mesas / clientes</span>
              <b>
                {report.mesasAtendidas} / {report.clientes}
              </b>
            </div>
          </div>

          {report.pedidos > 0 && (
            <div className="report-grid">
              <section className="report-card">
                <h3>Mais vendidos</h3>
                <ol className="report-top">
                  {report.maisVendidos.map((item) => (
                    <li key={item.nome}>
                      <span>{item.nome}</span>
                      <b>{item.quantidade} un</b>
                      <small>{formatPrice(item.valor)}</small>
                    </li>
                  ))}
                </ol>
              </section>
              <section className="report-card">
                <h3>Movimento por hora</h3>
                <div className="report-hours">
                  {report.porHora.map((h) => (
                    <div key={h.hora} className={`report-hour ${report.pico?.hora === h.hora ? 'report-hour--peak' : ''}`}>
                      <span className="report-hour__label">{h.hora}h</span>
                      <span className="report-hour__bar">
                        <i style={{ width: `${Math.max(4, (h.valor / maxHora) * 100)}%` }} />
                      </span>
                      <span className="report-hour__value">
                        {formatPrice(h.valor)} · {h.pedidos}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {(report.canceladosLista.length > 0 || report.emAberto.length > 0 || report.topMesas.length > 0) && (
            <div className="report-grid">
              {report.topMesas.length > 0 && (
                <section className="report-card">
                  <h3>Mesas que mais gastaram</h3>
                  <ol className="report-top">
                    {report.topMesas.map((m) => (
                      <li key={m.mesa}>
                        <span>Mesa {m.mesa}</span>
                        <b>{formatPrice(m.valor)}</b>
                        <small>{m.pedidos} pedido(s)</small>
                      </li>
                    ))}
                  </ol>
                </section>
              )}
              <section className={`report-card ${report.canceladosLista.length || report.emAberto.length ? 'report-card--alert' : ''}`}>
                <h3>Atenção</h3>
                {!report.canceladosLista.length && !report.emAberto.length ? (
                  <p className="muted">Nenhum pedido cancelado ou esquecido em aberto.</p>
                ) : (
                  <ul className="report-alerts">
                    {report.canceladosLista.map((o) => (
                      <li key={o.id}>
                        <b>Cancelado</b> · pedido {o.id} · mesa {o.mesa} · {o.hora} · {formatPrice(o.valor)}
                      </li>
                    ))}
                    {report.emAberto.map((o) => (
                      <li key={o.id}>
                        <b>Não marcado como entregue</b> · pedido {o.id} · mesa {o.mesa} · {o.hora} · {formatPrice(o.valor)}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}

          <section className="report-card report-send">
            <h3>Mandar no WhatsApp</h3>
            <pre className="report-message">{report.mensagem}</pre>
            <div className="report-send__row">
              <label className="field">
                <span className="field__label">Número (opcional, com DDD)</span>
                <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(35) 99999-9999" inputMode="tel" maxLength={20} />
              </label>
              <button type="button" className="btn btn--primary" onClick={openWhatsApp}>
                <MessageCircle size={18} /> Abrir no WhatsApp
              </button>
              <button type="button" className="btn btn--ghost" onClick={copy}>
                <Copy size={18} /> Copiar texto
              </button>
              {auto && (
                <button type="button" className="btn btn--ghost" onClick={sendNow} disabled={sending}>
                  <Send size={18} /> {sending ? 'Enviando...' : 'Enviar agora pros números cadastrados'}
                </button>
              )}
            </div>
          </section>

          <ReportAutoSend onSaved={() => setReload((n) => n + 1)} />
        </>
      ) : null}
      </>
      )}
    </div>
  );
}
