import { useEffect, useState } from 'react';
import Modal from '../../components/Modal.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { ApiError, api } from '../../lib/api.js';

const blank = { email: '', currentPassword: '', newPassword: '', confirm: '' };

/**
 * Minha conta: troca o e-mail de login e/ou a senha do painel (sempre pedindo a senha atual).
 * Trocar a senha faz os outros aparelhos conectados saírem da conta.
 */
export default function ChangePasswordModal({ open, onClose, session }) {
  // session: outro login (a gestão passa o dela); sem ela, usa o login do painel
  const panel = useAuth();
  const { admin, updateSession, token } = session || { ...panel, token: undefined };
  const toast = useToast();
  const [form, setForm] = useState(blank);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) setForm({ ...blank, email: admin?.email || '' });
  }, [open, admin?.email]);

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setErrors((er) => ({ ...er, [key]: undefined }));
  };

  const close = () => {
    setForm(blank);
    setErrors({});
    onClose();
  };

  const submit = async (e) => {
    e.preventDefault();
    const email = form.email.trim().toLowerCase();
    const changingEmail = email !== (admin?.email || '');
    const changingPassword = form.newPassword.length > 0;
    const next = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) next.email = 'Informe um e-mail válido';
    if (!form.currentPassword) next.currentPassword = 'Informe a senha atual';
    if (changingPassword && form.newPassword.length < 10) next.newPassword = 'Use pelo menos 10 caracteres';
    if (changingPassword && form.confirm !== form.newPassword) next.confirm = 'As senhas não conferem';
    if (!changingEmail && !changingPassword && !next.email) next.email = 'Mude o e-mail ou preencha a nova senha';
    if (Object.keys(next).length) return setErrors(next);

    setSaving(true);
    try {
      const data = await api('/api/auth/account', {
        method: 'POST',
        auth: true,
        token,
        body: { currentPassword: form.currentPassword, email, newPassword: changingPassword ? form.newPassword : undefined },
      });
      updateSession(data.token, data.admin);
      const parts = [changingEmail && 'E-mail de login alterado', data.passwordChanged && 'senha alterada'].filter(Boolean).join(' e ');
      toast.show(
        `${parts.charAt(0).toUpperCase()}${parts.slice(1)}.${data.passwordChanged ? ' Os outros aparelhos vão precisar entrar de novo.' : ''}`,
        { type: 'success' },
      );
      close();
    } catch (err) {
      if (err instanceof ApiError && err.details?.length) setErrors(err.fieldErrors());
      else toast.show(err.message, { type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const field = (key, label, { type = 'password', autoComplete, hint } = {}) => (
    <div className={`field ${errors[key] ? 'field--error' : ''}`}>
      <label className="field__label" htmlFor={`acc-${key}`}>
        {label}
      </label>
      <input
        id={`acc-${key}`}
        type={type}
        value={form[key]}
        onChange={set(key)}
        autoComplete={autoComplete}
        aria-invalid={!!errors[key]}
        inputMode={type === 'email' ? 'email' : undefined}
      />
      {errors[key] ? <span className="field__error">{errors[key]}</span> : hint && <span className="field__hint">{hint}</span>}
    </div>
  );

  return (
    <Modal
      open={open}
      onClose={close}
      title="Minha conta"
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={close}>
            Cancelar
          </button>
          <button type="submit" form="my-account" className="btn btn--primary" disabled={saving}>
            {saving ? 'Salvando...' : 'Salvar'}
          </button>
        </>
      }
    >
      <form id="my-account" className="printer-settings" onSubmit={submit} noValidate>
        {field('email', 'E-mail de login', { type: 'email', autoComplete: 'username' })}
        {field('newPassword', 'Nova senha (deixe em branco para manter a atual)', { autoComplete: 'new-password', hint: 'Mínimo de 10 caracteres' })}
        {form.newPassword && field('confirm', 'Repita a nova senha', { autoComplete: 'new-password' })}
        {field('currentPassword', 'Senha atual (para confirmar)', { autoComplete: 'current-password' })}
        <p className="muted small">Se trocar a senha, quem estiver conectado em outro computador ou celular vai precisar entrar de novo.</p>
      </form>
    </Modal>
  );
}
