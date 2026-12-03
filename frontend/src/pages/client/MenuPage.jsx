import { useTitle } from '../../lib/useTitle.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, RefreshCw, Search, SearchX, X } from 'lucide-react';
import ItemImage from '../../components/ItemImage.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import Spinner from '../../components/Spinner.jsx';
import { useMenu } from '../../context/MenuContext.jsx';
import { formatPrice } from '../../lib/format.js';
import { hasPriceVariation, startingPrice } from '../../lib/pricing.js';
import ItemSheet from './ItemSheet.jsx';

const normalize = (text = '') =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

// Categorias de comida aparecem em grade com foto grande; bebidas ficam em lista compacta
const PHOTO_GRID = new Set(['porcoes', 'pratos-individuais', 'lanches']);

function Price({ item }) {
  const variable = hasPriceVariation(item);
  return (
    <span className="preco">
      {variable && <small>a partir de</small>}
      <span className="plaquinha">{formatPrice(startingPrice(item))}</span>
    </span>
  );
}

function ItemCard({ item, onOpen, grid }) {
  if (grid) {
    return (
      <li>
        <button type="button" className="menu-card" onClick={() => onOpen(item.id)}>
          <ItemImage src={item.imageUrl} alt="" className="menu-card__photo" />
          <span className="menu-card__body">
            <span className="menu-card__name">{item.name}</span>
            {item.shortDescription && <span className="menu-card__desc">{item.shortDescription}</span>}
          </span>
          <span className="menu-card__foot">
            <Price item={item} />
            <span className="menu-item__add" aria-hidden="true">
              <Plus size={20} />
            </span>
          </span>
        </button>
      </li>
    );
  }
  return (
    <li>
      <button type="button" className="menu-item" onClick={() => onOpen(item.id)}>
        <ItemImage src={item.imageUrl} alt="" className="menu-item__image" />
        <span className="menu-item__info">
          <span className="menu-item__name">{item.name}</span>
          {item.shortDescription && <span className="menu-item__desc">{item.shortDescription}</span>}
          <Price item={item} />
        </span>
        <span className="menu-item__add" aria-hidden="true">
          <Plus size={20} />
        </span>
      </button>
    </li>
  );
}

function ItemList({ category, onOpen }) {
  const grid = PHOTO_GRID.has(category.slug);
  return (
    <ul className={`menu-list ${grid ? 'menu-list--grid' : ''}`}>
      {category.items.map((item) => (
        <ItemCard key={item.id} item={item} onOpen={onOpen} grid={grid} />
      ))}
    </ul>
  );
}

function SectionTitle({ children }) {
  return (
    <h2 className="section-title">
      <span>{children}</span>
    </h2>
  );
}

export default function MenuPage() {
  useTitle(null);
  const { categories, loading, error, reload } = useMenu();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const tabsRef = useRef(null);
  const [tabsEdge, setTabsEdge] = useState({ left: false, right: false });

  // Sombra nas pontas da barra de categorias quando tem mais abas escondidas pro lado
  const updateTabsEdge = () => {
    const el = tabsRef.current;
    if (!el) return;
    const left = el.scrollLeft > 4;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    setTabsEdge((prev) => (prev.left === left && prev.right === right ? prev : { left, right }));
  };
  useEffect(() => {
    updateTabsEdge();
    window.addEventListener('resize', updateTabsEdge);
    return () => window.removeEventListener('resize', updateTabsEdge);
  });

  const activeSlug = params.get('categoria') || categories[0]?.slug;
  const openItemId = Number(params.get('item')) || null;
  const active = categories.find((c) => c.slug === activeSlug) ?? categories[0];

  // Mantém a aba ativa visível na barra de categorias
  useEffect(() => {
    tabsRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }, [activeSlug]);

  const results = useMemo(() => {
    const term = normalize(search.trim());
    if (!term) return null;
    return categories
      .map((c) => ({ ...c, items: c.items.filter((i) => normalize(`${i.name} ${i.shortDescription ?? ''}`).includes(term)) }))
      .filter((c) => c.items.length > 0);
  }, [categories, search]);

  // Troca de categoria sem recarregar a página (SPA): só muda o parâmetro da URL
  const selectCategory = (slug) => {
    const next = new URLSearchParams(params);
    next.set('categoria', slug);
    next.delete('item');
    setParams(next, { replace: true });
    setSearch('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openItem = (id) => {
    const next = new URLSearchParams(params);
    next.set('item', String(id));
    setParams(next); // entra no histórico: o botão "voltar" do celular fecha os detalhes
  };

  const closeItem = () => {
    const next = new URLSearchParams(params);
    next.delete('item');
    setParams(next, { replace: true });
  };

  if (loading && categories.length === 0) return <Spinner label="Carregando o cardápio..." />;

  if (error && categories.length === 0) {
    return (
      <EmptyState
        icon={RefreshCw}
        title="Não foi possível carregar o cardápio"
        action={
          <button type="button" className="btn btn--primary" onClick={() => reload()}>
            Tentar novamente
          </button>
        }
      >
        {error.message}
      </EmptyState>
    );
  }

  const onTabKey = (e, index) => {
    const keys = { ArrowRight: 1, ArrowLeft: -1, Home: -Infinity, End: Infinity };
    if (!(e.key in keys)) return;
    e.preventDefault();
    const step = keys[e.key];
    const next = Number.isFinite(step) ? (index + step + categories.length) % categories.length : step < 0 ? 0 : categories.length - 1;
    selectCategory(categories[next].slug);
    tabsRef.current?.querySelectorAll('[role="tab"]')[next]?.focus();
  };

  return (
    <div className="menu">
      <h1 className="sr-only">Cardápio do Barzinho CPN</h1>
      <div className="menu-toolbar">
        <label className="search">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            placeholder="Buscar no cardápio"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Buscar no cardápio"
          />
          {search && (
            <button type="button" className="search__clear" onClick={() => setSearch('')} aria-label="Limpar busca">
              <X size={16} />
            </button>
          )}
        </label>

        <div
          className={`tabs ${tabsEdge.left ? 'tabs--more-left' : ''} ${tabsEdge.right ? 'tabs--more-right' : ''}`}
          role="tablist"
          aria-label="Categorias"
          ref={tabsRef}
          onScroll={updateTabsEdge}
        >
          {categories.map((c, index) => (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={!results && c.slug === active?.slug}
              tabIndex={c.slug === active?.slug ? 0 : -1}
              className="tab"
              onClick={() => selectCategory(c.slug)}
              onKeyDown={(e) => onTabKey(e, index)}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>

      {results ? (
        results.length === 0 ? (
          <EmptyState icon={SearchX} title="Nada encontrado">
            Nenhum item com “{search}”.
          </EmptyState>
        ) : (
          results.map((c) => (
            <section key={c.id} className="menu-section">
              <SectionTitle>{c.name}</SectionTitle>
              <ItemList category={c} onOpen={openItem} />
            </section>
          ))
        )
      ) : (
        active && (
          <section className="menu-section" role="tabpanel" aria-label={active.name} key={active.id}>
            <SectionTitle>{active.name}</SectionTitle>
            <ItemList category={active} onOpen={openItem} />
          </section>
        )
      )}

      <ItemSheet itemId={openItemId} onClose={closeItem} />
    </div>
  );
}
