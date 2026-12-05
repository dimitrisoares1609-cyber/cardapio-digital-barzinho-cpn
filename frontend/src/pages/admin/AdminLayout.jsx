import '../../styles/admin.css';
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { KeyRound, LayoutGrid, ListOrdered, LogOut, Printer, QrCode, Tags, Volume2, VolumeX, BarChart3, BellRing, Check, ReceiptText, Wallet } from 'lucide-react';
import Brand from '../../components/Brand.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { api } from '../../lib/api.js';
import { getPrinterSettings, hasPrinterSettings, printOrder, savePrinterSettings, wasPrinted } from '../../lib/printer.js';
import { isBarComputer } from '../../lib/barComputer.js';
import PrinterSettingsModal from './PrinterSettingsModal.jsx';
import ChangePasswordModal from './ChangePasswordModal.jsx';
import { createAdminSocket } from '../../lib/socket.js';
import { playBillSound, playNewOrderSound, playWaiterSound } from '../../lib/sound.js';
import { load, save } from '../../lib/storage.js';
import { formatTime } from '../../lib/format.js';

const AdminContext = createContext(null);
export const useAdmin = () => useContext(AdminContext);

/**
 * Estrutura do painel. Mantém a conexão Socket.IO autenticada e avisa sobre
 * novos pedidos (som + aviso na tela + contador no título da aba) em qualquer página do painel.
 */
