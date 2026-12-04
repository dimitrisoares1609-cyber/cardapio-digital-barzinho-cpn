// Cardápio do Barzinho CPN, digitado a partir do cardápio físico do bar.
// Itens sem preço no cardápio impresso entram como indisponíveis (preço 0); preços informados pelo dono depois
// para o administrador completar pelo painel.

const img = (name) => `/seed-images/${name}.svg`;

// Fotos ilustrativas por nome do item (as que ainda não têm foto ficam com a ilustração)
const FOTOS = {
  "Skol": "/seed-images/fotos/cerveja-skol.jpg",
  "Tilápia Recheada": "/seed-images/fotos/tilapia-recheada.jpg",
  "Filé Mignon": "/seed-images/fotos/file-mignon.jpg",
  "Tábua de Frios": "/seed-images/fotos/tabua-frios.jpg",
  "Trio Mineiro": "/seed-images/fotos/trio-mineiro.jpg",
  "Carne de Panela com Mandioca": "/seed-images/fotos/carne-panela.jpg",
  "Filé de Tilápia": "/seed-images/fotos/file-tilapia-bar.jpg",
  "Torresmo com Mandioca": "/seed-images/fotos/torresmo-mandioca.jpg",
  "Batata Chips": "/seed-images/fotos/batata-chips.jpg",
  "Batata Simples": "/seed-images/fotos/batata-frita.jpg",
  "Batata com Queijo": "/seed-images/fotos/batata-queijo.jpg",
  "Batata Completa": "/seed-images/fotos/batata-completa.jpg",
  "Camarão": "/seed-images/fotos/camarao.jpg",
  "Bolinho": "/seed-images/fotos/bolinho.jpg",
  "Frango Acebolado": "/seed-images/fotos/frango-acebolado.jpg",
  "Lombo Acebolado": "/seed-images/fotos/lombo-acebolado.jpg",
  "Frango à Passarinho": "/seed-images/fotos/frango-passarinho.jpg",
  "Pastelzinho": "/seed-images/fotos/pastelzinho.jpg",
  "Joelho de Porco": "/seed-images/fotos/joelho-porco.jpg",
  "Tropeiro": "/seed-images/fotos/tropeiro.jpg",
  "Moela": "/seed-images/fotos/moela.jpg",
  "Calabresa Acebolada": "/seed-images/fotos/calabresa.jpg",
  "Pé de Porco": "/seed-images/fotos/pe-porco.jpg",
  "Mandioca Frita": "/seed-images/fotos/mandioca-frita.jpg",
  "Almôndegas": "/seed-images/fotos/almondegas-bar.jpg",
  "Corona": "/seed-images/fotos/cerveja-corona.jpg",
  "Corona Zero Álcool": "/seed-images/fotos/cerveja-corona-zero.jpg",
  "Stella Artois": "/seed-images/fotos/cerveja-stella.jpg",
  "Stella Pure Gold": "/seed-images/fotos/cerveja-stella-gold.jpg",
  "Spaten": "/seed-images/fotos/cerveja-spaten.jpg",
  "Original": "/seed-images/fotos/cerveja-original.jpg",
  "Budweiser": "/seed-images/fotos/cerveja-budweiser.jpg",
  "Budweiser Zero": "/seed-images/fotos/cerveja-budweiser-zero.jpg",
  "Serramalte": "/seed-images/fotos/cerveja-serramalte.jpg",
  "Duplo Malte": "/seed-images/fotos/cerveja-duplo-malte.jpg",
  "Antarctica": "/seed-images/fotos/cerveja-antarctica.jpg",
  "Brahma": "/seed-images/fotos/cerveja-brahma.jpg",
  "Brahma Zero": "/seed-images/fotos/cerveja-brahma-zero.jpg",
  "Caracu": "/seed-images/fotos/cerveja-caracu.jpg",
  "Malzbier": "/seed-images/fotos/cerveja-malzbier.jpg",
  "Torresmo": "/seed-images/fotos/torresmo.jpg",
  "Refrigerante Lata 350 ml": "/seed-images/fotos/refri-lata.jpg",
  "Pepsi Black ou Guaraná Antarctica Lata 350 ml": "/seed-images/fotos/refri-guarana-lata.jpg",
  "Caçulinha": "/seed-images/fotos/caculinha.jpg",
  "Mini Coca": "/seed-images/fotos/mini-coca.jpg",
  "Refrigerante 600 ml": "/seed-images/fotos/refri-600.jpg",
  "Refrigerante 1 L": "/seed-images/fotos/refri-1l.jpg",
  "Pepsi 2 L": "/seed-images/fotos/pepsi-2l.jpg",
  "Guaraná 2 L": "/seed-images/fotos/guarana-2l.jpg",
  "Coca-Cola 2 L": "/seed-images/fotos/coca-2l.jpg",
  "H2O 500 ml": "/seed-images/fotos/h2o.jpg",
  "Gatorade": "/seed-images/fotos/gatorade.jpg",
  "Água com Gás": "/seed-images/fotos/agua-gas.jpg",
  "Água sem Gás": "/seed-images/fotos/agua.jpg",
  "Água Tônica": "/seed-images/fotos/tonica.jpg",
  "Energético Red Bull": "/seed-images/fotos/redbull.jpg",
  "Energético Monster": "/seed-images/fotos/monster.jpg",
  "Suco Kapo": "/seed-images/fotos/suco-kapo.jpg",
  "Suco Del Valle Lata": "/seed-images/fotos/suco-del-valle-lata.jpg",
  "Suco Naturel 900 ml": "/seed-images/fotos/naturel-900.jpg",
  "Suco Naturel 1,5 L": "/seed-images/fotos/naturel-900.jpg",
  "Skol Beats Lata": "/seed-images/fotos/skol-beats-lata.jpg",
  "Skol Beats Long Neck": "/seed-images/fotos/skol-beats-ln.jpg",
  "Skol Beats GT Lata": "/seed-images/fotos/skol-beats-gt-lata.jpg",
  "Skol Beats GT Long Neck": "/seed-images/fotos/skol-beats-gt-ln.jpg",
  "Charuto": "/seed-images/fotos/charuto-bar.jpg",
  "Omelete": "/seed-images/fotos/omelete.jpg",
  "Tilápia": "/seed-images/fotos/tilapia-prato.jpg",
  "Abobrinha": "/seed-images/fotos/abobrinha-bar.jpg",
  "Pastel": "/seed-images/fotos/pastel.jpg",
  "Prato Executivo": "/seed-images/fotos/prato-executivo.jpg",
  "Lanche Tradicional": "/seed-images/fotos/lanche-tradicional.jpg",
  "Lanche Presunto": "/seed-images/fotos/lanche-tradicional.jpg",
  "Lanche Egg": "/seed-images/fotos/lanche-egg.jpg",
  "Lanche Egg Presunto": "/seed-images/fotos/lanche-egg.jpg",
  "Lanche Bacon e Presunto": "/seed-images/fotos/lanche-bacon.jpg",
  "Lanche Egg Bacon": "/seed-images/fotos/lanche-bacon.jpg",
  "Lanche Tudo": "/seed-images/fotos/lanche-tudo.jpg",
  "Maneirinho": "/seed-images/fotos/maneirinho.jpg",
  "Pão com Ovo": "/seed-images/fotos/pao-com-ovo.jpg",
  "Suco Natural": "/seed-images/fotos/suco-natural.jpg",
  "Suco de Laranja Naturel": "/seed-images/fotos/suco-laranja.jpg",
  "Suco de Uva Naturel": "/seed-images/fotos/suco-uva.jpg",
  "Suco de Caju Naturel": "/seed-images/fotos/suco-caju.jpg",
  "Caipirinha": "/seed-images/fotos/caipirinha.jpg",
  "Caipivodka": "/seed-images/fotos/caipivodka.jpg",
};


