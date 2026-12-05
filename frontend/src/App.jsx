import { lazy, Suspense } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { MapPinOff } from 'lucide-react';
import EmptyState from './components/EmptyState.jsx';
import { useTitle } from './lib/useTitle.js';
import { MenuProvider } from './context/MenuContext.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import ClientLayout from './pages/client/ClientLayout.jsx';
import MenuPage from './pages/client/MenuPage.jsx';
import CartPage from './pages/client/CartPage.jsx';
import OrderTrackingPage from './pages/client/OrderTrackingPage.jsx';
import MyOrdersPage from './pages/client/MyOrdersPage.jsx';
// O painel só é baixado por quem entra em /admin: o cliente no celular carrega um site bem menor
const LoginPage = lazy(() => import('./pages/admin/LoginPage.jsx'));
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout.jsx'));
const OrdersPage = lazy(() => import('./pages/admin/OrdersPage.jsx'));
const MenuAdminPage = lazy(() => import('./pages/admin/MenuAdminPage.jsx'));
const CategoriesPage = lazy(() => import('./pages/admin/CategoriesPage.jsx'));
const TablesPage = lazy(() => import('./pages/admin/TablesPage.jsx'));
const ReportPage = lazy(() => import('./pages/admin/ReportPage.jsx'));
const BillsPage = lazy(() => import('./pages/admin/BillsPage.jsx'));
// Gestão do bar: sistema separado do painel de pedidos (mesmo login)
const GestaoLayout = lazy(() => import('./pages/gestao/GestaoLayout.jsx'));
const GestaoPage = lazy(() => import('./pages/gestao/GestaoPage.jsx'));

const AdminLoading = () => <p className="admin-loading">Carregando o painel...</p>;
const admin = (el) => <Suspense fallback={<AdminLoading />}>{el}</Suspense>;

function NotFound() {
  useTitle('Página não encontrada');
  return (
    <div className="page">
      <h1 className="sr-only">Página não encontrada</h1>
      <EmptyState
        icon={MapPinOff}
        title="Página não encontrada"
        action={
          <Link to="/" className="btn btn--primary">
            Ir para o cardápio
          </Link>
        }
      >
        O endereço pode estar errado ou a página foi removida.
      </EmptyState>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      {/* Módulo cliente */}
      <Route
        element={
          <MenuProvider>
            <ClientLayout />
          </MenuProvider>
        }
      >
        <Route index element={<MenuPage />} />
        <Route path="carrinho" element={<CartPage />} />
        <Route path="pedido/:code" element={<OrderTrackingPage />} />
        <Route path="meus-pedidos" element={<MyOrdersPage />} />
        <Route path="*" element={<NotFound />} />
      </Route>

      {/* Módulo administração */}
      <Route path="admin/login" element={admin(<LoginPage />)} />
      <Route
        path="admin"
        element={
          <ProtectedRoute>
            {admin(<AdminLayout />)}
          </ProtectedRoute>
        }
      >
        <Route index element={admin(<OrdersPage />)} />
        <Route path="cardapio" element={admin(<MenuAdminPage />)} />
        <Route path="categorias" element={admin(<CategoriesPage />)} />
        <Route path="mesas" element={admin(<TablesPage />)} />
        <Route path="contas" element={admin(<BillsPage />)} />
        <Route path="relatorio" element={admin(<ReportPage />)} />
      </Route>

      {/* Gestão do bar (caixa: entradas e saídas) */}
      <Route
        path="gestao"
        element={
          <ProtectedRoute>
            {admin(<GestaoLayout />)}
          </ProtectedRoute>
        }
      >
        <Route index element={admin(<GestaoPage />)} />
      </Route>

    </Routes>
  );
}
