-- Correções de dados do cardápio já cadastrado (rodam em toda inicialização e são idempotentes:
-- só mudam o que ainda está no valor antigo, então não desfazem alterações feitas pelo painel).

-- Preços informados pelo dono para os itens que estavam sem preço no cardápio impresso (24/11/2026)
UPDATE menu_items SET price = 80, available = true, updated_at = now() WHERE name = 'Tilápia Recheada' AND price = 0;
UPDATE menu_items SET price = 25, available = true, updated_at = now() WHERE name = 'Batata Chips' AND price = 0;
UPDATE menu_items SET price = 45, available = true, updated_at = now() WHERE name = 'Camarão' AND price = 0;
UPDATE menu_items SET price = 40, available = true, updated_at = now() WHERE name = 'Joelho de Porco' AND price = 0;
UPDATE menu_items SET price = 30, available = true, updated_at = now() WHERE name = 'Pé de Porco' AND price = 0;

-- Lanches sem carne não usam mais a ilustração de hambúrguer
UPDATE menu_items SET image_url = '/seed-images/sanduiche.svg'
 WHERE name IN ('Pão com Ovo', 'Maneirinho') AND image_url = '/seed-images/lanche.svg';

-- Preços das porções de torresmo confirmados pelo dono (24/11/2026)
UPDATE menu_items SET price = 68, updated_at = now()
 WHERE name = 'Torresmo' AND price = 64 AND category_id = (SELECT id FROM categories WHERE slug = 'porcoes');
UPDATE menu_items SET price = 58, updated_at = now()
 WHERE name = 'Torresmo com Mandioca' AND price = 57;

-- "Uva" do refrigerante lata é a Fanta Uva
UPDATE menu_items
   SET short_description = 'Coca-Cola, Fanta, Fanta Uva, Schweppes ou Sprite.',
       options = replace(options::text, '"name": "Uva"', '"name": "Fanta Uva"')::jsonb,
       updated_at = now()
 WHERE name = 'Refrigerante Lata 350 ml' AND short_description = 'Coca-Cola, Fanta, Uva, Schweppes ou Sprite.';