export const categories = [
  { slug: 'cervejas', name: 'Cervejas' },
  { slug: 'porcoes', name: 'Porções' },
  { slug: 'pratos-individuais', name: 'Pratos Individuais' },
  { slug: 'lanches', name: 'Lanches' },
  { slug: 'refrigerantes-e-aguas', name: 'Refrigerantes e Águas' },
  { slug: 'sucos', name: 'Sucos' },
  { slug: 'drinks', name: 'Drinks' },
];

// ---------- Cervejas: um item por marca, com o tamanho como opção ----------

const SIZE_LABELS = { g600: 'Garrafa 600 ml', lata: 'Lata', longNeck: 'Long neck' };

function beer(name, prices, extra = {}) {
  const sizes = Object.entries(prices).filter(([, price]) => price != null);
  const base = Math.min(...sizes.map(([, price]) => price));
  const labels = sizes.map(([key]) => SIZE_LABELS[key].toLowerCase());
  const sizesText = labels.length > 1 ? `${labels.slice(0, -1).join(', ')} ou ${labels.at(-1)}` : labels[0];

  return {
    category: 'cervejas',
    name,
    shortDescription: `Disponível em ${sizesText}.`,
    description: `Cerveja ${name} bem gelada. Escolha o tamanho na hora de pedir.`,
    price: base,
    image: img('cerveja'),
    options: [
      {
        id: 'tamanho',
        name: 'Tamanho',
        type: 'single',
        required: true,
        choices: sizes.map(([key, price]) => ({
          id: key,
          name: SIZE_LABELS[key],
          priceDelta: Number((price - base).toFixed(2)),
        })),
      },
    ],
    ...extra,
  };
}

