import { load, save } from './storage.js';

/**
 * "Computador do bar": o que fica ligado na impressora de pedidos.
 * O atalho criado pelo instalador abre o painel com ?computador=bar; a partir daí este
 * navegador lembra que é o computador do bar (login fica salvo, impressão automática ligada).
 */
const KEY = 'barzinho:computador-bar';

export function detectBarComputer() {
  const params = new URLSearchParams(window.location.search);
  if (params.get('computador') !== 'bar') return;
  save(KEY, true);
  params.delete('computador');
  const rest = params.toString();
  window.history.replaceState(window.history.state, '', window.location.pathname + (rest ? `?${rest}` : '') + window.location.hash);
}

export const isBarComputer = () => load(KEY, false) === true;