-- Fotos ilustrativas (03/12/2026): troca as ilustrações genéricas pelas fotos dos produtos.
-- Só troca quem ainda está com a ilustração .svg, para não apagar foto enviada pelo painel.
UPDATE menu_items m
   SET image_url = f.url, updated_at = now()
  FROM (VALUES
  ('Corona', '/seed-images/fotos/cerveja-corona.jpg'),
  ('Corona Cero', '/seed-images/fotos/cerveja-corona-zero.jpg'),
  ('Stella Artois', '/seed-images/fotos/cerveja-stella.jpg'),
  ('Stella Pure Gold', '/seed-images/fotos/cerveja-stella-gold.jpg'),
  ('Spaten', '/seed-images/fotos/cerveja-spaten.jpg'),
  ('Original', '/seed-images/fotos/cerveja-original.jpg'),
  ('Budweiser', '/seed-images/fotos/cerveja-budweiser.jpg'),
  ('Budweiser Zero', '/seed-images/fotos/cerveja-budweiser-zero.jpg'),
  ('Serramalte', '/seed-images/fotos/cerveja-serramalte.jpg'),
  ('Duplo Malte', '/seed-images/fotos/cerveja-duplo-malte.jpg'),
  ('Antarctica', '/seed-images/fotos/cerveja-antarctica.jpg'),
  ('Brahma', '/seed-images/fotos/cerveja-brahma.jpg'),
  ('Brahma Zero', '/seed-images/fotos/cerveja-brahma-zero.jpg'),
  ('Caracu', '/seed-images/fotos/cerveja-caracu.jpg'),
  ('Malzbier', '/seed-images/fotos/cerveja-malzbier.jpg'),
  ('Torresmo', '/seed-images/fotos/torresmo.jpg'),
  ('Refrigerante Lata 350 ml', '/seed-images/fotos/refri-lata.jpg'),
  ('Pepsi Black ou Guaraná Antarctica Lata 350 ml', '/seed-images/fotos/refri-guarana-lata.jpg'),
  ('Caçulinha', '/seed-images/fotos/caculinha.jpg'),
  ('Mini Coca', '/seed-images/fotos/mini-coca.jpg'),
  ('Refrigerante 600 ml', '/seed-images/fotos/refri-600.jpg'),
  ('Refrigerante 1 L', '/seed-images/fotos/refri-1l.jpg'),
  ('Pepsi 2 L', '/seed-images/fotos/pepsi-2l.jpg'),
  ('Guaraná 2 L', '/seed-images/fotos/guarana-2l.jpg'),
  ('Coca-Cola 2 L', '/seed-images/fotos/coca-2l.jpg'),
  ('H2O 500 ml', '/seed-images/fotos/h2o.jpg'),
  ('Gatorade', '/seed-images/fotos/gatorade.jpg'),
  ('Água com Gás', '/seed-images/fotos/agua-gas.jpg'),
  ('Água sem Gás', '/seed-images/fotos/agua.jpg'),
  ('Água Tônica', '/seed-images/fotos/tonica.jpg'),
  ('Energético Red Bull', '/seed-images/fotos/redbull.jpg'),
  ('Energético Monster', '/seed-images/fotos/monster.jpg'),
  ('Suco Kapo', '/seed-images/fotos/suco-kapo.jpg'),
  ('Suco Del Valle Lata', '/seed-images/fotos/suco-del-valle-lata.jpg'),
  ('Suco Naturel 900 ml', '/seed-images/fotos/naturel-900.jpg'),
  ('Suco Naturel 1,5 L', '/seed-images/fotos/naturel-900.jpg'),
  ('Skol Beats Lata', '/seed-images/fotos/skol-beats-lata.jpg'),
  ('Skol Beats Long Neck', '/seed-images/fotos/skol-beats-ln.jpg'),
  ('Skol Beats GT Lata', '/seed-images/fotos/skol-beats-gt-lata.jpg'),
  ('Skol Beats GT Long Neck', '/seed-images/fotos/skol-beats-gt-ln.jpg')
  ) AS f(name, url)
 WHERE m.name = f.name AND m.image_url LIKE '/seed-images/%.svg';

-- "Corona Cero" é a Corona sem álcool: nome mais claro para o cliente
UPDATE menu_items SET name = 'Corona Zero Álcool', updated_at = now() WHERE name = 'Corona Cero';

-- Fotos ilustrativas das porções (03/12/2026), mesma regra: só troca quem ainda está com a ilustração .svg
UPDATE menu_items m
   SET image_url = f.url, updated_at = now()
  FROM (VALUES
  ('Tilápia Recheada', '/seed-images/fotos/tilapia-recheada.jpg'),
  ('Filé Mignon', '/seed-images/fotos/file-mignon.jpg'),
  ('Tábua de Frios', '/seed-images/fotos/tabua-frios.jpg'),
  ('Trio Mineiro', '/seed-images/fotos/trio-mineiro.jpg'),
  ('Carne de Panela com Mandioca', '/seed-images/fotos/carne-panela.jpg'),
  ('Filé de Tilápia', '/seed-images/fotos/file-tilapia.jpg'),
  ('Torresmo com Mandioca', '/seed-images/fotos/torresmo-mandioca.jpg'),
  ('Batata Chips', '/seed-images/fotos/batata-chips.jpg'),
  ('Batata Simples', '/seed-images/fotos/batata-frita.jpg'),
  ('Batata com Queijo', '/seed-images/fotos/batata-queijo.jpg'),
  ('Batata Completa', '/seed-images/fotos/batata-completa.jpg'),
  ('Camarão', '/seed-images/fotos/camarao.jpg'),
  ('Bolinho', '/seed-images/fotos/bolinho.jpg'),
  ('Frango Acebolado', '/seed-images/fotos/frango-acebolado.jpg'),
  ('Lombo Acebolado', '/seed-images/fotos/lombo-acebolado.jpg'),
  ('Frango à Passarinho', '/seed-images/fotos/frango-passarinho.jpg'),
  ('Pastelzinho', '/seed-images/fotos/pastelzinho.jpg'),
  ('Joelho de Porco', '/seed-images/fotos/joelho-porco.jpg'),
  ('Tropeiro', '/seed-images/fotos/tropeiro.jpg'),
  ('Moela', '/seed-images/fotos/moela.jpg'),
  ('Calabresa Acebolada', '/seed-images/fotos/calabresa.jpg'),
  ('Pé de Porco', '/seed-images/fotos/pe-porco.jpg'),
  ('Mandioca Frita', '/seed-images/fotos/mandioca-frita.jpg'),
  ('Almôndegas', '/seed-images/fotos/almondegas.jpg')
  ) AS f(name, url)
 WHERE m.name = f.name AND m.image_url LIKE '/seed-images/%.svg';