const beers = [
  beer('Corona', { g600: 18, lata: 9, longNeck: 11 }),
  beer('Corona Zero Álcool', { longNeck: 11 }, { description: 'Corona sem álcool, bem gelada.' }),
  beer('Stella Artois', { g600: 14, lata: 8, longNeck: 10 }),
  beer('Stella Pure Gold', { g600: 18, longNeck: 10 }),
  beer('Spaten', { g600: 19, lata: 7 }),
  beer('Original', { g600: 13, lata: 7 }),
  beer('Budweiser', { g600: 12, lata: 7, longNeck: 10 }),
  beer('Budweiser Zero', { longNeck: 10 }, { description: 'Budweiser sem álcool, bem gelada.' }),
  beer('Serramalte', { g600: 14 }),
  beer('Duplo Malte', { g600: 12, lata: 7 }),
  beer('Antarctica', { g600: 10, lata: 6 }),
  beer('Brahma', { g600: 10, lata: 6 }),
  beer('Brahma Zero', { lata: 7 }, { description: 'Brahma sem álcool, bem gelada.' }),
  beer('Skol', { g600: 10, lata: 6 }),
  beer('Caracu', { lata: 7 }),
  beer('Malzbier', { lata: 7, longNeck: 10 }),
];

// ---------- Porções ----------

