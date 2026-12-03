import { useState } from 'react';
import { BellRing, HandPlatter, ReceiptText } from 'lucide-react';
import Modal from '../../components/Modal.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { api } from '../../lib/api.js';

const WAIT_MS = 60 * 1000;

/** Botão "Chamar garçom": só aparece depois de ler o QR da mesa. */
export default function WaiterButton({ table, token }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [lastCall, setLastCall] = useState(0);

  const call = async (reason) => {
    setSending(true);
    try {
      await api('/api/tables/call', { method: 'POST', body: { table, token, reason } });
      setLastCall(Date.now());
      setOpen(false);
      toast.show(reason === 'conta' ? 'Pedido de conta enviado. Já levamos na mesa.' : 'Garçom chamado. Já vamos até a mesa.', { duration: 4500 });
    } catch (err) {
      toast.show(err.message, { type: 'error' });
    } finally {
      setSending(false);
    }
  };

  const recent = Date.now() - lastCall < WAIT_MS;

  return (
    <>
      <button type="button" className="waiter-btn" onClick={() => setOpen(true)} aria-label="Chamar garçom">
        <BellRing size={18} aria-hidden="true" /> Chamar garçom
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={`Mesa ${table}`} variant="sheet" size="sm">
        <div className="waiter-options">
          {recent && <p className="muted">Já avisamos a equipe. Se demorar, pode chamar de novo.</p>}
          <button type="button" className="waiter-option" onClick={() => call('garcom')} disabled={sending}>
            <HandPlatter size={26} aria-hidden="true" />
            <span>
              <b>Chamar garçom</b>
              <small>Alguém vem até a mesa</small>
            </span>
          </button>
          <button type="button" className="waiter-option" onClick={() => call('conta')} disabled={sending}>
            <ReceiptText size={26} aria-hidden="true" />
            <span>
              <b>Pedir a conta</b>
              <small>A gente leva a conta na mesa</small>
            </span>
          </button>
        </div>
      </Modal>
    </>
  );
}
