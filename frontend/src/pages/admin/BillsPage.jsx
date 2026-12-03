import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, Printer, ReceiptText, RefreshCw } from 'lucide-react';
import Modal from '../../components/Modal.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { api } from '../../lib/api.js';
import { formatPrice, formatTime, statusLabel } from '../../lib/format.js';
import { printBill } from '../../lib/printer.js';
import { useTitle } from '../../lib/useTitle.js';
import { useAdmin } from './AdminLayout.jsx';

/** Contas das mesas: quanto cada mesa já consumiu, imprimir a conta e fechar quando pagar. */
export default function BillsPage() {
  useTitle('Contas das mesas');
  const { socket } = useAdmin();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [bills, setBills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [closing, setClosing] = useState(false);
  const openTable = params.get('mesa');

  const fetchBills = useCallback(async () => {
    try {
      const data = await api('/api/bills', { auth: true });
      setBills(data.bills);
    } catch (err) {
      toast.show(err.message, { type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const detailRef = useRef(null);
  detailRef.current = detail;

  const openBill = useCallback(
    async (table, { silent = false } = {}) => {
      try {
        const data = await api(`/api/bills/${encodeURIComponent(table)}`, { auth: true });
        setDetail(data.bill);
      } catch (err) {
        setDetail(null);
        setConfirming(false);
        if (!silent) toast.show(err.message, { type: 'error' });
      }
    },
    [toast],
  );

  useEffect(() => {
    fetchBills();
  }, [fetchBills]);

  // Atalho do aviso "pediu a conta": /admin/contas?mesa=5 já abre a conta da mesa
  useEffect(() => {
    if (openTable) openBill(openTable);
  }, [openTable, openBill]);

  // Pedido novo, mudança de status ou conta fechada em outro aparelho: atualiza na hora
  useEffect(() => {
    if (!socket) return undefined;
    const refresh = () => {
      fetchBills();
      // Conta aberta na tela: atualiza em silêncio (se foi fechada em outro aparelho, só some)
      if (detailRef.current) openBill(detailRef.current.table, { silent: true });
    };
    socket.on('order:created', refresh);
    socket.on('order:updated', refresh);
    socket.on('bill:closed', refresh);
    return () => {
      socket.off('order:created', refresh);
      socket.off('order:updated', refresh);
      socket.off('bill:closed', refresh);
    };
  }, [socket, fetchBills, openBill]);

  const closeDetail = () => {
    setDetail(null);
    setConfirming(false);
    if (openTable) setParams({}, { replace: true });
  };

  const closeBill = async () => {
    setClosing(true);
    try {
      const data = await api(`/api/bills/${encodeURIComponent(detail.table)}/close`, { method: 'POST', auth: true });
      closeDetail();
      detailRef.current = null;
      toast.show(`Conta da mesa ${detail.table} fechada: ${formatPrice(data.total)}`);
      fetchBills();
    } catch (err) {
      toast.show(err.message, { type: 'error' });
    } finally {
      setClosing(false);
    }
  };

  const pendingInDetail = detail?.orders.filter((o) => o.status !== 'entregue').length || 0;
  const totalOpen = bills.reduce((s, b) => s + b.total, 0);

  return (
    <div className="admin-page bills-page">
      <div className="admin-page__head">
        <div>
          <h1>Contas das mesas</h1>
          <p className="muted">Tudo o que cada mesa pediu pelo cardápio e ainda não pagou. Feche a conta quando o cliente pagar.</p>
        </div>
        <div className="admin-page__tools">
          <button type="button" className="btn btn--ghost" onClick={fetchBills}>
            <RefreshCw size={18} /> Atualizar
          </button>
        </div>
      </div>

      {loading ? (
        <p className="muted">Carregando...</p>
      ) : !bills.length ? (
        <div className="empty-state">
          <ReceiptText size={40} aria-hidden="true" />
          <h3>Nenhuma conta aberta</h3>
          <p className="muted">Quando uma mesa fizer pedido pelo cardápio, a conta dela aparece aqui.</p>
        </div>
      ) : (
        <>
          <p className="bills-summary">
            {bills.length} mesa{bills.length > 1 ? 's' : ''} com conta aberta, somando <b>{formatPrice(totalOpen)}</b>
          </p>
          <ul className="bills-grid">
            {bills.map((b) => (
              <li key={b.table}>
                <button type="button" className="bill-tile" onClick={() => openBill(b.table)}>
                  <span className="bill-tile__mesa">Mesa {b.table}</span>
                  <span className="bill-tile__total">{formatPrice(b.total)}</span>
                  <span className="bill-tile__meta">
                    {b.orders} pedido{b.orders > 1 ? 's' : ''}, desde {formatTime(b.openedAt)}
                  </span>
                  {b.pending > 0 && <span className="bill-tile__pending">{b.pending} ainda não entregue{b.pending > 1 ? 's' : ''}</span>}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      <Modal open={!!detail} onClose={closeDetail} title={detail ? `Conta da mesa ${detail.table}` : ''} size="md">
        {detail && !confirming && (
          <div className="bill-detail">
            <p className="muted">
              Aberta às {formatTime(detail.openedAt)} · {detail.customers.join(', ')}
            </p>
            <ul className="bill-lines">
              {detail.items.map((i) => (
                <li key={`${i.name}|${i.options.join('|')}|${i.unitPrice}`}>
                  <span className="bill-lines__qty">{i.quantity}x</span>
                  <span className="bill-lines__name">
                    {i.name}
                    {i.options.length > 0 && <small>{i.options.join(', ')}</small>}
                  </span>
                  <span className="bill-lines__value">{formatPrice(i.subtotal)}</span>
                </li>
              ))}
            </ul>
            <div className="bill-total">
              <span>Total</span>
              <b>{formatPrice(detail.total)}</b>
            </div>
            <details className="bill-orders">
              <summary>{detail.orders.length} pedido(s) desta conta</summary>
              <ul>
                {detail.orders.map((o) => (
                  <li key={o.id}>
                    #{o.number} · {formatTime(o.createdAt)} · {o.customerName} · {statusLabel(o.status)} · {formatPrice(o.total)}
                  </li>
                ))}
              </ul>
            </details>
            <div className="bill-actions">
              <button type="button" className="btn btn--ghost" onClick={() => printBill(detail)}>
                <Printer size={18} /> Imprimir conta
              </button>
              <button type="button" className="btn btn--primary" onClick={() => setConfirming(true)}>
                <CheckCircle2 size={18} /> Fechar conta
              </button>
            </div>
          </div>
        )}
        {detail && confirming && (
          <div className="bill-detail">
            <p className="bill-confirm">
              A mesa {detail.table} pagou <b>{formatPrice(detail.total)}</b>?
            </p>
            {pendingInDetail > 0 && (
              <p className="bill-warning">
                Atenção: {pendingInDetail} pedido{pendingInDetail > 1 ? 's' : ''} desta mesa ainda não {pendingInDetail > 1 ? 'foram marcados' : 'foi marcado'} como entregue.
              </p>
            )}
            <p className="muted">Os pedidos saem das contas abertas. Eles continuam no histórico e no relatório.</p>
            <div className="bill-actions">
              <button type="button" className="btn btn--ghost" onClick={() => setConfirming(false)} disabled={closing}>
                Voltar
              </button>
              <button type="button" className="btn btn--primary" onClick={closeBill} disabled={closing}>
                {closing ? 'Fechando...' : 'Sim, fechar conta'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
