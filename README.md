# Site de busca — Arquivo Kayo Amado (2014–2020)

Pasta estática pronta para **GitHub Pages** (ou qualquer host estático: Netlify Drop, Cloudflare Pages). Sem build, sem dependências externas, sem CDN.

## Conteúdo

- `index.html` — interface de busca, tabelas do acervo e organização semântica
- `assets/style.css` — design system (tokens CSS derivados da referência visual)
- `assets/app.js` — busca E/OU, filtros de data/temas/bairros, downloads, exportação
- `dados/posts-index.json` — 3.134 publicações indexadas (sem URLs assinadas do fbcdn)
- `dados/estatisticas.json` — totais, por ano, por mês, temas e bairros/regiões
- `dados/midia-drive-ids.json` — mapa `nome_do_arquivo_no_Drive → ID` (gerado após o upload)

## Como publicar no GitHub Pages

1. Crie um repositório público, por exemplo `kayo-amado-arquivo`.
2. Copie **todo o conteúdo desta pasta `site/`** para a raiz do repositório.
3. Em *Settings → Pages → Build and deployment*, escolha **Deploy from a branch → main / (root)**.
4. A URL será `https://<seu-usuario>.github.io/kayo-amado-arquivo/`.

Alternativa sem Git: arraste esta pasta para <https://app.netlify.com/drop> (plano Free, 300 créditos/mês ≈ 15 GB de banda).

## Como ativar os downloads de fotos e vídeos

As mídias (1.607 arquivos, 2,29 GB) ficam no Google Drive com leitura pública:

1. Suba `midia/facebook-drive/` para uma pasta do Drive compartilhada como **"Qualquer pessoa com o link pode visualizar"**.
2. Liste os IDs e gere o mapa (na raiz do projeto):
   ```sh
   rclone lsjson --files-only drive:KayoAmado_Arquivo/midia/facebook/ > cache/drive-lsjson.json
   python scripts/gerar_mapa_drive.py
   ```
   Sem `rclone`: use `scripts/listar_drive_appsscript.gs` no script.google.com, copie a saída para `cache/drive-lsjson.json` e rode `python scripts/gerar_mapa_drive.py`.
3. Copie o `site/dados/midia-drive-ids.json` atualizado para o repositório e faça commit/push.

Os botões "Fotos (n)" e "Vídeos (n)" passam a baixar cada arquivo diretamente do Drive com o nome `KayoAmado_Facebook_DD_MM_AAAA[_NN].jpg|.mp4`. Antes desse passo, o site informa que os IDs ainda não foram publicados e mantém o link "Abrir publicação" para o Facebook.

## Versão local (notebook)

Na raiz do projeto (`etapa-1/`), abra `prototipo-local.html` com duplo clique. Ela embute os dados em `cache/dados-locais.js` (sem `fetch`, compatível com `file://`) e lê as mídias diretamente de `midia/facebook-drive/`. Regenerar com `python scripts/gerar_prototipo_local.py`.

## Regeneração dos dados

A partir da raiz do projeto:
```sh
python scripts/renomear_midia_drive.py   # nomes finais para o Drive (hardlinks, sem duplicar 2,3 GB)
python scripts/classificar_temas.py      # atualiza site/dados/posts-index.json e estatisticas.json
python scripts/gerar_mapa_drive.py       # após listar o Drive com rclone
```
`dados/arquivo-facebook.jsonl` permanece intacto como fonte primária.