const porcoes = [
  {
    name: 'Tilápia Recheada',
    shortDescription: 'Recheada com palmito, mussarela e catupiri.',
    ingredients: 'Tilápia, palmito, mussarela, catupiri',
    price: 80,
    image: img('peixe'),
  },
  {
    name: 'Filé Mignon',
    shortDescription: 'Acompanha batata frita e palmito.',
    ingredients: 'Filé mignon, batata frita, palmito',
    price: 120,
    image: img('porcao'),
  },
  {
    name: 'Tábua de Frios',
    shortDescription: 'Mussarela, salaminho, palmito, azeitona, tomate seco e castanha.',
    ingredients: 'Alface, tomate, azeitona, mussarela, tomate seco, castanha, palmito, salaminho',
    price: 90,
    image: img('tabua'),
  },
  {
    name: 'Trio Mineiro',
    shortDescription: 'Peixe, torresmo e mandioca.',
    ingredients: 'Peixe, torresmo, mandioca',
    price: 75,
    image: img('porcao'),
  },
  {
    name: 'Carne de Panela com Mandioca',
    shortDescription: 'Porção de carne de panela acompanhada de mandioca.',
    ingredients: 'Carne de panela, mandioca',
    price: 65,
    image: img('porcao'),
  },
  { name: 'Filé de Tilápia', shortDescription: 'Porção de filé de tilápia.', ingredients: 'Filé de tilápia', price: 68, image: img('peixe') },
  { name: 'Torresmo', shortDescription: 'Porção de torresmo.', ingredients: 'Torresmo', price: 68, image: img('porcao') },
  {
    name: 'Torresmo com Mandioca',
    shortDescription: 'Porção de torresmo acompanhada de mandioca.',
    ingredients: 'Torresmo, mandioca',
    price: 58,
    image: img('porcao'),
  },
  { name: 'Batata Chips', shortDescription: 'Porção de batata chips.', ingredients: 'Batata', price: 25, image: img('batata') },
  { name: 'Batata Simples', shortDescription: 'Porção de batata frita.', ingredients: 'Batata frita', price: 30, image: img('batata') },
  {
    name: 'Batata com Queijo',
    shortDescription: 'Batata frita coberta com queijo.',
    ingredients: 'Batata frita, queijo',
    price: 37,
    image: img('batata'),
  },
  {
    name: 'Batata Completa',
    shortDescription: 'Batata frita com bacon, queijo e cheddar.',
    ingredients: 'Batata frita, bacon, queijo, cheddar',
    price: 50,
    image: img('batata'),
  },
  {
    name: 'Camarão',
    shortDescription: 'Camarão empanado com catupiri.',
    ingredients: 'Camarão empanado, catupiri',
    price: 45,
    image: img('porcao'),
  },
  {
    name: 'Bolinho',
    shortDescription: 'Escolha o sabor: carne seca, costela, queijo ou bacalhau.',
    price: 45,
    image: img('porcao'),
    options: [
      {
        id: 'sabor',
        name: 'Sabor',
        type: 'single',
        required: true,
        choices: [
          { id: 'carne-seca', name: 'Carne seca', priceDelta: 0 },
          { id: 'costela', name: 'Costela', priceDelta: 0 },
          { id: 'queijo', name: 'Queijo', priceDelta: 0 },
          { id: 'bacalhau', name: 'Bacalhau', priceDelta: 0 },
        ],
      },
    ],
  },
  { name: 'Frango Acebolado', shortDescription: 'Porção de frango acebolado.', ingredients: 'Frango, cebola', price: 45, image: img('porcao') },
  { name: 'Lombo Acebolado', shortDescription: 'Porção de lombo acebolado.', ingredients: 'Lombo, cebola', price: 45, image: img('porcao') },
  { name: 'Frango à Passarinho', shortDescription: 'Porção de frango à passarinho.', ingredients: 'Frango', price: 45, image: img('porcao') },
  {
    name: 'Pastelzinho',
    shortDescription: 'Porção de pastelzinho de carne ou queijo.',
    price: 35,
    image: img('pastel'),
    options: [
      {
        id: 'sabor',
        name: 'Sabor',
        type: 'single',
        required: true,
        choices: [
          { id: 'carne', name: 'Carne', priceDelta: 0 },
          { id: 'queijo', name: 'Queijo', priceDelta: 0 },
        ],
      },
    ],
  },
  { name: 'Joelho de Porco', shortDescription: 'Porção de joelho de porco.', price: 40, image: img('porcao') },
  { name: 'Tropeiro', shortDescription: 'Porção de feijão tropeiro.', price: 32, image: img('porcao') },
  { name: 'Moela', shortDescription: 'Porção de moela.', ingredients: 'Moela de frango', price: 32, image: img('porcao') },
  {
    name: 'Calabresa Acebolada',
    shortDescription: 'Porção de calabresa acebolada.',
    ingredients: 'Calabresa, cebola',
    price: 32,
    image: img('porcao'),
  },
  { name: 'Pé de Porco', shortDescription: 'Porção de pé de porco.', price: 30, image: img('porcao') },
  { name: 'Mandioca Frita', shortDescription: 'Porção de mandioca frita.', ingredients: 'Mandioca', price: 25, image: img('batata') },
].map((item) => ({ category: 'porcoes', ...item }));

// ---------- Pratos individuais ----------

