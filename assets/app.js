/* Arquivo pesquisável Kayo Amado — JS puro, sem dependências externas. */
function abrirLinkFacebook(event, url) {
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  if (!isMobile || !url) return;

  event.preventDefault();
  const appUrl = `fb://facewebmodal/f?href=${encodeURIComponent(url)}`;
  
  window.location.href = appUrl;

  setTimeout(() => {
    window.open(url, '_blank', 'noopener,noreferrer');
  }, 1500);
}

(() => {
  'use strict';

  const STATE = {
    posts: [], stats: null, driveIds: {}, temas: [], regioes: [],
    filtrados: [], visiveis: 0, LOTE: 50, localBase: null
  };

  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, txt) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt !== undefined) n.textContent = txt;
    return n;
  };

  const norm = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const normKeepLen = (s) => Array.from(s || '')
    .map((ch) => ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()).join('');
  const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const fmtNum = (n) => Number(n || 0).toLocaleString('pt-BR');
  const fmtBytes = (b) => b > 1e9 ? (b / 1e9).toFixed(2).replace('.', ',') + ' GB'
    : b > 1e6 ? (b / 1e6).toFixed(1).replace('.', ',') + ' MB' : fmtNum(b) + ' bytes';

  function parseTermos(q) {
    const lista = [];
    const re = /"([^"]+)"|(\S+)/g;
    let m;
    while ((m = re.exec(q || '')) !== null) {
      const token = norm(m[1] || m[2] || '').replace(/^["']|["']$/g, '');
      if (token && !['e', 'ou', 'and', 'or'].includes(token)) lista.push(token);
    }
    return [...new Set(lista)];
  }

  function setText(id, txt) { const n = $(id); if (n) n.textContent = txt; }

  function montarKpis(t) {
    const kpis = [
      [fmtNum(t.posts), 'Publicações no banco'],
      [fmtNum(t.fotos), 'Fotos'],
      [fmtNum(t.videos), 'Vídeos'],
      [fmtNum(t.arquivos), 'Arquivos de mídia'],
      [`${fmtBytes(t.bytes_midia)}`, 'Volume de mídia'],
      [`${t.meses_com_post}/${t.meses_totais}`, 'Meses com publicação']
    ];
    const wrap = $('kpi-strip');
    wrap.replaceChildren();
    for (const [valor, rotulo] of kpis) {
      const card = el('div', 'kpi');
      card.append(el('div', 'kpi-valor', valor), el('div', 'kpi-rotulo', rotulo));
      wrap.append(card);
    }
    setText('hero-meta', `${fmtNum(t.posts)} publicações · ${fmtNum(t.arquivos)} arquivos de mídia · ${t.periodo_inicio.slice(0, 10)} a ${t.periodo_fim.slice(0, 10)} · ${t.meses_com_post}/${t.meses_totais} meses sem lacuna`);
    setText('nota-metodo', `Organização semântica: os ${STATE.temas.length} temas e as ${STATE.regioes.length} regiões abaixo foram derivados do próprio banco por regras de palavras-chave sobre o texto integral (scripts/temas.json). Uma publicação pode aparecer em mais de um tema ou região; por isso as somas das colunas superam o total de ${fmtNum(t.posts)} posts. As tabelas são clicáveis e aplicam o filtro correspondente na busca.`);
  }

  function montarTabelaAnos(porAno) {
    const tb = $('tabela-anos').querySelector('tbody');
    tb.replaceChildren();
    const tot = { posts: 0, fotos: 0, videos: 0, arquivos: 0 };
    for (const a of porAno) {
      const tr = el('tr');
      tr.append(el('th', 'num', String(a.ano)));
      for (const k of ['posts', 'fotos', 'videos', 'arquivos']) {
        const td = el('td', 'num', fmtNum(a[k])); tot[k] += a[k];
        tr.append(td);
      }
      tb.append(tr);
    }
    const tr = el('tr');
    tr.append(el('th', 'num', 'Total'));
    for (const k of ['posts', 'fotos', 'videos', 'arquivos']) tr.append(el('td', 'num', fmtNum(tot[k])));
    const tf = $('tabela-anos').createTFoot();
    tf.replaceChildren(tr);
  }

  function montarTabelaTemas(temas) {
    const tb = $('tabela-temas').querySelector('tbody');
    tb.replaceChildren();
    for (const t of temas) {
      const tr = el('tr');
      const th = el('th');
      const btn = el('button', 'linha-filtro', t.nome);
      btn.type = 'button';
      btn.title = 'Filtrar por este tema';
      btn.addEventListener('click', () => aplicarFiltroPor('temas', t.id));
      th.append(btn);
      const tdDesc = el('td', '', t.descricao);
      const tdNum = el('td', 'num', fmtNum(t.contagem));
      tr.append(th, tdDesc, tdNum);
      tb.append(tr);
    }
  }

  function montarTabelaRegioes(regioes) {
    const tb = $('tabela-regioes').querySelector('tbody');
    tb.replaceChildren();
    for (const rg of regioes) {
      const tr = el('tr');
      const th = el('th');
      const btn = el('button', 'linha-filtro', rg.nome);
      btn.type = 'button';
      btn.title = 'Filtrar por esta região';
      btn.addEventListener('click', () => aplicarFiltroPor('regioes', rg.id));
      th.append(btn);
      tr.append(th, el('td', 'num', fmtNum(rg.contagem)));
      tb.append(tr);
    }
  }

  function montarChips() {
    for (const [containerId, lista, name] of [
      ['chips-temas', STATE.temas, 'tema'], ['chips-regioes', STATE.regioes, 'regiao']
    ]) {
      const wrap = $(containerId);
      wrap.replaceChildren();
      for (const item of lista) {
        const chip = el('span', 'chip');
        const id = `chk-${name}-${item.id}`;
        const input = el('input');
        input.type = 'checkbox'; input.id = id; input.value = item.id; input.name = name;
        const label = el('label', '', `${item.nome} `);
        label.htmlFor = id;
        label.append(el('span', 'chip-chegada', `(${fmtNum(item.contagem)})`));
        chip.append(input, label);
        wrap.append(chip);
      }
    }
    const selDia = $('dia');
    for (let d = 1; d <= 31; d++) {
      const o = el('option', '', String(d)); o.value = String(d); selDia.append(o);
    }
    const selAno = $('ano');
    for (let a = 2014; a <= 2020; a++) {
      const o = el('option', '', String(a)); o.value = String(a); selAno.append(o);
    }
  }

  function lerFiltros() {
    const form = $('form-busca');
    const fd = new FormData(form);
    return {
      termos: parseTermos(fd.get('q')),
      opPalavras: fd.get('op_palavras') || 'AND',
      opTemas: fd.get('op_temas') || 'AND',
      dia: fd.get('dia') || '', mes: fd.get('mes') || '', ano: fd.get('ano') || '',
      temas: fd.getAll('tema'),
      regioes: fd.getAll('regiao')
    };
  }

  function filtrar(f) {
    const alvos = [...f.temas, ...f.regioes];
    const normTermos = f.termos.map((x) => x.replace(/\s+/g, ' ').trim());
    const saida = [];
    for (const p of STATE.posts) {
      if (f.dia && p.dia !== Number(f.dia)) continue;
      if (f.mes && p.mes !== Number(f.mes)) continue;
      if (f.ano && p.ano !== Number(f.ano)) continue;
      if (alvos.length) {
        const tags = [...p.temas, ...p.regioes];
        const ok = f.opTemas === 'AND' ? alvos.every((a) => tags.includes(a)) : alvos.some((a) => tags.includes(a));
        if (!ok) continue;
      }
      if (normTermos.length) {
        const texto = norm(p.texto || '').replace(/\s+/g, ' ').trim();
        const ok = f.opPalavras === 'AND' ? normTermos.every((t) => texto.includes(t)) : normTermos.some((t) => texto.includes(t));
        if (!ok) continue;
      }
      saida.push(p);
    }
    return saida;
  }

  function destacar(container, texto, termos) {
    if (!termos.length) { container.textContent = texto; return; }
    const normTxt = normKeepLen(texto);
    const re = new RegExp(termos.map((t) => escRe(t)).sort((a, b) => b.length - a.length).join('|'), 'gi');
    let pos = 0, m;
    while ((m = re.exec(normTxt)) !== null) {
      if (m.index > pos) container.append(document.createTextNode(texto.slice(pos, m.index)));
      container.append(el('mark', '', texto.slice(m.index, m.index + m[0].length)));
      pos = m.index + m[0].length;
      if (m[0].length === 0) re.lastIndex++;
    }
    if (pos < texto.length) container.append(document.createTextNode(texto.slice(pos)));
  }

  function urlMidia(item) {
    const nome = item.arquivo_drive;
    if (!nome) return null;
    if (STATE.localBase) return STATE.localBase + encodeURIComponent(nome);
    const id = STATE.driveIds[nome];
    if (id) {
      const confirm = (item.bytes || 0) > 100000000 ? '&confirm=t' : '';
      return `https://drive.usercontent.google.com/download?id=${encodeURIComponent(id)}&export=download${confirm}`;
    }
    return null;
  }

  function montarPainelMidia(post, tipo) {
    const painel = el('div', 'midia-painel');
    painel.id = `midias-${post.post_id}-${tipo}`;
    painel.hidden = true;
    const lista = (post.midias || []).filter((m) => m.tipo === tipo);
    let comLink = 0;
    for (const m of lista) {
      const url = urlMidia(m);
      const nome = m.arquivo_drive || `${post.data_iso_sp.slice(0, 10)}_${m.media_id}`;
      if (url) {
        comLink++;
        const a = el('a', 'midia-link');
        a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
        a.download = nome;
        a.append(el('span', 'badge badge-sage', tipo === 'video' ? 'MP4 ↓' : 'JPG ↓'), el('span', 'midia-nome', nome));
        painel.append(a);
      } else {
        const div = el('div', 'midia-link');
        div.append(el('span', 'badge', tipo === 'video' ? 'MP4' : 'JPG'),
          el('span', 'midia-nome', nome),
          el('span', 'midia-pendente', '— aguardando ID do Drive'));
        painel.append(div);
      }
    }
    return painel;
  }

  function montarCard(post, termos) {
    const card = el('article', 'post');
    card.dataset.destaque = termos.length ? 'true' : 'false';

    const topo = el('div', 'post-topo');
    const hora = el('time', 'post-data', post.data_br);
    hora.dateTime = post.data_iso_sp;
    topo.append(hora);
    const badges = el('div', 'post-badges');
    const fotos = (post.midias || []).filter((m) => m.tipo === 'photo').length;
    const videos = (post.midias || []).filter((m) => m.tipo === 'video').length;
    if (fotos) badges.append(el('span', 'badge', `${fotos} foto${fotos > 1 ? 's' : ''}`));
    if (videos) badges.append(el('span', 'badge badge-sage', `${videos} vídeo${videos > 1 ? 's' : ''}`));
    if ((post.links_externos || []).length) badges.append(el('span', 'badge', `${post.links_externos.length} link${post.links_externos.length > 1 ? 's' : ''}`));
    for (const id of post.temas || []) {
      const t = STATE.temas.find((x) => x.id === id);
      if (t) badges.append(el('span', 'badge badge-accent', t.nome));
    }
    for (const id of post.regioes || []) {
      const r = STATE.regioes.find((x) => x.id === id);
      if (r) badges.append(el('span', 'badge', r.nome));
    }
    topo.append(badges);
    card.append(topo);

    const p = el('p', 'post-texto');
    destacar(p, post.texto || '(sem texto)', termos);
    card.append(p);

    const meta = el('div', 'post-meta');
    if ((post.atores || []).length) {
      const nomes = post.atores.map((a) => a.nome || a.id).filter(Boolean).join(', ');
      if (nomes) { const s = el('span'); s.append(el('strong', '', 'Atores: '), document.createTextNode(nomes)); meta.append(s); }
    }
    if (post.reacoes !== null && post.reacoes !== undefined) {
      const s = el('span'); s.append(el('strong', '', 'Reações: '), document.createTextNode(fmtNum(post.reacoes))); meta.append(s);
    }
    if (post.compartilhamentos !== null && post.compartilhamentos !== undefined) {
      const s = el('span'); s.append(el('strong', '', 'Compartilhamentos: '), document.createTextNode(fmtNum(post.compartilhamentos))); meta.append(s);
    }
    if (meta.childNodes.length) card.append(meta);

    if ((post.links_externos || []).length) {
      const box = el('div', 'post-links');
      for (const u of post.links_externos) {
        const a = el('a', '', u.length > 90 ? u.slice(0, 90) + '…' : u);
        a.href = u; a.target = '_blank'; a.rel = 'noopener noreferrer';
        box.append(a);
      }
      card.append(box);
    }

    const acoes = el('div', 'post-acoes');
    if (post.permalink_url) {
      const a = el('a', 'btn-acao', 'Abrir publicação ↗');
      a.href = post.permalink_url; a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.addEventListener('click', (event) => abrirLinkFacebook(event, post.permalink_url));
      acoes.append(a);
    }
    const painelFotos = montarPainelMidia(post, 'photo');
    const painelVideos = montarPainelMidia(post, 'video');
    if (fotos) {
      const b = el('button', 'btn-acao', `Fotos (${fotos})`);
      b.type = 'button'; b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-controls', painelFotos.id);
      b.addEventListener('click', () => {
        const aberto = b.getAttribute('aria-expanded') === 'true';
        b.setAttribute('aria-expanded', String(!aberto)); painelFotos.hidden = aberto;
      });
      acoes.append(b);
    }
    if (videos) {
      const b = el('button', 'btn-acao', `Vídeos (${videos})`);
      b.type = 'button'; b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-controls', painelVideos.id);
      b.addEventListener('click', () => {
        const aberto = b.getAttribute('aria-expanded') === 'true';
        b.setAttribute('aria-expanded', String(!aberto)); painelVideos.hidden = aberto;
      });
      acoes.append(b);
    }
    card.append(acoes, painelFotos, painelVideos);
    return card;
  }

  function renderizar() {
    const f = lerFiltros();
    const lista = STATE.filtrados;
    const listaEl = $('lista');
    listaEl.replaceChildren();
    STATE.visiveis = 0;
    setText('resultado-status', `${fmtNum(lista.length)} de ${fmtNum(STATE.posts.length)} publicações`);
    $('vazio').hidden = lista.length > 0;
    if (!lista.length) { $('carregar-mais').hidden = true; return; }
    acrescentar(f.termos);
  }

  function acrescentar(termos) {
    const listaEl = $('lista');
    const fim = Math.min(STATE.visiveis + STATE.LOTE, STATE.filtrados.length);
    const frag = document.createDocumentFragment();
    for (let i = STATE.visiveis; i < fim; i++) frag.append(montarCard(STATE.filtrados[i], termos));
    listaEl.append(frag);
    STATE.visiveis = fim;
    $('carregar-mais').hidden = STATE.visiveis >= STATE.filtrados.length;
    if (!$('carregar-mais').hidden) {
      $('carregar-mais').textContent = `Carregar mais publicações (${fmtNum(STATE.filtrados.length - STATE.visiveis)} restantes)`;
    }
  }

  function executarBusca() {
    const f = lerFiltros();
    STATE.filtrados = filtrar(f);
    const ordem = $('ordem').value;
    STATE.filtrados.sort((a, b) => ordem === 'asc' ? a.creation_time - b.creation_time : b.creation_time - a.creation_time);
    renderizar();
  }

  function limparFiltros() {
    $('form-busca').reset();
    executarBusca();
  }

  function aplicarFiltroPor(campo, id) {
    const chk = document.querySelector(`input[name="${campo === 'temas' ? 'tema' : 'regiao'}"][value="${id}"]`);
    if (chk) chk.checked = true;
    executarBusca();
    $('resultados').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function baixar(conteudo, nome, mime) {
    const blob = new Blob([conteudo], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = el('a'); a.href = url; a.download = nome;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportar(tipo) {
    const linhas = STATE.filtrados.map((p) => {
      const fotos = (p.midias || []).filter((m) => m.tipo === 'photo').length;
      const videos = (p.midias || []).filter((m) => m.tipo === 'video').length;
      return {
        post_id: p.post_id, data_iso_sp: p.data_iso_sp, texto: p.texto,
        permalink_url: p.permalink_url, temas: p.temas, regioes: p.regioes,
        fotos, videos, links_externos: p.links_externos, atores: p.atores,
        reacoes: p.reacoes, compartilhamentos: p.compartilhamentos
      };
    });
    if (tipo === 'jsonl') {
      baixar(linhas.map((r) => JSON.stringify(r)).join('\n') + '\n', 'kayo-amado-filtrado.jsonl', 'application/x-ndjson;charset=utf-8');
    } else {
      const cols = ['post_id', 'data_iso_sp', 'texto', 'permalink_url', 'temas', 'regioes', 'fotos', 'videos', 'links_externos', 'atores', 'reacoes', 'compartilhamentos'];
      const csvCell = (v) => '"' + String(Array.isArray(v) ? v.join(' | ') : (v ?? '')).replace(/"/g, '""') + '"';
      const csv = [cols.join(',')].concat(linhas.map((r) => cols.map((c) => csvCell(r[c])).join(','))).join('\r\n');
      baixar('\ufeff' + csv, 'kayo-amado-filtrado.csv', 'text/csv;charset=utf-8');
    }
  }

  const VERSAO_DADOS = '20261227a';

  async function carregarDados() {
    if (window.__KAYO_DADOS__) return window.__KAYO_DADOS__;
    const [statsRes, idxRes, idsRes] = await Promise.all([
      fetch(`dados/estatisticas.json?v=${VERSAO_DADOS}`, { cache: 'no-store' }),
      fetch(`dados/posts-index.json?v=${VERSAO_DADOS}`, { cache: 'no-store' }),
      fetch(`dados/midia-drive-ids.json?v=${VERSAO_DADOS}`, { cache: 'no-store' }).catch(() => null)
    ]);
    if (!statsRes.ok || !idxRes.ok) throw new Error('Não foi possível carregar os dados do acervo');
    return {
      stats: await statsRes.json(),
      idx: await idxRes.json(),
      driveIds: idsRes && idsRes.ok ? await idsRes.json() : {}
    };
  }

  async function init() {
    try {
      const dados = await carregarDados();
      STATE.stats = dados.stats;
      STATE.posts = (dados.idx || {}).posts || [];
      STATE.temas = STATE.stats.temas || [];
      STATE.regioes = STATE.stats.regioes || [];
      STATE.driveIds = dados.driveIds || {};
      STATE.localBase = dados.localBase || null;

      montarKpis(STATE.stats.totais);
      montarTabelaAnos(STATE.stats.por_ano);
      montarTabelaTemas(STATE.temas);
      montarTabelaRegioes(STATE.regioes);
      montarChips();

      const mapeados = new Set(Object.keys(STATE.driveIds)).size;
      const aviso = $('aviso-midia');
      if (STATE.localBase) {
        aviso.hidden = true;
      } else if (mapeados === 0) {
        aviso.hidden = false;
        aviso.textContent = 'Os links de download das fotos e vídeos serão ativados após a publicação da pasta de mídias no Google Drive e a geração do mapa de IDs (scripts/gerar_mapa_drive.py). Até lá, use "Abrir publicação" para acessar o conteúdo original no Facebook.';
      }

      $('form-busca').addEventListener('submit', (e) => { e.preventDefault(); executarBusca(); });
      $('limpar').addEventListener('click', limparFiltros);
      $('vazio-limpar').addEventListener('click', limparFiltros);
      $('ordem').addEventListener('change', executarBusca);
      $('carregar-mais').addEventListener('click', () => acrescentar(lerFiltros().termos));
      $('exportar-jsonl').addEventListener('click', () => exportar('jsonl'));
      $('exportar-csv').addEventListener('click', () => exportar('csv'));

      executarBusca();
    } catch (err) {
      setText('resultado-status', 'Erro ao carregar o banco de dados: ' + err.message);
      setText('hero-meta', 'Verifique se a pasta site/ foi publicada completa (incluindo dados/ e assets/).');
    }
  }

  init();
})();