export default function AdminLayout() {
  const { token, admin, logout } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [soundOn, setSoundOn] = useState(() => load('barzinho:som', true));
  const [unseen, setUnseen] = useState(0);
  const [showAllCalls, setShowAllCalls] = useState(false);
  // No celular o menu passa da tela: esmaece a ponta enquanto tiver opções escondidas
  const navRef = useRef(null);
  const [navMore, setNavMore] = useState(false);
  useEffect(() => {
    const el = navRef.current;
    if (!el) return undefined;
    const check = () => setNavMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
    check();
    el.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);
    return () => {
      el.removeEventListener('scroll', check);
      window.removeEventListener('resize', check);
    };
  }, []);
  const [printer, setPrinter] = useState(() => {
    // Primeira vez no computador do bar (aberto pelo atalho do instalador): impressão automática já ligada
    if (isBarComputer() && !hasPrinterSettings()) {
      const cfg = { ...getPrinterSettings(), auto: true, enabledAt: new Date().toISOString() };
      savePrinterSettings(cfg);
      return cfg;
    }
    return getPrinterSettings();
  });
  const [offlineSince, setOfflineSince] = useState(null);
  const [printerOpen, setPrinterOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [calls, setCalls] = useState([]);
  const soundRef = useRef(soundOn);
  const printerRef = useRef(printer);
  printerRef.current = printer;
  const onOrdersPage = location.pathname === '/admin';
  const onOrdersRef = useRef(onOrdersPage);

  soundRef.current = soundOn;
  onOrdersRef.current = onOrdersPage;

  useEffect(() => {
    const s = createAdminSocket(token);
    setSocket(s);
    // Impressão automática: só imprime pedidos que este computador ainda não imprimiu
    const autoPrint = (order) => {
      const cfg = printerRef.current;
      if (!cfg.auto || wasPrinted(order.id)) return;
      if (cfg.enabledAt && new Date(order.createdAt) < new Date(cfg.enabledAt)) return;
      printOrder(order);
    };
    // Ao (re)conectar, imprime pedidos recebidos na última hora que ficaram para trás
    // (ex.: internet caiu ou o computador foi reiniciado)
    const catchUp = async () => {
      if (!printerRef.current.auto) return;
      try {
        const data = await api('/api/orders?period=today&status=recebido&limit=50', { auth: true });
        data.orders
          .filter((o) => o.status === 'recebido' && Date.now() - new Date(o.createdAt) < 60 * 60000)
          .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
          .forEach(autoPrint);
      } catch {
        /* tenta de novo na próxima reconexão */
      }
    };
    const loadCalls = () =>
      api('/api/tables/calls', { auth: true })
        .then((d) => setCalls(d.calls))
        .catch(() => {});
    s.on('connect', () => {
      setConnected(true);
      catchUp();
      loadCalls();
    });
    // Mesa chamou o garçom ou pediu a conta
    s.on('waiter:call', (call) => {
      if (soundRef.current) (call.reason === 'conta' ? playBillSound : playWaiterSound)();
      setCalls((list) => (list.some((c) => c.id === call.id) ? list : [...list, call]));
    });
    s.on('waiter:resolved', (call) => setCalls((list) => list.filter((c) => c.id !== call.id)));
    s.on('disconnect', () => setConnected(false));
    s.on('connect_error', () => setConnected(false));
    s.on('order:created', (order) => {
      if (soundRef.current) playNewOrderSound();
      toast.show(`Novo pedido #${order.number} · Mesa ${order.tableNumber}`, { type: 'info', duration: 6000 });
      autoPrint(order);
      if (!onOrdersRef.current || document.hidden) setUnseen((n) => n + 1);
    });
    return () => s.close();
  }, [token, toast]);

  // Enquanto tiver mesa esperando, repete o som a cada 30 s (no barulho do bar é fácil não ouvir)
  useEffect(() => {
    if (!calls.length) return undefined;
    const id = setInterval(() => {
      if (!soundRef.current) return;
      (calls.some((c) => c.reason === 'garcom') ? playWaiterSound : playBillSound)();
    }, 30000);
    return () => clearInterval(id);
  }, [calls]);

  // Zera o contador ao abrir a tela de pedidos com a aba visível
  useEffect(() => {
    const clearIfVisible = () => onOrdersRef.current && !document.hidden && setUnseen(0);
    clearIfVisible();
    document.addEventListener('visibilitychange', clearIfVisible);
    return () => document.removeEventListener('visibilitychange', clearIfVisible);
  }, [onOrdersPage]);

  useEffect(() => {
    document.title = unseen > 0 ? `(${unseen}) Novo pedido · Painel` : 'Painel · Barzinho CPN';
  }, [unseen]);

  useEffect(() => () => {
    document.title = 'Barzinho CPN · Cardápio';
  }, []);

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    save('barzinho:som', next);
    if (next) {
      // Ao ligar o som, toca os três avisos para a equipe reconhecer cada um
      toast.show('Som ligado: pedido novo, chamar garçom e pedir a conta', { duration: 5000 });
      playNewOrderSound();
      setTimeout(playWaiterSound, 2000);
      setTimeout(playBillSound, 4000);
    }
  };

  // Tela e computador não dormem enquanto o painel imprime os pedidos (no Chrome e no Edge)
  useEffect(() => {
    if (!printer.auto || !('wakeLock' in navigator)) return undefined;
    let lock = null;
    const acquire = () => {
      if (document.visibilityState !== 'visible') return;
      navigator.wakeLock
        .request('screen')
        .then((l) => {
          lock = l;
        })
        .catch(() => {});
    };
    acquire();
    document.addEventListener('visibilitychange', acquire);
    return () => {
      document.removeEventListener('visibilitychange', acquire);
      lock?.release().catch(() => {});
    };
  }, [printer.auto]);

  // Sem conexão por mais de 20 s: aviso grande (no computador da impressora também apita a cada minuto)
  useEffect(() => {
    if (connected) {
      setOfflineSince(null);
      return undefined;
    }
    const t = setTimeout(() => setOfflineSince(Date.now()), 20000);
    return () => clearTimeout(t);
  }, [connected]);
  useEffect(() => {
    if (!offlineSince || !printer.auto) return undefined;
    const id = setInterval(() => soundRef.current && playWaiterSound(), 60000);
    return () => clearInterval(id);
  }, [offlineSince, printer.auto]);

  const value = useMemo(() => ({ socket, connected, printer }), [socket, connected, printer]);

  return (
    <AdminContext.Provider value={value}>
      <div className="admin">
        <header className="admin-header">
          <div className="admin-header__brand">
            <Brand size="sm" subtitle="Painel" />
          </div>
          <nav className={`admin-nav ${navMore ? 'admin-nav--more' : ''}`} aria-label="Painel" ref={navRef}>
            <NavLink to="/admin" end className="admin-nav__link">
              <ListOrdered size={18} /> Pedidos
              {unseen > 0 && <span className="admin-nav__badge">{unseen}</span>}
            </NavLink>
            <NavLink to="/admin/contas" className="admin-nav__link">
              <ReceiptText size={18} /> Contas
            </NavLink>
            <NavLink to="/admin/cardapio" className="admin-nav__link">
              <LayoutGrid size={18} /> Cardápio
            </NavLink>
            <NavLink to="/admin/relatorio" className="admin-nav__link">
              <BarChart3 size={18} /> Relatório
            </NavLink>
            <NavLink to="/admin/mesas" className="admin-nav__link">
              <QrCode size={18} /> Mesas
            </NavLink>
            <NavLink to="/admin/categorias" className="admin-nav__link">
              <Tags size={18} /> Categorias
            </NavLink>
            <NavLink to="/gestao" className="admin-nav__link">
              <Wallet size={18} /> Gestão
            </NavLink>
          </nav>
          <div className="admin-header__right">
            <span className={`live ${connected ? 'live--on' : ''}`} title={connected ? 'Recebendo pedidos em tempo real' : 'Sem conexão em tempo real'}>
              {connected ? 'Ao vivo' : 'Offline'}
            </span>
            <button
              type="button"
              className={`icon-btn icon-btn--light ${printer.auto ? 'icon-btn--active' : ''}`}
              onClick={() => setPrinterOpen(true)}
              aria-label="Impressora"
              title={printer.auto ? 'Impressão automática ligada' : 'Impressão automática desligada'}
            >
              <Printer size={20} />
            </button>
            <button type="button" className="icon-btn icon-btn--light" onClick={toggleSound} aria-label={soundOn ? 'Desativar som' : 'Ativar som'} title={soundOn ? 'Som ligado' : 'Som desligado'}>
              {soundOn ? <Volume2 size={20} /> : <VolumeX size={20} />}
            </button>
            <button type="button" className="icon-btn icon-btn--light" onClick={() => setPasswordOpen(true)} aria-label="Minha conta (e-mail e senha)" title="Minha conta: e-mail e senha">
              <KeyRound size={20} />
            </button>
            <span className="admin-user" title={admin?.email}>
              {admin?.name}
            </span>
            <button type="button" className="icon-btn icon-btn--light" onClick={() => logout()} aria-label="Sair" title="Sair">
              <LogOut size={20} />
            </button>
          </div>
        </header>
        {calls.length > 0 && (
          <div className="waiter-alerts" role="status" aria-live="polite">
            {(showAllCalls ? calls : calls.slice(0, 2)).map((c) => (
              <div key={c.id} className={`waiter-alert waiter-alert--${c.reason}`}>
                <BellRing size={20} aria-hidden="true" />
                <span>
                  <b>Mesa {c.table}</b> {c.reason === 'conta' ? 'pediu a conta' : 'chamou o garçom'}
                  <small> às {formatTime(c.createdAt)}</small>
                </span>
                {c.reason === 'conta' && (
                  <NavLink to={`/admin/contas?mesa=${encodeURIComponent(c.table)}`} className="btn btn--sm waiter-alert__link">
                    <ReceiptText size={16} /> Ver conta
                  </NavLink>
                )}
                <button
                  type="button"
                  className="btn btn--sm"
                  onClick={() => {
                    setCalls((list) => list.filter((x) => x.id !== c.id));
                    api(`/api/tables/calls/${c.id}/resolve`, { method: 'PATCH', auth: true }).catch(() => {});
                  }}
                >
                  <Check size={16} /> Atendido
                </button>
              </div>
            ))}
            {calls.length > 2 && (
              <button type="button" className="waiter-alerts__more" onClick={() => setShowAllCalls((v) => !v)}>
                {showAllCalls ? 'Mostrar menos' : `+ ${calls.length - 2} ${calls.length - 2 === 1 ? 'chamado' : 'chamados'} · ver todos`}
              </button>
            )}
          </div>
        )}
        {offlineSince && (
          <div className="offline-banner" role="alert">
            <b>Sem conexão com o cardápio.</b> Pedidos novos não estão chegando
            {printer.auto ? ' nem sendo impressos' : ''}. Confira a internet do bar. Quando voltar, os pedidos da última hora são
            impressos sozinhos.
          </div>
        )}
        <main className="admin-main">
          <Outlet />
        </main>
        <ChangePasswordModal open={passwordOpen} onClose={() => setPasswordOpen(false)} />
        <PrinterSettingsModal open={printerOpen} onClose={() => setPrinterOpen(false)} settings={printer} onChange={setPrinter} />
      </div>
    </AdminContext.Provider>
  );
}
