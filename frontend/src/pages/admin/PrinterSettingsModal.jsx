import Modal from '../../components/Modal.jsx';
import Switch from '../../components/Switch.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { PAPER_WIDTHS, printTest, savePrinterSettings } from '../../lib/printer.js';

/** Configuração da impressora de pedidos (vale só para este computador). */
export default function PrinterSettingsModal({ open, onClose, settings, onChange }) {
  const toast = useToast();

  const update = (patch) => {
    const next = { ...settings, ...patch };
    if (patch.auto === true) next.enabledAt = new Date().toISOString();
    savePrinterSettings(next);
    onChange(next);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Impressora de pedidos"
      footer={
        <>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => {
              printTest();
              toast.show('Cupom de teste enviado para a impressora');
            }}
          >
            Imprimir teste
          </button>
          <button type="button" className="btn btn--primary" onClick={onClose}>
            Pronto
          </button>
        </>
      }
    >
      <div className="printer-settings">
        <Switch checked={settings.auto} onChange={(auto) => update({ auto })} label="Imprimir cada pedido novo automaticamente" />
        <p className="muted small">
          Ligue só no computador que está conectado à impressora. Pedidos da última hora que não saíram (internet caiu, computador
          reiniciou) são impressos quando a conexão volta.
        </p>

        <div className="printer-settings__row">
          <label className="field">
            <span className="field__label">Largura do papel</span>
            <select className="input" value={settings.width} onChange={(e) => update({ width: Number(e.target.value) })}>
              {PAPER_WIDTHS.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="field__label">Vias por pedido</span>
            <select className="input" value={settings.copies} onChange={(e) => update({ copies: Number(e.target.value) })}>
              {[1, 2, 3].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        </div>

        <details className="printer-settings__help" open={!settings.auto}>
          <summary>Como deixar o computador do bar pronto</summary>
          <ol>
            <li>
              Instale a impressora térmica no Windows e deixe ela como <b>impressora padrão</b>, com o papel de 80 mm (ou 58 mm).
            </li>
            <li>
              <a href="/downloads/kit-computador-do-bar.zip" download>
                Baixe o kit do computador do bar
              </a>
              , descompacte e rode o <b>Instalar painel do bar</b>. Ele cria o atalho <i>Painel Bar CPN</i>, que imprime direto, sem
              abrir janela, e abre sozinho quando o computador liga. O guia em PDF está dentro do kit.
            </li>
            <li>
              Abra o painel por esse atalho, entre com <b>Manter conectado neste computador</b> marcado e toque em{' '}
              <b>Imprimir teste</b>.
            </li>
          </ol>
        </details>
      </div>
    </Modal>
  );
}
