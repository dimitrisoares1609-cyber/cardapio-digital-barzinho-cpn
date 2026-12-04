import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Copy, MessageCircle, Send } from 'lucide-react';
import { useToast } from '../../context/ToastContext.jsx';
import { api } from '../../lib/api.js';
import { formatPrice } from '../../lib/format.js';
import { load, save } from '../../lib/storage.js';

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

const ddmm = (date) => `${date.slice(8, 10)}/${date.slice(5, 7)}`;
const shortDay = (name) => name.slice(0, 3);

/** Relatório de 7 dias: melhor dia, o que mais vende (para as compras) e o que quase não sai. */
export default function WeeklyReport() {
  const toast = useToast();
  const [ate, setAte] = useState(todayBusinessDate());
  const [report, setReport] = useState(null);
  const [auto, setAuto] = useState(false);
  const [loading, setLoading] = useState(true);
  const [phone, setPhone] = useState(load(PHONE_KEY, ''));
  const [sending, setSending] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api(`/api/reports/weekly?date=${ate}`, { auth: true })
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
  }, [ate, toast]);

  const isCurrent = ate >= todayBusinessDate();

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
      const data = await api('/api/reports/weekly/send', { method: 'POST', auth: true, body: { date: ate } });
      const ok = data.enviados.filter((e) => e.ok).length;
      toast.show(`Enviado para ${ok} de ${data.enviados.length} número(s)`, { type: ok ? 'success' : 'error' });
    } catch (err) {
      toast.show(err.message, { type: 'error' });
    } finally {
      setSending(false);
    }
  };

  const maxDia = report?.porDia.reduce((m, d) => Math.max(m, d.faturamento), 0) || 1;
  const maxCat = report?.porCategoria.reduce((m, c) => Math.max(m, c.valor), 0) || 1;
  const zero = report?.quaseNaoSai.filter((q) => q.quantidade === 0) ?? [];
  const pouco = report?.quaseNaoSai.filter((q) => q.quantidade > 0) ?? [];

  return (
    <>
      <div className="report-week-nav">
        <button type="button" className="icon-btn" onClick={() => setAte(shift(ate, -7))} aria-label="Semana anterior">
          <ChevronLeft size={20} />
        </button>
        <h2 className="report-day">
          {report ? `${ddmm(report.de)} a ${ddmm(report.ate)}` : 'Últimos 7 dias'}
          {isCurrent ? ' (até hoje)' : ''}
        </h2>
        <button type="button" className="icon-btn" onClick={() => setAte(shift(ate, 7))} disabled={isCurrent} aria-label="Próxima semana">
          <ChevronRight size={20} />
        </button>
      </div>

      {loading && !report ? (
        <p className="muted">Carregando...</p>
      ) : report ? (
        <>
          <div className="report-stats">
            <div className="report-stat report-stat--main">
              <span>Faturamento da semana</span>
              <b>{formatPrice(report.faturamento)}</b>
              {report.variacao !== null && (
                <small className={report.variacao >= 0 ? 'up' : 'down'}>
                  {report.variacao > 0 ? '+' : ''}
                  {report.variacao}% vs. semana anterior ({formatPrice(report.semanaAnterior.faturamento)})
                </small>
              )}
            </div>
            <div className="report-stat">
              <span>Melhor dia</span>
              <b className="report-stat__day">{report.melhorDia ? `${report.melhorDia.diaDaSemana} ${ddmm(report.melhorDia.data)}` : '—'}</b>
              {report.melhorDia && <small>{formatPrice(report.melhorDia.faturamento)}</small>}
            </div>
            <div className="report-stat">
              <span>Média por dia aberto</span>
              <b>{formatPrice(report.mediaPorDia)}</b>
              <small>
                {report.diasComMovimento} {report.diasComMovimento === 1 ? 'dia' : 'dias'} com pedidos
              </small>
            </div>
            <div className="report-stat">
              <span>Pedidos</span>
              <b>{report.pedidos}</b>
              <small>
                ticket médio {formatPrice(report.ticketMedio)}
                {report.cancelados > 0 ? ` · ${report.cancelados} cancelado(s)` : ''}
              </small>
            </div>
          </div>

          {report.pedidos === 0 && (
            <section className="report-card report-empty">
              <h3>Nenhum pedido pelo cardápio nesses 7 dias</h3>
              <p className="muted">
                Quando os clientes começarem a pedir pelo QR da mesa, aqui aparecem o melhor dia, as bebidas e comidas que mais saem
                (pra lista de compras) e o que quase não sai do cardápio.
              </p>
            </section>
          )}

          {report.pedidos > 0 && (
            <>
              <div className="report-grid">
                <section className="report-card">
                  <h3>Dia a dia</h3>
                  <div className="report-hours">
                    {report.porDia.map((d) => (
                      <div
                        key={d.data}
                        className={`report-hour report-hour--day ${report.melhorDia?.data === d.data ? 'report-hour--peak' : ''}`}
                      >
                        <span className="report-hour__label">
                          {shortDay(d.diaDaSemana)} {ddmm(d.data)}
                        </span>
                        <span className="report-hour__bar">
                          <i style={{ width: `${d.faturamento ? Math.max(4, (d.faturamento / maxDia) * 100) : 0}%` }} />
                        </span>
                        <span className="report-hour__value">{d.pedidos ? `${formatPrice(d.faturamento)} · ${d.pedidos}` : 'sem pedidos'}</span>
                      </div>
                    ))}
                  </div>
                </section>
                <section className="report-card">
                  <h3>Onde entra o dinheiro</h3>
                  <div className="report-hours">
                    {report.porCategoria.map((c) => (
                      <div key={c.categoria} className="report-hour report-hour--cat">
                        <span className="report-hour__label">{c.categoria}</span>
                        <span className="report-hour__bar">
                          <i style={{ width: `${Math.max(4, (c.valor / maxCat) * 100)}%` }} />
                        </span>
                        <span className="report-hour__value">
                          {formatPrice(c.valor)} · {Math.round((c.valor / report.faturamento) * 100)}%
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              <div className="report-grid">
                <section className="report-card">
                  <h3>Bebidas que mais saíram</h3>
                  <p className="muted report-card__hint">Use para a lista de compras da semana que vem.</p>
                  <TopList items={report.bebidas} />
                </section>
                <section className="report-card">
                  <h3>Comidas que mais saíram</h3>
                  <p className="muted report-card__hint">O que não pode faltar na cozinha.</p>
                  <TopList items={report.comidas} />
                </section>
              </div>
            </>
          )}

          {report.quaseNaoSai.length > 0 && (
            <section className="report-card report-slow">
              <h3>Quase não sai</h3>
              <p className="muted report-card__hint">
                Itens à venda que venderam 2 unidades ou menos nesses 7 dias. São candidatos a sair do cardápio, a entrar em promoção ou a
                comprar menos.
                {report.poucosDados && ' Ainda tem poucos pedidos registrados, então vale olhar por mais umas semanas antes de decidir.'}
              </p>
              {zero.length > 0 && (
                <>
                  <h4>Nenhuma venda ({zero.length})</h4>
                  <ul className="report-chips">
                    {zero.map((q) => (
                      <li key={q.nome}>
                        {q.nome} <small>{q.categoria}</small>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {pouco.length > 0 && (
                <>
                  <h4>1 ou 2 vendas ({pouco.length})</h4>
                  <ul className="report-chips">
                    {pouco.map((q) => (
                      <li key={q.nome}>
                        {q.nome} <b>{q.quantidade}</b>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>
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
        </>
      ) : null}
    </>
  );
}

function TopList({ items }) {
  if (!items.length) return <p className="muted">Nada vendido nessa semana.</p>;
  return (
    <ol className="report-top">
      {items.map((item) => (
        <li key={item.nome}>
          <span>{item.nome}</span>
          <b>{item.quantidade} un</b>
          <small>{formatPrice(item.valor)}</small>
        </li>
      ))}
    </ol>
  );
}
