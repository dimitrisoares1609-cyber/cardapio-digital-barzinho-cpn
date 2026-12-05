import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import Brand from '../../components/Brand.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { api } from '../../lib/api.js';
import { useTitle } from '../../lib/useTitle.js';
import { useGestao } from './GestaoContext.jsx';

/**
 * Entrada da gestão. Se o login do dono ainda não existe, mostra o primeiro acesso,
 * que só funciona com o painel logado no mesmo navegador (ex.: o computador do bar).
 */
export default function GestaoLogin() {
  useTitle('Gestão do bar · Entrar');
  const { signIn } = useGestao();
  const { token: panelToken } = useAuth();
  const [configured, setConfigured] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api('/api/auth/gestao')
      .then((d) => setConfigured(d.configurada))
      .catch(() => setConfigured(true));
  }, []);

  const setup = configured === false;

  const submit = async (e) => {
    e.preventDefault();
    const found = {};
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) found.email = 'Informe um e-mail válido';
    if (!password) found.password = 'Informe a senha';
    else if (setup && password.length < 8) found.password = 'Use pelo menos 8 caracteres';
    if (setup && confirm !== password) found.confirm = 'As senhas não conferem';
    setErrors(found);
    setError(null);
    if (Object.keys(found).length) return;

    setLoading(true);
    try {
      const data = setup
        ? await api('/api/auth/gestao', { method: 'POST', token: panelToken, auth: true, body: { email: email.trim(), password } })
        : await api('/api/auth/login', { method: 'POST', body: { email: email.trim(), password, remember: true, area: 'gestao' } });
      signIn(data.token, data.admin);
    } catch (err) {
      if (err.details?.length) setErrors(Object.fromEntries(err.details.map((d) => [d.field, d.message])));
      if (err.code === 'ALREADY_CONFIGURED') setConfigured(true);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login">
      <form className="login__card" onSubmit={submit} noValidate>
        <Brand subtitle="Gestão" />
        <h1 className="login__title">{setup ? 'Criar o login da gestão' : 'Entrar na gestão'}</h1>
        <p className="muted small login__lead">
          {setup
            ? 'Primeiro acesso: escolha o e-mail e a senha do dono. Esse login é separado do painel de pedidos.'
            : 'Área do dono: o caixa do bar. Use o login da gestão (não é o mesmo do painel).'}
        </p>

        {configured === null ? (
          <p className="muted">Carregando...</p>
        ) : setup && !panelToken ? (
          <div className="form-info" role="note">
            Para criar o login da gestão, abra esta página no computador do bar, onde o painel já está aberto, ou{' '}
            <Link to="/admin/login" state={{ from: '/gestao' }}>
              entre no painel
            </Link>{' '}
            primeiro.
          </div>
        ) : (
          <>
            <label className={`field ${errors.email ? 'field--error' : ''}`}>
              <span className="field__label">E-mail</span>
              <span className="input-icon">
                <Mail size={18} aria-hidden="true" />
                <input type="email" inputMode="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
              </span>
              {errors.email && <span className="field__error">{errors.email}</span>}
            </label>
            <label className={`field ${errors.password ? 'field--error' : ''}`}>
              <span className="field__label">{setup ? 'Senha (mínimo 8 caracteres)' : 'Senha'}</span>
              <span className="input-icon">
                <Lock size={18} aria-hidden="true" />
                <input
                  type={show ? 'text' : 'password'}
                  autoComplete={setup ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button type="button" className="input-icon__action" onClick={() => setShow((s) => !s)} aria-label={show ? 'Esconder senha' : 'Mostrar senha'}>
                  {show ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </span>
              {errors.password && <span className="field__error">{errors.password}</span>}
            </label>
            {setup && (
              <label className={`field ${errors.confirm ? 'field--error' : ''}`}>
                <span className="field__label">Repita a senha</span>
                <span className="input-icon">
                  <Lock size={18} aria-hidden="true" />
                  <input type={show ? 'text' : 'password'} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
                </span>
                {errors.confirm && <span className="field__error">{errors.confirm}</span>}
              </label>
            )}
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <button type="submit" className="btn btn--primary btn--block btn--lg" disabled={loading}>
              {loading ? 'Aguarde...' : setup ? 'Criar login e entrar' : 'Entrar'}
            </button>
          </>
        )}
        <Link to="/admin" className="login__back small">
          Ir para o painel de pedidos
        </Link>
      </form>
    </main>
  );
}
