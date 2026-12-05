import '../../styles/admin.css';
import '../../styles/gestao.css';
import { Link, Outlet } from 'react-router-dom';
import { ListOrdered, LogOut } from 'lucide-react';
import Brand from '../../components/Brand.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

/**
 * Gestão do bar: área separada do painel de pedidos, para o dono controlar o caixa
 * (o que antes ficava no caderno). Usa o mesmo login do painel.
 */
export default function GestaoLayout() {
  const { admin, logout } = useAuth();
  return (
    <div className="admin gestao">
      <header className="admin-header">
        <div className="admin-header__brand">
          <Brand size="sm" subtitle="Gestão" />
        </div>
        <div className="admin-header__right">
          {admin?.name && <span className="admin-user">{admin.name}</span>}
          <Link to="/admin" className="icon-btn icon-btn--light" aria-label="Ir para o painel de pedidos" title="Painel de pedidos">
            <ListOrdered size={18} />
          </Link>
          <button type="button" className="icon-btn icon-btn--light" onClick={() => logout()} aria-label="Sair" title="Sair">
            <LogOut size={18} />
          </button>
        </div>
      </header>
      <main className="admin-main">
        <Outlet />
      </main>
    </div>
  );
}
