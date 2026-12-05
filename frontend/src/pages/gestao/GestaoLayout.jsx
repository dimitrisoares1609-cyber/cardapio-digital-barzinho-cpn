import '../../styles/admin.css';
import '../../styles/gestao.css';
import { useState } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { KeyRound, ListOrdered, LogOut } from 'lucide-react';
import ChangePasswordModal from '../admin/ChangePasswordModal.jsx';
import Brand from '../../components/Brand.jsx';
import { GestaoProvider, useGestao } from './GestaoContext.jsx';
import GestaoLogin from './GestaoLogin.jsx';

/**
 * Gestão do bar: área separada do painel de pedidos, com login próprio (o do dono),
 * para controlar o caixa (o que antes ficava no caderno).
 */
function Shell() {
  const { token, admin, signIn, signOut } = useGestao();
  const [accountOpen, setAccountOpen] = useState(false);
  if (!token) return <GestaoLogin />;
  return (
    <div className="admin gestao">
      <header className="admin-header">
        <div className="admin-header__brand">
          <Brand size="sm" subtitle="Gestão" />
        </div>
        <div className="admin-header__right">
          {admin?.email && <span className="admin-user">{admin.email}</span>}
          <Link to="/admin" className="icon-btn icon-btn--light" aria-label="Ir para o painel de pedidos" title="Painel de pedidos">
            <ListOrdered size={18} />
          </Link>
          <button type="button" className="icon-btn icon-btn--light" onClick={() => setAccountOpen(true)} aria-label="Minha conta (e-mail e senha da gestão)" title="Minha conta: e-mail e senha">
            <KeyRound size={18} />
          </button>
          <button type="button" className="icon-btn icon-btn--light" onClick={signOut} aria-label="Sair da gestão" title="Sair da gestão">
            <LogOut size={18} />
          </button>
        </div>
      </header>
      <main className="admin-main">
        <Outlet />
      </main>
      <ChangePasswordModal open={accountOpen} onClose={() => setAccountOpen(false)} session={{ admin, token, updateSession: signIn }} />
    </div>
  );
}

export default function GestaoLayout() {
  return (
    <GestaoProvider>
      <Shell />
    </GestaoProvider>
  );
}
