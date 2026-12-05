-- Estrutura do banco do Cardápio Digital
-- Pode ser executado várias vezes (IF NOT EXISTS)

CREATE TABLE IF NOT EXISTS admins (
  id            SERIAL PRIMARY KEY,
  name          VARCHAR(80)  NOT NULL,
  email         VARCHAR(120) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS categories (
  id         SERIAL PRIMARY KEY,
  name       VARCHAR(60) NOT NULL,
  slug       VARCHAR(70) NOT NULL UNIQUE,
  sort_order INTEGER     NOT NULL DEFAULT 0,
  active     BOOLEAN     NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS menu_items (
  id                SERIAL PRIMARY KEY,
  category_id       INTEGER       NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  name              VARCHAR(120)  NOT NULL,
  short_description VARCHAR(160),
  description       TEXT,
  ingredients       TEXT,
  price             NUMERIC(10,2) NOT NULL CHECK (price >= 0),
  image_url         TEXT,
  -- grupos de opções (tamanho, sabor, adicionais...) no formato descrito na documentação da API
  options           JSONB         NOT NULL DEFAULT '[]'::jsonb,
  available         BOOLEAN       NOT NULL DEFAULT true,
  sort_order        INTEGER       NOT NULL DEFAULT 0,
  created_at        TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_menu_items_category ON menu_items(category_id);

CREATE TABLE IF NOT EXISTS orders (
  id            SERIAL PRIMARY KEY,
  tracking_code UUID          NOT NULL UNIQUE,
  customer_name VARCHAR(80)   NOT NULL,
  table_number  VARCHAR(10)   NOT NULL,
  notes         VARCHAR(300),
  status        VARCHAR(20)   NOT NULL DEFAULT 'recebido'
                CHECK (status IN ('recebido', 'em_preparo', 'pronto', 'entregue')),
  total         NUMERIC(10,2) NOT NULL CHECK (total >= 0),
  created_at    TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);

CREATE TABLE IF NOT EXISTS order_items (
  id           SERIAL PRIMARY KEY,
  order_id     INTEGER       NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  -- SET NULL: se o item sair do cardápio, o pedido antigo continua com o nome e o preço gravados
  menu_item_id INTEGER       REFERENCES menu_items(id) ON DELETE SET NULL,
  item_name    VARCHAR(120)  NOT NULL,
  unit_price   NUMERIC(10,2) NOT NULL,
  quantity     INTEGER       NOT NULL CHECK (quantity > 0),
  options      JSONB         NOT NULL DEFAULT '[]'::jsonb,
  notes        VARCHAR(200),
  subtotal     NUMERIC(10,2) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);

-- Histórico de mudanças de status (RF008)
CREATE TABLE IF NOT EXISTS order_status_history (
  id              SERIAL PRIMARY KEY,
  order_id        INTEGER     NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status          VARCHAR(20) NOT NULL,
  changed_by      INTEGER     REFERENCES admins(id) ON DELETE SET NULL,
  changed_by_name VARCHAR(80) NOT NULL,
  changed_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_status_history_order ON order_status_history(order_id);

-- ===== Atualizações de segurança =====
-- Pedido cancelado (pedido falso, trote ou desistência)
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check;
ALTER TABLE orders ADD CONSTRAINT orders_status_check
  CHECK (status IN ('recebido', 'em_preparo', 'pronto', 'entregue', 'cancelado'));
-- Troca de senha invalida as sessões abertas em outros aparelhos
ALTER TABLE admins ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- ===== Configurações do painel (ex.: envio automático do relatório) =====
CREATE TABLE IF NOT EXISTS settings (
  key        VARCHAR(60) PRIMARY KEY,
  value      JSONB       NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ===== Chamados de garçom pelo celular =====
CREATE TABLE IF NOT EXISTS waiter_calls (
  id           SERIAL PRIMARY KEY,
  table_number VARCHAR(10) NOT NULL,
  reason       VARCHAR(10) NOT NULL CHECK (reason IN ('garcom', 'conta')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at  TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_waiter_calls_open ON waiter_calls(created_at) WHERE resolved_at IS NULL;

-- ===== Conta da mesa =====
-- Pedido com bill_closed_at preenchido já foi pago (conta fechada no painel)
ALTER TABLE orders ADD COLUMN IF NOT EXISTS bill_closed_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS idx_orders_open_bills ON orders(table_number) WHERE bill_closed_at IS NULL;

-- Evita pedido duplicado quando o celular reenvia depois de a internet cair
ALTER TABLE orders ADD COLUMN IF NOT EXISTS client_ref UUID;
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_client_ref ON orders(client_ref) WHERE client_ref IS NOT NULL;

-- ===== Gestão do bar (o "caderno"): entradas e saídas lançadas pelo dono =====
CREATE TABLE IF NOT EXISTS ledger_entries (
  id              SERIAL PRIMARY KEY,
  kind            VARCHAR(7)    NOT NULL CHECK (kind IN ('entrada', 'saida')),
  category        VARCHAR(40)   NOT NULL,
  description     VARCHAR(160),
  amount          NUMERIC(10,2) NOT NULL CHECK (amount > 0),
  method          VARCHAR(20),
  entry_date      DATE          NOT NULL,
  created_by      INTEGER       REFERENCES admins(id) ON DELETE SET NULL,
  created_by_name VARCHAR(80),
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ledger_date ON ledger_entries(entry_date);

-- Tipo de conta: 'painel' (pedidos, cardápio, mesas) ou 'gestao' (caixa do dono, login separado)
ALTER TABLE admins ADD COLUMN IF NOT EXISTS role VARCHAR(10) NOT NULL DEFAULT 'painel';
ALTER TABLE admins DROP CONSTRAINT IF EXISTS admins_role_check;
ALTER TABLE admins ADD CONSTRAINT admins_role_check CHECK (role IN ('painel', 'gestao'));
