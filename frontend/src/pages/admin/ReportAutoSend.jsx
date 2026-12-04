import { useEffect, useState } from 'react';
import { Plus, Save, Trash2 } from 'lucide-react';
import { useToast } from '../../context/ToastContext.jsx';
import { api } from '../../lib/api.js';

const withDDI = (v) => {
  const d = v.replace(/\D/g, '');
  return d.length <= 11 ? `55${d}` : d;
};

/** Configuração do envio automático do relatório pelo WhatsApp (CallMeBot, gratuito). */
export default function ReportAutoSend({ onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api('/api/reports/settings', { auth: true })
      .then((d) => setForm(d.settings))
      .catch((err) => toast.show(err.message, { type: 'error' }));
  }, [toast]);

  if (!form) return null;

  const setDest = (i, patch) =>
    setForm((f) => ({ ...f, destinatarios: f.destinatarios.map((d, j) => (j === i ? { ...d, ...patch } : d)) }));

  const saveSettings = async () => {
    setSaving(true);
    try {
      const body = { ...form, destinatarios: form.destinatarios.map((d) => ({ phone: withDDI(d.phone), apikey: d.apikey.trim() })) };
      const data = await api('/api/reports/settings', { method: 'PUT', auth: true, body });
      setForm(data.settings);
      toast.show('Envio automático salvo');
      onSaved?.();
    } catch (err) {
      const extra = err.details?.map((d) => d.message).join(' · ');
      toast.show(extra || err.message, { type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="report-card report-auto">
      <h3>Envio automático no WhatsApp</h3>
      <p className="muted">
        O relatório chega sozinho no WhatsApp, sem ninguém precisar abrir o painel. Cada número precisa liberar uma vez:
        salve o contato <b>+34 644 66 32 62</b> (CallMeBot), mande para ele a mensagem <b>I allow callmebot to send me messages</b> e
        copie aqui a <b>APIKEY</b> que ele responder. É gratuito.
      </p>
      <div className="report-auto__row">
        <label className="check">
          <input type="checkbox" checked={form.ativo} onChange={(e) => setForm({ ...form, ativo: e.target.checked })} /> Ligado
        </label>
        <label className="check">
          <input type="checkbox" checked={form.semanal !== false} onChange={(e) => setForm({ ...form, semanal: e.target.checked })} /> Toda segunda,
          mandar também o resumo da semana
        </label>
        <label className="field field--small">
          <span className="field__label">Horário</span>
          <input type="time" value={form.horario} onChange={(e) => setForm({ ...form, horario: e.target.value })} />
        </label>
      </div>
      {form.destinatarios.map((d, i) => (
        <div className="report-auto__row" key={i}>
          <label className="field">
            <span className="field__label">WhatsApp (com DDD)</span>
            <input value={d.phone} onChange={(e) => setDest(i, { phone: e.target.value })} placeholder="(35) 99999-9999" inputMode="tel" maxLength={20} />
          </label>
          <label className="field">
            <span className="field__label">APIKEY do CallMeBot</span>
            <input value={d.apikey} onChange={(e) => setDest(i, { apikey: e.target.value })} placeholder="ex.: 1234567" maxLength={40} autoComplete="off" />
          </label>
          <button
            type="button"
            className="icon-btn"
            aria-label="Remover número"
            onClick={() => setForm((f) => ({ ...f, destinatarios: f.destinatarios.filter((_, j) => j !== i) }))}
          >
            <Trash2 size={18} />
          </button>
        </div>
      ))}
      <div className="report-send__row">
        {form.destinatarios.length < 5 && (
          <button type="button" className="btn btn--ghost" onClick={() => setForm((f) => ({ ...f, destinatarios: [...f.destinatarios, { phone: '', apikey: '' }] }))}>
            <Plus size={18} /> Adicionar número
          </button>
        )}
        <button type="button" className="btn btn--primary" onClick={saveSettings} disabled={saving}>
          <Save size={18} /> {saving ? 'Salvando...' : 'Salvar'}
        </button>
      </div>
    </section>
  );
}
