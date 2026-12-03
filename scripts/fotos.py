"""Baixa as fotos do cardápio a partir de uma lista (uma por linha): nome|fonte|consulta

fonte:
  url    -> consulta é a URL da imagem
  loja   -> consulta é o nome do produto; usa a 1ª foto do catálogo público da loja (VTEX)
  ia     -> consulta é o texto para gerar a imagem (gerador gratuito)

Salva em backend/public/seed-images/fotos/<nome>.jpg (640x640) e imprime o produto encontrado.
"""
import json, os, zlib, subprocess, sys, time, urllib.parse, urllib.request

OUT = 'backend/public/seed-images/fotos'
LOJAS = [
    'https://www.savegnago.com.br',
    'https://mercado.carrefour.com.br',
]
UA = {'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131 Safari/537.36'}


def get(url, timeout=150):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def normalizar(t):
    import unicodedata
    return unicodedata.normalize('NFKD', t.lower()).encode('ascii', 'ignore').decode()


def busca_loja(consulta):
    # consulta: "texto da busca;;palavras que o nome do produto precisa ter"
    q, _, chave = consulta.partition(';;')
    palavras = normalizar(chave or q).split()
    fora = [w[1:] for w in palavras if w.startswith('-')]  # "-zero" = nome não pode ter "zero"
    palavras = [w for w in palavras if not w.startswith('-')]
    for base in LOJAS:
        try:
            url = f'{base}/api/catalog_system/pub/products/search?ft={urllib.parse.quote(q)}&_from=0&_to=19'
            produtos = json.loads(get(url, 30))
            for p in produtos:
                nome = normalizar(p['productName'])
                if all(w in nome for w in palavras) and not any(w in nome for w in fora):
                    return p['productName'], p['items'][0]['images'][0]['imageUrl'], base
            print(f'   {base}: nenhum com {palavras} entre {[x["productName"] for x in produtos[:5]]}')
        except Exception as e:  # tenta a próxima loja
            print(f'   {base}: {e}')
    return None, None, None


def salvar(nome, dados, fundo_branco):
    src = f'/tmp/{nome}.src'
    open(src, 'wb').write(dados)
    if fundo_branco:  # produto embalado: mantém inteiro, centralizado num quadrado branco
        args = ['-trim', '+repage', '-resize', '560x560', '-gravity', 'center', '-background', 'white', '-extent', '640x640']
    else:  # foto: recorta em quadrado
        args = ['-resize', '640x640^', '-gravity', 'center', '-extent', '640x640']
    subprocess.run(['convert', src, *args, '-strip', '-quality', '82', f'{OUT}/{nome}.jpg'], check=True)


def main():
    os.makedirs(OUT, exist_ok=True)
    linhas = [l.strip() for l in os.environ['FOTOS'].splitlines() if l.strip()]
    for linha in linhas:
        nome, fonte, consulta = (linha.split('|', 2) + ['', ''])[:3]
        if not nome.replace('-', '').isalnum() or not nome.islower():
            print(f'nome inválido: {nome}')
            continue
        try:
            if fonte == 'url':
                salvar(nome, get(consulta), False)
                print(f'ok {nome}')
            elif fonte == 'loja':
                produto, img, base = busca_loja(consulta)
                if not img:
                    print(f'falhou {nome}: nada encontrado para "{consulta}"')
                    continue
                salvar(nome, get(img), True)
                print(f'ok {nome}: {produto} ({base})')
            elif fonte == 'ia':
                url = ('https://image.pollinations.ai/prompt/' + urllib.parse.quote(consulta)
                       + '?width=768&height=768&nologo=true&model=flux&seed=' + str(zlib.crc32(nome.encode()) % 9999))
                for tentativa in range(3):
                    try:
                        salvar(nome, get(url), False)
                        break
                    except Exception as e:
                        print(f'   tentativa {tentativa + 1}: {e}')
                        time.sleep(15)
                else:
                    raise RuntimeError('gerador não respondeu')
                print(f'ok {nome}')
                time.sleep(4)
        except Exception as e:
            print(f'falhou {nome}: {e}')


if __name__ == '__main__':
    sys.exit(main())