const pratos = [
  { name: 'Almôndegas', shortDescription: 'Prato individual de almôndegas.', price: 17 },
  { name: 'Charuto', shortDescription: 'Prato individual de charuto.', price: 14 },
  { name: 'Torresmo', shortDescription: 'Prato individual de torresmo.', ingredients: 'Torresmo', price: 18 },
  {
    name: 'Omelete',
    shortDescription: 'Mussarela, presunto, cebola e tomate.',
    ingredients: 'Ovos, mussarela, presunto, cebola, tomate',
    price: 32,
  },
  { name: 'Tilápia', shortDescription: 'Prato individual de tilápia.', ingredients: 'Tilápia', price: 22, image: img('peixe') },
  { name: 'Abobrinha', shortDescription: 'Prato individual de abobrinha.', ingredients: 'Abobrinha', price: 20 },
  {
    name: 'Pastel',
    shortDescription: 'Sabores carne, queijo ou pizza.',
    price: 12,
    image: img('pastel'),
    options: [
      {
        id: 'sabor',
        name: 'Sabor',
        type: 'single',
        required: true,
        choices: [
          { id: 'carne', name: 'Carne', priceDelta: 0 },
          { id: 'queijo', name: 'Queijo', priceDelta: 0 },
          { id: 'pizza', name: 'Pizza', priceDelta: 0 },
        ],
      },
    ],
  },
  { name: 'Prato Executivo', shortDescription: 'Prato executivo do dia.', price: 0, available: false },
].map((item) => ({ category: 'pratos-individuais', image: img('prato'), ...item }));

// ---------- Lanches: mesmo lanche com a carne como opção ----------
// Preços do cardápio físico: hambúrguer / frango / lombo / filé

function lanche(name, extras, [hamburguer, frango, lombo, file]) {
  const ingredients = ['Pão', 'carne', 'queijo', ...extras, 'tomate', 'alface', 'cebola'].join(', ');
  return {
    category: 'lanches',
    name: `Lanche ${name}`,
    shortDescription: `${['Carne', 'queijo', ...extras].join(', ')}, tomate, alface e cebola.`,
    description: 'Escolha a carne do lanche: hambúrguer, frango, lombo ou filé.',
    ingredients,
    price: hamburguer,
    image: img('lanche'),
    options: [
      {
        id: 'carne',
        name: 'Carne',
        type: 'single',
        required: true,
        choices: [
          { id: 'hamburguer', name: 'Hambúrguer', priceDelta: 0 },
          { id: 'frango', name: 'Frango', priceDelta: frango - hamburguer },
          { id: 'lombo', name: 'Lombo', priceDelta: lombo - hamburguer },
          { id: 'file', name: 'Filé', priceDelta: file - hamburguer },
        ],
      },
    ],
  };
}

const lanches = [
  lanche('Tradicional', [], [27, 29, 29, 38]),
  lanche('Egg', ['ovo'], [29, 31, 31, 40]),
  lanche('Presunto', ['presunto'], [29, 31, 31, 40]),
  lanche('Bacon e Presunto', ['bacon', 'presunto'], [32, 35, 35, 44]),
  lanche('Egg Presunto', ['ovo', 'presunto'], [31, 33, 33, 42]),
  lanche('Egg Bacon', ['ovo', 'bacon'], [33, 35, 35, 44]),
  lanche('Tudo', ['ovo', 'presunto', 'bacon'], [36, 38, 38, 48]),
  {
    category: 'lanches',
    name: 'Maneirinho',
    shortDescription: 'Queijo, tomate, ovo e alface.',
    ingredients: 'Pão, queijo, tomate, ovo, alface',
    price: 20,
    image: img('sanduiche'),
  },
  {
    category: 'lanches',
    name: 'Pão com Ovo',
    shortDescription: 'Sanduíche de pão com ovo.',
    ingredients: 'Pão, ovo',
    price: 13,
    image: img('sanduiche'),
  },
];

// ---------- Refrigerantes e águas ----------

