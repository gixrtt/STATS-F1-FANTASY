/* STATS FANTASY F1 — almanaque da Fórmula 1 Fantasy (1950–2025).
   App em JS puro com roteamento por hash. Dados: data/historia.json (extraídos dos PDFs oficiais da categoria). */
(() => {
'use strict';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = (n, d = 0) => Number(n).toLocaleString('pt-BR', {minimumFractionDigits: d, maximumFractionDigits: d});
const ord = n => n + 'º';
const MEM = new Map(); // estado só em memória (a prévia não permite armazenamento do navegador)
const store = { get(k, d) { return MEM.has(k) ? MEM.get(k) : d; }, set(k, v) { MEM.set(k, v); } };
const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

let H; // dados
const X = {}; // índices

/* ---------------- ÍNDICES ---------------- */
function index(data) {
  H = data;
  X.P = Object.fromEntries(H.P.map(p => [p.id, p]));
  X.C = Object.fromEntries(H.C.map(c => [c.id, c]));
  X.E = Object.fromEntries(H.E.map(e => [e.id, e]));
  X.G = Object.fromEntries(H.G.map(g => [g.id, g]));
  // por piloto: vitórias e poles por GP
  X.pGP = {}; X.cGP = {};
  for (const g of H.G) {
    for (const [pid, n] of g.vit) ((X.pGP[pid] ??= {})[g.id] ??= {v: 0, p: 0}).v = n;
    for (const [pid, n] of g.pol) ((X.pGP[pid] ??= {})[g.id] ??= {v: 0, p: 0}).p = n;
    for (const [cid, n] of g.polc) (X.cGP[cid] ??= {})[g.id] = n;
  }
  // rankings
  const rk = (arr, f) => { const s = arr.filter(x => x[f]).sort((a, b) => b[f] - a[f]); const m = {}; let pos = 0, prev = null; s.forEach((x, i) => { if (x[f] !== prev) pos = i + 1; prev = x[f]; m[x.id] = pos; }); return m; };
  X.rank = {v: rk(H.P, 'v'), p: rk(H.P, 'p'), pod: rk(H.P, 'pod'), gp: rk(H.P, 'gp')};
  X.rankC = {v: rk(H.C, 'v'), p: rk(H.C, 'p')};
  // nações
  X.N = {};
  for (const p of H.P) {
    const n = X.N[p.nac] ??= {code: p.nac, iso: p.iso, pilotos: 0, venc: 0, v: 0, p: 0, pod: 0, gp: 0, camp: 0, vice: 0, cons: 0, vc: 0, pc: 0};
    n.pilotos++; if (p.v) n.venc++;
    n.v += p.v || 0; n.p += p.p || 0; n.pod += p.pod || 0; n.gp += p.gp || 0;
    if (p.camp) n.camp++; n.vice += (p.vice || []).length;
  }
  for (const c of H.C) { const n = X.N[c.nac] ??= {code: c.nac, iso: c.iso, pilotos: 0, venc: 0, v: 0, p: 0, pod: 0, gp: 0, camp: 0, vice: 0, cons: 0, vc: 0, pc: 0}; n.cons++; n.vc += c.v || 0; n.pc += c.p || 0; }
  // recordes por entidade
  X.recOf = {};
  for (const [grp, list] of [['Pilotos', H.RP], ['Construtores', H.RC]]) for (const [, cats] of list) for (const [title, items] of cats) for (const it of items) (X.recOf[it.r] ??= []).push({grp, title, ...it});
  X.lastYear = H.T[H.T.length - 1];
  X.Gn = Object.fromEntries(H.G.map(g => [norm(gName(g)), g.id]));
  // temporadas: posição de cada piloto/construtor nas classificações
  X.pS = {}; X.cS = {};
  X.eqToCid = {};
  for (const c of H.C) { X.eqToCid[norm(c.nome)] = c.id; X.eqToCid[norm(c.id)] = c.id; }
  X.cByLen = H.C.slice().sort((a, b) => b.nome.length - a.nome.length);
  for (const [y, z] of Object.entries(H.Z || {})) {
    (z.d || []).forEach(([id, eq, pts], i) => (X.pS[id] ??= []).push({ano: +y, pos: i + 1, eq, pts, v: (z.vit || []).find(x => x[0] === id)?.[1] || 0, p: (z.pol || []).find(x => x[0] === id)?.[1] || 0, pod: (z.pod || []).find(x => x[0] === id)?.[1] || 0}));
    (z.c || []).forEach(([nome, cid, pts], i) => {
      if (cid && X.C[cid]) {
        X.eqToCid[norm(nome)] ??= cid;
        (X.cS[cid] ??= []).push({ano: +y, pos: i + 1, nome, pts});
      }
    });
  }
  buildExtraStats();
}

function buildExtraStats() {
  // 1. Pódios de pilotos e construtores por GP (a partir de H.Z[y].r + fallback de equipe via z.d e D.fichas)
  const podP = {}, podC = {}, gpEd = {};
  X.cPodGP = {};
  for (const p of H.P) {
    if (X.pGP[p.id]) for (const g of Object.values(X.pGP[p.id])) delete g.pod;
  }
  // mapa auxiliar: fichas de equipe por ano -> piloto -> cid e lista de pilotos por ano
  const fichaByYear = {};
  if (D?.fichas) {
    for (const [cid, f] of Object.entries(D.fichas)) {
      for (const [y, , , L] of f.anos || []) {
        const fy = (fichaByYear[y] ??= {drvTeam: {}, drivers: []});
        for (const [nac, pid, n, dp] of L || []) {
          if (pid) fy.drvTeam[pid] ??= cid;
          if (n) fy.drvTeam[norm(n)] ??= cid;
          fy.drivers.push({id: pid || null, name: n || '', nac: nac || X.P[pid]?.nac || '', pos: dp || null, cid});
        }
      }
    }
  }
  let raceSeasons = 0, totalRaces = 0;
  for (const [yStr, z] of Object.entries(H.Z || {})) {
    const y = +yStr;
    const drvTeam = {...(fichaByYear[y]?.drvTeam || {})};
    for (const [id, eq] of z.d || []) {
      if (eq) {
        drvTeam[id] = eq;
        if (X.P[id]) drvTeam[norm(pRaw(X.P[id]))] = eq;
      }
    }
    if (!z.r || !z.r.length) continue;
    raceSeasons++;
    for (const r of z.r) {
      totalRaces++;
      const gid = resolveGP(r.gp);
      if (!gid) continue;
      gpEd[gid] = (gpEd[gid] || 0) + 1;
      for (let k = 0; k < 3; k++) {
        const slot = r.pod?.[k];
        if (!slot || !slot[0]) continue;
        const pid = slot[0];
        const pe = ((podP[gid] ??= {})[pid] ??= {ref: pid, n: 0, p1: 0, p2: 0, p3: 0});
        pe.n++; if (k === 0) pe.p1++; else if (k === 1) pe.p2++; else pe.p3++;
        if (X.P[pid]) {
          const pg = ((X.pGP[pid] ??= {})[gid] ??= {v: 0, p: 0, pod: 0});
          pg.pod = (pg.pod || 0) + 1;
        }
        const eq = slot[1] || drvTeam[pid] || drvTeam[norm(pid)] || (X.P[pid] ? drvTeam[norm(pRaw(X.P[pid]))] : '') || '';
        const cid = resolveCid(eq, z) || 'raw:Não informado';
        const ce = ((podC[gid] ??= {})[cid] ??= {ref: cid, n: 0, p1: 0, p2: 0, p3: 0});
        ce.n++; if (k === 0) ce.p1++; else if (k === 1) ce.p2++; else ce.p3++;
        if (X.C[cid]) {
          const cg = ((X.cPodGP[cid] ??= {})[gid] ??= {n: 0, p1: 0, p2: 0, p3: 0});
          cg.n++; if (k === 0) cg.p1++; else if (k === 1) cg.p2++; else cg.p3++;
        }
      }
    }
  }
  const sortPod = obj => Object.values(obj || {}).sort((a, b) => b.n - a.n || b.p1 - a.p1 || b.p2 - a.p2 || b.p3 - a.p3 || String(a.ref).localeCompare(String(b.ref), 'pt'));
  X.gpPodP = {}; X.gpPodC = {}; X.gpPodEd = gpEd;
  for (const g of H.G) {
    X.gpPodP[g.id] = sortPod(podP[g.id]);
    X.gpPodC[g.id] = sortPod(podC[g.id]);
  }
  X.gpPodMeta = {seasons: raceSeasons, races: totalRaces};

  // 2. Países dos pilotos por temporada (dois modos: 'all' = top 10 + corridas/líderes + fichas; 'top10' = só z.d)
  const yearsSet = new Set([...H.T.map(t => t.ano), ...Object.keys(H.Z || {}).map(Number), ...Object.keys(fichaByYear).map(Number)]);
  const years = [...yearsSet].filter(Boolean).sort((a, b) => a - b);
  X.natSeason = {years, all: {}, top10: {}};
  const addDrv = (map, pid, rawName, rawNac, pos) => {
    const p = pid && X.P[pid] ? X.P[pid] : null;
    const nac = p?.nac || rawNac || '';
    if (!nac) return;
    const key = p ? 'id:' + p.id : 'nm:' + norm(rawName || pid || '');
    if (!key || key === 'nm:') return;
    const prev = map.get(key);
    if (!prev) {
      map.set(key, {id: p?.id || null, name: p ? pRaw(p) : (rawName || pid), nac, iso: p?.iso || H.ISO?.[nac] || '', pos: pos ?? null});
    } else if (pos != null && (prev.pos == null || pos < prev.pos)) {
      prev.pos = pos;
    }
  };
  const summarize = map => {
    const byNac = {};
    for (const d of map.values()) {
      const g = (byNac[d.nac] ??= {code: d.nac, iso: d.iso || H.ISO?.[d.nac] || '', count: 0, drivers: []});
      g.count++;
      g.drivers.push(d);
    }
    const list = Object.values(byNac).sort((a, b) => b.count - a.count || countryName(a.code).localeCompare(countryName(b.code), 'pt'));
    list.forEach(g => g.drivers.sort((a, b) => (a.pos ?? 999) - (b.pos ?? 999) || a.name.localeCompare(b.name, 'pt')));
    return {totalDrivers: map.size, totalCountries: list.length, list, byCode: byNac};
  };
  for (const y of years) {
    const z = H.Z?.[y];
    const mAll = new Map(), mTop = new Map();
    if (z?.d) {
      z.d.forEach(([id, , ], i) => {
        addDrv(mTop, id, id, '', i + 1);
        addDrv(mAll, id, id, '', i + 1);
      });
    }
    if (z?.r) {
      for (const r of z.r) {
        for (const slot of r.pod || []) if (slot?.[0]) addDrv(mAll, slot[0], slot[0], '', null);
        if (r.pole?.[0]) addDrv(mAll, r.pole[0], r.pole[0], '', null);
      }
    }
    for (const k of ['vit', 'pol', 'pod']) {
      for (const [id] of z?.[k] || []) addDrv(mAll, id, id, '', null);
    }
    for (const d of fichaByYear[y]?.drivers || []) {
      addDrv(mAll, d.id, d.name, d.nac, d.pos);
    }
    X.natSeason.all[y] = summarize(mAll);
    X.natSeason.top10[y] = summarize(mTop);
  }
}

/* ---------------- HELPERS DE UI ---------------- */
const countryName = code => H.PAIS[code] || code || '';
const flg = (iso, code, title) => iso ? `<img class="flg" src="https://flagcdn.com/w40/${esc(iso)}.png" alt="" width="20" height="14" loading="lazy" title="${esc(title || countryName(code))}">` : '';
const nat = (iso, code) => `${flg(iso, code)}<a href="#/nacao/${esc(code)}" class="natcode" title="${esc(countryName(code))}">${esc(code)}</a>`;
const champCls = x => x?.camp === 'ativo' ? 'ch-a' : x?.camp === 'ex' ? 'ch-x' : '';
const pRaw = p => p ? `${p.n ? p.n + ' ' : ''}${p.s}` : '—';
const pName = p => esc(pRaw(p));
const pLink = (id, short) => { const p = X.P[id]; if (!p) return esc(id || '—'); return `<a href="#/piloto/${p.id}" class="${champCls(p)}">${short ? esc(p.s) : pName(p)}</a>`; };
const pCell = id => { const p = X.P[id]; if (!p) return '—'; return `${flg(p.iso, p.nac)} ${pLink(id)}`; };
const cLink = id => { const c = X.C[id]; if (!c) return esc(id || '—'); return `<a href="#/construtor/${c.id}" class="${champCls(c)}">${esc(c.nome)}</a>`; };
const cCell = id => { const c = X.C[id]; if (!c) return '—'; return `${flg(c.iso, c.nac)} ${cLink(id)}`; };
const eLink = id => { const e = X.E[id]; if (!e) return esc(id || '—'); return `<a href="#/motor/${e.id}" class="${champCls(e)}">${esc(e.nome)}</a>`; };
const eCell = id => { const e = X.E[id]; if (!e) return id === '—' ? '<span class="muted">Não houve</span>' : '—'; return `${flg(e.iso, e.nac)} ${eLink(id)}`; };
const gName = g => g.nome.replace(/^GP (da|de|do|dos|das) /, '');
const gLink = (id, txt) => { const g = X.G[id]; if (!g) return esc(id); return `<a href="#/gp/${g.id}">${esc(txt ?? g.nome)}</a>`; };
const gCell = id => { const g = X.G[id]; return g ? `${flg(g.iso, '', g.nome)} ${gLink(id)}` : esc(id); };
const posCls = p => p === 1 ? 'hl1' : p === 2 ? 'hl2' : p === 3 ? 'hl3' : '';
const initials = p => ((p.n || '')[0] || '') + (p.s || '')[0];
const NAT_COLORS = {ITA: '#C8102E', GBR: '#012169', ALE: '#222', FRA: '#0055A4', AUT: '#C8102E', AUS: '#00843D', BRA: '#009739', ARG: '#5DA9E9', JAP: '#BC002D', FIN: '#003580', LUX: '#00A1DE', CHL: '#D52B1E', ESP: '#C60B1E', HOL: '#FF6A13', SUE: '#006AA7', EUA: '#3C3B6E', CAN: '#D80621', SUI: '#D52B1E', BEL: '#C8A200', MON: '#CE1126'};
const pBadge = (id, size = '') => { const p = X.P[id]; return `<span class="badge ${size}" style="--c:${NAT_COLORS[p.nac] || '#176AC7'}" aria-hidden="true"><span>${esc(initials(p).toUpperCase())}</span></span>`; };
const yrs = a => (a || []).join(', ');
const zP = x => X.P[x] ? pCell(x) : `<span>${esc(x)}</span>`;
const zC = (nome, cid) => X.C[cid] ? `${flg(X.C[cid].iso, X.C[cid].nac)} <a href="#/construtor/${cid}">${esc(nome)}</a>` : esc(nome);
const GAL = {holanda: 'paises baixos', singapura: 'cingapura', 'reino unido': 'gra-bretanha', 'gra bretanha': 'gra-bretanha', chequia: 'tchequia', 'republica tcheca': 'tchequia'};
const resolveGP = n => {
  if (!n) return null;
  const k0 = norm(n).trim();
  const k1 = k0.replace(/^gp\s+(da|de|do|dos|das)\s+/, '').trim();
  return X.Gn[GAL[k1] || k1] || X.Gn[GAL[k0] || k0] || null;
};
const resolveCid = (eq, z) => {
  if (!eq) return null;
  const raw = String(eq).trim();
  if (!raw || raw === '—' || raw === '-') return null;
  if (X.C[raw]) return raw;
  const k = norm(raw);
  if (z?.c) {
    const hit = z.c.find(([nm, cid]) => cid && X.C[cid] && norm(nm) === k);
    if (hit) return hit[1];
  }
  if (X.eqToCid[k]) return X.eqToCid[k];
  const alias = {caterham: 'catherham'};
  for (const [a, b] of Object.entries(alias)) {
    if (k.startsWith(a) && X.C[b]) return b;
  }
  for (const c of X.cByLen) {
    const cn = norm(c.nome);
    if (k === cn || k.startsWith(cn + ' ') || k.startsWith(cn + '-') || k.startsWith(cn + '/')) return c.id;
  }
  for (const c of X.cByLen) {
    const cn = norm(c.nome);
    if (cn.length >= 4 && k.includes(cn)) return c.id;
  }
  return 'raw:' + raw;
};
const cRawName = ref => X.C[ref] ? X.C[ref].nome : String(ref || '').replace(/^raw:/, '');
const cLinkAny = ref => X.C[ref] ? cLink(ref) : `<span>${esc(cRawName(ref))}</span>`;
const cCellAny = ref => X.C[ref] ? cCell(ref) : `<span>${esc(cRawName(ref))}</span>`;
const pRawAny = ref => X.P[ref] ? pRaw(X.P[ref]) : String(ref || '—');
const pLinkAny = ref => X.P[ref] ? pLink(ref) : `<span>${esc(ref || '—')}</span>`;
const pCellAny = ref => X.P[ref] ? pCell(ref) : `<span>${esc(ref || '—')}</span>`;
const zG = n => { const id = X.Gn[GAL[norm(n)] || norm(n)]; return id ? `${flg(X.G[id].iso, '', X.G[id].nome)} <a href="#/gp/${id}">${esc(n)}</a>` : esc(n); };
const yLink = y => H.Z?.[y] ? `<a href="#/temporada/${y}">${y}</a>` : String(y);
const pct = (a, b) => b ? fmt(a / b * 100, 1) + '%' : '—';
const champLegend = () => `<span class="legend"><span class="ch-a">■ Campeão do mundo em atividade</span> <span class="ch-x">■ Campeão do mundo (não ativo)</span></span>`;

function graph(values, labels, opts = {}) {
  const vals = values.map(v => v ?? 0);
  const max = Math.max(1, ...vals);
  return `<div class="graph" role="img" aria-label="${esc(opts.label || 'Gráfico')}">` + vals.map((v, i) => {
    const cls = opts.ranks ? (opts.ranks[i] === 1 ? 'g1' : opts.ranks[i] === 2 ? 'g2' : opts.ranks[i] === 3 ? 'g3' : '') : '';
    const h = v ? Math.max(3, Math.round(v / max * 86)) : 2;
    return `<div class="graphcol ${cls}" title="${esc(opts.titles ? opts.titles[i] : labels[i])}: ${fmt(v)}"><span class="num">${v ? fmt(v) : '–'}</span><div class="bar" style="height:${h}px"></div><span class="lbl">${esc(labels[i])}</span></div>`;
  }).join('') + `</div>`;
}

function sortableTables(root) {
  $$('table.datatable[data-sortable]', root).forEach(tbl => {
    $$('thead th[data-sort]', tbl).forEach((th, _, all) => {
      th.tabIndex = 0;
      const go = () => {
        const idx = [...th.parentNode.children].indexOf(th);
        const type = th.dataset.sort; const dir = th.classList.contains('desc') ? 'asc' : 'desc';
        all.forEach(x => x.classList.remove('asc', 'desc')); th.classList.add(dir);
        const tb = tbl.tBodies[0]; const rows = [...tb.rows];
        rows.sort((a, b) => {
          const A = a.cells[idx].dataset.v ?? a.cells[idx].textContent, B = b.cells[idx].dataset.v ?? b.cells[idx].textContent;
          const r = type === 'n' ? (parseFloat(A) || 0) - (parseFloat(B) || 0) : String(A).localeCompare(String(B), 'pt');
          return dir === 'asc' ? r : -r;
        });
        rows.forEach(r => tb.appendChild(r));
      };
      th.addEventListener('click', go); th.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    });
  });
}

function setChrome(title, left, right, tab) {
  $('#pageTitle').textContent = title;
  document.title = title === 'STATS FANTASY F1' ? title : `${title} — STATS FANTASY F1`;
  const L = $('#navLeft'), Rr = $('#navRight');
  if (left) { L.href = left.href; L.textContent = '« ' + left.text; } else { L.removeAttribute('href'); L.textContent = ''; }
  if (right) { Rr.href = right.href; Rr.textContent = right.text + ' »'; } else { Rr.removeAttribute('href'); Rr.textContent = ''; }
  $$('#mainTabs a').forEach(a => a.classList.toggle('active', a.dataset.tab === tab));
}
const neigh = (list, id, href, label) => { const i = list.findIndex(x => x.id === id); const a = list[i - 1], b = list[i + 1]; return [a && {href: href(a), text: label(a)}, b && {href: href(b), text: label(b)}]; };

/* ---------------- INÍCIO ---------------- */
function buildFacts() {
  const out = [];
  for (const [grp, list, base] of [['Pilotos', H.RP, 'pilotos'], ['Construtores', H.RC, 'construtores']]) for (const [, cats] of list) for (const [title, items] of cats) {
    const it = items[0]; const who = grp === 'Pilotos' ? pName(X.P[it.r]) : X.C[it.r].nome;
    out.push({text: `${title}: ${it.v} — ${who}${it.x && it.x.length < 30 ? ` (${it.x})` : ''}`, href: `#/recordes/${base}`});
  }
  const seed = Math.floor(Date.now() / 864e5);
  const pick = []; for (let i = 0; i < 7; i++) pick.push(out[(seed * 7 + i * 5) % out.length]);
  return [...new Map(pick.map(x => [x.text, x])).values()];
}

function pageHome() {
  const T = X.lastYear;
  setChrome('STATS FANTASY F1', null, null, 'home');
  const facts = buildFacts();
  const ativos = H.P.filter(p => p.camp === 'ativo').sort((a, b) => (b.v || 0) - (a.v || 0));
  const seed = Math.floor(Date.now() / 864e5);
  const winners = H.P.filter(p => p.v >= 5);
  const pd = winners[seed % winners.length];
  const cons = H.C.filter(c => c.v >= 5); const cd = cons[(seed * 3) % cons.length];
  const pdGP = Object.entries(X.pGP[pd.id] || {}).filter(([, x]) => x.v).sort((a, b) => b[1].v - a[1].v).slice(0, 12);
  const top = (f, n = 5) => H.P.filter(p => p[f]).sort((a, b) => b[f] - a[f]).slice(0, n);
  const recentT = H.T.slice(-12).reverse();
  return `
  <div class="home">
    <div>
      <div class="homebloc">
        <h4>Você <b>sabia?</b></h4>
        <ul class="list">${facts.map(f => `<li><a href="${f.href}">${esc(f.text)}</a></li>`).join('')}</ul>
      </div>
      <div class="homebloc">
        <span class="label-right">${ativos.length} pilotos</span>
        <h4>Campeões do mundo <b>em atividade</b></h4>
        <div class="scroll-pane"><ul class="list">${ativos.map(p => `<li>${flg(p.iso, p.nac)}<a href="#/piloto/${p.id}" class="ch-a" style="flex:1">${pName(p)}</a><span>${fmt(p.v || 0)} vitórias · ${fmt(p.p || 0)} poles · ${fmt(p.pod || 0)} pódios</span></li>`).join('')}</ul></div>
      </div>
      <div class="homebloc">
        <span class="label-right"><a href="#/temporadas">${H.T.length} temporadas »</a></span>
        <h4>Campeões — <b>últimas temporadas</b></h4>
        <ul class="list">${H.T.slice().sort((a, b) => b.ano - a.ano).slice(0, 6).map(t => `<li><a href="#/temporada/${t.ano}" style="width:44px">${t.ano}</a><span style="flex:1;text-align:left">${t.cp ? pCell(t.cp) : '<span class="muted">Temporada cancelada</span>'}</span><span>${t.cc ? cCell(t.cc) : ''}</span></li>`).join('')}</ul>
        <p style="text-align:right;margin:6px 0 0"><a href="#/campeoes">Todos os campeões »</a> · <a href="#/recordes-temporada">Recordes de temporada »</a></p>
      </div>
      <div class="home-split">
        <div class="homebloc">
          <h4>Temporada <b><a href="#/temporada/${T.ano}">${T.ano}</a></b></h4>
          <ul class="list">
            <li>Campeão de pilotos<span>${T.cp ? pCell(T.cp) : '—'}</span></li>
            <li>Campeão de construtores<span>${T.cc ? cCell(T.cc) : '—'}</span></li>
            <li>Vice-campeão de pilotos<span>${T.vp ? pCell(T.vp) : '—'}</span></li>
            <li>Vice de construtores<span>${T.vc ? cCell(T.vc) : '—'}</span></li>
            <li>Motor campeão<span>${T.mot ? eCell(T.mot) : '—'}</span></li>
          </ul>
          <p class="age" style="margin-top:6px"><a href="#/temporada/${T.ano}">Classificação, corrida a corrida e líderes »</a></p>
        </div>
        <div class="homebloc">
          <h4>Os <b>números</b></h4>
          <ul class="list col2">
            <li><a href="#/pilotos">${fmt(H.P.length)} pilotos</a></li>
            <li><a href="#/construtores">${H.C.length} construtores</a></li>
            <li><a href="#/motores">${H.E.length} motores</a></li>
            <li><a href="#/gps">${H.G.length} GPs</a></li>
            <li><a href="#/nacoes">${Object.keys(X.N).length} nações</a></li>
            <li><a href="#/estatisticas/vitorias">${H.P.filter(p => p.v).length} vencedores</a></li>
            <li><a href="#/paises-temporada">Países por temporada</a></li>
            <li><a href="#/gps/podios-pilotos">Pódios pilotos / GP</a></li>
            <li><a href="#/gps/podios-construtores">Pódios construt. / GP</a></li>
          </ul>
        </div>
      </div>
    </div>

    <aside>
      <div class="box2">
        <div class="border-top">
          <h4>Os <b>maiores</b></h4>
          <div>
            <h5>Vitórias</h5><ul>${top('v').map(p => `<li>• ${pLink(p.id)} <span class="age">(${p.v})</span></li>`).join('')}</ul>
            <h5>Pole-positions</h5><ul>${top('p').map(p => `<li>• ${pLink(p.id)} <span class="age">(${p.p})</span></li>`).join('')}</ul>
            <h5>Pódios</h5><ul>${top('pod').map(p => `<li>• ${pLink(p.id)} <span class="age">(${p.pod})</span></li>`).join('')}</ul>
            <h5>Grandes Prêmios</h5><ul>${top('gp').map(p => `<li>• ${pLink(p.id)} <span class="age">(${p.gp})</span></li>`).join('')}</ul>
            <h5>Construtores — vitórias</h5><ul>${H.C.filter(c => c.v).sort((a, b) => b.v - a.v).slice(0, 5).map(c => `<li>• ${cLink(c.id)} <span class="age">(${c.v})</span></li>`).join('')}</ul>
          </div>
        </div>
        <div class="border-top">
          <h4><b>Procurar</b></h4>
          <div class="search-wrap">
            <input id="searchBox" type="search" placeholder="Piloto, equipe, motor, GP, país…" aria-label="Procurar" autocomplete="off">
            <ul class="search-results" id="searchResults" role="listbox"></ul>
          </div>
        </div>
      </div>
    </aside>
  </div>

  <div class="homebottom">
    <div class="homebottomcol1">
      <div class="homecard">
        <h5>O piloto do dia</h5>
        <h5><b>${pLink(pd.id)}</b></h5>
        <div style="display:flex;gap:10px;margin-top:8px">
          ${pBadge(pd.id, 'lg')}
          <div style="font-size:12px;line-height:1.55">
            ${flg(pd.iso, pd.nac)} <b>${esc(countryName(pd.nac))}</b><br>
            ${fmt(pd.gp || 0)} GPs disputados<br>
            ${fmt(pd.v || 0)} vitórias · ${fmt(pd.p || 0)} poles<br>
            ${fmt(pd.pod || 0)} pódios<br>
            ${pd.tit ? `Campeão: ${yrs(pd.tit)}` : pd.camp ? 'Campeão do mundo' : ''}${pd.vice ? `<br>Vice: ${yrs(pd.vice)}` : ''}
          </div>
        </div>
      </div>
      <div class="homecard">
        <h5>Vitórias de ${pLink(pd.id)} <b>por Grande Prêmio</b></h5>
        ${pdGP.length ? graph(pdGP.map(([, x]) => x.v), pdGP.map(([g]) => (X.G[g].iso || '').toUpperCase() || gName(X.G[g]).slice(0, 3)), {label: 'Vitórias por GP', titles: pdGP.map(([g]) => X.G[g].nome)}) : '<p class="muted">Sem vitórias por GP registradas.</p>'}
        <div class="graphlegend">Cada barra é um Grande Prêmio (passe o mouse para ver o nome)</div>
      </div>
    </div>
    <div class="box2">
      <div class="border-top">
        <h4>Construtor <b>do dia</b></h4>
        <ul><li>${flg(cd.iso, cd.nac)} ${cLink(cd.id)}</li><li>• ${fmt(cd.v || 0)} vitórias · ${fmt(cd.p || 0)} poles</li>${cd.vice ? `<li>• ${cd.vice.length} vice-campeonato(s)</li>` : ''}${cd.tit ? `<li>• Títulos: ${yrs(cd.tit)}</li>` : ''}</ul>
      </div>
      <div class="border-top">
        <h4>Motores <b>campeões</b></h4>
        <ul>${recentT.slice(0, 6).map(t => `<li>${t.ano} · ${X.E[t.mot] ? eLink(t.mot) : '<span>Não houve</span>'}</li>`).join('')}</ul>
      </div>
    </div>
  </div>`;
}

/* ---------------- ESTATÍSTICAS ---------------- */
const STAT_CATS = [
  ['Pilotos', [['vitorias', 'Vitórias'], ['poles', 'Pole-positions'], ['podios', 'Pódios'], ['gps', 'Grandes Prêmios disputados'], ['vices', 'Vice-campeonatos'], ['pct-vitorias', '% de vitórias'], ['gp-nacional-vitorias', 'Vitórias em GP nacional'], ['gp-nacional-poles', 'Poles em GP nacional'], ['gp-nacional-podios', 'Pódios em GP nacional']]],
  ['Construtores', [['con-vitorias', 'Vitórias'], ['con-poles', 'Pole-positions'], ['con-vices', 'Vice-campeonatos']]],
  ['Motores', [['mot-vitorias', 'Vitórias (desde 1960)'], ['mot-titulos', 'Títulos de construtores']]],
  ['Nações', [['nac-vitorias', 'Vitórias'], ['nac-pilotos', 'Pilotos']]]
];
function pageEstatisticas(cat = 'vitorias') {
  const all = STAT_CATS.flatMap(([g, l]) => l.map(x => [...x, g])); const cur = all.find(x => x[0] === cat) || all[0];
  const i = all.indexOf(cur), pv = all[i - 1], nx = all[i + 1];
  setChrome(`Estatísticas · ${cur[2]} · ${cur[1]}`, pv && {href: `#/estatisticas/${pv[0]}`, text: pv[1]}, nx && {href: `#/estatisticas/${nx[0]}`, text: nx[1]}, 'estatisticas');
  const menu = `<div class="statcat">${STAT_CATS.map(([g, l]) => `<h5>${g}</h5>${l.map(([k, n]) => `<a href="#/estatisticas/${k}" class="${k === cur[0] ? 'on' : ''}">${n}</a>`).join('')}`).join('')}</div>`;
  let rows = [], cols = ['Total', 'Detalhe'], note = champLegend();
  const P = f => H.P.filter(p => p[f]).map(p => ({who: pCell(p.id), v: p[f], extra: p.gp ? `${fmt(p.gp)} GPs` : ''}));
  switch (cur[0]) {
    case 'vitorias': rows = H.P.filter(p => p.v).map(p => ({who: pCell(p.id), v: p.v, extra: p.gp ? `${pct(p.v, p.gp)} dos ${fmt(p.gp)} GPs` : ''})); break;
    case 'poles': rows = H.P.filter(p => p.p).map(p => ({who: pCell(p.id), v: p.p, extra: p.gp ? `${pct(p.p, p.gp)} dos ${fmt(p.gp)} GPs` : ''})); break;
    case 'podios': rows = H.P.filter(p => p.pod).map(p => ({who: pCell(p.id), v: p.pod, extra: p.gp ? `${pct(p.pod, p.gp)} dos ${fmt(p.gp)} GPs` : ''})); break;
    case 'gps': rows = H.P.filter(p => p.gp).map(p => ({who: pCell(p.id), v: p.gp, extra: `${fmt(p.v || 0)} V · ${fmt(p.p || 0)} P · ${fmt(p.pod || 0)} pód.`})); cols = ['GPs', 'V · Poles · Pódios']; break;
    case 'vices': rows = H.P.filter(p => p.vice).map(p => ({who: pCell(p.id), v: p.vice.length, extra: yrs(p.vice)})); cols = ['Vices', 'Temporadas']; break;
    case 'pct-vitorias': rows = H.P.filter(p => p.v && p.gp >= 20).map(p => ({who: pCell(p.id), v: +(p.v / p.gp * 100).toFixed(1), extra: `${p.v} em ${p.gp} GPs`})); cols = ['%', 'Vitórias / GPs']; note += ' · mínimo de 20 GPs'; break;
    case 'gp-nacional-vitorias': rows = P('vn'); cols = ['Vitórias', '']; rows.forEach(r => r.extra = ''); break;
    case 'gp-nacional-poles': rows = P('pn'); cols = ['Poles', '']; rows.forEach(r => r.extra = ''); break;
    case 'gp-nacional-podios': rows = P('podn'); cols = ['Pódios', '']; rows.forEach(r => r.extra = ''); break;
    case 'con-vitorias': rows = H.C.filter(c => c.v).map(c => ({who: cCell(c.id), v: c.v, extra: c.tit ? `${c.tit.length} título(s)` : ''})); cols = ['Vitórias', '']; break;
    case 'con-poles': rows = H.C.filter(c => c.p).map(c => ({who: cCell(c.id), v: c.p, extra: ''})); cols = ['Poles', '']; break;
    case 'con-vices': rows = H.C.filter(c => c.vice).map(c => ({who: cCell(c.id), v: c.vice.length, extra: yrs(c.vice)})); cols = ['Vices', 'Temporadas']; break;
    case 'mot-vitorias': rows = H.E.map(e => ({who: eCell(e.id), v: e.v, extra: e.tit.length ? `${e.tit.length} título(s)` : ''})); cols = ['Vitórias', '']; break;
    case 'mot-titulos': rows = H.E.filter(e => e.tit.length).map(e => ({who: eCell(e.id), v: e.tit.length, extra: yrs(e.tit)})); cols = ['Títulos', 'Temporadas']; note = 'Motores campeões de construtores 1960–2024 (lista não-oficial; em 2005 não houve campeão)'; break;
    case 'nac-vitorias': rows = Object.values(X.N).filter(n => n.v).map(n => ({who: `${flg(n.iso, n.code)} <a href="#/nacao/${n.code}">${esc(countryName(n.code))}</a>`, v: n.v, extra: `${n.venc} piloto(s) vencedor(es)`})); cols = ['Vitórias', '']; note = 'Soma das vitórias dos pilotos de cada nacionalidade'; break;
    case 'nac-pilotos': rows = Object.values(X.N).filter(n => n.pilotos).map(n => ({who: `${flg(n.iso, n.code)} <a href="#/nacao/${n.code}">${esc(countryName(n.code))}</a>`, v: n.pilotos, extra: `${n.camp} campeão(ões)`})); cols = ['Pilotos', '']; note = 'Pilotos com pelo menos um GP disputado'; break;
  }
  rows.sort((a, b) => b.v - a.v);
  return menu + `<p class="subtitle">${note}</p>` + statTable(rows, cols);
}
function statTable(rows, cols) {
  let pos = 0, prev = null;
  const hasExtra = cols[1];
  return `<div class="table-wrap" style="max-width:720px;margin:0 auto"><table class="datatable"><thead><tr><th class="n">#</th><th>Nome</th><th class="n">${cols[0]}</th>${hasExtra ? `<th>${cols[1]}</th>` : ''}</tr></thead><tbody>${
    rows.map((r, k) => { if (r.v !== prev) pos = k + 1; prev = r.v; return `<tr><td class="n ${posCls(pos)}">${pos}</td><td>${r.who}</td><td class="n"><b>${fmt(r.v, Number.isInteger(r.v) ? 0 : 1)}</b></td>${hasExtra ? `<td class="muted">${r.extra || ''}</td>` : ''}</tr>`; }).join('')
  }</tbody></table></div>`;
}

/* ---------------- RECORDES ---------------- */
function pageRecordes(kind = 'pilotos') {
  const isP = kind !== 'construtores';
  setChrome(`Recordes · ${isP ? 'Pilotos' : 'Construtores'}`, !isP && {href: '#/recordes/pilotos', text: 'Pilotos'}, isP && {href: '#/recordes/construtores', text: 'Construtores'}, 'recordes');
  const tabs = `<div class="contenttab">${[['pilotos', 'Pilotos'], ['construtores', 'Construtores']].map(([k, l]) => (k === kind || (k === 'pilotos' && isP)) ? `<span class="on">${l}</span>` : `<a href="#/recordes/${k}">${l}</a>`).join('')}</div>`;
  const list = isP ? H.RP : H.RC;
  const who = r => isP ? pCell(r) : cCell(r);
  return tabs + `<p class="subtitle">Recordes até a temporada 2024 · ${champLegend()}</p><div class="records">${list.map(([grp, cats]) => `
    <section class="recgroup"><h4><b>${esc(grp)}</b></h4>
    ${cats.map(([title, items]) => `<div class="rec"><div class="rect">${esc(title)}</div>${items.map(it => `<div class="reci"><span class="recv">${esc(it.v)}</span><span>${who(it.r)}${it.r2 ? ` <span class="muted">sobre</span> ${who(it.r2)}` : ''}${it.x ? ` <span class="muted">(${esc(it.x)})</span>` : ''}</span></div>`).join('')}</div>`).join('')}
    </section>`).join('')}</div>`;
}

/* ---------------- TEMPORADAS ---------------- */
const seasonTabs = (cur) => `<div class="contenttab">${[['temporadas', 'Lista de temporadas'], ['campeoes', 'Campeões e títulos'], ['recordes-temporada', 'Recordes de temporada'], ['paises-temporada', 'Países por temporada']].map(([k, l]) => k === cur ? `<span class="on">${l}</span>` : `<a href="#/${k}">${l}</a>`).join('')}</div>`;
function pageTemporadas(dec) {
  setChrome('Temporadas 1950–2024', null, null, 'temporadas');
  const decs = [...new Set(H.T.map(t => Math.floor(t.ano / 10) * 10))];
  const d = dec ? +dec : null;
  const tabs = `<div class="alpha"><a href="#/temporadas" class="${d ? '' : 'Fav'}">Todas</a>${decs.map(x => `<a href="#/temporadas/${x}" class="${d === x ? 'Fav' : ''}">${x}s</a>`).join('')}</div>`;
  const list = H.T.filter(t => !d || Math.floor(t.ano / 10) * 10 === d).slice().reverse();
  const margin = y => { const D = H.Z?.[y]?.d; return D && D[1] && D[0][2] != null && D[1][2] != null ? D[0][2] - D[1][2] : null; };
  return seasonTabs('temporadas') + tabs + `<p class="subtitle">Campeões e vices de cada ano, a partir das classificações finais do caderno (1950–2024) e dos documentos de vice-campeões. Clique no ano para ver a classificação completa, corrida a corrida e os líderes da temporada. Em 2005 a temporada foi cancelada após 13 GPs.</p>
  <div class="table-wrap"><table class="datatable seasons"><thead><tr><th class="n">Ano</th><th class="n">GPs</th><th>Campeão de pilotos</th><th class="n">Margem</th><th>Vice de pilotos</th><th>Campeão de construtores</th><th>Vice de construtores</th><th>Motor campeão</th></tr></thead><tbody>${
    list.map(t => { const m = margin(t.ano); return `<tr><td class="n"><b>${yLink(t.ano)}</b></td><td class="n">${H.Z?.[t.ano]?.n || ''}</td><td>${t.cp ? pCell(t.cp) : '<span class="muted">—</span>'}</td><td class="n muted">${m != null ? m + ' pts' : ''}</td><td>${t.vp ? pCell(t.vp) : '—'}</td><td>${t.cc ? cCell(t.cc) : '<span class="muted">—</span>'}</td><td>${t.vc ? cCell(t.vc) : '—'}</td><td>${t.mot ? eCell(t.mot) : '<span class="muted">—</span>'}</td></tr>`; }).join('')
  }</tbody></table></div>`;
}

function leaderList(title, rows, kind) {
  if (!rows || !rows.length) return '';
  const cell = kind === 'p' ? (x => zP(x)) : (x => esc(x));
  return `<div><h5>${title}</h5><div class="table-wrap"><table class="datatable"><tbody>${rows.map(([a, n]) => `<tr><td>${cell(a)}</td><td class="n"><b>${n}</b></td></tr>`).join('')}</tbody></table></div></div>`;
}
function pageTemporada(y) {
  const z = H.Z?.[y]; const t = H.T.find(x => x.ano === +y);
  if (!z || !t) return notFound();
  const years = Object.keys(H.Z).map(Number).sort((a, b) => a - b); const i = years.indexOf(+y);
  setChrome(`Temporada ${y}`, years[i - 1] && {href: `#/temporada/${years[i - 1]}`, text: years[i - 1]}, years[i + 1] && {href: `#/temporada/${years[i + 1]}`, text: years[i + 1]}, 'temporadas');
  const D = z.d || [], C = z.c || [];
  const mg = D[1] && D[0][2] != null && D[1][2] != null ? D[0][2] - D[1][2] : null;
  const mgc = C[1] && C[0][2] != null && C[1][2] != null ? C[0][2] - C[1][2] : null;
  const facts = `<fieldset class="facts" style="max-width:720px;margin:0 auto 12px">
    <div class="field"><div>Grandes Prêmios</div><div>${z.n || '—'}${z.obs ? ` · ${esc(z.obs)}` : ''}</div></div>
    <div class="field"><div>Campeão de pilotos</div><div>${t.cp ? pCell(t.cp) : '—'}${mg != null ? ` <span class="muted">· ${mg} pts de vantagem</span>` : ''}</div></div>
    <div class="field"><div>Vice de pilotos</div><div>${t.vp ? pCell(t.vp) : '—'}</div></div>
    <div class="field"><div>Campeão de construtores</div><div>${t.cc ? cCell(t.cc) : '—'}${mgc != null ? ` <span class="muted">· ${mgc} pts de vantagem</span>` : ''}</div></div>
    <div class="field"><div>Vice de construtores</div><div>${t.vc ? cCell(t.vc) : '—'}</div></div>
    <div class="field"><div>Motor campeão</div><div>${t.mot ? eCell(t.mot) : '—'}</div></div>
  </fieldset>`;
  const stD = D.length ? `<div><h5>Classificação de <b>pilotos</b> <span class="muted">(top ${D.length})</span></h5><div class="table-wrap"><table class="datatable"><thead><tr><th class="n">Pos.</th><th>Piloto</th><th>Equipe</th><th class="n">Pts</th></tr></thead><tbody>${D.map(([id, eq, pts], k) => `<tr><td class="n ${posCls(k + 1)}">${k + 1}</td><td>${zP(id)}</td><td class="muted">${esc(eq)}</td><td class="n"><b>${pts ?? '—'}</b></td></tr>`).join('')}</tbody></table></div></div>` : '';
  const stC = C.length ? `<div><h5>Classificação de <b>construtores</b> <span class="muted">(top ${C.length})</span></h5><div class="table-wrap"><table class="datatable"><thead><tr><th class="n">Pos.</th><th>Construtor</th><th class="n">Pts</th></tr></thead><tbody>${C.map(([nome, cid, pts], k) => `<tr><td class="n ${posCls(k + 1)}">${k + 1}</td><td>${zC(nome, cid)}</td><td class="n"><b>${pts ?? '—'}</b></td></tr>`).join('')}</tbody></table></div></div>` : '<div><p class="muted">Classificação de construtores não disponível no caderno.</p></div>';
  const races = z.r ? `<div class="separator"></div><h5>Corrida a <b>corrida</b></h5><div class="table-wrap"><table class="datatable"><thead><tr><th class="n">#</th><th>Grande Prêmio</th><th>Vencedor</th><th>2º</th><th>3º</th><th>Pole-position</th></tr></thead><tbody>${z.r.map(r => `<tr><td class="n">${r.r}</td><td>${zG(r.gp)}</td>${[0, 1, 2].map(k => `<td>${r.pod[k] ? `${zP(r.pod[k][0])}${r.pod[k][1] ? ` <span class="muted small">${esc(r.pod[k][1])}</span>` : ''}` : '—'}</td>`).join('')}<td>${r.pole ? `${zP(r.pole[0])} <span class="muted small">${esc(r.pole[1])}</span>` : '<span class="muted">—</span>'}</td></tr>`).join('')}</tbody></table></div>` : '';
  const src = z.src === 'corridas' ? 'Líderes recontados a partir dos resultados GP a GP do caderno.' : 'Líderes da folha de estatísticas da temporada (resultados GP a GP não transcritos).';
  const leaders = `<div class="separator"></div><h5>Líderes da <b>temporada</b></h5><p class="subtitle">${src}</p><div class="leaders">${leaderList('Vitórias', z.vit, 'p')}${leaderList('Pole-positions', z.pol, 'p')}${leaderList('Pódios', z.pod, 'p')}${leaderList('Vitórias por equipe', z.veq)}${leaderList('Poles por equipe', z.peq)}${leaderList('Vitórias por nação', z.nac)}</div>`;
  const ns = X.natSeason.all[+y];
  const natBlock = ns && ns.totalCountries ? `<div class="separator"></div><h5>Países dos pilotos em <b>${y}</b> <span class="muted">(${ns.totalCountries} país(es) · ${ns.totalDrivers} piloto(s) registrados · <a href="#/paises-temporada">ver todas as temporadas »</a>)</span></h5>
  <div class="table-wrap"><table class="datatable" data-sortable><thead><tr><th data-sort="s">País</th><th class="n" data-sort="n">Pilotos</th><th>Lista de pilotos</th></tr></thead><tbody>${
    ns.list.map(g => `<tr><td data-v="${esc(countryName(g.code))}">${flg(g.iso, g.code)} <a href="#/nacao/${esc(g.code)}">${esc(countryName(g.code))}</a> <span class="muted">${esc(g.code)}</span></td><td class="n"><b>${g.count}</b></td><td class="wrap small">${g.drivers.map(d => `${d.id ? pLink(d.id) : esc(d.name)}${d.pos ? ` <span class="muted">(${d.pos}º)</span>` : ''}`).join(', ')}</td></tr>`).join('')
  }</tbody></table></div>` : '';
  return seasonTabs('') + facts + `<div class="two-col">${stD}${stC}</div>` + races + leaders + natBlock + seasonExtras(+y);
}

function pageCampeoes() {
  setChrome('Campeões e títulos', null, null, 'temporadas');
  const pt = H.P.filter(p => p.tit).sort((a, b) => b.tit.length - a.tit.length || a.tit[0] - b.tit[0]);
  const ct = H.C.filter(c => c.tit).sort((a, b) => b.tit.length - a.tit.length || a.tit[0] - b.tit[0]);
  const nat = {}; for (const p of pt) { const n = nat[p.nac] ??= {code: p.nac, iso: p.iso, t: 0, ps: 0}; n.t += p.tit.length; n.ps++; }
  const nt = Object.values(nat).sort((a, b) => b.t - a.t);
  const tbl = (rows, head) => `<div class="table-wrap"><table class="datatable"><thead><tr><th class="n">#</th>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
  let pos, prev;
  const rk = (arr, f) => { pos = 0; prev = null; return arr.map((x, k) => { const v = f(x); if (v !== prev) pos = k + 1; prev = v; return pos; }); };
  const rp = rk(pt, p => p.tit.length), rc = rk(ct, c => c.tit.length), rn = rk(nt, n => n.t);
  return seasonTabs('campeoes') + `<p class="subtitle">Títulos contados a partir das classificações finais de cada temporada (1950–2024; sem campeão em 2005). ${champLegend()}</p>
  <div class="two-col">
    <div><h5>Títulos de <b>pilotos</b></h5>${tbl(pt.map((p, k) => `<tr><td class="n ${posCls(rp[k])}">${rp[k]}</td><td>${pCell(p.id)}</td><td class="n"><b>${p.tit.length}</b></td><td class="muted wrap">${p.tit.map(yLink).join(', ')}</td></tr>`).join(''), '<th>Piloto</th><th class="n">Títulos</th><th>Temporadas</th>')}</div>
    <div><h5>Títulos de <b>construtores</b></h5>${tbl(ct.map((c, k) => `<tr><td class="n ${posCls(rc[k])}">${rc[k]}</td><td>${cCell(c.id)}</td><td class="n"><b>${c.tit.length}</b></td><td class="muted wrap">${c.tit.map(yLink).join(', ')}</td></tr>`).join(''), '<th>Construtor</th><th class="n">Títulos</th><th>Temporadas</th>')}
    <h5 style="margin-top:14px">Títulos de pilotos por <b>nação</b></h5>${tbl(nt.map((n, k) => `<tr><td class="n ${posCls(rn[k])}">${rn[k]}</td><td>${flg(n.iso, n.code)} <a href="#/nacao/${n.code}">${esc(countryName(n.code))}</a></td><td class="n"><b>${n.t}</b></td><td class="muted">${n.ps} campeão(ões)</td></tr>`).join(''), '<th>Nação</th><th class="n">Títulos</th><th></th>')}</div>
  </div>`;
}

function pageRecordesTemporada() {
  setChrome('Recordes de temporada', null, null, 'temporadas');
  const Z = Object.entries(H.Z || {});
  const top = (rows, n = 10) => rows.sort((a, b) => b.v - a.v).slice(0, n);
  const best = k => top(Z.flatMap(([y, z]) => (z[k] || []).map(([who, v]) => ({who, v, y: +y, n: z.n}))).filter(x => x.v > 0));
  const pctW = top(Z.flatMap(([y, z]) => (z.vit || []).filter(x => z.n).map(([who, v]) => ({who, v: +(v / z.n * 100).toFixed(1), raw: `${v} de ${z.n} GPs`, y: +y}))));
  const pts = top(Z.filter(([, z]) => z.d?.[0]?.[2]).map(([y, z]) => ({who: z.d[0][0], v: z.d[0][2], y: +y})));
  const ptsC = top(Z.filter(([, z]) => z.c?.[0]?.[2]).map(([y, z]) => ({who: z.c[0], v: z.c[0][2], y: +y})));
  const mg = Z.filter(([, z]) => z.d?.[1]?.[2] != null && z.d[0][2] != null).map(([y, z]) => ({who: z.d[0][0], r2: z.d[1][0], v: z.d[0][2] - z.d[1][2], y: +y}));
  const mgC = Z.filter(([, z]) => z.c?.[1]?.[2] != null && z.c[0][2] != null).map(([y, z]) => ({who: z.c[0], r2: z.c[1], v: z.c[0][2] - z.c[1][2], y: +y}));
  const teamW = k => top(Z.flatMap(([y, z]) => (z[k] || []).slice(0, 1).map(([who, v]) => ({who, v, y: +y}))));
  const block = (title, rows, cell, extra) => `<div><h5>${title}</h5><div class="table-wrap"><table class="datatable"><tbody>${rows.map(r => `<tr><td class="n"><b>${fmt(r.v, Number.isInteger(r.v) ? 0 : 1)}</b></td><td>${cell(r)}${extra && extra(r) ? `<div class="muted small">${extra(r)}</div>` : ''}</td><td class="n">${yLink(r.y)}</td></tr>`).join('')}</tbody></table></div></div>`;
  const P = r => zP(r.who), Cc = r => zC(r.who[0], r.who[1]);
  return seasonTabs('recordes-temporada') + `<p class="subtitle">Calculados a partir das classificações finais e das estatísticas de cada temporada (já com as correções da recontagem GP a GP). Top 10 em cada categoria.</p>
  <div class="leaders">
    ${block('Mais <b>vitórias</b> em uma temporada', best('vit'), P, r => r.n ? `${r.n} GPs` : '')}
    ${block('Mais <b>poles</b> em uma temporada', best('pol'), P, r => r.n ? `${r.n} GPs` : '')}
    ${block('Mais <b>pódios</b> em uma temporada', best('pod'), P, r => r.n ? `${r.n} GPs` : '')}
    ${block('Maior <b>% de vitórias</b> em uma temporada', pctW, P, r => r.raw)}
    ${block('Mais <b>pontos</b> de um campeão', pts, P)}
    ${block('Mais <b>pontos</b> de um construtor campeão', ptsC, Cc)}
    ${block('Maior <b>margem</b> de título (pilotos)', top(mg.slice()), P, r => `sobre ${zP(r.r2)}`)}
    ${block('Menor <b>margem</b> de título (pilotos)', mg.slice().sort((a, b) => a.v - b.v).slice(0, 10), P, r => `sobre ${zP(r.r2)}`)}
    ${block('Maior <b>margem</b> de título (construtores)', top(mgC.slice()), Cc, r => `sobre ${zC(r.r2[0], r.r2[1])}`)}
    ${block('Menor <b>margem</b> de título (construtores)', mgC.slice().sort((a, b) => a.v - b.v).slice(0, 10), Cc, r => `sobre ${zC(r.r2[0], r.r2[1])}`)}
    ${block('Mais <b>vitórias de uma equipe</b> em uma temporada', teamW('veq'), r => esc(r.who))}
    ${block('Mais <b>poles de uma equipe</b> em uma temporada', teamW('peq'), r => esc(r.who))}
  </div>`;
}

/* ---------------- GRANDES PRÊMIOS ---------------- */
const gpsTabs = cur => `<div class="contenttab">${[['', 'Visão geral'], ['podios-pilotos', 'Pódios de pilotos por GP'], ['podios-construtores', 'Pódios de construtores por GP']].map(([k, l]) => k === cur ? `<span class="on">${l}</span>` : `<a href="#/gps${k ? '/' + k : ''}">${l}</a>`).join('')}</div>`;

function pageGPs(mode = '') {
  if (mode === 'podios-pilotos' || mode === 'podios-construtores') {
    const isC = mode === 'podios-construtores';
    setChrome(isC ? 'Pódios de construtores por Grande Prêmio' : 'Pódios de pilotos por Grande Prêmio', null, null, 'gps');
    const src = isC ? X.gpPodC : X.gpPodP;
    const sub = isC ? 'podios-construtores' : 'podios';
    const cell = isC ? cCellAny : pCellAny;
    const fmtTop = (list, idx) => {
      const it = list[idx];
      if (!it) return '<span class="muted">—</span>';
      return `${cell(it.ref)} <span class="muted">(${it.n})</span>`;
    };
    return gpsTabs(mode) + `<p class="subtitle">Contagem agregada dos resultados corrida a corrida (1º, 2º e 3º lugares) em ${X.gpPodMeta.races} GPs de ${X.gpPodMeta.seasons} temporada(s) com corrida a corrida no caderno. Clique no nome do GP para ver o ranking completo e o pódio visual.</p>
    <div class="table-wrap"><table class="datatable" data-sortable><thead><tr><th data-sort="s">Grande Prêmio</th><th class="n" data-sort="n">Edições</th><th class="n" data-sort="n">Com GP a GP</th><th data-sort="s">1º em pódios</th><th class="n" data-sort="n">Pód.</th><th data-sort="s">2º em pódios</th><th data-sort="s">3º em pódios</th><th class="n" data-sort="n">Total pódios</th></tr></thead><tbody>${
      H.G.map(g => {
        const list = src[g.id] || [];
        const top1 = list[0];
        const ties = top1 ? list.filter(x => x.n === top1.n).length : 0;
        const tot = list.reduce((s, x) => s + x.n, 0);
        const ed = X.gpPodEd[g.id] || 0;
        return `<tr><td data-v="${esc(gName(g))}">${flg(g.iso, '', g.nome)} <a href="#/gp/${g.id}/${sub}">${esc(g.nome)}</a></td><td class="n">${g.n}</td><td class="n muted">${ed}</td><td>${top1 ? cell(top1.ref) + (ties > 1 ? ` <span class="muted">+${ties - 1}</span>` : '') : '<span class="muted">—</span>'}</td><td class="n"><b>${top1?.n ?? ''}</b></td><td>${fmtTop(list, 1)}</td><td>${fmtTop(list, 2)}</td><td class="n muted">${tot || ''}</td></tr>`;
      }).join('')
    }</tbody></table></div>`;
  }
  setChrome('Grandes Prêmios', null, null, 'gps');
  return gpsTabs('') + `<p class="subtitle">${H.G.length} Grandes Prêmios · número de edições até 2024 · clique nos cabeçalhos para ordenar</p><div class="table-wrap"><table class="datatable" data-sortable><thead><tr><th data-sort="s">Grande Prêmio</th><th class="n" data-sort="n">Edições</th><th data-sort="s">Maior vencedor</th><th class="n" data-sort="n">V</th><th data-sort="s">Mais pódios (piloto)</th><th class="n" data-sort="n">Pód.</th><th data-sort="s">Mais pódios (construtor)</th><th class="n" data-sort="n">Pód.</th><th data-sort="s">Recordista de poles</th><th class="n" data-sort="n">P</th></tr></thead><tbody>${
    H.G.map(g => { const v = g.vit[0], p = g.pol[0], pp = X.gpPodP[g.id]?.[0], pc = X.gpPodC[g.id]?.[0];
      const tv = g.vit.filter(x => x[1] === v?.[1]).length, tp = g.pol.filter(x => x[1] === p?.[1]).length;
      const tpp = pp ? X.gpPodP[g.id].filter(x => x.n === pp.n).length : 0;
      const tpc = pc ? X.gpPodC[g.id].filter(x => x.n === pc.n).length : 0;
      return `<tr><td data-v="${esc(gName(g))}">${gCell(g.id)}</td><td class="n">${g.n}</td><td>${v ? pCell(v[0]) + (tv > 1 ? ` <span class="muted">+${tv - 1}</span>` : '') : '—'}</td><td class="n">${v?.[1] ?? ''}</td><td>${pp ? pCellAny(pp.ref) + (tpp > 1 ? ` <span class="muted">+${tpp - 1}</span>` : '') : '—'}</td><td class="n">${pp?.n ?? ''}</td><td>${pc ? cCellAny(pc.ref) + (tpc > 1 ? ` <span class="muted">+${tpc - 1}</span>` : '') : '—'}</td><td class="n">${pc?.n ?? ''}</td><td>${p ? pCell(p[0]) + (tp > 1 ? ` <span class="muted">+${tp - 1}</span>` : '') : '—'}</td><td class="n">${p?.[1] ?? ''}</td></tr>`; }).join('')
  }</tbody></table></div>`;
}

function pageGP(id, sub = 'vitorias') {
  const g = X.G[id]; if (!g) return notFound();
  const [l, r] = neigh(H.G, id, x => `#/gp/${x.id}/${sub}`, gName);
  setChrome(g.nome, l, r, 'gps');
  const subs = [
    ['vitorias', 'Vitórias (pilotos)'],
    ['podios', 'Pódios (pilotos)'],
    ['poles', 'Pole-positions (pilotos)'],
    ['podios-construtores', 'Pódios (construtores)'],
    ['poles-construtores', 'Pole-positions (construtores)']
  ];
  const tabs = `<div class="contenttab">${subs.map(([k, lb]) => k === sub ? `<span class="on">${lb}</span>` : `<a href="#/gp/${g.id}/${k}">${lb}</a>`).join('')}</div>`;
  const isPod = sub === 'podios' || sub === 'podios-construtores';
  const isC = sub === 'poles-construtores' || sub === 'podios-construtores';
  const rawList = isPod
    ? (isC ? (X.gpPodC[g.id] || []) : (X.gpPodP[g.id] || []))
    : (sub === 'poles' ? g.pol : sub === 'poles-construtores' ? g.polc : g.vit).map(([ref, n]) => ({ref, n}));
  const total = rawList.reduce((s, x) => s + x.n, 0);
  const edPod = X.gpPodEd[g.id] || 0;
  const lbl = isPod ? 'pódios' : sub === 'vitorias' ? 'vitórias' : 'poles';
  let pos = 0, prev = null;
  const ranked = rawList.map((it, k) => { if (it.n !== prev) pos = k + 1; prev = it.n; return {...it, pos}; });
  const p3 = ranked.slice(0, 3);
  const podium = [p3[1], p3[0], p3[2]];
  const whoBadge = x => {
    if (isC) {
      const nm = cRawName(x.ref);
      return `<span class="badge md" style="--c:#176AC7;border-radius:6px"><span>${esc(nm.slice(0, 3).toUpperCase())}</span></span>`;
    }
    return X.P[x.ref] ? pBadge(x.ref, 'md') : `<span class="badge md" style="--c:#176AC7"><span>${esc(String(x.ref).slice(0, 2).toUpperCase())}</span></span>`;
  };
  const whoNat = x => {
    const o = isC ? X.C[x.ref] : X.P[x.ref];
    return o ? `${flg(o.iso, o.nac)} ${esc(countryName(o.nac))}` : '';
  };
  const podHTML = ranked.length ? `<div class="podium">${podium.map((x, k) => x ? `<div class="slot ${['p2', 'p1', 'p3'][k]}"><div class="who">${whoBadge(x)}<b>${isC ? cLinkAny(x.ref) : pLinkAny(x.ref)}</b><span>${whoNat(x)}</span></div><div class="step">${x.pos}<span class="pts">${x.n} ${lbl}</span></div></div>` : '<div></div>').join('')}</div>` : '<p class="empty">Sem resultados corrida a corrida registrados para este Grande Prêmio.</p>';
  const denom = isPod ? (isC ? total : (edPod || g.n)) : g.n;
  const pctHead = isPod ? (isC ? '% dos pódios' : '% das edições*') : '% das edições';
  const note = isPod
    ? `<p class="subtitle">${total} pódios contabilizados em ${edPod} edição(ões) com resultados corrida a corrida${edPod !== g.n ? ` (de ${g.n} edições totais do GP)` : ''}${isC ? ' · construtor obtido do resultado da corrida ou da equipe do piloto na temporada' : ''}.</p>`
    : (total !== g.n ? `<p class="subtitle">O documento indica ${g.n} edições; a soma das ${lbl} listadas é ${total}.</p>` : `<p class="subtitle">${total} ${lbl} em ${g.n} edições</p>`);
  const tableHTML = ranked.length ? `<div class="table-wrap"><table class="datatable" data-sortable><thead><tr><th class="n" data-sort="n">#</th><th data-sort="s">${isC ? 'Construtor' : 'Piloto'}</th><th class="n" data-sort="n">${isPod ? 'Pódios' : sub === 'vitorias' ? 'Vitórias' : 'Poles'}</th>${isPod ? '<th class="n" data-sort="n">1º</th><th class="n" data-sort="n">2º</th><th class="n" data-sort="n">3º</th>' : ''}<th class="n" data-sort="n">${pctHead}</th></tr></thead><tbody>${
    ranked.map(x => `<tr><td class="n ${posCls(x.pos)}">${x.pos}</td><td>${isC ? cCellAny(x.ref) : pCellAny(x.ref)}</td><td class="n"><b>${x.n}</b></td>${isPod ? `<td class="n">${x.p1 || ''}</td><td class="n">${x.p2 || ''}</td><td class="n">${x.p3 || ''}</td>` : ''}<td class="n muted" data-v="${denom ? x.n / denom : 0}">${pct(x.n, denom)}</td></tr>`).join('')
  }</tbody></table></div>` : '';
  return tabs + `<div class="gp-layout"><div>${podHTML}${tableHTML}${note}</div>
    <div class="gpbox">
      <div class="gpname">${l ? `<a href="${l.href}" aria-label="GP anterior">«</a>` : ''} ${esc(gName(g))} ${r ? `<a href="${r.href}" aria-label="Próximo GP">»</a>` : ''}</div>
      <div class="info">${g.iso ? `<img src="https://flagcdn.com/w80/${esc(g.iso)}.png" alt="" width="64" height="43" style="border:1px solid var(--ice)">` : ''}<br>${esc(g.nome)}<br>${g.n} edições disputadas<br>${g.vit.length} vencedores diferentes<br>${(X.gpPodP[g.id] || []).length} pilotos no pódio<br>${(X.gpPodC[g.id] || []).length} construtores no pódio<br>${g.pol.length} pilotos pole</div>
      <div class="links">${subs.map(([k, lb]) => `<a href="#/gp/${g.id}/${k}">${lb.replace(' (pilotos)', '').replace('Pole-positions (construtores)', 'Poles construt.').replace('Pódios (construtores)', 'Pódios construt.')}</a>`).join('')}<a href="#/gps">Todos os GPs</a></div>
    </div></div>`;
}

/* ---------------- PILOTOS ---------------- */
function pagePilotos(letter) {
  setChrome('Pilotos', null, null, 'pilotos');
  const letters = [...new Set(H.P.map(p => norm(p.s)[0].toUpperCase()))].sort();
  const L = letter && letters.includes(letter.toUpperCase()) ? letter.toUpperCase() : null;
  const list = H.P.filter(p => !L || norm(p.s)[0].toUpperCase() === L).sort((a, b) => (b.v || 0) - (a.v || 0) || (b.pod || 0) - (a.pod || 0) || (b.gp || 0) - (a.gp || 0));
  return `<div class="alpha"><a href="#/pilotos" class="${L ? '' : 'Fav'}">Todos</a>${letters.map(x => `<a href="#/pilotos/${x}" class="${L === x ? 'Fav' : ''}">${x}</a>`).join('')}</div>
  <p class="subtitle">${list.length} pilotos · ${champLegend()} · clique nos cabeçalhos para ordenar</p>
  <div class="table-wrap"><table class="datatable" data-sortable><thead><tr><th data-sort="s">Piloto</th><th data-sort="s">Nac.</th><th class="n" data-sort="n">GPs</th><th class="n" data-sort="n">Vitórias</th><th class="n" data-sort="n">Poles</th><th class="n" data-sort="n">Pódios</th><th class="n" data-sort="n">Vices</th><th class="n" data-sort="n">% V</th></tr></thead><tbody>${
    list.map(p => `<tr><td data-v="${esc(norm(p.s))}">${pLink(p.id)}</td><td data-v="${esc(p.nac)}">${nat(p.iso, p.nac)}</td><td class="n">${p.gp || ''}</td><td class="n"><b>${p.v || ''}</b></td><td class="n">${p.p || ''}</td><td class="n">${p.pod || ''}</td><td class="n">${p.vice?.length || ''}</td><td class="n" data-v="${p.gp ? (p.v || 0) / p.gp : 0}">${p.v && p.gp ? pct(p.v, p.gp) : ''}</td></tr>`).join('')
  }</tbody></table></div>`;
}
function pagePiloto(id) {
  const p = X.P[id]; if (!p) return notFound();
  const order = H.P.slice().sort((a, b) => (b.v || 0) - (a.v || 0) || (b.pod || 0) - (a.pod || 0) || (b.gp || 0) - (a.gp || 0));
  const [l, r] = neigh(order, id, x => `#/piloto/${x.id}`, x => pRaw(x));
  setChrome(pRaw(p), l, r, 'pilotos');
  const byGP = Object.entries(X.pGP[id] || {}).sort((a, b) => (b[1].v || 0) - (a[1].v || 0) || (b[1].pod || 0) - (a[1].pod || 0) || (b[1].p || 0) - (a[1].p || 0));
  const recs = X.recOf[id] || [];
  const seasonsAsVice = (p.vice || []).map(y => H.T.find(t => t.ano === y));
  const rk = f => X.rank[f][id] ? `${ord(X.rank[f][id])} no ranking` : '';
  const status = p.camp === 'ativo' ? '<span class="ch-a">Campeão do mundo — em atividade</span>' : p.camp === 'ex' ? '<span class="ch-x">Campeão do mundo — não ativo</span>' : 'Sem título mundial';
  return `<div class="profile">
    <div class="pic">${pBadge(id, 'lg')}<div class="num">${p.v ? `${p.v} <i>vitórias</i>` : `${p.gp || 0} <i>GPs</i>`}</div></div>
    <fieldset class="facts">
      <div class="field"><div>Piloto</div><div class="${champCls(p)}">${pName(p)}</div></div>
      <div class="field"><div>Nacionalidade</div><div>${nat(p.iso, p.nac)} ${esc(countryName(p.nac))}</div></div>
      <div class="field"><div>Status</div><div>${status}</div></div>
      <div class="field"><div>Títulos</div><div>${p.tit ? `${p.tit.length} (${p.tit.map(yLink).join(', ')})` : '—'}</div></div>
      <div class="field"><div>Vice-campeonatos</div><div>${p.vice ? `${p.vice.length} (${yrs(p.vice)})` : '—'}</div></div>
      <div class="field"><div>Grandes Prêmios</div><div>${p.gp ? `${fmt(p.gp)} · ${rk('gp')}` : '—'}</div></div>
      <div class="field"><div>GP nacional</div><div>${[p.vn && `${p.vn} vitória(s)`, p.pn && `${p.pn} pole(s)`, p.podn && `${p.podn} pódio(s)`].filter(Boolean).join(' · ') || '—'}</div></div>
    </fieldset>
  </div>
  <div class="stats-items">
    <div><div class="field"><div>Vitórias</div><div>${p.v || 0}</div></div><div class="field"><div class="muted">${rk('v') || '—'}</div><div>${p.gp && p.v ? pct(p.v, p.gp) : ''}</div></div></div>
    <div><div class="field"><div>Pole-positions</div><div>${p.p || 0}</div></div><div class="field"><div class="muted">${rk('p') || '—'}</div><div>${p.gp && p.p ? pct(p.p, p.gp) : ''}</div></div></div>
    <div><div class="field"><div>Pódios</div><div>${p.pod || 0}</div></div><div class="field"><div class="muted">${rk('pod') || '—'}</div><div>${p.gp && p.pod ? pct(p.pod, p.gp) : ''}</div></div></div>
    <div><div class="field"><div>Vices</div><div>${p.vice?.length || 0}</div></div><div class="field"><div class="muted">Títulos</div><div>${p.tit?.length || (p.camp ? '≥1' : 0)}</div></div></div>
  </div>
  ${byGP.length ? `<div class="separator"></div>
  <h5>Vitórias por <b>Grande Prêmio</b></h5>
  ${graph(byGP.filter(([, x]) => x.v).map(([, x]) => x.v), byGP.filter(([, x]) => x.v).map(([g]) => (X.G[g].iso || '').toUpperCase()), {label: 'Vitórias por GP', titles: byGP.filter(([, x]) => x.v).map(([g]) => X.G[g].nome)})}
  <div class="separator"></div>` : '<div class="separator"></div>'}
  <div class="two-col">
    <div><h5>Por <b>Grande Prêmio</b></h5>${byGP.length ? `<div class="table-wrap"><table class="datatable" data-sortable><thead><tr><th data-sort="s">GP</th><th class="n" data-sort="n">Vitórias</th><th class="n" data-sort="n">Pódios*</th><th class="n" data-sort="n">Poles</th></tr></thead><tbody>${byGP.map(([g, x]) => `<tr><td>${gCell(g)}</td><td class="n"><b>${x.v || ''}</b></td><td class="n">${x.pod || ''}</td><td class="n">${x.p || ''}</td></tr>`).join('')}</tbody></table></div><p class="small muted">* Pódios por GP contados a partir dos resultados corrida a corrida.</p>` : '<p class="muted">Sem vitórias, pódios ou poles registradas por GP.</p>'}</div>
    <div>
      <h5><b>Recordes</b></h5>${recs.length ? `<ul class="reclist">${recs.map(x => `<li><b>${esc(x.title)}</b> — ${esc(x.v)}${x.x ? ` <span class="muted">(${esc(x.x)})</span>` : ''}</li>`).join('')}</ul>` : '<p class="muted">Nenhum recorde absoluto.</p>'}
      ${seasonsAsVice.length ? `<h5>Temporadas como <b>vice</b></h5><div class="table-wrap"><table class="datatable"><thead><tr><th class="n">Ano</th><th>Campeão</th><th>Construtor vice</th><th>Motor campeão</th></tr></thead><tbody>${seasonsAsVice.map(t => `<tr><td class="n">${t.ano}</td><td>${t.cp ? pCell(t.cp) : '<span class="muted">—</span>'}</td><td>${t.vc ? cCell(t.vc) : '—'}</td><td>${t.mot ? eCell(t.mot) : '—'}</td></tr>`).join('')}</tbody></table></div>` : ''}
      ${p.tit ? `<h5>Temporadas como <b>campeão</b></h5><p>${p.tit.map(yLink).join(' · ')}</p>` : ''}
      ${X.pS[id] ? `<h5>Temporadas no <b>top 10</b></h5><div class="table-wrap"><table class="datatable" data-sortable><thead><tr><th class="n" data-sort="n">Ano</th><th class="n" data-sort="n">Pos.</th><th data-sort="s">Equipe</th><th class="n" data-sort="n">Pts</th><th class="n" data-sort="n">V</th><th class="n" data-sort="n">P</th><th class="n" data-sort="n">Pód.</th></tr></thead><tbody>${X.pS[id].map(s => `<tr><td class="n">${yLink(s.ano)}</td><td class="n ${posCls(s.pos)}">${s.pos}º</td><td class="muted">${esc(s.eq)}</td><td class="n">${s.pts ?? '—'}</td><td class="n">${s.v || ''}</td><td class="n">${s.p || ''}</td><td class="n">${s.pod || ''}</td></tr>`).join('')}</tbody></table></div>` : ''}
    </div>
  </div>`;
}

/* ---------------- CONSTRUTORES ---------------- */
function pageConstrutores() {
  setChrome('Construtores', null, null, 'construtores');
  const list = H.C.slice().sort((a, b) => (b.v || 0) - (a.v || 0) || (b.p || 0) - (a.p || 0));
  return `<p class="subtitle">${list.length} construtores com vitória ou pole · ${champLegend().replace(/Campeão do mundo/g, 'Campeão')}</p><div class="table-wrap"><table class="datatable" data-sortable><thead><tr><th class="n" data-sort="n">#</th><th data-sort="s">Construtor</th><th data-sort="s">Nac.</th><th class="n" data-sort="n">Vitórias</th><th class="n" data-sort="n">Poles</th><th class="n" data-sort="n">Vices</th><th class="n" data-sort="n">Títulos*</th><th data-sort="s">Último vice</th></tr></thead><tbody>${
    list.map((c, k) => `<tr><td class="n ${posCls(X.rankC.v[c.id])}">${X.rankC.v[c.id] || '–'}</td><td>${cLink(c.id)}</td><td data-v="${esc(c.nac)}">${nat(c.iso, c.nac)}</td><td class="n"><b>${c.v || ''}</b></td><td class="n">${c.p || ''}</td><td class="n">${c.vice?.length || ''}</td><td class="n">${c.tit?.length || ''}</td><td>${c.vice ? c.vice[c.vice.length - 1] : ''}</td></tr>`).join('')
  }</tbody></table></div><p class="subtitle">* Títulos contados pelas classificações finais de construtores (1950–2024).</p>`;
}
function pageConstrutor(id) {
  const c = X.C[id]; if (!c) return notFound();
  const order = H.C.slice().sort((a, b) => (b.v || 0) - (a.v || 0) || (b.p || 0) - (a.p || 0));
  const [l, r] = neigh(order, id, x => `#/construtor/${x.id}`, x => x.nome);
  setChrome(c.nome, l, r, 'construtores');
  const gpSet = new Set([...Object.keys(X.cGP[id] || {}), ...Object.keys(X.cPodGP[id] || {})]);
  const byGP = [...gpSet].map(g => ({g, p: X.cGP[id]?.[g] || 0, pod: X.cPodGP[id]?.[g]?.n || 0, p1: X.cPodGP[id]?.[g]?.p1 || 0, p2: X.cPodGP[id]?.[g]?.p2 || 0, p3: X.cPodGP[id]?.[g]?.p3 || 0})).sort((a, b) => b.pod - a.pod || b.p - a.p);
  const recs = X.recOf[id] || [];
  const eng = X.E[id];
  const years = H.T.filter(t => t.vc === id || t.cc === id);
  return `<div class="profile">
    <div class="pic"><span class="badge lg" style="--c:#176AC7;border-radius:8px"><span>${esc(c.nome.slice(0, 3).toUpperCase())}</span></span><div class="num">${c.v || 0} <i>vitórias</i></div></div>
    <fieldset class="facts">
      <div class="field"><div>Construtor</div><div class="${champCls(c)}">${esc(c.nome)}</div></div>
      <div class="field"><div>Nacionalidade</div><div>${nat(c.iso, c.nac)} ${esc(countryName(c.nac))}</div></div>
      <div class="field"><div>Status</div><div>${c.camp === 'ativo' ? '<span class="ch-a">Campeão — em atividade</span>' : c.camp === 'ex' ? '<span class="ch-x">Campeão — não ativo</span>' : 'Sem título de construtores'}</div></div>
      <div class="field"><div>Vitórias</div><div>${c.v || 0}${X.rankC.v[id] ? ` · ${ord(X.rankC.v[id])} no ranking` : ''}</div></div>
      <div class="field"><div>Pole-positions</div><div>${c.p || 0}${X.rankC.p[id] ? ` · ${ord(X.rankC.p[id])} no ranking` : ''}</div></div>
      <div class="field"><div>Títulos</div><div>${c.tit ? `${c.tit.length} (${c.tit.map(yLink).join(', ')})` : '—'}</div></div>
      <div class="field"><div>Vice-campeonatos</div><div>${c.vice ? `${c.vice.length} (${yrs(c.vice)})` : '—'}</div></div>
      ${chefeOf(id)}
      ${eng ? `<div class="field"><div>Como motor</div><div>${eLink(eng.id)} · ${eng.v} vitórias · ${eng.tit.length} título(s)</div></div>` : ''}
    </fieldset></div>
  ${fichaOf(id)}
  <div class="separator"></div>
  <div class="two-col">
    <div><h5>Pódios e poles por <b>Grande Prêmio</b></h5>${byGP.length ? `<div class="table-wrap"><table class="datatable" data-sortable><thead><tr><th data-sort="s">GP</th><th class="n" data-sort="n">Pódios*</th><th class="n" data-sort="n">1º</th><th class="n" data-sort="n">2º</th><th class="n" data-sort="n">3º</th><th class="n" data-sort="n">Poles</th></tr></thead><tbody>${byGP.map(x => `<tr><td>${gCell(x.g)}</td><td class="n"><b>${x.pod || ''}</b></td><td class="n">${x.p1 || ''}</td><td class="n">${x.p2 || ''}</td><td class="n">${x.p3 || ''}</td><td class="n">${x.p || ''}</td></tr>`).join('')}</tbody></table></div><p class="small muted">* Pódios por GP contados a partir dos resultados corrida a corrida.</p>` : '<p class="muted">Sem pódios ou poles por GP registradas.</p>'}</div>
    <div><h5><b>Recordes</b></h5>${recs.length ? `<ul class="reclist">${recs.map(x => `<li><b>${esc(x.title)}</b> — ${esc(x.v)}${x.x ? ` <span class="muted">(${esc(x.x)})</span>` : ''}</li>`).join('')}</ul>` : '<p class="muted">Nenhum recorde absoluto.</p>'}
    ${X.cS[id] ? `<h5>Temporadas no <b>top 10</b></h5><div class="table-wrap"><table class="datatable" data-sortable><thead><tr><th class="n" data-sort="n">Ano</th><th class="n" data-sort="n">Pos.</th><th data-sort="s">Equipe</th><th class="n" data-sort="n">Pts</th></tr></thead><tbody>${X.cS[id].map(s => `<tr><td class="n">${yLink(s.ano)}</td><td class="n ${posCls(s.pos)}">${s.pos}º</td><td class="muted">${esc(s.nome)}</td><td class="n">${s.pts ?? '—'}</td></tr>`).join('')}</tbody></table></div>` : ''}
    ${chasOf(id)}
    ${years.length && !X.cS[id] ? `<h5>Temporadas em <b>destaque</b></h5><div class="table-wrap"><table class="datatable"><thead><tr><th class="n">Ano</th><th>Posição</th><th>Motor campeão</th></tr></thead><tbody>${years.reverse().map(t => `<tr><td class="n">${t.ano}</td><td>${t.cc === id ? '<b class="ch-a">Campeão</b>' : 'Vice-campeão'}</td><td>${t.mot ? eCell(t.mot) : '—'}</td></tr>`).join('')}</tbody></table></div>` : ''}</div>
  </div>`;
}

/* ---------------- MOTORES ---------------- */
function pageMotores() {
  setChrome('Motores', null, null, 'motores');
  const decs = [...new Set(H.T.filter(t => t.mot).map(t => Math.floor(t.ano / 10) * 10))];
  return `<div class="two-col"><div><h5>Vitórias por <b>motor</b> <span class="muted">(desde 1960)</span></h5>
  <div class="table-wrap"><table class="datatable" data-sortable><thead><tr><th class="n" data-sort="n">#</th><th data-sort="s">Motor</th><th data-sort="s">Nac.</th><th class="n" data-sort="n">Vitórias</th><th class="n" data-sort="n">Títulos</th></tr></thead><tbody>${
    H.E.map((e, k) => `<tr><td class="n ${posCls(k + 1)}">${k + 1}</td><td>${eLink(e.id)}</td><td>${nat(e.iso, e.nac)}</td><td class="n"><b>${e.v}</b></td><td class="n">${e.tit.length || ''}</td></tr>`).join('')
  }</tbody></table></div></div>
  <div><h5>Motores campeões de <b>construtores</b> <span class="muted">(não-oficial)</span></h5>
  <div class="motorgrid">${decs.map(d => `<div><b>${d}s</b>${H.T.filter(t => t.mot && Math.floor(t.ano / 10) * 10 === d).map(t => `<span>${t.ano} · ${X.E[t.mot] ? eLink(t.mot) : '<span class="muted">Não houve</span>'}</span>`).join('')}</div>`).join('')}</div></div></div>`;
}
function pageMotor(id) {
  const e = X.E[id]; if (!e) return notFound();
  const [l, r] = neigh(H.E, id, x => `#/motor/${x.id}`, x => x.nome);
  setChrome(`Motor ${e.nome}`, l, r, 'motores');
  const c = X.C[id];
  const years = H.T.filter(t => t.ano >= 1960);
  return `<div class="profile">
    <div class="pic"><span class="badge lg" style="--c:#4B4B4B;border-radius:8px"><span>${esc(e.nome.slice(0, 3).toUpperCase())}</span></span><div class="num">${e.v} <i>vitórias</i></div></div>
    <fieldset class="facts">
      <div class="field"><div>Motor</div><div class="${champCls(e)}">${esc(e.nome)}</div></div>
      <div class="field"><div>Nacionalidade</div><div>${nat(e.iso, e.nac)} ${esc(countryName(e.nac))}</div></div>
      <div class="field"><div>Vitórias (desde 1960)</div><div>${e.v} · ${ord(H.E.indexOf(e) + 1)} no ranking</div></div>
      <div class="field"><div>Títulos de construtores</div><div>${e.tit.length ? `${e.tit.length} (${yrs(e.tit)})` : '—'}</div></div>
      ${c ? `<div class="field"><div>Como construtor</div><div>${cLink(c.id)} · ${c.v || 0} vitórias · ${c.p || 0} poles</div></div>` : ''}
    </fieldset></div>
  <div class="separator"></div>
  <h5>Títulos por <b>temporada</b> (1960–2024)</h5>
  <div class="yeargrid">${years.map(t => `<span class="${t.mot === id ? 'on' : ''}" title="${t.ano}: ${esc(X.E[t.mot]?.nome || 'não houve')}">${String(t.ano).slice(2)}</span>`).join('')}</div>
  <div class="graphlegend">Anos destacados = motor campeão de construtores</div>${motOf(id)}`;
}

/* ---------------- NAÇÕES ---------------- */
function pageNacoes() {
  setChrome('Nações', null, null, 'nacoes');
  const list = Object.values(X.N).sort((a, b) => b.v - a.v || b.pilotos - a.pilotos);
  return `<div class="contenttab"><span class="on">Somatório do site</span><a href="#/paises-temporada">Países por temporada</a><a href="#/nacoes-documentos">Documentos oficiais</a></div><p class="subtitle">Somatório por nacionalidade dos pilotos e construtores · clique nos cabeçalhos para ordenar</p><div class="table-wrap"><table class="datatable" data-sortable><thead><tr><th data-sort="s">Nação</th><th class="n" data-sort="n">Pilotos</th><th class="n" data-sort="n">Vencedores</th><th class="n" data-sort="n">Vitórias</th><th class="n" data-sort="n">Poles</th><th class="n" data-sort="n">Pódios</th><th class="n" data-sort="n">Campeões</th><th class="n" data-sort="n">Vices</th><th class="n" data-sort="n">Construtores</th><th class="n" data-sort="n">Vit. constr.</th></tr></thead><tbody>${
    list.map(n => `<tr><td data-v="${esc(countryName(n.code))}">${flg(n.iso, n.code)} <a href="#/nacao/${n.code}">${esc(countryName(n.code))}</a> <span class="muted">${esc(n.code)}</span></td><td class="n">${n.pilotos || ''}</td><td class="n">${n.venc || ''}</td><td class="n"><b>${n.v || ''}</b></td><td class="n">${n.p || ''}</td><td class="n">${n.pod || ''}</td><td class="n">${n.camp || ''}</td><td class="n">${n.vice || ''}</td><td class="n">${n.cons || ''}</td><td class="n">${n.vc || ''}</td></tr>`).join('')
  }</tbody></table></div>`;
}
function pageNacao(code) {
  const n = X.N[code]; if (!n) return notFound();
  const order = Object.values(X.N).sort((a, b) => b.v - a.v || b.pilotos - a.pilotos).map(x => ({...x, id: x.code}));
  const [l, r] = neigh(order, code, x => `#/nacao/${x.code}`, x => countryName(x.code));
  setChrome(countryName(code), l, r, 'nacoes');
  const ps = H.P.filter(p => p.nac === code).sort((a, b) => (b.v || 0) - (a.v || 0) || (b.pod || 0) - (a.pod || 0) || (b.gp || 0) - (a.gp || 0));
  const cs = H.C.filter(c => c.nac === code);
  const es = H.E.filter(e => e.nac === code);
  const gp = H.G.filter(g => g.iso && g.iso === n.iso);
  return `<div class="profile">
    <div class="pic">${n.iso ? `<img src="https://flagcdn.com/w160/${esc(n.iso)}.png" alt="" width="120" style="border:1px solid var(--soft-rule)">` : ''}<div class="num">${esc(code)}</div></div>
    <fieldset class="facts">
      <div class="field"><div>Nação</div><div>${esc(countryName(code))}</div></div>
      <div class="field"><div>Pilotos</div><div>${n.pilotos} · ${n.venc} vencedor(es) · ${n.camp} campeão(ões)</div></div>
      <div class="field"><div>Vitórias / poles / pódios</div><div>${fmt(n.v)} / ${fmt(n.p)} / ${fmt(n.pod)}</div></div>
      <div class="field"><div>Vice-campeonatos</div><div>${n.vice || '—'}</div></div>
      <div class="field"><div>Construtores</div><div>${cs.length ? cs.map(c => cLink(c.id)).join(', ') : '—'}</div></div>
      <div class="field"><div>Motores</div><div>${es.length ? es.map(e => eLink(e.id)).join(', ') : '—'}</div></div>
      <div class="field"><div>Grande Prêmio</div><div>${gp.length ? gp.map(g => gLink(g.id)).join(', ') : '—'}</div></div>
      ${nacDoc(code)}
    </fieldset></div>
  ${(() => {
    const ys = X.natSeason.years.filter(y => X.natSeason.all[y]?.byCode[code]);
    if (!ys.length) return '';
    const vals = ys.map(y => X.natSeason.all[y].byCode[code].count);
    const maxV = Math.max(...vals);
    return `<div class="separator"></div><h5>Pilotos por <b>temporada</b> <span class="muted">(${ys.length} temporada(s) · pico: ${maxV} piloto(s) · <a href="#/paises-temporada/pais/${esc(code)}">detalhar »</a>)</span></h5>${graph(vals, ys.map(y => String(y).slice(2)), {label: 'Pilotos por temporada', titles: ys.map(String)})}`;
  })()}
  <div class="separator"></div>
  <h5>Pilotos — <b>${esc(countryName(code))}</b></h5>
  <div class="table-wrap"><table class="datatable" data-sortable><thead><tr><th data-sort="s">Piloto</th><th class="n" data-sort="n">GPs</th><th class="n" data-sort="n">Vitórias</th><th class="n" data-sort="n">Poles</th><th class="n" data-sort="n">Pódios</th><th class="n" data-sort="n">Vices</th></tr></thead><tbody>${
    ps.map(p => `<tr><td>${pLink(p.id)}</td><td class="n">${p.gp || ''}</td><td class="n"><b>${p.v || ''}</b></td><td class="n">${p.p || ''}</td><td class="n">${p.pod || ''}</td><td class="n">${p.vice?.length || ''}</td></tr>`).join('')
  }</tbody></table></div>`;
}


function pagePaisesTemporada(a, b) {
  setChrome('Países dos pilotos por temporada', null, null, 'nacoes');
  const mode = store.get('sff1.natMode', 'all');
  const dataMap = X.natSeason[mode] || X.natSeason.all;
  const allYears = X.natSeason.years.filter(y => dataMap[y]?.totalDrivers > 0);
  const decs = [...new Set(allYears.map(y => Math.floor(y / 10) * 10))];
  const selCode = a === 'pais' && b ? b.toUpperCase() : null;
  const selDec = !selCode && a && decs.includes(+a) ? +a : null;
  const years = allYears.filter(y => (!selDec || Math.floor(y / 10) * 10 === selDec) && (!selCode || dataMap[y].byCode[selCode])).slice().reverse();

  // estatísticas globais do conjunto filtrado
  const maxC = allYears.reduce((best, y) => dataMap[y].totalCountries > best.v ? {v: dataMap[y].totalCountries, y} : best, {v: 0, y: null});
  const avgC = allYears.length ? (allYears.reduce((s, y) => s + dataMap[y].totalCountries, 0) / allYears.length) : 0;
  let peakNat = {v: 0, y: null, code: ''};
  const natPresence = {};
  for (const y of allYears) {
    for (const g of dataMap[y].list) {
      natPresence[g.code] = (natPresence[g.code] || 0) + 1;
      if (g.count > peakNat.v) peakNat = {v: g.count, y, code: g.code};
    }
  }
  const allCodes = Object.keys(natPresence).sort((x, y) => natPresence[y] - natPresence[x] || countryName(x).localeCompare(countryName(y), 'pt'));
  const mostPresent = allCodes[0];

  const tabs = `<div class="contenttab"><a href="#/nacoes">Somatório do site</a><span class="on">Países por temporada</span><a href="#/nacoes-documentos">Documentos oficiais</a></div>`;
  const modeBar = `<div class="modebar">
    <span>Base da contagem:</span>
    <button type="button" class="btn-small ${mode === 'all' ? '' : 'ghost'}" data-nat-mode="all">Todos os registros (Top 10 + corridas + fichas)</button>
    <button type="button" class="btn-small ${mode === 'top10' ? '' : 'ghost'}" data-nat-mode="top10">Apenas Top 10 da temporada</button>
    <label class="muted" style="margin-left:auto">Filtrar país: <select id="natCountrySel" class="sel"><option value="">Todos os países (${allCodes.length})</option>${allCodes.map(c => `<option value="${esc(c)}" ${selCode === c ? 'selected' : ''}>${esc(countryName(c))} (${c}) — ${natPresence[c]} temp.</option>`).join('')}</select></label>
  </div>`;
  const decTabs = `<div class="alpha"><a href="#/paises-temporada" class="${!selDec && !selCode ? 'Fav' : ''}">Todas</a>${decs.map(d => `<a href="#/paises-temporada/${d}" class="${selDec === d ? 'Fav' : ''}">${d}s</a>`).join('')}</div>`;

  const kpis = `<div class="stats-items" style="margin-top:0;margin-bottom:12px">
    <div><div class="field"><div>Temporadas</div><div>${allYears.length}</div></div><div class="field"><div class="muted">Países únicos</div><div>${allCodes.length}</div></div></div>
    <div><div class="field"><div>Recorde numa temporada</div><div>${maxC.v} países</div></div><div class="field"><div class="muted">Temporada</div><div>${maxC.y ? yLink(maxC.y) : '—'}</div></div></div>
    <div><div class="field"><div>Média por temporada</div><div>${fmt(avgC, 1)}</div></div><div class="field"><div class="muted">Mais temporadas</div><div>${mostPresent ? `${flg(H.ISO?.[mostPresent], mostPresent)} ${mostPresent} (${natPresence[mostPresent]})` : '—'}</div></div></div>
    <div><div class="field"><div>Maior bancada num ano</div><div>${peakNat.v} pilotos</div></div><div class="field"><div class="muted">País / ano</div><div>${peakNat.code ? `${flg(H.ISO?.[peakNat.code], peakNat.code)} ${peakNat.code} (${peakNat.y})` : '—'}</div></div></div>
  </div>`;

  const chartYears = years.slice().reverse();
  const chartVals = selCode ? chartYears.map(y => dataMap[y].byCode[selCode]?.count || 0) : chartYears.map(y => dataMap[y].totalCountries);
  const chartTitle = selCode ? `Pilotos de <b>${esc(countryName(selCode))}</b> por temporada` : `Países distintos por <b>temporada</b>`;
  const chartHTML = chartYears.length ? `<h5>${chartTitle}</h5>${graph(chartVals, chartYears.map(y => String(y).slice(2)), {label: selCode ? 'Pilotos por temporada' : 'Países por temporada', titles: chartYears.map(String)})}<div class="graphlegend">${selCode ? `Quantidade de pilotos de ${esc(countryName(selCode))} registrados em cada ano` : 'Quantidade de nacionalidades distintas em cada temporada (passe o mouse para ver o ano)'}</div><div class="separator"></div>` : '';

  const rowsHTML = years.map(y => {
    const s = dataMap[y];
    const top = s.list[0];
    const ties = top ? s.list.filter(g => g.count === top.count).length : 0;
    if (selCode) {
      const g = s.byCode[selCode];
      return `<tr><td class="n"><b>${yLink(y)}</b></td><td class="n"><b>${g.count}</b></td><td class="n muted">${s.totalDrivers}</td><td class="n muted">${pct(g.count, s.totalDrivers)}</td><td class="wrap small">${g.drivers.map(d => `${d.id ? pLink(d.id) : esc(d.name)}${d.pos ? ` <span class="muted">(${d.pos}º)</span>` : ''}`).join(', ')}</td></tr>`;
    }
    return `<tr><td class="n"><b>${yLink(y)}</b></td><td class="n">${s.totalDrivers}</td><td class="n"><b>${s.totalCountries}</b></td><td>${top ? `${flg(top.iso, top.code)} <a href="#/paises-temporada/pais/${esc(top.code)}">${esc(countryName(top.code))}</a> <b>(${top.count})</b>${ties > 1 ? ` <span class="muted">+${ties - 1}</span>` : ''}` : '—'}</td><td class="wrap"><div class="natpills">${s.list.map(g => `<a class="natpill" href="#/paises-temporada/pais/${esc(g.code)}" title="${esc(countryName(g.code))}: ${esc(g.drivers.map(d => d.name).join(', '))}">${flg(g.iso, g.code)}<span>${esc(g.code)}</span><b>${g.count}</b></a>`).join('')}</div></td></tr>`;
  }).join('');

  const tableHTML = selCode
    ? `<div class="table-wrap"><table class="datatable" data-sortable><thead><tr><th class="n" data-sort="n">Ano</th><th class="n" data-sort="n">Pilotos (${esc(selCode)})</th><th class="n" data-sort="n">Total pilotos</th><th class="n" data-sort="n">% do grid*</th><th>Pilotos registrados</th></tr></thead><tbody>${rowsHTML}</tbody></table></div>`
    : `<div class="table-wrap"><table class="datatable" data-sortable><thead><tr><th class="n" data-sort="n">Ano</th><th class="n" data-sort="n">Pilotos</th><th class="n" data-sort="n">Países</th><th data-sort="s">Maior representação</th><th>Contagem por país (passe o mouse para ver os pilotos)</th></tr></thead><tbody>${rowsHTML}</tbody></table></div>`;

  return tabs + modeBar + decTabs + kpis + chartHTML + tableHTML + `<p class="subtitle">Contagem calculada automaticamente a partir das classificações de cada temporada (Top 10), resultados corrida a corrida e fichas de equipes disponíveis nos documentos.</p>`;
}

/* ---------------- FONTES ---------------- */
function pageFontes() {
  setChrome('Fontes e notas', null, null, 'fontes');
  const diffs = H.G.map(g => ({g, v: g.vit.reduce((s, x) => s + x[1], 0), p: g.pol.reduce((s, x) => s + x[1], 0)})).filter(x => x.v !== x.g.n || x.p !== x.g.n);
  return `<div class="two-col prose">
    <div><h4>Documentos <b>usados</b></h4>
      <div class="table-wrap"><table class="datatable"><thead><tr><th>Conteúdo</th><th>Arquivo</th><th>Referência</th></tr></thead><tbody>${H.meta.fontes.map(([a, b, c]) => `<tr><td>${esc(a)}</td><td><code>${esc(b)}</code></td><td class="muted">${esc(c)}</td></tr>`).join('')}</tbody></table></div>
      <h4 style="margin-top:14px">Como ler as <b>cores</b></h4>
      <ul><li>${champLegend()}</li><li>Ouro, prata e bronze marcam as três primeiras posições dos rankings.</li><li>A ordem dos pilotos em empates segue a dos documentos.</li></ul>
    </div>
    <div><h4>Notas sobre os <b>dados</b></h4>
      <ul>
        <li>Quando havia mais de uma versão, foi usada a mais recente (vitórias e pódios de pilotos de 2025, recordes de 2024).</li>
        <li>Campeões, classificações (top 10) e resultados GP a GP vêm do caderno de temporadas (1950–2024). Os títulos contados pelas classificações batem com as cores de campeão de todos os documentos.</li>
        <li>Totais de carreira ajustados pela recontagem GP a GP (as folhas de estatísticas tinham erros que tinham ido para os totais): ${Object.entries(H.meta.correcoes || {}).map(([id, o]) => [id, Object.fromEntries(Object.entries(o).filter(([, [a, b]]) => a !== b))]).filter(([, o]) => Object.keys(o).length).map(([id, o]) => `${id.startsWith('C:') ? esc(X.C[id.slice(2)]?.nome) : esc(pRaw(X.P[id]))} (${Object.entries(o).map(([k, [a, b]]) => `${{v: 'vitórias', p: 'poles', pod: 'pódios'}[k]} ${a}→${b}`).join(', ')})`).join('; ')}.</li>
        <li>Recordes corrigidos: as 12 vitórias de Santiago Urrutia numa temporada foram em 2010 (não 2011); Santino Ferrucci também fez 11 poles em 1981, empatando o recorde de Markus Emmier; mais pódios na carreira passa a ser 149 (Adrien Sommer); Aston Martin passa a 154 vitórias e 159 poles.</li>
        <li>Correções feitas com os documentos complementares (História da F1):<ul>${(H.meta.docs || []).map(([y, t]) => `<li><a href="#/temporada/${y}">${y}</a>: ${esc(t)}</li>`).join('')}</ul></li>
        <li>Divergências encontradas nos documentos complementares (mantidos os valores que fecham com as somas):<ul>${(H.meta.docdiv || []).map(([y, t]) => `<li><a href="#/temporada/${y}">${y}</a>: ${esc(t)}</li>`).join('')}</ul></li>
        <li>Os documentos de totais por nação (vitórias, poles e pódios) são de 2023–2024 e por isso diferem do somatório do site em algumas nações; a comparação está em <a href="#/nacoes-documentos">Nações nos documentos</a>.</li>
        <li>No documento de fotos dos carros, a partir de 2014 as imagens são sprites com o nome da equipe embutido e não seguem a ordem da lista de modelos; de 2021–2022 há modelos sem foto, e as últimas páginas mostram carros de 2023–2024.</li>
        <li>Correções feitas com os resultados GP a GP de 1950–1952: vice de pilotos de 1950 é Cooper HILL (156 pts; Julio FARINA foi 3º com 148); Julio FARINA tem 1 vitória (GP da Argentina 1951), ausente da lista de vitórias; Jorge CAMPOS tem 2 pódios e Adam ILLARD 4, faltantes na lista de pódios; pole de Thomas SUZON no GP de Mônaco 1952 incluída.</li>
        <li>O documento de pódios por Grande Prêmio traz apenas os nomes e o número de edições dos GPs, sem os pilotos; por isso, as tabelas de <a href="#/gps/podios-pilotos">pódios de pilotos por GP</a> e <a href="#/gps/podios-construtores">pódios de construtores por GP</a> são calculadas automaticamente a partir dos resultados corrida a corrida (1º, 2º e 3º lugares) das temporadas em <code>historia.json</code>, usando a equipe informada na corrida ou, na ausência dela, a equipe do piloto naquela temporada.</li>
        <li>A contagem de <a href="#/paises-temporada">países dos pilotos por temporada</a> agrega as nacionalidades únicas de cada ano a partir da classificação Top 10, dos resultados corrida a corrida e das fichas anuais de equipes, com alternância para visualizar apenas o Top 10.</li>
        <li>A lista de GPs disputados anuncia 258 pilotos, mas traz ${H.P.filter(p => p.gp).length} nomes legíveis.</li>
        <li>“Takaki NAKAJIMA” aparece duas vezes na lista de pódios (6 e 4); foi usado o maior valor. “Thomas MENAUS” aparece duas vezes na lista de GPs (10 e 8) e foi tratado como dois pilotos homônimos.</li>
        <li>O recorde de vice-campeonatos de construtores (16, Ferrari) é de 2024; a lista de vices de 2025 já soma 17.</li>
        <li>Correções nas folhas de estatísticas por temporada (valor da folha → recontagem):<ul>${(H.meta.folhas || []).map(([y, t]) => `<li><a href="#/temporada/${y}">${y}</a>: ${esc(t)}</li>`).join('')}</ul></li>
        <li>Em ${diffs.length} GPs a soma de vitórias ou poles listadas difere do número de edições informado. Os valores foram mantidos como estão nos documentos:</li>
      </ul>
      <div class="table-wrap"><table class="datatable"><thead><tr><th>GP</th><th class="n">Edições</th><th class="n">Soma vitórias</th><th class="n">Soma poles</th></tr></thead><tbody>${diffs.map(x => `<tr><td>${gCell(x.g.id)}</td><td class="n">${x.g.n}</td><td class="n ${x.v !== x.g.n ? 'down' : ''}">${x.v}</td><td class="n ${x.p !== x.g.n ? 'down' : ''}">${x.p}</td></tr>`).join('')}</tbody></table></div>
    </div></div>`;
}


const chefeOf = id => { if (!D) return ''; const g = [...D.chefes, ...D.chefesAnt].filter(x => x.c === id); if (!g.length) return ''; return `<div class="field"><div>Chefes de equipe</div><div>${g.flatMap(x => x.l).map(p => `${esc(p.n)} <span class="muted">(${span(p.a1, p.a2)})</span>`).join(', ')}</div></div>`; };
const chasOf = id => { if (!D) return ''; const rows = chasFlat().filter(r => r.c === id).sort((a, b) => b.y - a.y); return rows.length ? `<h5>Chassis <b>(${rows.length})</b> <span class="muted">· <a href="#/chassis/${encodeURIComponent(D.chassis.find(L => L.m.some(m => m[3] === id))?.lin || '')}">linhagem completa</a></span></h5>${chassisRows(rows)}` : ''; };
const motOf = id => { const m = D?.motores.find(x => x.id === id); return m ? `<div class="separator"></div><h5>Modelos de motor <b>${esc(m.n)}</b></h5>${tblw('<th>Período</th><th>Modelo</th><th>Títulos</th>', m.m.map(([a1, a2, n, tit]) => `<tr class="${tit.length ? 'champrow' : ''}"><td>${span(a1, a2)}</td><td><b>${esc(n)}</b></td><td>${tit.map(yLink).join(', ')}</td></tr>`).join(''))}` : ''; };
const nacDoc = code => { if (!D) return ''; const N = D.nac; const g = k => N[k].find(x => x[0] === code)?.[1]; const pil = N.pil.find(x => x.nac === code); const bits = [['Títulos de pilotos', g('tp')], ['Títulos de construtores', g('tc')], ['Dobradinhas', g('db')]].filter(x => x[1]); return (bits.length ? `<div class="field"><div>Nos documentos</div><div>${bits.map(([k, v]) => `${k}: <b>${v}</b>`).join(' · ')} <a href="#/nacoes-documentos" class="small">ver »</a></div></div>` : '') + (pil ? `<div class="field"><div>Lista oficial de pilotos</div><div class="small">${pil.n} pilotos: ${esc(pil.l.map(cap).join(', '))}</div></div>` : ''); };

/* ---------------- ARQUIVO (documentos complementares: data/docs.json) ---------------- */
let D = null;
const natc = code => { if (!code) return ''; const iso = H.ISO?.[code]; return X.N[code] ? nat(iso, code) : `${flg(iso, code)}<span class="natcode">${esc(code)}</span>`; };
const span = (a1, a2) => a2 === a1 ? `${a1}` : `${a1}–${a2 ?? ''}`;
const cap = s => String(s || '').toLowerCase().replace(/(^|[\s\-(/])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
const dName = (n, id) => id && X.P[id] ? pLink(id) : esc(/[a-z]/.test(n) ? n : cap(n));
const noDocs = () => `<div class="empty">Os documentos complementares não foram carregados. <a href="#/">Voltar ao início</a></div>`;
const ARQ = [
  ['fichas', 'Fichas das equipes', 'Ferrari, Aston Martin, McLaren, Williams, Red Bull, Toyota, Honda e Lamborghini: modelos e pilotos ano a ano'],
  ['historia', 'História da F1', 'Resumo de cada temporada e calendário, 1950–2025'],
  ['linhagens', 'Linhagens de construtores', 'As vagas do grid e a sucessão de equipes desde 1950'],
  ['chefes', 'Chefes de equipe', 'Diretores atuais e antigos de cada equipe'],
  ['chassis', 'Nomenclatura dos chassis', 'Todos os modelos por linhagem, com os campeões'],
  ['nomenclatura-motores', 'Nomenclatura dos motores', 'Modelos de cada fabricante desde 1960'],
  ['carros', 'Fotos e especificações', 'Modelos por temporada (2001–2025) e ficha técnica 2014–2025'],
  ['evolucao', 'Evolução dos chassis', 'Motor, aerodinâmica, cockpit e pneus em cinco eras'],
  ['regulamentos', 'Regulamentos oficiais', 'Pneus, peso, motor, combustível e pontuação por período'],
  ['reservas', 'Pilotos reservas e de teste', 'Reservas por equipe, 1995–2025'],
  ['testes', 'Testes de pré-temporada', 'Os três mais rápidos de cada dia, 1995–2025'],
  ['superlicenca', 'Superlicença', 'Pontos por categoria e registro da F2 2025'],
  ['fia', 'Corpo técnico da FIA', 'Presidência, conselhos e direção de prova'],
  ['nacoes-documentos', 'Nações nos documentos', 'Títulos, dobradinhas e totais oficiais por nação']
];
const arqTabs = cur => `<div class="contenttab">${[['arquivo', 'Arquivo'], ['fichas', 'Equipes'], ['historia', 'História'], ['linhagens', 'Linhagens'], ['chassis', 'Chassis'], ['carros', 'Carros'], ['regulamentos', 'Regulamentos'], ['reservas', 'Reservas'], ['testes', 'Testes']].map(([k, l]) => k === cur ? `<span class="on">${l}</span>` : `<a href="#/${k}">${l}</a>`).join('')}</div>`;
const tblw = (head, rows, cls = '') => `<div class="table-wrap"><table class="datatable ${cls}"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;

function pageArquivo() {
  setChrome('Arquivo', null, null, 'arquivo');
  if (!D) return noDocs();
  return arqTabs('arquivo') + `<p class="subtitle">Conteúdo dos documentos complementares da categoria, organizado por tema.</p>
  <div class="arqgrid">${ARQ.map(([k, t, s]) => `<a class="arqcard" href="#/${k}"><b>${t}</b><span>${s}</span></a>`).join('')}</div>`;
}

/* História por temporada */
function pageHistoria(dec) {
  if (!D) return noDocs();
  const ys = Object.keys(D.hist).map(Number).sort((a, b) => a - b);
  const decs = [...new Set(ys.map(y => Math.floor(y / 10) * 10))];
  const d = dec && decs.includes(+dec) ? +dec : decs[0];
  const i = decs.indexOf(d);
  setChrome(`História da F1 · ${d}s`, decs[i - 1] != null && {href: `#/historia/${decs[i - 1]}`, text: `${decs[i - 1]}s`}, decs[i + 1] != null && {href: `#/historia/${decs[i + 1]}`, text: `${decs[i + 1]}s`}, 'arquivo');
  const tabs = `<div class="alpha">${decs.map(x => `<a href="#/historia/${x}" class="${x === d ? 'Fav' : ''}">${x}s</a>`).join('')}</div>`;
  const body = ys.filter(y => Math.floor(y / 10) * 10 === d).map(y => {
    const h = D.hist[y]; const t = H.T.find(x => x.ano === y);
    return `<article class="histy" id="h${y}"><h4><a href="#/temporada/${y}">${y}</a>${t?.cp ? ` <span class="small muted">· ${pCell(t.cp)}${t.cc ? ` · ${cCell(t.cc)}` : ''}</span>` : ''}</h4>
      ${h.t ? `<p>${esc(h.t)}</p>` : `<p class="muted">${y === 2025 ? 'Temporada em andamento: o documento traz apenas o calendário.' : 'O documento traz apenas o calendário desta temporada.'}</p>`}
      ${h.cal?.length ? `<p class="small"><b>Calendário (${h.cal.length} GPs):</b> ${h.cal.map((g, k) => `${k + 1}. ${zG(g)}`).join(' · ')}</p>` : ''}</article>`;
  }).join('');
  return arqTabs('historia') + tabs + `<div class="prose">${body}</div>`;
}

/* Linhagens */
function pageLinhagens() {
  setChrome('Linhagens de construtores', null, {href: '#/chefes', text: 'Chefes de equipe'}, 'arquivo');
  if (!D) return noDocs();
  const n = new Set(D.lin.flat().map(e => norm(e.n))).size;
  const card = (L, k) => `<div class="lincard"><h5>Vaga <b>${k + 1}</b> <span class="muted">· ${L.length} nome(s)</span></h5><ol class="linlist">${L.map(e => `<li class="${e.atual ? 'now' : ''}"><span class="yr">${span(e.a1, e.a2)}</span> ${natc(e.nac)} ${e.c && X.C[e.c] ? `<a href="#/construtor/${e.c}" class="${champCls(X.C[e.c])}">${esc(e.n)}</a>` : esc(e.n)}${e.atual ? ' <span class="tag">atual</span>' : ''}</li>`).join('')}</ol></div>`;
  return arqTabs('linhagens') + `<p class="subtitle">Cada vaga do grid passou por várias equipes. A Ferrari é a única que ocupa a mesma vaga desde 1950. O documento registra 47 construtores em 2025 (${n} nomes diferentes nas linhagens, contando as combinações com motor).</p>
  <div class="lingrid">${D.lin.map(card).join('')}</div>`;
}
function pageChefes() {
  setChrome('Chefes de equipe', {href: '#/linhagens', text: 'Linhagens'}, {href: '#/fia', text: 'Corpo técnico da FIA'}, 'arquivo');
  if (!D) return noDocs();
  const blk = (g, old) => `<div class="lincard"><h5>${g.c && X.C[g.c] ? `<a href="#/construtor/${g.c}">${esc(cap(g.eq))}</a>` : esc(cap(g.eq))}${g.a ? ` <span class="muted">(${esc(g.a.replace('-', '–'))})</span>` : ''}</h5><ol class="linlist">${g.l.map(p => `<li class="${!old && !p.a2 ? 'now' : ''}"><span class="yr">${span(p.a1, p.a2)}</span> ${natc(p.nac)} ${esc(p.n)}</li>`).join('')}</ol></div>`;
  return arqTabs('') + `<h4>Chefes das equipes <b>atuais</b></h4><div class="lingrid">${D.chefes.map(g => blk(g, false)).join('')}</div>
  <div class="separator"></div><h4>Equipes que <b>saíram</b> do grid</h4><div class="lingrid">${D.chefesAnt.map(g => blk(g, true)).join('')}</div>`;
}
function pageFIA() {
  setChrome('Corpo técnico da FIA', {href: '#/chefes', text: 'Chefes de equipe'}, null, 'arquivo');
  if (!D) return noDocs();
  return arqTabs('') + `<fieldset class="facts" style="max-width:720px;margin:0 auto">${D.fia.map(f => `<div class="field"><div>${esc(f.cargo)}</div><div><b>${esc(f.n)}</b>${f.a ? ` <span class="muted">(${esc(f.a.replace('-', '–'))})</span>` : ''}</div></div>`).join('')}</fieldset>`;
}

/* Chassis */
function chassisRows(rows, showLin) {
  return tblw(`<th class="n">Ano</th>${showLin ? '<th>Linhagem</th>' : ''}<th>Equipe</th><th>Modelo</th>`, rows.map(r => `<tr class="${r.ch ? 'champrow' : ''}"><td class="n">${yLink(r.y)}</td>${showLin ? `<td class="muted">${esc(r.lin)}</td>` : ''}<td>${r.c && X.C[r.c] ? `<a href="#/construtor/${r.c}">${esc(r.t)}</a>` : esc(r.t)}</td><td><b>${esc(r.m)}</b>${r.ch ? ' <span class="star" title="Modelo campeão mundial de construtores">★</span>' : ''}</td></tr>`).join(''));
}
const chasFlat = () => D.chassis.flatMap(L => L.m.map(([y, m, t, c, ch]) => ({y, m, t, c, ch, lin: L.lin})));
function pageChassis(k) {
  if (!D) return noDocs();
  const L = D.chassis; const i = Math.max(0, L.findIndex(x => norm(x.lin) === norm(k || '')));
  const cur = L[i];
  setChrome(`Chassis · linhagem ${cap(cur.lin)}`, L[i - 1] && {href: `#/chassis/${encodeURIComponent(L[i - 1].lin)}`, text: cap(L[i - 1].lin)}, L[i + 1] && {href: `#/chassis/${encodeURIComponent(L[i + 1].lin)}`, text: cap(L[i + 1].lin)}, 'arquivo');
  const tabs = `<div class="alpha">${L.map((x, j) => `<a href="#/chassis/${encodeURIComponent(x.lin)}" class="${j === i ? 'Fav' : ''}">${esc(cap(x.lin))}</a>`).join('')}</div>`;
  const rows = cur.m.map(([y, m, t, c, ch]) => ({y, m, t, c, ch})).reverse();
  const champs = chasFlat().filter(r => r.ch).sort((a, b) => b.y - a.y);
  return arqTabs('chassis') + tabs + `<div class="two-col"><div><h5>Linhagem <b>${esc(cap(cur.lin))}</b> <span class="muted">(${cur.m.length} modelos)</span></h5>${chassisRows(rows)}</div>
  <div><h5>Modelos <b>campeões</b> de construtores <span class="muted">(${champs.length})</span></h5>${chassisRows(champs, true)}<p class="subtitle">★ = modelo campeão mundial. A equipe de cada ano segue o documento de história dos construtores.</p></div></div>`;
}
function pageNomMotores() {
  setChrome('Nomenclatura dos motores', null, null, 'arquivo');
  if (!D) return noDocs();
  return arqTabs('') + `<p class="subtitle">${D.motores.length} fabricantes de motores desde 1960 · anos destacados = motor campeão de construtores</p><div class="lingrid">${D.motores.map(m => `<div class="lincard"><h5>${natc(m.nac)} ${m.id && X.E[m.id] ? `<a href="#/motor/${m.id}">${esc(m.n)}</a>` : esc(m.n)} <span class="muted">· ${m.m.length} modelo(s)</span></h5><ol class="linlist">${m.m.map(([a1, a2, n, tit]) => `<li class="${tit.length ? 'now' : ''}"><span class="yr">${span(a1, a2)}</span> <b>${esc(n)}</b>${tit.length ? ` <span class="star" title="Campeão: ${tit.join(', ')}">★ ${tit.join(', ')}</span>` : ''}</li>`).join('')}</ol></div>`).join('')}</div>`;
}

/* Carros: modelos, fotos, especificações */
const SPECK = ['Escala', 'Velocidade máxima', 'Aceleração', 'Aderência (grip)', 'Turbo', 'Taxa de curva', 'Peso', 'Velocidade da IA'];
const specFmt = (k, v) => k === 1 ? `${v} km/h` : k === 6 ? `${v} kg` : k === 4 ? `${v} vel. máx.` : String(v);
function pageCarros(y) {
  if (!D) return noDocs();
  const C = D.carros;
  const ys = [...new Set([...Object.keys(C.mod), ...Object.keys(C.spec)])].map(Number).sort((a, b) => a - b);
  const cy = y === 'galeria' ? 'galeria' : (ys.includes(+y) ? +y : ys[ys.length - 1]);
  const i = ys.indexOf(cy);
  setChrome(cy === 'galeria' ? 'Carros · galeria 2023–2024' : `Carros ${cy}`, cy !== 'galeria' && ys[i - 1] && {href: `#/carros/${ys[i - 1]}`, text: ys[i - 1]}, cy !== 'galeria' && (ys[i + 1] ? {href: `#/carros/${ys[i + 1]}`, text: ys[i + 1]} : {href: '#/carros/galeria', text: 'Galeria'}), 'arquivo');
  const tabs = `<div class="alpha">${ys.map(x => `<a href="#/carros/${x}" class="${x === cy ? 'Fav' : ''}">${x}</a>`).join('')}<a href="#/carros/galeria" class="${cy === 'galeria' ? 'Fav' : ''}">Galeria</a></div>`;
  const imgs = list => list?.length ? `<div class="cargal">${list.map(f => `<figure><img src="img/carros/${esc(f)}" alt="Carro da temporada" loading="lazy"></figure>`).join('')}</div>` : '';
  if (cy === 'galeria') return arqTabs('carros') + tabs + `<p class="subtitle">Imagens das páginas finais do documento de fotos (carros de 2023 e 2024, com o nome do modelo na própria imagem).</p>` + imgs(C.gal.galeria);
  const mods = C.mod[cy] || []; const sp = C.spec[cy]; const t = H.T.find(x => x.ano === cy);
  const champ = t?.cc;
  const modT = mods.length ? tblw('<th>Equipe</th><th>Modelo</th>', mods.map(([eq, m, st]) => { const isC = st || (champ && norm(eq).startsWith(norm(X.C[champ]?.nome || '~'))); return `<tr class="${isC ? 'champrow' : ''}"><td>${esc(eq)}</td><td><b>${esc(m)}</b>${isC ? ' <span class="star" title="Campeão de construtores">★</span>' : ''}</td></tr>`; }).join('')) : `<p class="muted">${C.canc.includes(cy) ? 'O documento de fotos marca esta temporada como cancelada.' : 'Sem lista de modelos para esta temporada.'}</p>`;
  const specT = sp ? `<h5>Especificações <b>${cy}</b></h5><div class="specbox">${sp.map((v, k) => `<div class="spec"><span>${SPECK[k]}</span><b>${esc(specFmt(k, v))}</b></div>`).join('')}</div><figure class="specimg"><img src="img/specs/${cy === 2024 ? 2023 : cy}.webp" alt="Ficha técnica ${cy}" loading="lazy"></figure>` : '';
  const note = cy >= 2014 && C.gal[cy] ? '<p class="subtitle">A partir de 2014 as imagens do documento são sprites vistos de cima, com o nome da equipe na própria imagem; a ordem não segue a lista de modelos.</p>' : '';
  return arqTabs('carros') + tabs + `<div class="two-col"><div><h5>Modelos da temporada <b>${cy}</b>${C.canc.includes(cy) ? ' <span class="muted">(temporada cancelada no documento)</span>' : ''}</h5>${modT}<p class="small" style="margin-top:6px"><a href="#/temporada/${cy}">Temporada ${cy} »</a></p></div><div>${specT || (C.gal[cy] ? '<h5>Fotos</h5>' + imgs(C.gal[cy]) + note : '<p class="muted">Sem fotos para esta temporada no documento.</p>')}</div></div>${specT && C.gal[cy] ? `<div class="separator"></div><h5>Imagens do documento</h5>${note}${imgs(C.gal[cy])}` : ''}`;
}
function pageEvolucao() {
  setChrome('Evolução dos chassis', null, null, 'arquivo');
  if (!D) return noDocs();
  const N = [2, 3, 3, 4, 4];
  return arqTabs('') + D.evol.map((e, k) => `<section class="evol"><h4>Modelo Fórmula 1 <b>${esc(e.era.replace('-', '–'))}</b></h4><div class="evolgrid"><div class="evolimgs">${Array.from({length: N[k] || 0}, (_, j) => `<img src="img/evol/${k + 1}-${j}.webp" alt="Era ${esc(e.era)}" loading="lazy">`).join('')}</div><ol class="evollist">${e.it.map(it => `<li><b>${it.n} · ${esc(it.t)}</b>${it.d.map(x => `<span>${esc(x)}</span>`).join('')}</li>`).join('')}</ol></div></section>`).join('<div class="separator"></div>');
}

/* Regulamentos */
const regOf = y => D?.reg.find(r => r.y && y >= r.y[0] && y <= (r.y[1] ?? 2100));
const regTable = r => tblw('<th>Item</th><th>Regra</th>', r.i.map(([k, v]) => `<tr><td><b>${esc(k)}</b></td><td class="wrap">${esc(v) || '—'}</td></tr>`).join(''));
function pageRegulamentos(k) {
  if (!D) return noDocs();
  const R = D.reg; const i = k != null && R[+k] ? +k : R.length - 1; const r = R[i];
  setChrome(`Regulamento ${r.t.replace(/\s*-\s*/, '–')}`, R[i - 1] && {href: `#/regulamentos/${i - 1}`, text: R[i - 1].t.replace(/\s*-\s*/, '–')}, R[i + 1] && {href: `#/regulamentos/${i + 1}`, text: R[i + 1].t.replace(/\s*-\s*/, '–')}, 'arquivo');
  const tabs = `<div class="alpha">${R.map((x, j) => `<a href="#/regulamentos/${j}" class="${j === i ? 'Fav' : ''}">${esc(x.t.replace(/\s*-\s*/, '–'))}</a>`).join('')}</div>`;
  return arqTabs('regulamentos') + tabs + `<div style="max-width:860px;margin:0 auto">${regTable(r)}</div>`;
}

/* Reservas e testes */
const resRows = rows => rows.map(r => `<tr><td>${esc(r.eq)}</td><td>${natc(r.nac)} ${dName(r.n, r.p)}${r.nt ? ' *' : ''}</td><td class="n">${r.tl ? r.tl + 'º' : ''}</td><td>${r.ok ? '<span class="up">promovido</span>' : r.x ? '<span class="muted">não promovido</span>' : ''}</td></tr>`).join('');
const resHead = '<th>Equipe</th><th>Piloto</th><th class="n" title="Posição informada no documento">Pos.</th><th></th>';
function pageReservas() {
  setChrome('Pilotos reservas e de teste', null, {href: '#/testes', text: 'Testes de pré-temporada'}, 'arquivo');
  if (!D) return noDocs();
  const ys = Object.keys(D.res).sort((a, b) => b - a);
  return arqTabs('reservas') + `<p class="subtitle">Pilotos reservas e de teste por temporada (1995–2025). A partir de 2020 o documento mostra entre parênteses uma posição para cada piloto; em 2024, ✓/✗ indicam quem subiu para titular.</p>
  <div class="lingrid">${ys.map(y => `<div class="lincard"><h5><a href="#/temporada/${y}">${y}</a></h5>${tblw(resHead, resRows(D.res[y]))}</div>`).join('')}</div>${D.resNota ? `<p class="subtitle">* ${esc(D.resNota)}</p>` : ''}`;
}
const tstBlock = days => days.map(d => `<div><h6>${esc(d.l)} · dia ${d.d}</h6>${tblw('<th class="n">#</th><th>Piloto</th><th>Equipe</th><th class="n">Tempo</th>', d.r.map((r, k) => `<tr><td class="n ${posCls(k + 1)}">${k + 1}</td><td>${r.n ? `${natc(r.nac)} ${dName(r.n, r.p)}` : '<span class="muted">não informado</span>'}</td><td class="muted">${esc(r.eq)}</td><td class="n"><b>${esc(r.t)}</b></td></tr>`).join(''))}</div>`).join('');
function pageTestes() {
  setChrome('Testes de pré-temporada', {href: '#/reservas', text: 'Reservas'}, {href: '#/superlicenca', text: 'Superlicença'}, 'arquivo');
  if (!D) return noDocs();
  const ys = Object.keys(D.testes).sort((a, b) => b - a);
  return arqTabs('testes') + `<p class="subtitle">Os três mais rápidos de cada dia de testes. Em 2025 o documento traz só os tempos.</p>${ys.map(y => `<h5 style="margin-top:12px"><a href="#/temporada/${y}">${y}</a></h5><div class="tstgrid">${tstBlock(D.testes[y])}</div>`).join('')}`;
}
function pageSuperlicenca() {
  setChrome('Pontos da superlicença', {href: '#/testes', text: 'Testes'}, null, 'arquivo');
  if (!D) return noDocs();
  const S = D.sl;
  return arqTabs('') + `<p class="subtitle">Superlicença da FIA: <b>${S.min} pontos</b> necessários.</p><div class="two-col"><div>${S.cat.map(c => `<h5>${esc(cap(c.n))}</h5>${tblw('<th class="n">Pos.</th><th class="n">Pontos</th>', c.p.map(([p, v]) => `<tr><td class="n">${p}º</td><td class="n"><b>${v}</b></td></tr>`).join(''))}`).join('')}</div>
  <div><h5>Registro de pontos <b>F2 2025</b></h5>${tblw('<th class="n">#</th><th>Piloto</th><th class="n">Pontos</th><th></th>', S.reg.map(([n, v, p], k) => `<tr><td class="n">${k + 1}</td><td>${dName(n, p)}</td><td class="n"><b>${v}</b></td><td>${v >= S.min ? '<span class="up">apto</span>' : ''}</td></tr>`).join(''))}</div></div>`;
}

/* Nações nos documentos */
function pageNacoesDocs() {
  setChrome('Nações nos documentos', null, null, 'nacoes');
  if (!D) return noDocs();
  const N = D.nac; const nm = c => `${flg(H.ISO?.[c], c)} ${X.N[c] ? `<a href="#/nacao/${c}">${esc(countryName(c))}</a>` : esc(countryName(c))}`;
  const simple = (title, list) => `<div><h5>${title}</h5>${tblw('<th>Nação</th><th class="n">Total</th>', list.map(([c, v]) => `<tr><td>${nm(c)}</td><td class="n"><b>${v}</b></td></tr>`).join(''))}</div>`;
  const cmp = (title, list, key) => `<div><h5>${title}</h5>${tblw('<th>Nação</th><th class="n">Documento</th><th class="n">Site</th><th class="n">Dif.</th>', list.map(([c, v]) => { const s = X.N[c]?.[key] || 0; const df = s - v; return `<tr><td>${nm(c)}</td><td class="n"><b>${v}</b></td><td class="n">${s}</td><td class="n ${df > 0 ? 'up' : df < 0 ? 'down' : ''}">${df ? (df > 0 ? '+' : '') + df : '='}</td></tr>`; }).join(''))}</div>`;
  const [np, nn, nc, nv] = N.hdr || [];
  return `<div class="contenttab"><a href="#/nacoes">Somatório do site</a><a href="#/paises-temporada">Países por temporada</a><span class="on">Documentos oficiais</span></div>
  <p class="subtitle">Os documentos por nação são de 2023–2024; o site soma os resultados até 2025, por isso pode haver diferença. Documento de pilotos: ${np} pilotos de ${nn} nações, ${nc} campeões e ${nv} vencedores de GP.</p>
  <div class="leaders">${simple('Títulos de <b>pilotos</b>', N.tp)}${simple('Títulos de <b>construtores</b>', N.tc)}${simple('<b>Dobradinhas</b>', N.db)}</div>
  <div class="separator"></div><div class="leaders">${cmp('<b>Vitórias</b> (out/2024)', N.v, 'v')}${cmp('<b>Poles</b> (out/2023)', N.p, 'p')}${cmp('<b>Pódios</b> (out/2023)', N.pod, 'pod')}</div>
  <div class="separator"></div><h5>Pilotos por <b>nação</b></h5>${tblw('<th>Nação</th><th class="n">Pilotos</th><th class="n">Campeões</th><th class="n">Vencedores</th><th>Pilotos</th>', N.pil.map(p => `<tr><td>${nm(p.nac)}</td><td class="n"><b>${p.n}</b></td><td class="n">${p.wc || ''}</td><td class="n">${p.v || ''}</td><td class="wrap small">${esc(p.l.map(cap).join(', '))}</td></tr>`).join(''))}`;
}

/* Temporada 2025 (só calendário) e blocos extras da página de temporada */
function seasonExtras(y) {
  if (!D) return '';
  const h = D.hist[y]; const r = regOf(+y); const res = D.res[y]; const ts = D.testes[y]; const mods = D.carros.mod[y];
  let out = '';
  if (h && (h.t || h.cal?.length)) out += `<div class="separator"></div><div class="two-col"><div class="prose"><h5>História da <b>temporada</b></h5>${h.t ? `<p>${esc(h.t)}</p>` : '<p class="muted">Sem resumo no documento.</p>'}<p class="small"><a href="#/historia/${Math.floor(y / 10) * 10}">História da F1 — ${Math.floor(y / 10) * 10}s »</a></p></div><div><h5>Calendário <span class="muted">(${h.cal.length} GPs)</span></h5><ol class="calol">${h.cal.map(g => `<li>${zG(g)}</li>`).join('')}</ol></div></div>`;
  if (r) out += `<div class="separator"></div><h5>Regulamento vigente <span class="muted">(${esc(r.t.replace(/\s*-\s*/, '–'))})</span></h5><div style="max-width:860px">${regTable(r)}</div>`;
  if (mods?.length || D.carros.spec[y]) out += `<p class="small" style="margin-top:8px"><a href="#/carros/${y}">Modelos, fotos e especificações dos carros de ${y} »</a></p>`;
  if (res || ts) out += `<div class="separator"></div><div class="two-col">${res ? `<div><h5>Reservas e <b>pilotos de teste</b></h5>${tblw(resHead, resRows(res))}</div>` : '<div></div>'}${ts ? `<div><h5>Testes de <b>pré-temporada</b></h5><div class="tstgrid one">${tstBlock(ts)}</div></div>` : ''}</div>`;
  return out;
}
function pageTemporadaDoc(y) {
  const h = D?.hist[y]; if (!h) return notFound();
  const years = Object.keys(H.Z).map(Number).sort((a, b) => a - b);
  setChrome(`Temporada ${y}`, {href: `#/temporada/${years[years.length - 1]}`, text: years[years.length - 1]}, null, 'temporadas');
  return seasonTabs('') + `<fieldset class="facts" style="max-width:720px;margin:0 auto 12px"><div class="field"><div>Grandes Prêmios</div><div>${h.cal.length} no calendário</div></div><div class="field"><div>Campeões</div><div class="muted">Temporada sem resultados nos documentos</div></div></fieldset>` + seasonExtras(y);
}

/* Fichas das equipes (documentos GERAL) */
const ERAS = [[1950, 1969], [1970, 1983], [1984, 2005], [2006, 2021], [2022, 2100]];
const eraLbl = e => { const [a, b] = ERAS[e - 1]; return b > 2030 ? `${a}–` : `${a}–${b}`; };
const fichaOf = id => { const f = D?.fichas?.[id]; if (!f) return ''; return `<div class="separator"></div><div class="fichamini"><div class="fichalogos">${f.logos.map(([per, fn]) => `<figure><img src="img/equipes/${fn}" alt="Logo ${esc(f.nome)} ${esc(per)}" loading="lazy"><figcaption>${esc(per.replace(/\s*-\s*/g, '–'))}</figcaption></figure>`).join('')}</div><p><b>${esc(f.nome)}</b> · estreia ${f.est} · sede ${esc(cap(f.sede))}. <a href="#/ficha/${id}">Ficha completa da equipe: modelos e pilotos ano a ano »</a></p></div>`; };
function pageFichas() {
  setChrome('Fichas das equipes', null, null, 'arquivo');
  if (!D?.fichas) return noDocs();
  const F = Object.entries(D.fichas).sort((a, b) => a[1].est - b[1].est);
  return arqTabs('fichas') + `<p class="subtitle">Fichas oficiais de ${F.length} equipes: logos, sede, modelos de cada temporada e a dupla de pilotos com a posição final.</p>
  <div class="fichagrid">${F.map(([id, f]) => `<a class="fichacard" href="#/ficha/${id}"><span class="fl"><img src="img/equipes/${f.logos[f.logos.length - 1][1]}" alt="Logo ${esc(f.nome)}" loading="lazy"></span><b>${esc(f.nome)}</b><span>${f.est}–${f.anos[f.anos.length - 1][0] >= 2025 ? '' : f.anos[f.anos.length - 1][0]} · ${esc(cap(f.sede))}</span><span>${f.tc} título(s) de construtores · ${f.v} vitórias</span></a>`).join('')}</div>
  ${D.fichasDiv?.length ? `<div class="separator"></div><h5>Divergências entre as fichas e o restante do site</h5><p class="small muted">Os números do site vêm das folhas de estatísticas e dos resultados GP a GP; quando a ficha diverge, o site mantém esses valores e registra a diferença aqui.</p><ul class="reclist small">${D.fichasDiv.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}`;
}
function pageFicha(id) {
  if (!D?.fichas) return noDocs();
  const f = D.fichas[id]; if (!f) return notFound();
  const ids = Object.keys(D.fichas).sort((a, b) => D.fichas[a].est - D.fichas[b].est); const i = ids.indexOf(id);
  const nm = k => X.C[k]?.nome || D.fichas[k].nome;
  setChrome(f.nome, ids[i - 1] && {href: `#/ficha/${ids[i - 1]}`, text: cap(nm(ids[i - 1]))}, ids[i + 1] && {href: `#/ficha/${ids[i + 1]}`, text: cap(nm(ids[i + 1]))}, 'arquivo');
  const T = Object.fromEntries(H.T.map(t => [t.ano, t]));
  const c = X.C[id];
  const row = ([y, mod, pos, L]) => { const cc = T[y]?.cc === id; return `<tr class="${cc ? 'champrow' : ''}"><td class="n">${H.Z?.[y] || D.hist[y] ? yLink(y) : y}</td><td><b>${esc(mod)}</b>${cc ? ' <span class="star" title="Campeão de construtores">★</span>' : ''}</td><td class="n ${pos ? posCls(pos) : ''}">${pos === 0 ? '<span class="muted">cancelada</span>' : pos ? pos + 'º' : '—'}</td><td>${L.map(([nac, p, n, dp]) => `<span class="fp">${natc(nac)} ${dName(n, p)}${dp ? ` <span class="muted">(${dp}º)</span>` : ''}${p && T[y]?.cp === p ? ' <span class="tag champtag" title="Campeão de pilotos">campeão</span>' : ''}</span>`).join('')}</td></tr>`; };
  const secs = f.eras.map(([e, img]) => { const [a, b] = ERAS[e - 1]; const rows = f.anos.filter(r => r[0] >= a && r[0] <= b); return rows.length ? `<section class="fichaera"><h5>${eraLbl(e)}</h5><div class="fichaerabox"><figure class="fichacar"><img src="img/equipes/${img}" alt="Carro ${esc(f.nome)} ${eraLbl(e)}" loading="lazy"></figure>${tblw('<th class="n">Ano</th><th>Modelo</th><th class="n">Pos.</th><th>Pilotos (posição final)</th>', rows.map(row).join(''), 'fichatbl')}</div></section>` : ''; }).join('');
  const tpl = f.anos.filter(r => r[3].some(x => x[1] && T[r[0]]?.cp === x[1])).length;
  const npil = new Set(f.anos.flatMap(r => r[3].map(x => x[1] || x[2]))).size;
  return arqTabs('fichas') + `<div class="profile">
    <div class="pic fichalogos">${f.logos.map(([per, fn]) => `<figure><img src="img/equipes/${fn}" alt="Logo ${esc(f.nome)} ${esc(per)}"><figcaption>${esc(per.replace(/\s*-\s*/g, '–'))}</figcaption></figure>`).join('')}</div>
    <fieldset class="facts">
      <div class="field"><div>Equipe</div><div><b>${esc(f.nome)}</b>${c ? ` · <a href="#/construtor/${id}">página do construtor »</a>` : ''}</div></div>
      <div class="field"><div>Estreia</div><div>${yLink(f.est)}</div></div>
      <div class="field"><div>Sede</div><div>${esc(cap(f.sede))}</div></div>
      <div class="field"><div>Títulos de construtores</div><div>${f.tc}${c?.tit ? ` <span class="muted">(${c.tit.map(yLink).join(', ')})</span>` : ''}</div></div>
      <div class="field"><div>Títulos de pilotos</div><div>${f.tp}${tpl !== f.tp ? ` <span class="muted">(a lista ano a ano mostra ${tpl})</span>` : ''}</div></div>
      <div class="field"><div>Vitórias</div><div>${f.v}${c && c.v !== f.v ? ` <span class="muted">(o site conta ${c.v})</span>` : ''}</div></div>
      <div class="field"><div>Pole-positions</div><div>${f.p}${c && c.p !== f.p ? ` <span class="muted">(o site conta ${c.p})</span>` : ''}</div></div>
      <div class="field"><div>Pilotos</div><div>${f.npil[0]} <span class="muted">(até ${f.npil[1]}; ${npil} nomes na lista ano a ano)</span></div></div>
      <div class="field"><div>Temporadas</div><div>${f.anos.length} <span class="muted">(${f.anos[0][0]}–${f.anos[f.anos.length - 1][0]})</span></div></div>
    </fieldset></div>
  <div class="separator"></div>${secs}`;
}

function notFound() { setChrome('Página não encontrada', null, null, ''); return `<div class="empty">Nada por aqui. <a href="#/">Voltar ao início</a></div>`; }

/* ---------------- ROTEADOR ---------------- */
function route() {
  const parts = (location.hash.replace(/^#\/?/, '') || '').split('/').filter(Boolean).map(decodeURIComponent);
  const [p, a, b] = parts;
  let html;
  switch (p) {
    case undefined: html = pageHome(); break;
    case 'estatisticas': html = pageEstatisticas(a); break;
    case 'recordes': html = pageRecordes(a); break;
    case 'temporadas': html = pageTemporadas(a); break;
    case 'temporada': html = (H.Z?.[a] || !D?.hist[a]) ? pageTemporada(a) : pageTemporadaDoc(a); break;
    case 'campeoes': html = pageCampeoes(); break;
    case 'recordes-temporada': html = pageRecordesTemporada(); break;
    case 'gps': html = pageGPs(a); break;
    case 'paises-temporada': html = pagePaisesTemporada(a, b); break;
    case 'gp': html = pageGP(a, b); break;
    case 'pilotos': html = pagePilotos(a); break;
    case 'piloto': html = pagePiloto(a); break;
    case 'construtores': html = pageConstrutores(); break;
    case 'construtor': html = pageConstrutor(a); break;
    case 'motores': html = pageMotores(); break;
    case 'motor': html = pageMotor(a); break;
    case 'nacoes': html = pageNacoes(); break;
    case 'nacao': html = pageNacao(a); break;
    case 'fontes': html = pageFontes(); break;
    case 'arquivo': html = pageArquivo(); break;
    case 'fichas': html = pageFichas(); break;
    case 'ficha': html = pageFicha(a); break;
    case 'historia': html = pageHistoria(a); break;
    case 'linhagens': html = pageLinhagens(); break;
    case 'chefes': html = pageChefes(); break;
    case 'fia': html = pageFIA(); break;
    case 'chassis': html = pageChassis(a); break;
    case 'nomenclatura-motores': html = pageNomMotores(); break;
    case 'carros': html = pageCarros(a); break;
    case 'evolucao': html = pageEvolucao(); break;
    case 'regulamentos': html = pageRegulamentos(a); break;
    case 'reservas': html = pageReservas(); break;
    case 'testes': html = pageTestes(); break;
    case 'superlicenca': html = pageSuperlicenca(); break;
    case 'nacoes-documentos': html = pageNacoesDocs(); break;
    default: html = notFound();
  }
  const c = $('#content'); c.innerHTML = html;
  sortableTables(c); bindPage();
  $('#mainTabs').parentElement.classList.remove('open'); $('#mobMenu').setAttribute('aria-expanded', 'false');
  window.scrollTo(0, 0);
}

function bindPage() {
  const sb = $('#searchBox'); if (sb) bindSearch(sb, $('#searchResults'));
  $$('[data-nat-mode]').forEach(btn => btn.addEventListener('click', () => {
    store.set('sff1.natMode', btn.dataset.natMode);
    route();
  }));
  const sel = $('#natCountrySel');
  if (sel) sel.addEventListener('change', () => {
    location.hash = sel.value ? `#/paises-temporada/pais/${encodeURIComponent(sel.value)}` : '#/paises-temporada';
  });
}

function bindSearch(input, out) {
  const idx = [
    ...H.P.map(p => ({cat: 'Pilotos', label: `${p.n} ${p.s} (${p.nac})`, href: `#/piloto/${p.id}`})),
    ...H.C.map(c => ({cat: 'Construtores', label: c.nome, href: `#/construtor/${c.id}`})),
    ...H.E.map(e => ({cat: 'Motores', label: e.nome, href: `#/motor/${e.id}`})),
    ...H.G.map(g => ({cat: 'Grandes Prêmios', label: g.nome, href: `#/gp/${g.id}`})),
    ...Object.keys(X.N).map(c => ({cat: 'Nações', label: `${countryName(c)} (${c})`, href: `#/nacao/${c}`}))
  ];
  let sel = -1, hits = [];
  const render = () => {
    const q = norm(input.value.trim());
    if (q.length < 2) { out.classList.remove('open'); return; }
    hits = idx.filter(x => norm(x.label).includes(q)).slice(0, 14);
    if (!hits.length) { out.innerHTML = '<li class="cat">Nada encontrado</li>'; out.classList.add('open'); return; }
    let lastCat = '', html = '';
    hits.forEach((h, i) => { if (h.cat !== lastCat) { html += `<li class="cat">${h.cat}</li>`; lastCat = h.cat; } html += `<li class="item ${i === sel ? 'on' : ''}" data-i="${i}" role="option">${esc(h.label)}</li>`; });
    out.innerHTML = html; out.classList.add('open');
  };
  input.addEventListener('input', () => { sel = -1; render(); });
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { sel = Math.min(hits.length - 1, sel + 1); render(); e.preventDefault(); }
    if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); render(); e.preventDefault(); }
    if (e.key === 'Enter' && hits[Math.max(0, sel)]) location.hash = hits[Math.max(0, sel)].href;
    if (e.key === 'Escape') out.classList.remove('open');
  });
  out.addEventListener('mousedown', e => { const li = e.target.closest('li.item'); if (li) location.hash = hits[+li.dataset.i].href; });
  input.addEventListener('blur', () => setTimeout(() => out.classList.remove('open'), 150));
}

/* ---------------- INIT ---------------- */
function applyTheme(dark) { document.documentElement.dataset.theme = dark ? 'dark' : 'light'; $('#themeToggle').checked = !dark; }

window.addEventListener('hashchange', () => H && route());
document.addEventListener('DOMContentLoaded', async () => {
  applyTheme(store.get('sff1.dark', false));
  $('#themeToggle').addEventListener('change', e => { store.set('sff1.dark', !e.target.checked); applyTheme(!e.target.checked); });
  $('#mobMenu').addEventListener('click', () => { const nav = $('#mainTabs').parentElement; const o = nav.classList.toggle('open'); $('#mobMenu').setAttribute('aria-expanded', String(o)); });
  $('#footTabs').innerHTML = $$('#mainTabs a').map(a => `<li><a href="${a.getAttribute('href')}">${a.dataset.tab === 'home' ? 'Início' : a.textContent}</a></li>`).join('');
  $('#content').innerHTML = '<div class="skel" style="width:60%"></div><div class="skel"></div><div class="skel" style="width:80%"></div>';
  try {
    const [r, rd] = await Promise.all([fetch('data/historia.json', {cache: 'no-cache'}), fetch('data/docs.json', {cache: 'no-cache'}).catch(() => null)]);
    const hData = await r.json();
    try { if (rd && rd.ok) D = await rd.json(); } catch (e) { D = null; }
    index(hData);
    $('#leagueSeason').textContent = `1950–${X.lastYear.ano}`;
    $('#leagueUpdated').textContent = `${H.P.length} pilotos · ${H.G.length} GPs`;
    route();
  } catch (e) { $('#content').innerHTML = `<div class="empty">Não foi possível carregar data/historia.json.<br><small>${esc(e.message)}</small></div>`; }
});
})();