-- Foto da Skol enviada pelo Dimitri (03/12/2026)
UPDATE menu_items SET image_url = '/seed-images/fotos/cerveja-skol.jpg', updated_at = now()
 WHERE name = 'Skol' AND image_url LIKE '/seed-images/%.svg';

-- Fotos ilustrativas de pratos individuais, lanches, sucos e drinks (04/12/2026)
UPDATE menu_items m SET image_url = f.url, updated_at = now()
  FROM (VALUES
  ('Charuto', '/seed-images/fotos/charuto.jpg'),
  ('Omelete', '/seed-images/fotos/omelete.jpg'),
  ('Tilápia', '/seed-images/fotos/tilapia-prato.jpg'),
  ('Abobrinha', '/seed-images/fotos/abobrinha.jpg'),
  ('Pastel', '/seed-images/fotos/pastel.jpg'),
  ('Prato Executivo', '/seed-images/fotos/prato-executivo.jpg'),
  ('Lanche Tradicional', '/seed-images/fotos/lanche-tradicional.jpg'),
  ('Lanche Presunto', '/seed-images/fotos/lanche-tradicional.jpg'),
  ('Lanche Egg', '/seed-images/fotos/lanche-egg.jpg'),
  ('Lanche Egg Presunto', '/seed-images/fotos/lanche-egg.jpg'),
  ('Lanche Bacon e Presunto', '/seed-images/fotos/lanche-bacon.jpg'),
  ('Lanche Egg Bacon', '/seed-images/fotos/lanche-bacon.jpg'),
  ('Lanche Tudo', '/seed-images/fotos/lanche-tudo.jpg'),
  ('Maneirinho', '/seed-images/fotos/maneirinho.jpg'),
  ('Pão com Ovo', '/seed-images/fotos/pao-com-ovo.jpg'),
  ('Suco Natural', '/seed-images/fotos/suco-natural.jpg'),
  ('Suco de Laranja Naturel', '/seed-images/fotos/suco-laranja.jpg'),
  ('Suco de Uva Naturel', '/seed-images/fotos/suco-uva.jpg'),
  ('Suco de Caju Naturel', '/seed-images/fotos/suco-caju.jpg'),
  ('Caipirinha', '/seed-images/fotos/caipirinha.jpg'),
  ('Caipivodka', '/seed-images/fotos/caipivodka.jpg')
  ) AS f(name, url)
 WHERE m.name = f.name AND m.image_url LIKE '/seed-images/%.svg';

-- Fotos que o Dimitri escolheu para o bar (pasta IMAGENS BAR, 04/12/2026).
-- Só troca se o item ainda estiver com a foto anterior (não mexe em foto enviada pelo painel).
UPDATE menu_items m SET image_url = f.novo, updated_at = now()
  FROM (VALUES
  ('Abobrinha', '/seed-images/fotos/abobrinha.jpg', '/seed-images/fotos/abobrinha-bar.jpg'),
  ('Almôndegas', '/seed-images/fotos/almondegas.jpg', '/seed-images/fotos/almondegas-bar.jpg'),
  ('Charuto', '/seed-images/fotos/charuto.jpg', '/seed-images/fotos/charuto-bar.jpg'),
  ('Filé de Tilápia', '/seed-images/fotos/file-tilapia.jpg', '/seed-images/fotos/file-tilapia-bar.jpg')
  ) AS f(name, antigo, novo)
 WHERE m.name = f.name AND (m.image_url = f.antigo OR m.image_url LIKE '/seed-images/%.svg');