const refrigerantes = [
  {
    name: 'Refrigerante Lata 350 ml',
    shortDescription: 'Coca-Cola, Fanta, Fanta Uva, Schweppes ou Sprite.',
    price: 6,
    options: [
      {
        id: 'sabor',
        name: 'Sabor',
        type: 'single',
        required: true,
        choices: ['Coca-Cola', 'Fanta', 'Fanta Uva', 'Schweppes', 'Sprite'].map((name) => ({
          id: name === 'Fanta Uva' ? 'uva' : name.toLowerCase().replace(/[^a-z]/g, ''),
          name,
          priceDelta: 0,
        })),
      },
    ],
  },
  {
    name: 'Pepsi Black ou Guaraná Antarctica Lata 350 ml',
    shortDescription: 'Lata de 350 ml.',
    price: 6,
    options: [
      {
        id: 'sabor',
        name: 'Sabor',
        type: 'single',
        required: true,
        choices: [
          { id: 'pepsi-black', name: 'Pepsi Black', priceDelta: 0 },
          { id: 'guarana', name: 'Guaraná Antarctica', priceDelta: 0 },
        ],
      },
    ],
  },
  { name: 'Caçulinha', shortDescription: 'Refrigerante caçulinha.', price: 3 },
  { name: 'Mini Coca', shortDescription: 'Coca-Cola mini.', price: 4 },
  { name: 'Refrigerante 600 ml', shortDescription: 'Garrafa de 600 ml.', price: 8 },
  { name: 'Refrigerante 1 L', shortDescription: 'Garrafa de 1 litro.', price: 10 },
  { name: 'Pepsi 2 L', shortDescription: 'Garrafa de 2 litros.', price: 12 },
  { name: 'Guaraná 2 L', shortDescription: 'Garrafa de 2 litros.', price: 13 },
  { name: 'Coca-Cola 2 L', shortDescription: 'Garrafa de 2 litros.', price: 15 },
  { name: 'H2O 500 ml', shortDescription: 'Garrafa de 500 ml.', price: 8, image: img('agua') },
  { name: 'Gatorade', shortDescription: 'Isotônico.', price: 9, image: img('agua') },
  { name: 'Água com Gás', shortDescription: 'Água mineral com gás.', price: 4, image: img('agua') },
  { name: 'Água sem Gás', shortDescription: 'Água mineral sem gás.', price: 3.5, image: img('agua') },
  { name: 'Água Tônica', shortDescription: 'Lata de água tônica.', price: 6 },
  { name: 'Energético Red Bull', shortDescription: 'Lata.', price: 13, image: img('lata') },
  { name: 'Energético Monster', shortDescription: 'Lata.', price: 15, image: img('lata') },
].map((item) => ({ category: 'refrigerantes-e-aguas', image: img('refrigerante'), ...item }));

// ---------- Sucos ----------

const sucos = [
  { name: 'Suco Kapo', shortDescription: 'Suco de caixinha.', price: 4 },
  { name: 'Suco Del Valle Lata', shortDescription: 'Lata.', price: 8, image: img('lata') },
  { name: 'Suco Natural', shortDescription: 'Copo de suco natural.', price: 10 },
  { name: 'Suco de Laranja Naturel', shortDescription: 'Copo.', price: 10 },
  { name: 'Suco de Uva Naturel', shortDescription: 'Copo.', price: 12 },
  { name: 'Suco de Caju Naturel', shortDescription: 'Copo.', price: 8 },
  { name: 'Suco Naturel 900 ml', shortDescription: 'Jarra de 900 ml.', price: 25 },
  { name: 'Suco Naturel 1,5 L', shortDescription: 'Jarra de 1,5 litro.', price: 35 },
].map((item) => ({ category: 'sucos', image: img('suco'), ...item }));

// ---------- Drinks ----------

const drinks = [
  { name: 'Caipirinha', shortDescription: 'Caipirinha da casa.', price: 20, image: img('drink') },
  { name: 'Caipivodka', shortDescription: 'Caipirinha feita com vodka.', price: 20, image: img('drink') },
  { name: 'Skol Beats Lata', shortDescription: 'Lata.', price: 10 },
  { name: 'Skol Beats Long Neck', shortDescription: 'Long neck.', price: 12 },
  { name: 'Skol Beats GT Lata', shortDescription: 'Lata.', price: 10 },
  { name: 'Skol Beats GT Long Neck', shortDescription: 'Long neck.', price: 12 },
].map((item) => ({ category: 'drinks', image: img('lata'), ...item }));

export const items = [...beers, ...porcoes, ...pratos, ...lanches, ...refrigerantes, ...sucos, ...drinks].map((item) =>
  FOTOS[item.name] ? { ...item, image: FOTOS[item.name] } : item,
);
