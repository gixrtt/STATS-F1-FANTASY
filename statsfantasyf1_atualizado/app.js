/* STATS FANTASY F1 — almanaque da Fórmula 1 Fantasy (1950–2025).
   App em JS puro com roteamento por hash. Dados: data/historia.json (extraídos dos PDFs oficiais da categoria). */
(() => {
'use strict';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = (n, d = 0) => Number(n).toLocaleString('pt-BR', {minimumFractionDigits: d, maximumFractionDigits: d});
const ord = n => n + 'º';
const MEM = new Map();
const store = {
  get(k, d) {
    if (MEM.has(k)) return MEM.get(k);
    try { const v = localStorage.getItem(k); if (v != null) { const p = JSON.parse(v); MEM.set(k, p); return p; } } catch (e) {}
    return d;
  },
  set(k, v) {
    MEM.set(k, v);
    try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; }
  },
  del(k) {
    MEM.delete(k);
    try { localStorage.removeItem(k); } catch (e) {}
  }
};
const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const fmtConsName = s => String(s || '').trim().toUpperCase();
const ENG_ALIAS_MAP = {
  'porshe': 'Porsche', 'porsche': 'Porsche',
  'merced': 'Mercedes', 'merced.': 'Mercedes', 'mercedes': 'Mercedes',
  'petr': 'Petronas', 'petr.': 'Petronas', 'petronas': 'Petronas',
  'a.martin': 'Aston Martin', 'ast.martin': 'Aston Martin', 'a.m': 'Aston Martin', 'a m': 'Aston Martin', 'aston martin': 'Aston Martin',
  'tag heuer': 'Tag Heuer', 'tag': 'Tag',
  'bmw': 'Bmw', 'brm': 'Brm', 'acer': 'Acer', 'audi': 'Audi', 'arancia': 'Arancia',
  'cosworth': 'Cosworth', 'ferrari': 'Ferrari', 'ford': 'Ford', 'honda': 'Honda',
  'lamborghini': 'Lamborghini', 'maserati': 'Maserati', 'peugeot': 'Peugeot',
  'renault': 'Renault', 'repco': 'Repco', 'toyota': 'Toyota', 'climax': 'Climax',
  'alfa romeo': 'Alfa Romeo', 'matra': 'Matra'
};
const fmtEngName = s => {
  if (/^(rbpt|red\s*bull\s*powertrains?)$/i.test(String(s || '').trim())) return 'RBPT';
  const raw = String(s || '').trim();
  if (!raw) return '';
  const k = norm(raw).replace(/\.+$/, '').replace(/\s+/g, ' ').trim();
  if (ENG_ALIAS_MAP[k]) return ENG_ALIAS_MAP[k];
  return raw.toLowerCase().replace(/(^|[\s\-/])([a-z\u00e0-\u00f6\u00f8-\u00ff])/g, (_, sep, ch) => sep + ch.toUpperCase());
};
const KNOWN_ENGINE_KEYS = [
  'tag heuer', 'aston martin', 'ast.martin', 'a.martin', 'alfa romeo',
  'lamborghini', 'mercedes', 'merced.', 'merced', 'cosworth', 'petronas', 'petr.', 'petr',
  'maserati', 'renault', 'ferrari', 'porsche', 'porshe', 'arancia', 'peugeot',
  'toyota', 'climax', 'honda', 'repco', 'matra', 'acer', 'audi', 'ford',
  'red bull powertrains', 'rbpt', 'bmw', 'brm', 'tag', 'a.m'
];
const WORKS_SINGLE_TEAMS = new Set([
  'aston martin', 'alfa romeo', 'red bull', 'toro rosso', 'force india', 'racing point',
  'kurtis-kraft', 'kurtis kraft', 'bmw sauber', 'alpha tauri', 'alphatauri',
  'ferrari', 'mercedes', 'renault', 'honda', 'toyota', 'lamborghini', 'peugeot',
  'maserati', 'vanwall', 'brm', 'matra', 'lotus', 'climax', 'cooper', 'technissan',
  'afm', 'porsche', 'porshe', 'ford', 'repco', 'repco int', 'repco int.', 'jaguar',
  'petronas', 'tyrrell', 'tyrell', 'alpine', 'mclaren', 'williams', 'sauber',
  'haas', 'dams', 'dallara', 'montreau', 'montverdi', 'modena', 'muller',
  'benetton', 'ligier', 'lola', 'lacroix', 'caterham', 'catherham', 'steiermark',
  'aston motorsport'
]);
const normalizeRawTeamStr = raw => {
  let s = String(raw || '').trim();
  if (!s) return '';
  s = s.replace(/\bPORSHE\b/gi, 'Porsche');
  s = s.replace(/\bCATHERHAM\b/gi, 'Caterham');
  s = s.replace(/\bTYRELL\b/gi, 'Tyrrell');
  s = s.replace(/\bRACING\s+PNT\.?/gi, 'Racing Point');
  s = s.replace(/\bASTON\s+MOTORSPORT\b/gi, 'Aston Martin');
  s = s.replace(/\bREPCO\s+INT\.?/gi, 'Repco');
  s = s.replace(/\bMULLER\s+RT\s+AUDI\b/gi, 'Muller Audi');
  s = s.replace(/\bALPHA\s+TAURI\b/gi, 'AlphaTauri');
  s = s.replace(/\bMERCED\./gi, 'Mercedes');
  s = s.replace(/\bPETR\./gi, 'Petronas');
  s = s.replace(/\bAST\.?\s*MARTIN\b/gi, 'Aston Martin');
  s = s.replace(/\bA\.?\s*MARTIN\b/gi, 'Aston Martin');
  s = s.replace(/\bA\.M\b/gi, 'Aston Martin');
  return s.replace(/\s+/g, ' ').trim();
};

let H; // dados
const DEFAULT_TEAM_LOGOS = {
  'renault': 'img/equipes/renault.png',
  'maserati': 'img/equipes/maserati.png',
  'brm': 'img/equipes/brm.png',
  'b.r.m.': 'img/equipes/brm.png',
  'lotus': 'img/equipes/lotus.png',
  'team lotus': 'img/equipes/lotus.png',
  'lola': 'img/equipes/lola.png',
  'benetton': 'img/equipes/benetton.png',
  'modena': 'img/equipes/modena.png',
  'modena team': 'img/equipes/modena.png',
  'caterham': 'img/equipes/caterham.png',
  'catherham': 'img/equipes/caterham.png',
  'caterham petronas': 'img/equipes/caterham.png',
  'catherham petronas': 'img/equipes/caterham.png',
  'caterhampetronas': 'img/equipes/caterham.png',
  'catherhampetronas': 'img/equipes/caterham.png',
  'toyota': 'img/equipes/toyota.png',
  'toyota formula one team': 'img/equipes/toyota.png',
  'ligier': 'img/equipes/ligier.jpg',
  'mercedes': 'img/equipes/mercedes.png',
  'mercedes-benz': 'img/equipes/mercedes.png',
  'mercedes-gp': 'img/equipes/mercedes.png',
  'peugeot': 'img/equipes/peugeot.png',
  'bmw sauber': 'img/equipes/bmw-sauber.png',
  'bmw-sauber': 'img/equipes/bmw-sauber.png',
  'bmwsauber': 'img/equipes/bmw-sauber.png',
  'matra': 'img/equipes/matra.png',
  'matra sports': 'img/equipes/matra.png',
  'matrasports': 'img/equipes/matra.png',
  'afm': 'img/equipes/afm.png',
  'a.f.m.': 'img/equipes/afm.png',
  'alpine': 'img/equipes/alpine.png',
  'racing point': 'img/equipes/racing-point.jpg',
  'racing-point': 'img/equipes/racing-point.jpg',
  'racingpoint': 'img/equipes/racing-point.jpg',
  'sauber': 'img/equipes/sauber.png',
  'alfa romeo': 'img/equipes/alfa-romeo.jpg',
  'alfa-romeo': 'img/equipes/alfa-romeo.jpg',
  'alfaromeo': 'img/equipes/alfa-romeo.jpg',
  'tyrrell': 'img/equipes/tyrrell.png',
  'tyrrel': 'img/equipes/tyrrell.png',
  'climax': 'img/equipes/climax.png',
  'coventry climax': 'img/equipes/climax.png',
  'coventryclimax': 'img/equipes/climax.png',
  'petronas': 'img/equipes/petronas.png',
  'porsche': 'img/equipes/porsche.png',
  'force india': 'img/equipes/force-india.png',
  'force-india': 'img/equipes/force-india.png',
  'forceindia': 'img/equipes/force-india.png',
  'haas': 'img/equipes/haas.png',
  'haas f1': 'img/equipes/haas.png',
  'alphatauri': 'img/equipes/alphatauri.png',
  'alpha tauri': 'img/equipes/alphatauri.png',
  'alpha-tauri': 'img/equipes/alphatauri.png',
  'toro rosso': 'img/equipes/toro-rosso.png',
  'toro-rosso': 'img/equipes/toro-rosso.png',
  'tororosso': 'img/equipes/toro-rosso.png',
  'scuderia toro rosso': 'img/equipes/toro-rosso.png',
  'cooper': 'img/equipes/cooper.png',
  'dallara': 'img/equipes/dallara.png',
  'dams': 'img/equipes/dams.png',
  'jaguar': 'img/equipes/jaguar.png',
  'jaguar racing': 'img/equipes/jaguar.png',
  'jaguarracing': 'img/equipes/jaguar.png',
  'kurtis kraft': 'img/equipes/kurtis-kraft.jpg',
  'kurtis-kraft': 'img/equipes/kurtis-kraft.jpg',
  'kurtiskraft': 'img/equipes/kurtis-kraft.jpg',
  'montverdi': 'img/equipes/montverdi.png',
  'monteverdi': 'img/equipes/montverdi.png',
  'repco': 'img/equipes/repco.jpg',
  'repco brabham': 'img/equipes/repco.jpg',
  'repco-brabham': 'img/equipes/repco.jpg',
  'technissan': 'img/equipes/technissan.jpg',
  'tech nissan': 'img/equipes/technissan.jpg',
  'steiermark': 'img/equipes/steiermark.jpg',
  'lacroix': 'img/equipes/lacroix.png',
  'montreau': 'img/equipes/montreau.jpg',
  'montreau f1': 'img/equipes/montreau.jpg',
  'montreau f1 team': 'img/equipes/montreau.jpg',
  'muller': 'img/equipes/muller.jpg',
  'mueller': 'img/equipes/muller.jpg',
  'ford': 'img/equipes/ford.png',
  'ford cosworth': 'img/equipes/ford.png',
  'fordcosworth': 'img/equipes/ford.png',
  'vanwall': 'img/equipes/vanwall.png',
  'vanwall ford': 'img/equipes/vanwall.png',
  'vanwallford': 'img/equipes/vanwall.png'
};
const LOGO_VER = '29';
const logoSrc = p => !p ? '' : (String(p).startsWith('data:') || String(p).includes('?') ? p : `${p}?v=${LOGO_VER}`);
function defaultTeamLogo(c) {
  if (!c) return '';
  const keys = [norm(c.id || ''), norm(c.nome || '').replace(/\s+/g, ' ').trim()];
  for (const k of keys) {
    if (DEFAULT_TEAM_LOGOS[k]) return DEFAULT_TEAM_LOGOS[k];
  }
  const compact = norm(c.nome || '').replace(/[^a-z0-9]/g, '');
  if (DEFAULT_TEAM_LOGOS[compact]) return DEFAULT_TEAM_LOGOS[compact];
  return '';
}

const X = {}; // índices

/* ---------------- ÍNDICES ---------------- */
function index(data) {
  H = data;
  // Remapeamento auxiliar de ID de piloto em todas as estruturas de H e D
  const remapDriverId = (oldId, newId) => {
    if (!oldId || !newId || oldId === newId) return;
    for (const z of Object.values(H.Z || {})) {
      for (const row of z.d || []) if (row[0] === oldId) row[0] = newId;
      for (const r of z.r || []) {
        for (const sl of r.pod || []) if (sl && sl[0] === oldId) sl[0] = newId;
        if (r.pole && r.pole[0] === oldId) r.pole[0] = newId;
      }
      for (const k of ['vit', 'pol', 'pod']) {
        if (!Array.isArray(z[k])) continue;
        const m = new Map();
        for (const [pid, n] of z[k]) {
          const id2 = pid === oldId ? newId : pid;
          m.set(id2, (m.get(id2) || 0) + (+n || 0));
        }
        z[k] = [...m.entries()];
      }
    }
    for (const t of H.T || []) {
      if (t.cp === oldId) t.cp = newId;
      if (t.vp === oldId) t.vp = newId;
    }
    for (const g of H.G || []) {
      for (const k of ['vit', 'pol']) {
        if (!Array.isArray(g[k])) continue;
        const m = new Map();
        for (const [pid, n] of g[k]) {
          const id2 = pid === oldId ? newId : pid;
          m.set(id2, (m.get(id2) || 0) + (+n || 0));
        }
        g[k] = [...m.entries()];
      }
    }
    if (Array.isArray(H.RP)) {
      for (const [, cats] of H.RP) for (const [, items] of cats || []) for (const it of items || []) {
        if (it.r === oldId) it.r = newId;
        if (it.r2 === oldId) it.r2 = newId;
      }
    }
    if (D?.fichas) {
      for (const f of Object.values(D.fichas)) {
        for (const row of f.anos || []) {
          for (const d of row[3] || []) if (d[1] === oldId) d[1] = newId;
        }
      }
    }
  };
  X.remapDriverId = remapDriverId;

  // Remapeamento auxiliar de ID de construtor em todas as estruturas de H e D
  const remapConstructorId = (oldId, newId) => {
    if (!oldId || !newId || oldId === newId) return;
    for (const z of Object.values(H.Z || {})) {
      if (Array.isArray(z.c)) {
        for (const row of z.c) if (row[1] === oldId) row[1] = newId;
      }
      for (const k of ['veq', 'peq']) {
        if (!Array.isArray(z[k])) continue;
        for (const it of z[k]) if (it[0] === oldId) it[0] = newId;
      }
    }
    for (const t of H.T || []) {
      if (t.cc === oldId) t.cc = newId;
      if (t.vc === oldId) t.vc = newId;
    }
    for (const g of H.G || []) {
      if (!Array.isArray(g.polc)) continue;
      const m = new Map();
      for (const [cid, n] of g.polc) {
        const id2 = cid === oldId ? newId : cid;
        m.set(id2, (m.get(id2) || 0) + (+n || 0));
      }
      g.polc = [...m.entries()];
    }
    if (Array.isArray(H.RC)) {
      for (const [, cats] of H.RC) for (const [, items] of cats || []) for (const it of items || []) {
        if (it.r === oldId) it.r = newId;
        if (it.r2 === oldId) it.r2 = newId;
      }
    }
    if (D?.fichas?.[oldId]) {
      if (!D.fichas[newId]) {
        D.fichas[newId] = D.fichas[oldId];
      } else {
        const dst = D.fichas[newId], src = D.fichas[oldId];
        const ySet = new Set((dst.anos || []).map(r => +r[0]));
        for (const row of src.anos || []) if (!ySet.has(+row[0])) (dst.anos ??= []).push(row);
      }
      delete D.fichas[oldId];
    }
    if (D?.chassis) {
      for (const L of D.chassis) for (const row of L.m || []) if (row[3] === oldId) row[3] = newId;
    }
  };
  X.remapConstructorId = remapConstructorId;

  // Remapeamento auxiliar de ID de motor em H.T e H.E
  const remapEngineId = (oldId, newId) => {
    if (!oldId || !newId || oldId === newId) return;
    for (const t of H.T || []) if (t.mot === oldId) t.mot = newId;
  };

  // Helper genérico para unificar duplicatas de um piloto preservando edições manuais
  const unifyDriver = (matchFn, canonical) => {
    const hits = (H.P || []).filter(matchFn);
    if (hits.length > 1) {
      hits.sort((a, b) => (b._edited ? 1 : 0) - (a._edited ? 1 : 0) || ((b.gp || 0) + (b.v || 0) * 5 + (b.pod || 0) * 2) - ((a.gp || 0) + (a.v || 0) * 5 + (a.pod || 0) * 2) || (a.id === canonical.id ? -1 : 1));
      const keep = hits[0];
      for (let i = 1; i < hits.length; i++) {
        const dup = hits[i];
        for (const k of ['gp', 'v', 'p', 'pod', 'vn', 'pn', 'podn']) {
          const mx = Math.max(keep[k] || 0, dup[k] || 0);
          if (mx) keep[k] = mx;
        }
        if (dup.tit?.length) keep.tit = [...new Set([...(keep.tit || []), ...dup.tit])].sort((a, b) => a - b);
        if (dup.vice?.length) keep.vice = [...new Set([...(keep.vice || []), ...dup.vice])].sort((a, b) => a - b);
        if (!keep.avatar && dup.avatar) keep.avatar = dup.avatar;
        if (!keep.helmet && dup.helmet) keep.helmet = dup.helmet;
        if (!keep.suit && dup.suit) keep.suit = dup.suit;
        if (!keep.camp && dup.camp) keep.camp = dup.camp;
        remapDriverId(dup.id, keep.id);
      }
      const dropIds = new Set(hits.slice(1).map(x => x.id));
      H.P = H.P.filter(p => !dropIds.has(p.id) || p === keep);
      if (!keep._edited) {
        if (canonical.n) keep.n = canonical.n;
        if (canonical.s) keep.s = canonical.s;
        if (canonical.nac) keep.nac = canonical.nac;
        if (canonical.iso) keep.iso = canonical.iso;
      }
    } else if (hits.length === 1) {
      const keep = hits[0];
      if (!keep._edited) {
        if (canonical.n) keep.n = canonical.n;
        if (canonical.s) keep.s = canonical.s;
        if (canonical.nac && canonical.forceNac) keep.nac = canonical.nac;
        else if (canonical.nac && !keep.nac) keep.nac = canonical.nac;
        if (canonical.iso && canonical.forceNac) keep.iso = canonical.iso;
        else if (canonical.iso && !keep.iso) keep.iso = canonical.iso;
      }
    } else if (canonical.createIfMissing) {
      H.P.push({id: canonical.id, n: canonical.n, s: canonical.s, nac: canonical.nac || '', iso: canonical.iso || '', gp: 0, v: 0, p: 0, pod: 0});
    }
  };

  // Unificação e correção dos pilotos solicitados (v16)
  unifyDriver(p => /viskov|visikov/.test(norm((p.s || '') + ' ' + (p.id || ''))), {id: 'brun-viskovitsy', n: 'Brun', s: 'VISKOVITSY', createIfMissing: true});
  unifyDriver(p => {
    const sn = norm(p.s || '').trim(), fn = norm(p.n || '').trim(), idn = norm(p.id || '');
    if (/berr?haus/.test(sn) && (!fn || fn.startsWith('t'))) return true;
    if (/^(menaus|henaus|thohaus)$/.test(sn)) return true;
    return /thomas[-_]?berr?haus|t[-_]?(menaus|henaus|thohaus)/.test(idn);
  }, {id: 'thomas-berhaus', n: 'Thomas', s: 'BERHAUS', createIfMissing: true});
  unifyDriver(p => /str?andsmoort/.test(norm((p.s || '') + ' ' + (p.id || ''))), {id: 'strandsmoort', n: 'Zenen', s: 'STRANDSMOORT', createIfMissing: false});
  unifyDriver(p => /arr?quen[io]/.test(norm((p.s || '') + ' ' + (p.id || ''))), {id: 'arquenio', n: 'Fabio', s: 'ARQUENIO', createIfMissing: false});
  unifyDriver(p => {
    const sn = norm(p.s || '').replace(/\s+/g, ' ').trim(), fn = norm(p.n || '').trim(), idn = norm(p.id || '');
    if (/(de\s+)?gr[ae]a?ss?f|de\s+grasse/.test(sn) && (!fn || fn.startsWith('t'))) return true;
    return /de[-_]?gr[ae]a?ss?f|de[-_]?grasse|tjenders/.test(idn);
  }, {id: 'de-graasf', n: 'Tjenders', s: 'DE GRAASF', nac: 'HOL', iso: 'nl', forceNac: true, createIfMissing: true});

  // Unificação e correção adicional de pilotos (v17)
  unifyDriver(p => /asjavelo|assauelo/.test(norm((p.s || '') + ' ' + (p.id || ''))), {id: 'assauelo', n: 'Martín', s: 'ASSAUELO', createIfMissing: true});
  unifyDriver(p => /eneyam[ai]/.test(norm((p.s || '') + ' ' + (p.id || ''))), {id: 'eneyama', n: 'Nari', s: 'ENEYAMA', createIfMissing: true});
  unifyDriver(p => /jorge[\s\-_]?lanus/.test(norm((p.s || '') + ' ' + (p.id || ''))), {id: 'jorge-lanus', n: 'Mario', s: 'JORGE LANUS', nac: 'ARG', iso: 'ar', forceNac: true, createIfMissing: true});
  unifyDriver(p => {
    const sn = norm(p.s || '').trim(), fn = norm(p.n || '').trim(), idn = norm(p.id || '');
    if (/berr?haus/.test(sn) && fn.startsWith('l')) return true;
    return /lewen[-_]?berr?haus|l[-_]?berr?haus/.test(idn);
  }, {id: 'lewen-berhaus', n: 'Lewen', s: 'BERHAUS', createIfMissing: true});
  unifyDriver(p => /itt?erutt?i/.test(norm((p.s || '') + ' ' + (p.id || ''))), {id: 'iterutti', n: 'Enzo', s: 'ITERUTTI', createIfMissing: true});
  unifyDriver(p => /costwood/.test(norm((p.s || '') + ' ' + (p.id || ''))), {id: 'costwood', n: 'Mike', s: 'COSTWOOD', nac: 'GBR', iso: 'gb', forceNac: true, createIfMissing: true});
  unifyDriver(p => /\bsewan\b/.test(norm((p.s || '') + ' ' + (p.id || ''))), {id: 'sewan', n: 'Owen', s: 'SEWAN', nac: 'EUA', iso: 'us', forceNac: true, createIfMissing: true});
  unifyDriver(p => /a[mn]bueves/.test(norm((p.s || '') + ' ' + (p.id || ''))), {id: 'anbueves', n: 'Charles', s: 'ANBUEVES', createIfMissing: true});

  // Helper para criar/unificar construtores preservando estatísticas completas
  const unifyConstructor = (matchFn, canonical) => {
    H.C ??= [];
    const hits = H.C.filter(matchFn);
    if (hits.length > 1) {
      hits.sort((a, b) => (b._edited ? 1 : 0) - (a._edited ? 1 : 0) || ((b.v || 0) * 5 + (b.p || 0) * 2 + (b.tit?.length || 0) * 20) - ((a.v || 0) * 5 + (a.p || 0) * 2 + (a.tit?.length || 0) * 20) || (a.id === canonical.id ? -1 : 1));
      const keep = hits[0];
      for (let i = 1; i < hits.length; i++) {
        const dup = hits[i];
        // Se forem IDs distintos (ex: Porshe + Porsche, DAMS Renault + DAMS Ast.Martin), soma estatísticas
        const sameId = keep.id === dup.id;
        keep.v = sameId ? Math.max(keep.v || 0, dup.v || 0) : (keep.v || 0) + (dup.v || 0);
        keep.p = sameId ? Math.max(keep.p || 0, dup.p || 0) : (keep.p || 0) + (dup.p || 0);
        if (dup.pod) keep.pod = sameId ? Math.max(keep.pod || 0, dup.pod || 0) : (keep.pod || 0) + (dup.pod || 0);
        if (dup.tit?.length) keep.tit = [...new Set([...(keep.tit || []), ...dup.tit])].sort((a, b) => a - b);
        if (dup.vice?.length) keep.vice = [...new Set([...(keep.vice || []), ...dup.vice])].sort((a, b) => a - b);
        if (!keep.nac && dup.nac) keep.nac = dup.nac;
        if (!keep.iso && dup.iso) keep.iso = dup.iso;
        if (!keep.sede && dup.sede) keep.sede = dup.sede;
        if (!keep.cor && dup.cor) keep.cor = dup.cor;
        if (!keep.logo && dup.logo) keep.logo = dup.logo;
        if (!keep.camp && dup.camp) keep.camp = dup.camp;
        if (dup.chassis?.length) keep.chassis = [...(keep.chassis || []), ...dup.chassis];
        remapConstructorId(dup.id, keep.id);
      }
      const dropSet = new Set(hits.slice(1));
      H.C = H.C.filter(c => !dropSet.has(c));
      if (canonical.id && keep.id !== canonical.id && !H.C.some(c => c !== keep && c.id === canonical.id)) {
        const oldId = keep.id;
        keep.id = canonical.id;
        remapConstructorId(oldId, canonical.id);
      }
      if (!keep._edited) {
        keep.nome = fmtConsName(canonical.nome);
        if (!keep.nac && canonical.nac) keep.nac = canonical.nac;
        if (!keep.iso && canonical.iso) keep.iso = canonical.iso;
        if (!keep.cor && canonical.cor) keep.cor = canonical.cor;
        if (!keep.sede && canonical.sede) keep.sede = canonical.sede;
      }
    } else if (hits.length === 1) {
      const keep = hits[0];
      if (canonical.id && keep.id !== canonical.id && !H.C.some(c => c !== keep && c.id === canonical.id)) {
        const oldId = keep.id;
        keep.id = canonical.id;
        remapConstructorId(oldId, canonical.id);
      }
      if (!keep._edited) {
        keep.nome = fmtConsName(canonical.nome);
        if (!keep.nac && canonical.nac) keep.nac = canonical.nac;
        if (!keep.iso && canonical.iso) keep.iso = canonical.iso;
        if (!keep.cor && canonical.cor) keep.cor = canonical.cor;
        if (!keep.sede && canonical.sede) keep.sede = canonical.sede;
      }
    } else if (canonical.createIfMissing && !H.C.some(c => c.id === canonical.id)) {
      H.C.push({id: canonical.id, nome: fmtConsName(canonical.nome), nac: canonical.nac || '', iso: canonical.iso || '', cor: canonical.cor || '#176AC7', sede: canonical.sede || '', v: 0, p: 0});
    }
  };

  // Construtores adicionados/unificados/corrigidos (v16)
  unifyConstructor(c => /^cooper$/.test(norm(c.nome || '').trim()) || norm(c.id || '') === 'cooper', {id: 'cooper', nome: 'COOPER', nac: 'GBR', iso: 'gb', cor: '#006A4E', sede: 'Surbiton, Reino Unido', createIfMissing: true});
  unifyConstructor(c => /^kurtis[\s\-]?kraft$/.test(norm(c.nome || '').trim()) || /kurtis/.test(norm(c.id || '')), {id: 'kurtis-kraft', nome: 'KURTIS-KRAFT', nac: 'EUA', iso: 'us', cor: '#1D4ED8', sede: 'Glendale, Estados Unidos', createIfMissing: true});
  unifyConstructor(c => /^porsh?e$|^porsche$/.test(norm(c.nome || '').trim()) || /^porsh?e$|^porsche$/.test(norm(c.id || '')), {id: 'porsche', nome: 'PORSCHE', nac: 'ALE', iso: 'de', cor: '#B91C1C', sede: 'Stuttgart, Alemanha', createIfMissing: true});
  unifyConstructor(c => /^montreau(\s+porsh?e|\s+porsche)?$/.test(norm(c.nome || '').trim()) || /^montreau/.test(norm(c.id || '')), {id: 'montreau', nome: 'MONTREAU', nac: 'FRA', iso: 'fr', cor: '#2563EB', sede: 'França', createIfMissing: true});
  unifyConstructor(c => /^ford(\s+cosworth)?$/.test(norm(c.nome || '').trim()) || /^ford$/.test(norm(c.id || '')), {id: 'ford', nome: 'FORD', nac: 'EUA', iso: 'us', cor: '#003478', sede: 'Dearborn, Estados Unidos', createIfMissing: true});
  unifyConstructor(c => /^repco(\s+int\.?|\s+international)?$/.test(norm(c.nome || '').trim()) || /^repco/.test(norm(c.id || '')), {id: 'repco', nome: 'REPCO', nac: 'AUS', iso: 'au', cor: '#0F766E', sede: 'Austrália', createIfMissing: true});
  unifyConstructor(c => /^dams(\s+.*)?$/.test(norm(c.nome || '').trim()) || /^dams/.test(norm(c.id || '')), {id: 'dams', nome: 'DAMS', nac: 'FRA', iso: 'fr', cor: '#0284C7', sede: 'Le Mans, França', createIfMissing: true});
  unifyConstructor(c => /^jaguar(\s+toyota)?$/.test(norm(c.nome || '').trim()) || /^jaguar/.test(norm(c.id || '')), {id: 'jaguar', nome: 'JAGUAR', nac: 'GBR', iso: 'gb', cor: '#046A38', sede: 'Milton Keynes, Reino Unido', createIfMissing: true});
  unifyConstructor(c => /^dallara(\s+arancia)?$/.test(norm(c.nome || '').trim()) || /^dallara/.test(norm(c.id || '')), {id: 'dallara', nome: 'DALLARA', nac: 'ITA', iso: 'it', cor: '#DC2626', sede: 'Parma, Itália', createIfMissing: true});
  unifyConstructor(c => /^muller(\s+rt)?(\s+audi)?$/.test(norm(c.nome || '').trim()) || /^muller/.test(norm(c.id || '')), {id: 'muller', nome: 'MULLER', nac: 'ALE', iso: 'de', cor: '#374151', sede: 'Alemanha', createIfMissing: true});
  unifyConstructor(c => /^tyrr?ell(\s+honda)?$/.test(norm(c.nome || '').trim()) || /^tyrr?ell/.test(norm(c.id || '')), {id: 'tyrrell', nome: 'TYRRELL', nac: 'GBR', iso: 'gb', cor: '#1E40AF', sede: 'Ockham, Reino Unido', createIfMissing: true});
  unifyConstructor(c => /^cath?erham(\s+.*)?$/.test(norm(c.nome || '').trim()) || /^cath?erham/.test(norm(c.id || '')), {id: 'caterham', nome: 'CATERHAM', nac: 'MAL', iso: 'my', cor: '#15803D', sede: 'Leafield, Reino Unido', createIfMissing: true});
  unifyConstructor(c => /^modena(\s+arancia)?$/.test(norm(c.nome || '').trim()) || /^modena/.test(norm(c.id || '')), {id: 'modena', nome: 'MODENA', nac: 'ITA', iso: 'it', cor: '#EA580C', sede: 'Modena, Itália', createIfMissing: true});
  unifyConstructor(c => /^steiermark(\s+.*)?$/.test(norm(c.nome || '').trim()) || /^steiermark/.test(norm(c.id || '')), {id: 'steiermark', nome: 'STEIERMARK', nac: 'AUT', iso: 'at', cor: '#047857', sede: 'Áustria', createIfMissing: true});
  unifyConstructor(c => /^montverdi(\s+.*)?$/.test(norm(c.nome || '').trim()) || /^montverdi/.test(norm(c.id || '')), {id: 'montverdi', nome: 'MONTVERDI', nac: 'SUI', iso: 'ch', cor: '#991B1B', sede: 'Suíça', createIfMissing: true});
  unifyConstructor(c => /^aston\s+(martin|motorsport)$/.test(norm(c.nome || '').trim()), {id: 'aston-martin', nome: 'ASTON MARTIN', nac: 'GBR', iso: 'gb', cor: '#006F62', createIfMissing: false});

  // Normaliza referências antigas 'catherham' em D (linhagens, reservas, testes, carros)
  if (D) {
    if (Array.isArray(D.lin)) {
      for (const grp of D.lin) {
        if (!Array.isArray(grp)) continue;
        for (const e of grp) {
          if (e && e.c === 'catherham') e.c = 'caterham';
          if (e && typeof e.n === 'string' && /catherham/i.test(e.n)) e.n = e.n.replace(/catherham/gi, 'Caterham');
        }
      }
    }
    if (D.res && typeof D.res === 'object') {
      for (const arr of Object.values(D.res)) {
        if (!Array.isArray(arr)) continue;
        for (const r of arr) if (r && typeof r.eq === 'string' && /catherham/i.test(r.eq)) r.eq = r.eq.replace(/catherham/gi, 'Caterham');
      }
    }
    if (D.testes && typeof D.testes === 'object') {
      for (const arr of Object.values(D.testes)) {
        if (!Array.isArray(arr)) continue;
        for (const day of arr) {
          for (const r of day?.r || []) if (r && typeof r.eq === 'string' && /catherham/i.test(r.eq)) r.eq = r.eq.replace(/catherham/gi, 'Caterham');
        }
      }
    }
  }

  // Padroniza TODOS os construtores em MAIÚSCULAS
  for (const c of H.C || []) {
    if (c.nome) c.nome = fmtConsName(c.nome);
  }

  // Unifica e padroniza TODOS os motores (Primeira letra maiúscula, demais minúsculas)
  H.E ??= [];
  const engByNorm = new Map();
  const dedupE = [];
  for (const e of H.E) {
    e.nome = fmtEngName(e.nome || e.id);
    const k = norm(e.nome);
    if (engByNorm.has(k)) {
      const keep = engByNorm.get(k);
      keep.v = (keep.v || 0) + (e.v || 0);
      keep.tit = [...new Set([...(keep.tit || []), ...(e.tit || [])])].sort((a, b) => a - b);
      if (!keep.nac && e.nac) keep.nac = e.nac;
      if (!keep.iso && e.iso) keep.iso = e.iso;
      remapEngineId(e.id, keep.id);
    } else {
      const canonEid = k.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      if (canonEid && e.id !== canonEid) {
        const oldEid = e.id;
        e.id = canonEid;
        remapEngineId(oldEid, canonEid);
      }
      engByNorm.set(k, e);
      dedupE.push(e);
    }
  }
  H.E = dedupE;
  const ENSURE_ENGINES = [
    {id: 'acer', nome: 'Acer', nac: 'TWN', iso: 'tw'},
    {id: 'arancia', nome: 'Arancia', nac: 'ITA', iso: 'it'},
    {id: 'aston-martin', nome: 'Aston Martin', nac: 'GBR', iso: 'gb'},
    {id: 'audi', nome: 'Audi', nac: 'ALE', iso: 'de'},
    {id: 'bmw', nome: 'Bmw', nac: 'ALE', iso: 'de'},
    {id: 'brm', nome: 'Brm', nac: 'GBR', iso: 'gb'},
    {id: 'cosworth', nome: 'Cosworth', nac: 'GBR', iso: 'gb'},
    {id: 'ferrari', nome: 'Ferrari', nac: 'ITA', iso: 'it'},
    {id: 'ford', nome: 'Ford', nac: 'EUA', iso: 'us'},
    {id: 'honda', nome: 'Honda', nac: 'JAP', iso: 'jp'},
    {id: 'lamborghini', nome: 'Lamborghini', nac: 'ITA', iso: 'it'},
    {id: 'maserati', nome: 'Maserati', nac: 'ITA', iso: 'it'},
    {id: 'mercedes', nome: 'Mercedes', nac: 'ALE', iso: 'de'},
    {id: 'petronas', nome: 'Petronas', nac: 'MAL', iso: 'my'},
    {id: 'peugeot', nome: 'Peugeot', nac: 'FRA', iso: 'fr'},
    {id: 'porsche', nome: 'Porsche', nac: 'ALE', iso: 'de'},
    {id: 'rbpt', nome: 'RBPT', nac: 'AUT', iso: 'at'},
    {id: 'renault', nome: 'Renault', nac: 'FRA', iso: 'fr'},
    {id: 'repco', nome: 'Repco', nac: 'AUS', iso: 'au'},
    {id: 'tag', nome: 'Tag', nac: 'ALE', iso: 'de'},
    {id: 'tag-heuer', nome: 'Tag Heuer', nac: 'SUI', iso: 'ch'},
    {id: 'toyota', nome: 'Toyota', nac: 'JAP', iso: 'jp'}
  ];
  for (const ee of ENSURE_ENGINES) {
    const k = norm(ee.nome);
    if (!engByNorm.has(k)) {
      const obj = {id: ee.id, nome: fmtEngName(ee.nome), nac: ee.nac, iso: ee.iso, v: 0, tit: []};
      H.E.push(obj);
      engByNorm.set(k, obj);
    }
  }
  H.E.sort((a, b) => (b.v || 0) - (a.v || 0) || (b.tit?.length || 0) - (a.tit?.length || 0) || a.nome.localeCompare(b.nome, 'pt'));


  // Unifica qualquer duplicata de Bennoit FIGGULER (figguler / figuler / figguller / benoit-figguler) em 1 única ficha
  const isFigguler = p => {
    const sn = norm(p?.s || '').replace(/\s+/g, '');
    const idn = norm(p?.id || '');
    return /^figg?ul+er$/.test(sn) || /figg?ul+er/.test(idn);
  };
  const figs = (H.P || []).filter(isFigguler);
  if (figs.length > 1) {
    // Prefere a ficha editada pelo usuário ou a que já tem mais estatísticas históricas
    figs.sort((a, b) => (b._edited ? 1 : 0) - (a._edited ? 1 : 0) || ((b.gp || 0) + (b.v || 0) * 5 + (b.pod || 0) * 2) - ((a.gp || 0) + (a.v || 0) * 5 + (a.pod || 0) * 2) || (a.id === 'figguler' ? -1 : 1));
    const keep = figs[0];
    for (let i = 1; i < figs.length; i++) {
      const dup = figs[i];
      for (const k of ['gp', 'v', 'p', 'pod', 'vn', 'pn', 'podn']) {
        const mx = Math.max(keep[k] || 0, dup[k] || 0);
        if (mx) keep[k] = mx;
      }
      if (dup.tit?.length) keep.tit = [...new Set([...(keep.tit || []), ...dup.tit])].sort((a, b) => a - b);
      if (dup.vice?.length) keep.vice = [...new Set([...(keep.vice || []), ...dup.vice])].sort((a, b) => a - b);
      if (!keep.avatar && dup.avatar) keep.avatar = dup.avatar;
      if (!keep.helmet && dup.helmet) keep.helmet = dup.helmet;
      if (!keep.suit && dup.suit) keep.suit = dup.suit;
      if (!keep.eqAtual && dup.eqAtual) keep.eqAtual = dup.eqAtual;
      if (!keep.equipes && dup.equipes) keep.equipes = dup.equipes;
      else if (dup.equipes && keep.equipes && !norm(keep.equipes).includes(norm(dup.equipes))) keep.equipes = `${keep.equipes}, ${dup.equipes}`;
      if (!keep.camp && dup.camp) keep.camp = dup.camp;
      if (dup.ativo && !keep._edited) keep.ativo = true;
      remapDriverId(dup.id, keep.id);
    }
    const dropIds = new Set(figs.slice(1).map(x => x.id));
    H.P = H.P.filter(p => !dropIds.has(p.id) || p === keep);
    if (!keep._edited) {
      keep.n = 'Bennoit';
      keep.s = 'FIGGULER';
      if (!keep.nac) keep.nac = 'FRA';
      if (!keep.iso) keep.iso = 'fr';
      if (!keep.eqAtual) keep.eqAtual = 'SAUBER';
    }
  }

  // Garante fichas completas e status ativo (verde) para os 4 pilotos do grid 2025 (sem sobrescrever edições manuais)
  const ENSURE_2025_P = [
    {id:'vincel', n:'Hugh', s:'VINCEL', nac:'GBR', iso:'gb', ativo:true, eqAtual:'ALPINE', equipes:'ALPINE (2025)', gp:0, v:0, p:0, pod:0, helmet:{base:'#0090FF', stripe:'#FF4D94', visor:'#111827', style:'classic', num:''}, suit:{main:'#0090FF', sec:'#111827', accent:'#FF4D94', gloves:'#111827', boots:'#111827', style:'classic'}},
    {id:'hyan-smith', n:'Hyan', s:'SMITH', nac:'NZL', iso:'nz', ativo:true, eqAtual:'ALPINE', equipes:'ALPINE (2025)', gp:0, v:0, p:0, pod:0, helmet:{base:'#0090FF', stripe:'#FFFFFF', visor:'#111827', style:'diagonal', num:''}, suit:{main:'#0090FF', sec:'#111827', accent:'#FFFFFF', gloves:'#111827', boots:'#111827', style:'classic'}},
    {id:'figguler', n:'Bennoit', s:'FIGGULER', nac:'FRA', iso:'fr', ativo:true, eqAtual:'SAUBER', equipes:'SAUBER (2025)', gp:0, v:0, p:0, pod:0, helmet:{base:'#D62828', stripe:'#FFFFFF', visor:'#111827', style:'top', num:''}, suit:{main:'#D62828', sec:'#111827', accent:'#FFFFFF', gloves:'#111827', boots:'#111827', style:'chest'}},
    {id:'sampieri', n:'Filippo', s:'SAMPIERI', nac:'ITA', iso:'it', ativo:true, eqAtual:'SAUBER', equipes:'SAUBER (2025)', gp:0, v:0, p:0, pod:0, helmet:{base:'#D62828', stripe:'#16A34A', visor:'#111827', style:'classic', num:''}, suit:{main:'#D62828', sec:'#111827', accent:'#FFFFFF', gloves:'#D62828', boots:'#111827', style:'chest'}}
  ];
  for (const ep of ENSURE_2025_P) {
    const found = H.P.find(p =>
      p.id === ep.id ||
      (ep.id === 'figguler' && isFigguler(p)) ||
      (norm(p.s || '') === norm(ep.s) && norm(p.n || '').startsWith(norm(ep.n)[0]))
    );
    if (!found) {
      H.P.push({...ep});
    } else {
      if (ep.id === 'sampieri' && norm(found.n || '') === 'fillipo') found.n = 'Filippo';
      if (!found._edited) {
        found.ativo = true;
      if (!found.eqAtual) found.eqAtual = ep.eqAtual;
      if (!found.iso) found.iso = ep.iso;
      if (!found.helmet) found.helmet = {...ep.helmet};
      if (!found.suit) found.suit = {...ep.suit};
      }
    }
  }
  X.P = Object.fromEntries(H.P.map(p => [p.id, p]));
  // Pilotos ativos no grid atual da F1 (2025 — exclui explicitamente Leonor Smith; respeita edições manuais do Editor)
  X.activeP = new Set();
  for (const p of H.P) {
    const fn = norm(p.n || '').trim();
    const sn = norm(p.s || '').trim();
    if (fn === 'leonor' && sn === 'smith') continue;
    if (p._edited) {
      if (p.camp === 'ativo' || p.ativo) X.activeP.add(p.id);
      continue;
    }
    const isHSmith = sn === 'smith' && fn.startsWith('h');
    if (p.camp === 'ativo' || p.ativo || GRID_2025_SURNAMES.has(sn) || isHSmith) X.activeP.add(p.id);
  }
  if (D && D.fichas) {
    for (const f of Object.values(D.fichas)) {
      const r25 = (f.rows || []).find(r => r.a === 2025 || r.ano === 2025);
      if (r25 && r25.pilotos) {
        for (const pid of r25.pilotos) {
          const p = X.P[pid];
          if (p && !(norm(p.n || '').trim() === 'leonor' && norm(p.s || '').trim() === 'smith')) X.activeP.add(pid);
        }
      }
    }
  }
  // Garante que o título de 2024 da Ferrari esteja contabilizado em Recordes / Construtores / Campeonatos (16 -> 17)
  if (Array.isArray(H.RC)) {
    for (const [grp, cats] of H.RC) {
      if (!/campeonat|titul/i.test(norm(grp))) continue;
      for (const [, items] of cats || []) {
        for (const it of items || []) {
          if (it.r === 'ferrari' && String(it.v).trim() === '16') {
            it.v = '17';
            if (it.x && /2023/.test(it.x) && !/2024/.test(it.x)) it.x = it.x.replace(/2023/g, '2024');
          }
        }
      }
    }
  }
  // Construtores ativos no grid atual da F1 (2025)
  X.activeC = new Set();
  for (const c of H.C) {
    const cn = norm(c.nome || '').trim();
    const cid = norm(c.id || '').trim();
    if (c.camp === 'ativo' || c.ativo || GRID_2025_CONSTRUCTORS.has(cn) || GRID_2025_CONSTRUCTORS.has(cid.replace(/-/g, ' '))) {
      X.activeC.add(c.id);
    }
  }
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
  for (const c of H.C) { const dl = defaultTeamLogo(c); if (dl && (!c.logo || (!String(c.logo).startsWith('data:') && !c._logoEdited))) c.logo = dl; }
  // nações
  X.N = {};
  for (const p of H.P) {
    const n = X.N[p.nac] ??= {code: p.nac, iso: p.iso, pilotos: 0, venc: 0, v: 0, p: 0, pod: 0, gp: 0, tit: 0, camp: 0, vice: 0, cons: 0, vc: 0, pc: 0};
    n.pilotos++; if (p.v) n.venc++;
    n.v += p.v || 0; n.p += p.p || 0; n.pod += p.pod || 0; n.gp += p.gp || 0;
    const tCount = (p.tit || []).length;
    n.tit += tCount;
    if (tCount || p.camp) n.camp++;
    n.vice += (p.vice || []).length;
  }
  for (const c of H.C) { const n = X.N[c.nac] ??= {code: c.nac, iso: c.iso, pilotos: 0, venc: 0, v: 0, p: 0, pod: 0, gp: 0, tit: 0, camp: 0, vice: 0, cons: 0, vc: 0, pc: 0}; n.cons++; n.vc += c.v || 0; n.pc += c.p || 0; }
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
  // Classificações finais completas de pilotos (pasta CLASSIFICAÇÕES — 69 temporadas, 1.371 registros)
  const FULL_DRIVER_STANDINGS = {"1950":[[1,"T. SUZON","RENAULT",195],[2,"C. HILL","MASERATI",156],[3,"J. FARINA","MASERATI",148],[4,"A. IRRATI","ALFA ROMEO",140],[5,"C. MERREGERS","RENAULT",137],[6,"J. CAMPOS","BRM",129],[7,"A. ILLARD","FERRARI",109],[8,"D. AMADEUS","VANWALL",105],[9,"B. ERICSSON","VANWALL",100],[10,"M. OSTEN","FERRARI",89],[11,"S. BASSER","CLIMAX",82],[12,"M. ASSAUELO","ALFA ROMEO",72],[13,"P. BORDEAUX","BRM",71],[14,"P. CUTTON","COOPER",52],[15,"J. MCMILIAN","KURTIS-KRAFT",46],[16,"A. FRISIONE","COOPER",43],[17,"N. ENEYAMA","CLIMAX",41],[18,"T. BERHAUS","MERCEDES",32],[19,"M. SILLER","MERCEDES",22],[20,"D. AFTON","KURTIS-KRAFT",20]],"1951":[[1,"T. SUZON","RENAULT",260],[2,"C. MERREGERS","RENAULT",240],[3,"C. HILL","MASERATI",205],[4,"J. FARINA","MASERATI",174],[5,"P. BORDEAUX","BRM",152],[6,"A. ILLARD","FERRARI",126],[7,"B. ERICSSON","VANWALL",125],[8,"H. STOMAN","ALFA ROMEO",115],[9,"F. MITJLAND","ALFA ROMEO",104],[10,"S. BASSER","CLIMAX",97],[11,"D. AMADEUS","VANWALL",92],[12,"A. IRRATI","FERRARI",87],[13,"J. MCMILIAN","KURTIS-KRAFT",76],[14,"J. CAMPOS","BRM",71],[15,"T. BERHAUS","MERCEDES",65],[16,"M. SILLER","MERCEDES",60],[17,"C. VILLANI","CLIMAX",55],[18,"G. DERRICK","COOPER",45],[19,"V. CAUZZI","KURTIS-KRAFT",41],[20,"M. JORGE LANUS","COOPER",40]],"1952":[[1,"B. ERICSSON","MASERATI",190],[2,"A. TIMASI","MERCEDES",167],[3,"C. HILL","MASERATI",165],[4,"B. CONSTANÇA","VANWALL",162],[5,"H. STOMAN","ALFA ROMEO",148],[6,"C. MERREGERS","RENAULT",135],[7,"A. ILLARD","FERRARI",123],[8,"A. IRRATI","FERRARI",120],[9,"P. BORDEAUX","BRM",115],[10,"S. BASSER","CLIMAX",112],[11,"G. DERRICK","ASTON MARTIN",105],[12,"C. ASMARTH","BRM",103],[13,"O. GUNTHËR","VANWALL",100],[14,"F. MITJLAND","ALFA ROMEO",92],[15,"S. CONTRERAS","CLIMAX",86],[16,"D. HULME","ASTON MARTIN",86],[17,"T. SUZON","RENAULT",67],[18,"I. MARTINELLI","KURTIS-KRAFT",65],[19,"T. BERHAUS","MERCEDES",58],[20,"J. MCMILIAN","KURTIS-KRAFT",31]],"1953":[[1,"C. HILL","MASERATI",193],[2,"B. CONSTANÇA","MERCEDES",169],[3,"L. BERHAUS","FERRARI",147],[4,"T. SUZON","RENAULT",144],[5,"S. CONTRERAS","VANWALL",144],[6,"C. ASMARTH","BRM",131],[7,"M. BORDOSSI","CLIMAX",125],[8,"C. MERREGERS","RENAULT",120],[9,"B. ERICSSON","MASERATI",108],[10,"S. BASSER","CLIMAX",107],[11,"D. HULME","ASTON MARTIN",105],[12,"S. VEHAM","KURTIS-KRAFT",101],[13,"A. TIMASI","MERCEDES",96],[14,"A. IRRATI","FERRARI",96],[15,"H. STOMAN","ALFA ROMEO",91],[16,"P. BORDEAUX","BRM",86],[17,"T. CAUCASI","ALFA ROMEO",83],[18,"G. DERRICK","ASTON MARTIN",79],[19,"O. GUNTHËR","VANWALL",71],[20,"I. MARTINELLI","KURTIS-KRAFT",34]],"1954":[[1,"Z. STRANDSMOORT","FERRARI",164],[2,"S. VEHAM","AFM",152],[3,"P. BORDEAUX","BRM",138],[4,"H. STOMAN","MATRA",135],[5,"B. ERICSSON","MASERATI",133],[6,"B. CONSTANÇA","MERCEDES",127],[7,"S. CONTRERAS","VANWALL",126],[8,"M. BORDOSSI","VANWALL",119],[9,"T. AMURO","CLIMAX",119],[10,"T. SUZON","RENAULT",114],[11,"D. HULME","ASTON MARTIN",109],[12,"S. BASSER","CLIMAX",105],[13,"L. BERHAUS","RENAULT",104],[14,"A. IRRATI","FERRARI",101],[15,"J. REUNERS","MATRA",93],[16,"C. ASMARTH","BRM",91],[17,"C. HILL","MASERATI",83],[18,"O. GUNTHËR","AFM",78],[19,"G. DERRICK","ASTON MARTIN",72],[20,"A. TIMASI","MERCEDES",67]],"1955":[[1,"M. BORDOSSI","VANWALL",153],[2,"A. IRRATI","FERRARI",151],[3,"G. DERRICK","ASTON MARTIN",141],[4,"T. SUZON","RENAULT",132],[5,"C. HILL","MASERATI",128],[6,"B. CONSTANÇA","MERCEDES",123],[7,"O. GUNTHËR","AFM",123],[8,"S. VEHAM","AFM",120],[9,"A. TIMASI","MERCEDES",114],[10,"S. BASSER","CLIMAX",110],[11,"Z. STRANDSMOORT","FERRARI",106],[12,"P. BORDEAUX","RENAULT",103],[13,"C. ASMARTH","BRM",103],[14,"T. AMURO","CLIMAX",101],[15,"D. HULME","BRM",100],[16,"H. STOMAN","MATRA",93],[17,"J. REUNERS","MATRA",92],[18,"A. SAYN","ASTON MARTIN",85],[19,"S. CONTRERAS","VANWALL",78],[20,"B. ERICSSON","MASERATI",69]],"1956":[[1,"C. ASMARTH","BRM",152],[2,"L. CHIRON","VANWALL",149],[3,"C. HILL","MASERATI",145],[4,"A. IRRATI","FERRARI",136],[5,"J. ICXAN","MATRA",134],[6,"H. STOMAN","MATRA",127],[7,"S. VEHAM","AFM",127],[8,"A. UYAWAMA","TECHNISSAN",127],[9,"P. BORDEAUX","RENAULT",124],[10,"D. HULME","BRM",118],[11,"A. SAYN","ASTON MARTIN",113],[12,"T. AMURO","TECHNISSAN",113],[13,"P. SEIGGER","ASTON MARTIN",105],[14,"G. DERRICK","MERCEDES",104],[15,"B. CONSTANÇA","MERCEDES",92],[16,"S. CONTRERAS","VANWALL",86],[17,"Z. STRANDSMOORT","FERRARI",76],[18,"B. ERICSSON","MASERATI",76],[19,"M. BORDOSSI","RENAULT",70],[20,"C. MERREGERS","AFM",56]],"1957":[[1,"D. HULME","BRM",191],[2,"B. ERICSSON","MASERATI",154],[3,"V. CAUZZI","VANWALL",138],[4,"S. VEHAM","AFM",136],[5,"T. AMURO","TECHNISSAN",131],[6,"M. BORDOSSI","RENAULT",125],[7,"C. MERREGERS","AFM",122],[8,"C. NAGANO","TECHNISSAN",118],[9,"L. CHIRON","FERRARI",115],[10,"J. ICXAN","MATRA",115],[11,"B. CONSTANÇA","MERCEDES",110],[12,"S. CONTRERAS","ASTON MARTIN",110],[13,"A. SAYN","ASTON MARTIN",104],[14,"H. STOMAN","MATRA",101],[15,"G. DERRICK","MERCEDES",95],[16,"E. STREIMAN","BRM",95],[17,"P. SEIGGER","MASERATI",81],[18,"P. BORDEAUX","RENAULT",69],[19,"Z. STRANDSMOORT","FERRARI",65],[20,"D. SIMAN","VANWALL",55]],"1958":[[1,"P. BORDEAUX","LOTUS",151],[2,"S. CONTRERAS","ASTON MARTIN",147],[3,"J. ICXAN","MATRA",143],[4,"H. STOMAN","BRM",143],[5,"C. STEWART","VANWALL",137],[6,"B. ERICSSON","MASERATI",136],[7,"T. AMURO","TECHNISSAN",131],[8,"P. SEIGGER","MASERATI",120],[9,"M. BORDOSSI","LOTUS",120],[10,"L. CHIRON","FERRARI",118],[11,"C. NAGANO","TECHNISSAN",113],[12,"Z. STRANDSMOORT","FERRARI",104],[13,"T. SUZON","MATRA",103],[14,"D. HULME","BRM",98],[15,"S. VEHAM","AFM",96],[16,"A. SAYN","ASTON MARTIN",90],[17,"F. ARQUENIO","VANWALL",81],[18,"C. MERREGERS","AFM",81],[19,"V. CAUZZI","MERCEDES",66],[20,"B. CONSTANÇA","MERCEDES",52]],"1959":[[1,"A. SAYN","ASTON MARTIN",149],[2,"H. STOMAN","BRM",148],[3,"P. BORDEAUX","LOTUS",141],[4,"P. SEIGGER","MASERATI",139],[5,"J. ICXAN","AFM",139],[6,"Z. STRANDSMOORT","FERRARI",136],[7,"S. VEHAM","MATRA",134],[8,"C. STEWART","VANWALL",130],[9,"S. CONTRERAS","ASTON MARTIN",128],[10,"T. SUZON","MATRA",127],[11,"D. HULME","BRM",121],[12,"C. MERREGERS","AFM",104],[13,"V. CAUZZI","MERCEDES",97],[14,"B. CONSTANÇA","MERCEDES",95],[15,"F. ARQUENIO","VANWALL",91],[16,"M. BORDOSSI","LOTUS",82],[17,"B. ERICSSON","MASERATI",74],[18,"C. NAGANO","TECHNISSAN",74],[19,"L. CHIRON","FERRARI",62],[20,"T. AMURO","TECHNISSAN",59]],"1960":[[1,"P. BORDEAUX","LOTUS Renault",259],[2,"B. ERICSSON","ASTON MARTIN",256],[3,"B. CONSTANÇA","LACROIX Ferrari",183],[4,"Z. STRANDSMOORT","PORSCHE",176],[5,"J. MULLER","LOLA Mercedes",156],[6,"D. HULME","BRM Ford",154],[7,"S. CONTRERAS","ASTON MARTIN",147],[8,"J. ICXAN","AFM Mercedes",127],[9,"C. STEWART","LOTUS Renault",119],[10,"H. STOMAN","BRM Ford",112],[11,"D. JONES","LOLA Mercedes",84],[12,"S. VEHAM","MATRA Renault",83],[13,"L. CHIRON","FERRARI",82],[14,"F. THIMAS","FERRARI",81],[15,"T. DE BROOSK","PORSCHE",79],[16,"A. SAYN","MATRA Renault",67],[17,"N. CHATTEÂU","VANWALL Ford",23],[18,"E. DE MILLOS","LACROIX Ferrari",22],[19,"M. CLIUCCI","VANWALL Ford",12],[20,"F. ARQUENIO","AFM Mercedes",8]],"1961":[[1,"P. BORDEAUX","LOTUS Renault",279],[2,"B. ERICSSON","ASTON MARTIN",244],[3,"Z. STRANDSMOORT","PORSCHE",203],[4,"B. CONSTANÇA","LACROIX Ferrari",168],[5,"J. ICXAN","AFM Mercedes",140],[6,"J. MÜLLER","LOLA Mercedes",137],[7,"D. HULME","BRM Ford",128],[8,"H. STOMAN","BRM Ford",126],[9,"T. DE BROOSK","PORSCHE",119],[10,"C. STEWART","LOTUS Renault",119],[11,"M. CENÇOIS","LOLA Mercedes",111],[12,"S. CONTRERAS","ASTON MARTIN",105],[13,"B. VISKOVITSY","FERRARI",82],[14,"E. SANTOS","FERRARI",65],[15,"R. SERVENOS","MONTREAU Porsche",62],[16,"S. VEHAM","MATRA Renault",54],[17,"A. SAYN","MATRA Renault",37],[18,"S. ARNOUX","MONTREAU Porsche",24],[19,"E. DE MILLOS","LACROIX Ferrari",22],[20,"F. THIMAS","AFM Mercedes",10]],"1962":[[1,"B. ERICSSON","ASTON MARTIN",205],[2,"P. BORDEAUX","LOTUS Renault",197],[3,"J. MÜLLER","ASTON MARTIN",196],[4,"D. HULME","BRM Renault",182],[5,"Z. STRANDSMOORT","LOTUS Renault",175],[6,"B. CONSTANÇA","LACROIX Ferrari",139],[7,"C. AMANELI","LOLA Mercedes",127],[8,"A. SAYN","LOLA Mercedes",109],[9,"B. VISKOVITSY","BRM Renault",102],[10,"J. ICXAN","AFM Mercedes",99],[11,"H. TERMUNN","PORSCHE",81],[12,"H. STOMAN","LACROIX Ferrari",77],[13,"S. CONTRERAS","MONTREAU Porsche",57],[14,"E. SANTOS","FERRARI",55],[15,"T. DE BROOSK","AFM Mercedes",55],[16,"G. MARTINI","FERRARI",55],[17,"N. KARI","PORSCHE",31],[18,"S. ARNOUX","MATRA Renault",24],[19,"R. SERVENOS","MONTREAU Porsche",23],[20,"N. ILLOT","MATRA Renault",18]],"1963":[[1,"Z. STRANDSMOORT","LOTUS Renault",210],[2,"B.Ericsson","ASTON MARTIN",208],[3,"J.Muller","ASTON MARTIN",206],[4,"C.Amaneli","LOLA Renault",180],[5,"P.Bordeaux","LOTUS Renault",176],[6,"B.Constanca","LACROIX Renault",174],[7,"D.Hulme","BRM Renault",147],[8,"J.Icxan","AFM Porsche",137],[9,"A.Irrati","FERRARI",134],[10,"H.Termunn","LOLA Renault",119],[11,"B. VISKOVITSY","BRM Renault",99],[12,"H.Stoman","LACROIX Renault",83],[13,"P.Osttentort","PORSCHE",83],[14,"T.De Broosk","AFM Porsche",75],[15,"G.Martini","FERRARI",48],[16,"A.Marquez","MONTREAU Porsche",37],[17,"N.Kari","PORSCHE",35],[18,"S.Arnoux","MATRA Renault",34],[19,"N.Illot","MATRA Renault",30],[20,"D.Tompier","MONTREAU Porsche",15]],"1964":[[1,"C.Amaneli","LOLA Renault",241],[2,"Z. STRANDSMOORT","LOTUS Renault",203],[3,"B.Constanca","LACROIX Renault",203],[4,"B.Ericsson","ASTON MARTIN",181],[5,"J.Muller","ASTON MARTIN",160],[6,"P.Bordeaux","LOTUS Renault",160],[7,"D.Hulme","BRM Renault",158],[8,"J.Icxan","AFM Porsche",153],[9,"P.Osttentort","PORSCHE",131],[10,"A.Sayn","FERRARI",103],[11,"H.Termunn","LOLA Renault",102],[12,"B. VISKOVITSY","BRM Renault",95],[13,"H.Stoman","LACROIX Renault",81],[14,"S.Nomme","PORSCHE",64],[15,"A.Marquez","AFM Porsche",63],[16,"G.Martini","FERRARI",38],[17,"S.Arnoux","MATRA Renault",33],[18,"T.Hallen","MONTREAU Porsche",27],[19,"N.Shaffen","MONTREAU Porsche",23],[20,"A.Johansson","MATRA Renault",11]],"1965":[[1,"B. CONSTANÇA","ASTON MARTIN",null],[2,"M. BORDOSSI","LOLA Renault",null],[3,"J. MÜLLER","ASTON MARTIN",null],[4,"C. AMANELI","LOLA Renault",null],[5,"P. BORDEAUX","LOTUS Renault",null],[6,"D. HULME","BRM Renault",null],[7,"Z. STRANDSMOORT","LOTUS Renault",null],[8,"H. STOMAN","LACROIX Renault",null],[9,"G. MARTINI","FERRARI",null],[10,"J. ICXAN","AFM Porsche",null],[11,"A. SAYN","FERRARI",null],[12,"D. VANDSENT","MATRA Renault",null],[13,"A. MARQUEZ","AFM Porsche",null],[14,"T. DE GRAASF","PORSCHE",null],[15,"B. VISKOVITSY","BRM Renault",null],[16,"E. ITERUTTI","MONTREAU Porsche",null],[17,"N. SHAFFEN","MONTREAU Porsche",null],[18,"H. TERMUNN","LACROIX Renault",null],[19,"S. NOMME","PORSCHE",null],[20,"A. JOHANSSON","MATRA Renault",null]],"1966":[[1,"B.Constanca","ASTON MARTIN",226],[2,"M.Bordossi","LOLA Renault",205],[3,"J.Muller","ASTON MARTIN",202],[4,"J.Icxan","AFM Porsche",195],[5,"C.Amaneli","LOLA Renault",187],[6,"D.Hulme","BRM Renault",181],[7,"Z. STRANDSMOORT","LOTUS Renault",167],[8,"P.Bordeaux","LOTUS Renault",136],[9,"F.Miham","STEIERMARK Aston Martin",120],[10,"A.Sayn","FERRARI",98],[11,"A.Marquez","AFM Porsche",96],[12,"B. VISKOVITSY","BRM Renault",81],[13,"E. ITERUTTI","STEIERMARK Aston Martin",63],[14,"D.Vandsent","MATRA Renault",59],[15,"H.Stoman","LACROIX Renault",57],[16,"G.Martini","FERRARI",44],[17,"H.Termunn","LACROIX Renault",39],[18,"T. DE GRAASF","PORSCHE",33],[19,"A.Johansson","MATRA Renault",21],[20,"S.Nomme","PORSCHE",20]],"1967":[[1,"J.Muller","ASTON MARTIN",240],[2,"F.Miham","ASTON MARTIN",224],[3,"C.Amaneli","LOLA Renault",217],[4,"M.Bordossi","LOLA Renault",192],[5,"J.Icxan","STEIERMARK Aston Martin",161],[6,"E. ITERUTTI","AFM Porsche",146],[7,"P.Bordeaux","LOTUS Renault",135],[8,"D.Hulme","BRM Renault",134],[9,"Z. STRANDSMOORT","LOTUS Renault",134],[10,"A.Sayn","FERRARI",131],[11,"R.Sfessen","STEIERMARK Aston Martin",87],[12,"T.Pedrosa","FORD",80],[13,"B. VISKOVITSY","BRM Renault",76],[14,"L.Edam","FORD",67],[15,"A.Marquez","AFM Porsche",63],[16,"H.Stoman","LACROIX Renault",49],[17,"G.Martini","FERRARI",41],[18,"T. DE GRAASF","PORSCHE",19],[19,"J.Surtees","PORSCHE",18],[20,"H.Termunn","LACROIX Renault",16]],"1968":[[1,"M.Bordossi","LOLA Renault",264],[2,"J.Muller","ASTON MARTIN",236],[3,"C.Amaneli","LOLA Renault",222],[4,"J.Icxan","STEIERMARK Aston Martin",198],[5,"F.Miham","ASTON MARTIN",192],[6,"A.Sayn","FERRARI",136],[7,"Z. STRANDSMOORT","LOTUS Renault",134],[8,"D.Hulme","BRM Renault",125],[9,"P.Bordeaux","LOTUS Renault",115],[10,"G.Martini","FERRARI",104],[11,"R.Sfessen","STEIERMARK Aston Martin",98],[12,"G.Naneli","BRM Renault",86],[13,"A.Marquez","MCLAREN Ford",67],[14,"T. DE GRAASF","PORSCHE",56],[15,"T.Pedrosa","FORD",54],[16,"O.Avignon","LACROIX Renault",48],[17,"L.Edam","FORD",33],[18,"C.Von Trips","LACROIX Renault",26],[19,"M.Coostwood","MCLAREN Ford",18],[20,"J.Surtees","PORSCHE",18]],"1969":[[1,"J.Muller","ASTON MARTIN",244],[2,"M.Bordossi","LOLA Renault",243],[3,"C.Amaneli","LOLA Renault",223],[4,"F.Miham","ASTON MARTIN",211],[5,"J.Icxan","STEIERMARK Aston Martin",182],[6,"P.Bordeaux","LOTUS Renault",135],[7,"Z. STRANDSMOORT","LOTUS Renault",124],[8,"A.Marquez","BRM Renault",116],[9,"R.Sfessen","STEIERMARK Aston Martin",113],[10,"G.Martini","FERRARI",112],[11,"A.Sayn","FERRARI",111],[12,"G.Naneli","BRM Renault",86],[13,"T.Pedrosa","LACROIX Renault",81],[14,"P.Martinez","MCLAREN Ford",60],[15,"L.Edam","FORD",54],[16,"C.Von Trips","LACROIX Renault",51],[17,"J.Surtees","PORSCHE",23],[18,"M.Sato","FORD",22],[19,"M.Coostwood","MCLAREN Ford",21],[20,"O.Avignon","PORSCHE",18]],"1970":[[1,"J.Muller","ASTON MARTIN",294],[2,"C.Amaneli","LOLA Renault",272],[3,"J.Icxan","STEIERMARK Aston Martin",261],[4,"F.Miham","ASTON MARTIN",220],[5,"A.Marquez","LOLA Renault",207],[6,"G.Naneli","FERRARI",206],[7,"D.Sannen","FERRARI",200],[8,"J.Lehto","LOTUS Renault",161],[9,"R.Sfessen","STEIERMARK Aston Martin",136],[10,"D.Brabham","LOTUS Renault",106],[11,"S.Ferrucci","HONDA",106],[12,"A.Shockter","MCLAREN Brm",103],[13,"P.Martinez","MCLAREN Brm",92],[14,"P.Wolff","TYRRELL",69],[15,"L.Edam","FORD",67],[16,"M.Sato","HONDA",61],[17,"T.Pedrosa","TYRRELL",39],[18,"T.Nieleham","FORD",28],[19,"O.Avignon","PORSCHE",26],[20,"T. DE GRAASF","PORSCHE",22]],"1971":[[1,"J.Muller","ASTON MARTIN",282],[2,"J.Icxan","STEIERMARK Aston Martin",272],[3,"F.Miham","ASTON MARTIN",249],[4,"C.Amaneli","LOLA Renault",239],[5,"T.Osttone","STEIERMARK Aston Martin",234],[6,"D.Sannen","FERRARI",215],[7,"G.Naneli","FERRARI",188],[8,"A.Marquez","LOLA Renault",143],[9,"S.Ferrucci","HONDA",124],[10,"J.Lehto","LOTUS Renault",112],[11,"L.Edam","FORD",106],[12,"D.Brabham","LOTUS Renault",101],[13,"A.Shockter","MCLAREN Brm",87],[14,"P.Wolff","TYRRELL Honda",81],[15,"M.Sato","HONDA",56],[16,"E.Norderic","MCLAREN Brm",55],[17,"S.Towelck","PORSCHE",53],[18,"T.Pedrosa","TYRRELL Honda",36],[19,"T.Nieleham","FORD",29],[20,"T. DE GRAASF","PORSCHE",14]],"1972":[[1,"J.Muller","ASTON MARTIN",327],[2,"F.Miham","ASTON MARTIN",256],[3,"C.Amaneli","LOLA Renault",244],[4,"D.Sannen","FERRARI",216],[5,"G.Naneli","FERRARI",206],[6,"A.Shockter","STEIERMARK Aston Martin",187],[7,"T.Osttone","STEIERMARK Aston Martin",165],[8,"A.Marquez","LOLA Renault",144],[9,"G.Totti","MCLAREN Brm",135],[10,"S.Ferrucci","HONDA",131],[11,"E.Norderic","MCLAREN Brm",112],[12,"M. COSTWOOD","TYRRELL Honda",87],[13,"M.Sato","HONDA",85],[14,"J.Lehto","LOTUS Renault",77],[15,"S.Nagakki","PORSCHE",73],[16,"P.Wolff","TYRRELL Honda",72],[17,"L.Edam","FORD",61],[18,"S.Towelck","PORSCHE",55],[19,"D.Brabham","LOTUS Renault",40],[20,"T.Nieleham","FORD",3]],"1973":[[1,"J.Muller","ASTON MARTIN",288],[2,"D.Sannen","FERRARI",249],[3,"F.Miham","ASTON MARTIN",244],[4,"C.Amaneli","LOLA Renault",217],[5,"T.Osttone","STEIERMARK Aston Martin",202],[6,"G.Naneli","FERRARI",198],[7,"G.Totti","MCLAREN Brm",165],[8,"A.Shockter","STEIERMARK Aston Martin",155],[9,"S.Ferrucci","HONDA",149],[10,"A.Marquez","LOLA Renault",139],[11,"M.Sato","HONDA",122],[12,"E.Norderic","MCLAREN Brm",103],[13,"P.Wolff","TYRRELL Honda",102],[14,"M. COSTWOOD","TYRRELL Honda",86],[15,"S.Nagakki","PORSCHE",60],[16,"T.Anneuves","FORD",50],[17,"F.Iacomo","LOTUS Renault",48],[18,"M.Zulosky","PORSCHE",43],[19,"J.Lehto","LOTUS Renault",36],[20,"B.Ostin","FORD",20]],"1974":[[1,"J.Muller","ASTON MARTIN",332],[2,"G.Naneli","FERRARI",236],[3,"T.Osttone","STEIERMARK Aston Martin",233],[4,"F.Miham","ASTON MARTIN",219],[5,"D.Sannen","FERRARI",216],[6,"G.Totti","MCLAREN Brm",171],[7,"L.Chevalier","LOTUS Renault",168],[8,"S.Ferrucci","HONDA",159],[9,"M.Sato","HONDA",159],[10,"A.Shockter","STEIERMARK Aston Martin",150],[11,"E.Norderic","MCLAREN Brm",123],[12,"A.Marquez","LOLA Tag",113],[13,"K.Webber","TYRRELL Honda",97],[14,"S.Nagakki","TYRRELL Honda",72],[15,"F.Iacomo","LOTUS Renault",68],[16,"P.Wolff","LOLA Tag",57],[17,"A.Reis","WILLIAMS Tag",36],[18,"D.Maastricht","FORD",28],[19,"T.Anneuves","FORD",24],[20,"M.Zulosky","WILLIAMS Tag",15]],"1975":[[1,"D.Sannen","FERRARI",321],[2,"J.Muller","ASTON MARTIN",294],[3,"G.Totti","FERRARI",249],[4,"F.Miham","ASTON MARTIN",244],[5,"S.Ferrucci","HONDA",191],[6,"T.Osttone","STEIERMARK Aston Martin",182],[7,"E.Norderic","MCLAREN Brm",172],[8,"G.Naneli","MCLAREN Brm",153],[9,"L.Chevalier","LOTUS Renault",128],[10,"M.Sato","HONDA",127],[11,"A.Shockter","STEIERMARK Aston Martin",126],[12,"K.Webber","TYRRELL Honda",96],[13,"A.Marquez","LOLA Tag",78],[14,"C. ANBUEVES","LOTUS Renault",61],[15,"P.Wolff","LOLA Tag",57],[16,"M.Zulosky","WILLIAMS Tag",57],[17,"S.Nagakki","TYRRELL Honda",57],[18,"A.Reis","WILLIAMS Tag",51],[19,"D.Maastricht","FORD",25],[20,"O. SEWAN","FORD",7]],"1976":[[1,"D.Sannen","FERRARI",317],[2,"S.Ferrucci","HONDA",314],[3,"G.Totti","FERRARI",238],[4,"F.Miham","ASTON MARTIN",202],[5,"L.Chevalier","STEIERMARK Aston Martin",161],[6,"F.Oliveira","LOTUS Renault",157],[7,"M.Sato","HONDA",157],[8,"C. ANBUEVES","LOTUS Renault",156],[9,"T.Osttone","ASTON MARTIN",146],[10,"B.Antonelli","STEIERMARK Aston Martin",136],[11,"E.Norderic","MCLAREN Brm",135],[12,"H.Coman","LOLA Tag",109],[13,"G.Naneli","MCLAREN Brm",104],[14,"A.Marquez","LOLA Tag",102],[15,"K.Webber","TYRRELL Honda",74],[16,"A.Johansson","WILLIAMS Tag",45],[17,"W.Deatson","TYRRELL Honda",43],[18,"E.Shefman","WILLIAMS Tag",35],[19,"D.Maastricht","FORD",34],[20,"O. SEWAN","FORD",11]],"1977":[[1,"D.Sannen","FERRARI",335],[2,"S.Ferrucci","HONDA",293],[3,"G.Totti","FERRARI",243],[4,"F.Miham","ASTON MARTIN",228],[5,"L.Chevalier","STEIERMARK Aston Martin",185],[6,"T.Andrada","HONDA",169],[7,"B.Antonelli","STEIERMARK Aston Martin",154],[8,"T.Osttone","ASTON MARTIN",154],[9,"E.Norderic","MCLAREN Cosworth",124],[10,"H.Coman","LOLA Tag",119],[11,"C. ANBUEVES","LOTUS Cosworth",102],[12,"G.Naneli","MCLAREN Cosworth",96],[13,"M.Sato","TYRRELL Honda",93],[14,"F.Oliveira","LOTUS Cosworth",86],[15,"A.Marquez","LOLA Tag",84],[16,"W.Deatson","TYRRELL Honda",65],[17,"M.Hutcheson","FORD",52],[18,"E.Shefman","WILLIAMS Tag",52],[19,"A.Johansson","WILLIAMS Tag",37],[20,"O. SEWAN","FORD",5]],"1978":[[1,"S.Ferrucci","HONDA",296],[2,"G.Totti","FERRARI",275],[3,"D.Sannen","FERRARI",268],[4,"F.Miham","ASTON MARTIN",183],[5,"T.Andrada","HONDA",178],[6,"B.Antonelli","LOTUS Cosworth",154],[7,"H.Coman","MCLAREN Cosworth",148],[8,"L.Chevalier","STEIERMARK Aston Martin",147],[9,"M.Sato","TYRRELL Honda",145],[10,"A.Johansson","LOLA Ferrari",144],[11,"T.Osttone","ASTON MARTIN",137],[12,"C. ANBUEVES","LOTUS Cosworth",135],[13,"F.Oliveira","STEIERMARK Aston Martin",89],[14,"E.Norderic","MCLAREN Cosworth",88],[15,"C.Milosi","LOLA Ferrari",87],[16,"W.Deatson","TYRRELL Honda",59],[17,"M.Hutcheson","WILLIAMS Tag",46],[18,"E.Shefman","FORD",43],[19,"G.Mazzacane","WILLIAMS Tag",34],[20,"B.Simons","FORD",20]],"1979":[[1,"S.Ferrucci","HONDA",301],[2,"D.Sannen","FERRARI",272],[3,"G.Totti","FERRARI",248],[4,"T.Andrada","HONDA",222],[5,"F.Miham","ASTON MARTIN",206],[6,"H.Coman","MCLAREN Cosworth",178],[7,"M.Sato","TYRRELL Honda",162],[8,"B.Antonelli","LOTUS Cosworth",133],[9,"C. ANBUEVES","LOTUS Cosworth",123],[10,"T.Osttone","ASTON MARTIN",111],[11,"A.Johansson","LOLA Ferrari",103],[12,"L.Chevalier","STEIERMARK Aston Martin",101],[13,"C.Milosi","LOLA Ferrari",100],[14,"E.Norderic","MCLAREN Cosworth",90],[15,"W.Deatson","TYRRELL Honda",88],[16,"G.Mazzacane","WILLIAMS Tag",88],[17,"M.Hutcheson","WILLIAMS Tag",58],[18,"F.Oliveira","STEIERMARK Aston Martin",58],[19,"E.Shefman","FORD",21],[20,"B.Simons","FORD",13]],"1980":[[1,"S.FERRUCCI","HONDA",311],[2,"D.SANNEN","FERRARI",248],[3,"T.ANDRADA","HONDA",237],[4,"T.OSTTONE","ASTON MARTIN",220],[5,"L.CHEVALIER","ASTON MARTIN",175],[6,"G.TOTTI","FERRARI",170],[7,"A.WURZ","MCLAREN Cosworth",149],[8,"A.JOHANSSON","LOLA Ferrari",149],[9,"H.COMAN","MCLAREN Cosworth",145],[10,"C. ANBUEVES","LOTUS Cosworth",131],[11,"B.ANTONELLI","LOTUS Cosworth",121],[12,"A.ALLEN","STEIERMARK Aston Martin",102],[13,"D.LOYAL","WILLIAMS Renault",101],[14,"F.OLIVEIRA","STEIERMARK Aston Martin",84],[15,"G.MAZZACANE","TYRRELL Honda",82],[16,"C.MILOSI","LOLA Ferrari",80],[17,"W.DEATSON","TYRRELL Honda",75],[18,"M.HUTCHESON","WILLIAMS Renault",73],[19,"G.LAPONTE","MULLER Audi",12],[20,"H.FRENTZEN","MULLER Audi",11]],"1981":[[1,"T.ANDRADA","HONDA",360],[2,"S.FERRUCCI","HONDA",336],[3,"D.SANNEN","FERRARI",259],[4,"T.OSTTONE","ASTON MARTIN",255],[5,"G.TOTTI","FERRARI",215],[6,"A.WURZ","MCLAREN Cosworth",213],[7,"H.COMAN","MCLAREN Cosworth",184],[8,"C. ANBUEVES","LOTUS Cosworth",153],[9,"L.CHEVALIER","ASTON MARTIN",153],[10,"W.DEATSON","TYRRELL Honda",140],[11,"G.MAZZACANE","TYRRELL Honda",139],[12,"B.ANTONELLI","LOTUS Cosworth",136],[13,"F.OLIVEIRA","STEIERMARK Aston Martin",129],[14,"A.ALLEN","STEIERMARK Aston Martin",116],[15,"C.MILOSI","LOLA Ferrari",102],[16,"A.JOHANSSON","LOLA Ferrari",86],[17,"M.HUTCHESON","WILLIAMS Renault",63],[18,"D.LOYAL","WILLIAMS Renault",52],[19,"H.FRENTZEN","MULLER Audi",22],[20,"T.FABI","MULLER Audi",9]],"1982":[[1,"T.ANDRADA","HONDA",369],[2,"S.FERRUCCI","HONDA",341],[3,"D.SANNEN","FERRARI",242],[4,"T.OSTTONE","ASTON MARTIN",226],[5,"G.TOTTI","FERRARI",217],[6,"C. ANBUEVES","LOTUS Cosworth",183],[7,"L.CHEVALIER","ASTON MARTIN",178],[8,"A.WURZ","MCLAREN Cosworth",177],[9,"H.COMAN","MCLAREN Cosworth",171],[10,"W.DEATSON","TYRRELL Honda",148],[11,"G.MAZZACANE","TYRRELL Honda",128],[12,"F.OLIVEIRA","STEIERMARK Aston Martin",127],[13,"A.JOHANSSON","LOLA Ferrari",118],[14,"A.FISTONE","LOTUS Cosworth",100],[15,"A.ALLEN","STEIERMARK Aston Martin",97],[16,"M.HUTCHESON","WILLIAMS Renault",95],[17,"D.LOYAL","WILLIAMS Renault",87],[18,"B.ANTONELLI","LOLA Ferrari",71],[19,"H.FRENTZEN","MULLER Audi",29],[20,"T.FABI","MULLER Audi",18]],"1983":[[1,"T.ANDRADA","HONDA",365],[2,"S.FERRUCCI","HONDA",325],[3,"D.SANNEN","MCLAREN Cosworth",304],[4,"A.WURZ","FERRARI",301],[5,"G.TOTTI","FERRARI",263],[6,"C. ANBUEVES","LOTUS Cosworth",224],[7,"L.CHEVALIER","ASTON MARTIN",203],[8,"H.COMAN","MCLAREN Cosworth",199],[9,"W.DEATSON","TYRRELL Honda",187],[10,"E.COULTHARD","ASTON MARTIN",164],[11,"G.MAZZACANE","TYRRELL Honda",140],[12,"A.JOHANSSON","LOLA Ferrari",128],[13,"A.ALLEN","STEIERMARK Aston Martin",91],[14,"A.FISTONE","LOTUS Cosworth",88],[15,"B.ANTONELLI","LOLA Ferrari",88],[16,"D.LOYAL","WILLIAMS Renault",77],[17,"M.HUTCHESON","WILLIAMS Renault",74],[18,"M.CARENAS","STEIERMARK Aston Martin",61],[19,"T.OSTTONE","MULLER Audi",47],[20,"H.FRENTZEN","MULLER Audi",16]],"1984":[[1,"A.WURZ","FERRARI",334],[2,"L.CHEVALIER","ASTON MARTIN",293],[3,"T.ANDRADA","HONDA",277],[4,"S.FERRUCCI","HONDA",228],[5,"D.SANNEN","MCLAREN Cosworth",224],[6,"G.TOTTI","FERRARI",202],[7,"C. ANBUEVES","LOTUS Cosworth",191],[8,"M.DAMATTA","LOLA Ferrari",188],[9,"H.COMAN","MCLAREN Cosworth",186],[10,"A.FISTONE","LOTUS Cosworth",185],[11,"E.COULTHARD","ASTON MARTIN",170],[12,"W.DEATSON","TYRRELL Honda",162],[13,"B.ANTONELLI","TYRRELL Honda",113],[14,"G.MAZZACANE","LAMBORGHINI",111],[15,"F.OLIVEIRA","LOLA Ferrari",111],[16,"M.BRUNDLE","WILLIAMS Renault",109],[17,"A.JOHANSSON","WILLIAMS Renault",104],[18,"D.LOYAL","LAMBORGHINI",99],[19,"D.CROFT","MULLER Audi",32],[20,"H.FRENTZEN","MULLER Audi",26]],"1985":[[1,"A.WURZ","FERRARI",305],[2,"T.ANDRADA","HONDA",300],[3,"L.CHEVALIER","ASTON MARTIN",282],[4,"H.COMAN","FERRARI",265],[5,"B.FENNY","HONDA",263],[6,"G.MAZZACANE","LAMBORGHINI",246],[7,"E.COULTHARD","ASTON MARTIN",235],[8,"M.DAMATTA","MCLAREN Cosworth",220],[9,"D.SANNEN","MCLAREN Cosworth",198],[10,"D.LOYAL","LAMBORGHINI",196],[11,"M.VAN BORSEN","LOTUS Cosworth",117],[12,"M.BRUNDLE","WILLIAMS Renault",117],[13,"R.TODD","LOTUS Cosworth",101],[14,"A.JOHANSSON","WILLIAMS Renault",99],[15,"F.OLIVEIRA","TYRRELL Honda",88],[16,"A.FISTONE","TYRRELL Honda",87],[17,"A.PROST","BENETTON Ferrari",85],[18,"S.FERRUCCI","BENETTON Ferrari",60],[19,"D.CROFT","FORD",43],[20,"L.SMITH","FORD",38]],"1986":[[1,"T.ANDRADA","HONDA",267],[2,"H.COMAN","FERRARI",263],[3,"A.WURZ","FERRARI",261],[4,"K.ROBERTS","MCLAREN Mercedes",259],[5,"M.DAMATTA","MCLAREN Mercedes",235],[6,"D.LOYAL","LAMBORGHINI",235],[7,"G.MAZZACANE","LAMBORGHINI",212],[8,"B.FENNY","HONDA",212],[9,"L.CHEVALIER","ASTON MARTIN",205],[10,"V.VIRTAANEN","WILLIAMS Renault",159],[11,"E.COULTHARD","ASTON MARTIN",157],[12,"M.BRUNDLE","WILLIAMS Renault",127],[13,"R.TODD","LOTUS Renault",111],[14,"A.PROST","LIGIER Renault",108],[15,"L.GHIOTTO","LIGIER Renault",73],[16,"M.VAN BORSEN","LOTUS Renault",71],[17,"I.HOFFMANN","BENETTON Ferrari",69],[18,"S.FERRUCCI","BENETTON Ferrari",61],[19,"S.SIMAROV","FORD",23],[20,"L.SMITH","FORD",14]],"1987":[[1,"M.DAMATTA","MCLAREN Mercedes",325],[2,"K.ROBERTS","MCLAREN Mercedes",297],[3,"H.COMAN","FERRARI",272],[4,"G.MAZZACANE","LAMBORGHINI",239],[5,"D.LOYAL","LAMBORGHINI",233],[6,"T.ANDRADA","HONDA",233],[7,"A.WURZ","FERRARI",209],[8,"E.COULTHARD","ASTON MARTIN",206],[9,"B.FENNY","HONDA",200],[10,"L.CHEVALIER","ASTON MARTIN",179],[11,"V.VIRTAANEN","WILLIAMS Renault",142],[12,"L.GHIOTTO","LIGIER Renault",138],[13,"M.BRUNDLE","WILLIAMS Renault",132],[14,"R.TODD","LOTUS Renault",113],[15,"A.PROST","LIGIER Renault",100],[16,"M.WICKELHOCK","LOTUS Renault",83],[17,"S.SIMAROV","FORD",81],[18,"I.HOFFMANN","BENETTON Ferrari",62],[19,"L.SMITH","FORD",60],[20,"T.AKAHAKI","BENETTON Ferrari",41]],"1988":[[1,"M.DAMATTA","MCLAREN Mercedes",302],[2,"L.CHEVALIER","ASTON MARTIN",289],[3,"K.ROBERTS","MCLAREN Mercedes",281],[4,"A.WURZ","FERRARI",274],[5,"B.FENNY","HONDA",241],[6,"D.LOYAL","LAMBORGHINI",230],[7,"M.SALBORSKO","HONDA",229],[8,"H.COMAN","FERRARI",207],[9,"E.COULTHARD","ASTON MARTIN",202],[10,"M.WICKELHOCK","LOTUS Renault",187],[11,"G.MAZZACANE","LAMBORGHINI",171],[12,"V.VIRTAANEN","WILLIAMS Renault",132],[13,"R.TODD","LOTUS Renault",118],[14,"A.PROST","WILLIAMS Renault",107],[15,"L.GHIOTTO","LIGIER Renault",103],[16,"M.BRUNDLE","LIGIER Renault",102],[17,"T.AKAHAKI","BENETTON Ferrari",68],[18,"G.CARUZZI","BENETTON Ferrari",49],[19,"M.SILESSEN","FORD",33],[20,"S.SIMAROV","FORD",20]],"1989":[[1,"H.COMAN","FERRARI",316],[2,"A.WURZ","FERRARI",271],[3,"M.SALBORSKO","HONDA",270],[4,"B.FENNY","HONDA",268],[5,"D.LOYAL","LAMBORGHINI",267],[6,"M.DAMATTA","MCLAREN Mercedes",256],[7,"K.ROBERTS","MCLAREN Mercedes",239],[8,"G.MAZZACANE","LAMBORGHINI",238],[9,"V.VIRTAANEN","WILLIAMS Renault",183],[10,"M.SILESSEN","ASTON MARTIN",171],[11,"L.CHEVALIER","ASTON MARTIN",170],[12,"A.PROST","WILLIAMS Renault",128],[13,"M.BRUNDLE","LIGIER Renault",103],[14,"B.THOMPSON","LOTUS Renault",101],[15,"L.GHIOTTO","LIGIER Renault",101],[16,"M.WICKELHOCK","LOTUS Renault",96],[17,"T.AKAHAKI","BENETTON Ferrari",65],[18,"M.MARCHETTI","BENETTON Ferrari",56],[19,"E.COULTHARD","FORD",26],[20,"G.CARUZZI","FORD",20]],"1990":[[1,"M.DAMATTA","MCLAREN Mercedes",315],[2,"M.SALBORSKO","HONDA",271],[3,"J.ASTEN","ASTON MARTIN",264],[4,"K.ROBERTS","MCLAREN Mercedes",250],[5,"B.FENNY","HONDA",240],[6,"L.CHEVALIER","LAMBORGHINI",240],[7,"M.SILESSEN","ASTON MARTIN",214],[8,"D.LOYAL","LAMBORGHINI",211],[9,"M.MARCHETTI","FERRARI",199],[10,"A.WURZ","FERRARI",199],[11,"M.BRUNDLE","LIGIER Renault",168],[12,"Y.TSUNODA","WILLIAMS Honda",167],[13,"V.VIRTAANEN","WILLIAMS Honda",160],[14,"L.GHIOTTO","LIGIER Renault",133],[15,"M.WICKELHOCK","LOTUS Renault",84],[16,"B.THOMPSON","LOTUS Renault",81],[17,"N.JANET","BENETTON Ferrari",63],[18,"D.WENGER","BENETTON Ferrari",55],[19,"E.MARTIN","FORD",17],[20,"D.FRANCHITTI","FORD",14]],"1991":[[1,"M.ALBORETO","LAMBORGHINI",343],[2,"L.CHEVALIER","LAMBORGHINI",336],[3,"M.SALBORSKO","MCLAREN Mercedes",266],[4,"M.DAMATTA","MCLAREN Mercedes",261],[5,"M.SILESSEN","ASTON MARTIN",245],[6,"J.ASTEN","ASTON MARTIN",243],[7,"Y.TSUNODA","WILLIAMS Honda",224],[8,"M.MARCHETTI","FERRARI",218],[9,"A.WURZ","FERRARI",210],[10,"V.VIRTAANEN","WILLIAMS Honda",194],[11,"L.GHIOTTO","LIGIER Renault",170],[12,"M.WICKELHOCK","LIGIER Renault",117],[13,"B.THOMPSON","LOTUS Renault",109],[14,"B.FENNY","LOTUS Renault",101],[15,"N.JANET","BENETTON Ferrari",96],[16,"M.AUTODIT","BENETTON Ferrari",90],[17,"D.FRANCHITTI","FORD",41],[18,"I.COLEG","FORD",35],[19,"K.ROBERTS","DAMS Renault",25],[20,"D.WENGER","DAMS Renault",21]],"1992":[[1,"A.SOMMER","LAMBORGHINI",375],[2,"M.ALBORETO","LAMBORGHINI",341],[3,"M.MARCHETTI","FERRARI",305],[4,"M.AUTODIT","MCLAREN Mercedes",268],[5,"M.SILESSEN","ASTON MARTIN",263],[6,"M.SALBORSKO","MCLAREN Mercedes",260],[7,"J.ASTEN","ASTON MARTIN",259],[8,"A.WURZ","FERRARI",240],[9,"Y.TSUNODA","WILLIAMS Honda",207],[10,"M.DAMATTA","WILLIAMS Honda",180],[11,"M.WICKELHOCK","LIGIER Renault",155],[12,"B.THOMPSON","LOTUS Renault",142],[13,"B.FENNY","LOTUS Renault",129],[14,"N.JANET","BENETTON Ferrari",105],[15,"C.LUSTERO","BENETTON Ferrari",102],[16,"L.GHIOTTO","LIGIER Renault",101],[17,"Y.MIZONIZIS","FORD",44],[18,"I.COLEG","FORD",38],[19,"K.ROBERTS","DAMS Renault",29],[20,"D.WENGER","DAMS Renault",25]],"1993":[[1,"A.SOMMER","LAMBORGHINI",408],[2,"M.ALBORETO","LAMBORGHINI",382],[3,"M.DAMATTA","WILLIAMS Honda",318],[4,"Y.TSUNODA","WILLIAMS Honda",280],[5,"J.ASTEN","ASTON MARTIN",264],[6,"M.AUTODIT","MCLAREN Mercedes",237],[7,"M.SALBORSKO","MCLAREN Mercedes",222],[8,"N.JANET","ASTON MARTIN",191],[9,"D.CUNNINHAM","LIGIER Renault",176],[10,"A.WURZ","FERRARI",174],[11,"M.MARCHETTI","FERRARI",158],[12,"M.WICKELHOCK","LIGIER Renault",155],[13,"B.THOMPSON","LOTUS Renault",148],[14,"B.FENNY","LOTUS Renault",123],[15,"C.LUSTERO","BENETTON Ferrari",111],[16,"I.STANON","BENETTON Ferrari",91],[17,"Y.MIZONIZIS","FORD",44],[18,"I.COLEG","FORD",42],[19,"D.WENGER","DAMS Renault",27],[20,"K.ROBERTS","DAMS Renault",17]],"1994":[[1,"A.SOMMER","LAMBORGHINI",394],[2,"M.ALBORETO","LAMBORGHINI",350],[3,"J.ASTEN","ASTON MARTIN",306],[4,"N.JANET","ASTON MARTIN",299],[5,"D.CUNNINHAM","LIGIER Renault",259],[6,"M.WICKELHOCK","LIGIER Renault",222],[7,"Y.TSUNODA","WILLIAMS Honda",211],[8,"M.MARCHETTI","FERRARI",208],[9,"A.WURZ","FERRARI",184],[10,"M.SALBORSKO","MCLAREN Mercedes",182],[11,"M.DAMATTA","WILLIAMS Honda",181],[12,"I.STANON","BENETTON Ferrari",176],[13,"C.LUSTERO","BENETTON Ferrari",162],[14,"M.AUTODIT","MCLAREN Mercedes",162],[15,"Y.MIZONIZIS","DAMS Aston Martin",54],[16,"D.WENGER","DAMS Aston Martin",53],[17,"L.BAYOL","SAUBER Cosworth",50],[18,"I.COLEG","SAUBER Cosworth",49],[19,"K.ROBERTS","REPCO",35],[20,"F.SANTANNA","REPCO",31]],"1995":[[1,"A.SOMMER","LAMBORGHINI",390],[2,"M.ALBORETO","LAMBORGHINI",350],[3,"M.WICKELHOCK","LIGIER Renault",333],[4,"D.CUNNINHAM","LIGIER Renault",321],[5,"J.ASTEN","ASTON MARTIN",275],[6,"N.JANET","ASTON MARTIN",269],[7,"Y.TSUNODA","WILLIAMS Honda",215],[8,"M.DAMATTA","WILLIAMS Honda",186],[9,"I.STANON","FERRARI",180],[10,"C.LUSTERO","BENETTON Ferrari",178],[11,"B.THOMPSON","BENETTON Ferrari",174],[12,"M.MARCHETTI","FERRARI",166],[13,"M.AUTODIT","MCLAREN Mercedes",128],[14,"S.WISLET","MCLAREN Mercedes",122],[15,"D.WENGER","DAMS Aston Martin",76],[16,"Y.MIZONIZIS","DAMS Aston Martin",74],[17,"L.BAYOL","SAUBER Cosworth",45],[18,"I.COLEG","SAUBER Cosworth",38],[19,"F.SANTANNA","REPCO",29],[20,"K.ROBERTS","REPCO",19]],"1996":[[1,"M. WICKELHOCK","LIGIER Renault",324],[2,"N. JANET","ASTON MARTIN",320],[3,"J. ASTEN","ASTON MARTIN",314],[4,"M. ALBORETO","LAMBORGHINI",289],[5,"D. CUNNINHAM","LIGIER Renault",287],[6,"A. SOMMER","LAMBORGHINI",281],[7,"M. MARCHETTI","FERRARI",185],[8,"B. THOMPSON","BENETTON Mercedes",170],[9,"I. STANON","FERRARI",164],[10,"Y. TSUNODA","WILLIAMS Honda",163],[11,"L. HASBAUSER","WILLIAMS Honda",162],[12,"Y. MIZONIZIS","BENETTON Mercedes",144],[13,"C. LUSTERO","MCLAREN Aston Martin",128],[14,"S. WISLET","MCLAREN Aston Martin",113],[15,"M. SALBORSKO","DAMS Aston Martin",92],[16,"D. WENGER","DAMS Aston Martin",81],[17,"I. COLEG","SAUBER Cosworth",46],[18,"L. BAYOL","SAUBER Cosworth",33],[19,"F. SANTANNA","REPCO",26],[20,"K. ROBERTS","REPCO",23]],"1997":[[11,"Y. MIZONIZIS","BENETTON Mercedes",163],[12,"B. THOMPSON","BENETTON Mercedes",133],[13,"F. REJO","MCLAREN Aston Martin",102],[14,"C. LUSTERO","MCLAREN Aston Martin",94],[15,"D. WENGER","SAUBER Cosworth",63],[16,"L. BAYOL","DAMS Aston Martin",62],[17,"I. COLEG","SAUBER Cosworth",57],[18,"M. SALBORSKO","DAMS Aston Martin",46],[19,"C. ANDERSSON","REPCO",35],[20,"A. YOONG","REPCO",33]],"1998":[[1,"M.WICKELHOCK","LAMBORGHINI",323],[2,"N.JANET","ASTON MARTIN",320],[3,"A.SOMMER","LAMBORGHINI",314],[4,"J.ASTEN","ASTON MARTIN",312],[5,"B.THOMPSON","BENETTON Mercedes",264],[6,"M.ALBORETO","LIGIER Renault",248],[7,"D.CUNNINHAM","LIGIER Renault",239],[8,"M.JARVVNEN","WILLIAMS Honda",229],[9,"M.MARCHETTI","FERRARI",225],[10,"I.STANON","FERRARI",215],[11,"Y.MIZONIZIS","BENETTON Mercedes",198],[12,"L.HASBAUSER","WILLIAMS Honda",194],[13,"F.REJO","MCLAREN Aston Martin",105],[14,"C.LUSTERO","MCLAREN Aston Martin",103],[15,"D.WENGER","SAUBER Cosworth",67],[16,"L.BAYOL","DAMS Aston Martin",49],[17,"A.STRACHWITZ","REPCO",47],[18,"L.SARGEANT","SAUBER Cosworth",45],[19,"M.SALBORSKO","DAMS Aston Martin",36],[20,"C.ANDERSSON","REPCO",35]],"1999":[[1,"B.THOMPSON","BENETTON Mercedes",279],[2,"M.JARVVNEN","WILLIAMS Honda",270],[3,"N.JANET","ASTON MARTIN",258],[4,"A.SOMMER","LAMBORGHINI",255],[5,"J.ASTEN","ASTON MARTIN",250],[6,"L.HASBAUSER","WILLIAMS Honda",246],[7,"Y.MIZONIZIS","BENETTON Mercedes",245],[8,"M.WICKELHOCK","LAMBORGHINI",209],[9,"M.ALBORETO","LIGIER Renault",176],[10,"M.MARCHETTI","FERRARI",173],[11,"I.STANON","FERRARI",167],[12,"D.CUNNINHAM","LIGIER Renault",153],[13,"F.REJO","MCLAREN Aston Martin",95],[14,"C.LUSTERO","MCLAREN Aston Martin",92],[15,"L.SARGEANT","SAUBER Cosworth",66],[16,"A.STRACHWITZ","REPCO",52],[17,"S.PEREZ","SAUBER Cosworth",50],[18,"M.SALBORSKO","DAMS Aston Martin",33],[19,"C.ANDERSSON","REPCO",27],[20,"G.MAJILA","DAMS Aston Martin",26]],"2000":[[1,"M.WICKELHOCK","LAMBORGHINI",367],[2,"A.SOMMER","LAMBORGHINI",340],[3,"L.SARGEANT","LIGIER Renault",312],[4,"O.AMBRUGES","BENETTON Mercedes",303],[5,"M.ALBORETO","LIGIER Renault",284],[6,"I.STANON","FERRARI",275],[7,"B.THOMPSON","BENETTON Mercedes",243],[8,"L.HASBAUSER","WILLIAMS Honda",237],[9,"M.JARVVNEN","WILLIAMS Honda",231],[10,"C.HURNI","FERRARI",227],[11,"E.IRVINE","MCLAREN Honda",132],[12,"F.REJO","MCLAREN Honda",125],[13,"A.STRACHWITZ","REPCO",94],[14,"M.LAINE","SAUBER Petronas",87],[15,"C.ANDERSSON","REPCO",86],[16,"S.PEREZ","SAUBER Petronas",86],[17,"S.TRUMMER","JAGUAR",40],[18,"Y.MIZONIZIS","DALLARA Arancia",35],[19,"N.JANET","DALLARA Arancia",32],[20,"D.CUNNINHAM","JAGUAR",32]],"2001":[[1,"A.SOMMER","MODENA Arancia",399],[2,"M.WICKELHOCK","MODENA Arancia",376],[3,"C.HURNI","FERRARI",290],[4,"L.HASBAUSER","WILLIAMS Honda",274],[5,"B.THOMPSON","BENETTON Mercedes",255],[6,"M.JARVVNEN","WILLIAMS Honda",246],[7,"O.AMBRUGES","BENETTON Mercedes",233],[8,"I.STANON","FERRARI",233],[9,"M.ALBORETO","LIGIER Renault",228],[10,"L.SARGEANT","LIGIER Renault",184],[11,"E.IRVINE","MCLAREN Honda",171],[12,"M.LAINE","MCLAREN Honda",165],[13,"A.YOONG","CATERHAM Petronas",91],[14,"S.TRUMMER","JAGUAR",88],[15,"A.STRACHWITZ","CATERHAM Petronas",88],[16,"D.CUNNINHAM","JAGUAR",78],[17,"V.GHIRELLI","SAUBER Petronas",49],[18,"N.JANET","DALLARA Arancia",45],[19,"Y.MIZONIZIS","DALLARA Arancia",41],[20,"S.PEREZ","SAUBER Petronas",34]],"2002":[[1,"A.SOMMER","MODENA Arancia",362],[2,"M.WICKELHOCK","MODENA Arancia",342],[3,"L.HASBAUSER","WILLIAMS Honda",297],[4,"I.STANON","FERRARI",296],[5,"M.JARVVNEN","WILLIAMS Honda",266],[6,"E.IRVINE","MCLAREN Honda",245],[7,"M.LAINE","MCLAREN Honda",240],[8,"C.HURNI","FERRARI",226],[9,"M.ALBORETO","LIGIER Renault",221],[10,"B.THOMPSON","BENETTON Mercedes",219],[11,"O.AMBRUGES","BENETTON Mercedes",205],[12,"L.SARGEANT","LIGIER Renault",162],[13,"S.TANKIAN","JAGUAR",95],[14,"C.DALY","CATERHAM Petronas",85],[15,"A.YOONG","CATERHAM Petronas",77],[16,"S.TRUMMER","JAGUAR",71],[17,"V.GHIRELLI","SAUBER Petronas",56],[18,"M.ABBOT","SAUBER Petronas",45],[19,"N.JANET","DALLARA Arancia",34],[20,"Y.MIZONIZIS","DALLARA Arancia",24]],"2003":[[1,"M.WICKELHOCK","MODENA Arancia",425],[2,"A.SOMMER","MODENA Arancia",354],[3,"I.STANON","FERRARI",284],[4,"C.HURNI","FERRARI",251],[5,"M.ALBORETO","LIGIER Renault",227],[6,"E.IRVINE","MCLAREN Honda",205],[7,"M.JARVVNEN","WILLIAMS Honda",200],[8,"L.HASBAUSER","WILLIAMS Honda",190],[9,"O.AMBRUGES","BENETTON Mercedes",189],[10,"L.SARGEANT","LIGIER Renault",187],[11,"M.LAINE","MCLAREN Honda",181],[12,"A.DE CHAINGY","BENETTON Mercedes",173],[13,"S.TRUMMER","JAGUAR",84],[14,"S.TANKIAN","JAGUAR",72],[15,"M.ABBOT","SAUBER Petronas",69],[16,"A.YOONG","CATERHAM Petronas",66],[17,"S.GOMEZ","DALLARA Arancia",58],[18,"V.GHIRELLI","SAUBER Petronas",54],[19,"C.DALY","CATERHAM Petronas",44],[20,"M.EKUSTROM","DALLARA Arancia",32]],"2004":[[1,"C.HURNI","FERRARI",348],[2,"M.WICKELHOCK","MODENA Arancia",336],[3,"I.STANON","FERRARI",333],[4,"A.SOMMER","MODENA Arancia",304],[5,"M.JARVVNEN","BENETTON Mercedes",279],[6,"E.IRVINE","MCLAREN Honda",278],[7,"A.DE CHAINGY","BENETTON Mercedes",275],[8,"M.LAINE","MCLAREN Honda",242],[9,"S.TANKIAN","WILLIAMS Bmw",206],[10,"L.HASBAUSER","WILLIAMS Bmw",173],[11,"E.ZENTURINI","SAUBER Ferrari",123],[12,"V.GHIRELLI","SAUBER Ferrari",108],[13,"O.AMBRUGES","MONTVERDI Peugeot",101],[14,"A.YOONG","CATERHAM Petronas",96],[15,"L.SARGEANT","MONTVERDI Peugeot",92],[16,"S.TRUMMER","JAGUAR Toyota",74],[17,"C.DALY","CATERHAM Petronas",68],[18,"D.CUNNINHAM","JAGUAR Toyota",58],[19,"M.EMMIER","DALLARA Arancia",37],[20,"S.GOMEZ","DALLARA Arancia",37]],"2006":[[1,"M.SERRABLIAN","CATERHAM Petronas",325],[2,"V.GHIRELLI","MODENA Arancia",269],[3,"A.YOONG","CATERHAM Petronas",265],[4,"A.SOMMER","PEUGEOT",263],[5,"A.DE CHAINGY","MODENA Arancia",249],[6,"M.EMMIER","RED BULL Renault",223],[7,"O.AMBRUGES","PEUGEOT",208],[8,"M.JARVVNEN","MERCEDES",194],[9,"S.URRUTIA","RED BULL Renault",193],[10,"G.SPAZZIE","SAUBER Ferrari",191],[11,"C.MENEZES","TOYOTA",185],[12,"E.ZENTURINI","MERCEDES",162],[13,"L.SARGEANT","TOYOTA",158],[14,"R.DE BEER","SAUBER Ferrari",153],[15,"E.IRVINE","FERRARI",122],[16,"C.HURNI","FERRARI",101],[17,"S.TANKIAN","WILLIAMS Bmw",95],[18,"M.LAINE","MCLAREN Honda",76],[19,"M.EVANS","WILLIAMS Bmw",68],[20,"S.TRUMMER","MCLAREN Honda",68]],"2007":[[1,"S.URRUTIA","RED BULL Renault",387],[2,"M.EMMIER","RED BULL Renault",375],[3,"S.TANKIAN","WILLIAMS Bmw",336],[4,"M.EVANS","WILLIAMS Bmw",335],[5,"A.SOMMER","PEUGEOT",278],[6,"V.GHIRELLI","MODENA Arancia",234],[7,"O.AMBRUGES","PEUGEOT",219],[8,"A.DE CHAINGY","MODENA Arancia",206],[9,"E.ZENTURINI","MERCEDES",152],[10,"A.FONTANA","TOYOTA",151],[11,"M.LAINE","MCLAREN Honda",149],[12,"C.MENEZES","TOYOTA",147],[13,"M.SERRABLIAN","PETRONAS",120],[14,"M.JARVVNEN","MERCEDES",120],[15,"E.IRVINE","FERRARI",119],[16,"G.SPAZZIE","SAUBER Ferrari",113],[17,"R.DE BEER","SAUBER Ferrari",112],[18,"S.TRUMMER","MCLAREN Honda",86],[19,"C.HURNI","FERRARI",83],[20,"I.FUJIMOTO","PETRONAS",69]],"2012":[[1,"S.URRUTIA","RED BULL Renault",376],[2,"M.EMMIER","RED BULL Renault",365],[3,"I.FUJIMOTO","TOYOTA",353],[4,"D.VALSECCHI","TOYOTA",346],[5,"C.PIRONI","BMW SAUBER",338],[6,"M.ARTURO","PEUGEOT",282],[7,"S.LAAKSONEN","BMW SAUBER",279],[8,"O.AMBRUGES","PEUGEOT",266],[9,"C.HURNI","MCLAREN Honda",181],[10,"A.FONTANA","FERRARI",157],[11,"C.WILLIAMS","MCLAREN Honda",147],[12,"B.DI GRASSI","FORCE INDIA Mercedes",147],[13,"A.DE CHAINGY","FERRARI",134],[14,"C.MENEZES","RENAULT",131],[15,"O.WATTSON","RENAULT",124],[16,"W.KOMARAKUL","FORCE INDIA Mercedes",113],[17,"P.LAHM","MERCEDES",107],[18,"D.HAUGER","MERCEDES",68],[19,"N.KAASE","WILLIAMS Cosworth",59],[20,"D.SPIDELBERG","WILLIAMS Cosworth",41]],"2013":[[1,"S.URRUTIA","RED BULL Renault",406],[2,"I.FUJIMOTO","TOYOTA",404],[3,"D.SPIDELBERG","RED BULL Renault",386],[4,"D.VALSECCHI","TOYOTA",365],[5,"C.WILLIAMS","BMW SAUBER",327],[6,"C.PIRONI","BMW SAUBER",312],[7,"M.ARTURO","PEUGEOT",298],[8,"G.MARCHESE","PEUGEOT",274],[9,"O.WATTSON","MCLAREN Mercedes",160],[10,"A.MINNORD","MCLAREN Mercedes",148],[11,"A.FONTANA","FERRARI",141],[12,"S.LAAKSONEN","FERRARI",129],[13,"B.DI GRASSI","FORCE INDIA Mercedes",103],[14,"C.MENEZES","RENAULT",93],[15,"P.OSENGHANI","FORCE INDIA Mercedes",90],[16,"Z.MACKENZIE","RENAULT",89],[17,"P.LAHM","MERCEDES",86],[18,"M.GOTZ","MERCEDES",84],[19,"N.KAASE","WILLIAMS Cosworth",61],[20,"A.PETRUNIO","WILLIAMS Cosworth",58]],"2014":[[1,"D.VALSECCHI","TOYOTA",461],[2,"I.FUJIMOTO","TOYOTA",419],[3,"A.FONTANA","FERRARI",373],[4,"C.WILLIAMS","BMW SAUBER",354],[5,"M.EMMIER","BMW SAUBER",327],[6,"S.LAAKSONEN","FERRARI",325],[7,"A.MINNORD","MCLAREN Mercedes",284],[8,"O.WATTSON","MCLAREN Mercedes",274],[9,"A.PETRUNIO","WILLIAMS Cosworth",244],[10,"T.NAKAJIMA","WILLIAMS Cosworth",209],[11,"C.PIRONI","MERCEDES",192],[12,"B.DI GRASSI","FORCE INDIA Ferrari",139],[13,"P.OSENGHANI","FORCE INDIA Ferrari",135],[14,"M.GOTZ","MERCEDES",131],[15,"F.ALONSO","RENAULT",73],[16,"Z.MACKENZIE","RENAULT",72],[17,"G.MARCHESE","PEUGEOT",70],[18,"S.URRUTIA","RED BULL Tag Heuer",69],[19,"D.SPIDELBERG","RED BULL Tag Heuer",51],[20,"M.ARTURO","PEUGEOT",35]],"2015":[[1,"D.VALSECCHI","TOYOTA",462],[2,"I.FUJIMOTO","TOYOTA",414],[3,"A.FONTANA","FERRARI",407],[4,"S.LAAKSONEN","FERRARI",383],[5,"M.EMMIER","BMW SAUBER",308],[6,"C.WILLIAMS","BMW SAUBER",281],[7,"T.NAKAJIMA","WILLIAMS Cosworth",269],[8,"A.PETRUNIO","WILLIAMS Cosworth",240],[9,"A.MINNORD","MCLAREN Mercedes",211],[10,"O.WATTSON","MCLAREN Mercedes",197],[11,"C.PIRONI","MERCEDES",154],[12,"T.PRENN","FORCE INDIA Ferrari",152],[13,"P.OSENGHANI","FORCE INDIA Ferrari",143],[14,"M.GOTZ","MERCEDES",120],[15,"J.MIR","TORO ROSSO Tag Heuer",116],[16,"D.RICCIARDO","TORO ROSSO Tag Heuer",112],[17,"F.ALONSO","RENAULT",78],[18,"D.SPIDELBERG","RED BULL Tag Heuer",68],[19,"G.MARCHESE","RENAULT",66],[20,"S.URRUTIA","RED BULL Tag Heuer",56]],"2016":[[1,"D.VALSECCHI","TOYOTA",441],[2,"I.FUJIMOTO","TOYOTA",434],[3,"V.BOTTAS","WILLIAMS Mercedes",370],[4,"S.LAAKSONEN","FERRARI",360],[5,"T.NAKAJIMA","WILLIAMS Mercedes",333],[6,"A.FONTANA","FERRARI",320],[7,"F.ALONSO","MCLAREN Mercedes",281],[8,"A.MINNORD","MCLAREN Mercedes",275],[9,"P.OSENGHANI","FORCE INDIA Ferrari",205],[10,"T.PRENN","FORCE INDIA Ferrari",184],[11,"C.PIRONI","MERCEDES",160],[12,"M.GOTZ","MERCEDES",159],[13,"C.MELAISE","RENAULT",103],[14,"R.VAN LOTTER","RENAULT",100],[15,"M.ARTURO","ALFA ROMEO Ferrari",94],[16,"D.RICCIARDO","TORO ROSSO Tag Heuer",90],[17,"E.MELWAISSER","ALFA ROMEO Ferrari",86],[18,"J.MIR","TORO ROSSO Tag Heuer",83],[19,"M.EMMIER","RED BULL Tag Heuer",82],[20,"S.URRUTIA","RED BULL Tag Heuer",77]],"2017":[[1,"F.ALONSO","MCLAREN Acer",464],[2,"A.MINNORD","MCLAREN Acer",443],[3,"D.VALSECCHI","TOYOTA",327],[4,"V.BOTTAS","TOYOTA",317],[5,"K.RAIKKONEN","RENAULT",272],[6,"M.ARTURO","FERRARI",250],[7,"T.PRENN","ASTON MARTIN",249],[8,"S.URRUTIA","FERRARI",231],[9,"R.VAN LOTTER","ASTON MARTIN",197],[10,"C.MELAISE","RENAULT",195],[11,"A.PETRUNIO","WILLIAMS Mercedes",182],[12,"T.NAKAJIMA","WILLIAMS Mercedes",167],[13,"I.KORILEV","TORO ROSSO Honda",161],[14,"P.OSENGHANI","FORCE INDIA Ferrari",156],[15,"E.MELWAISSER","ALFA ROMEO Ferrari",155],[16,"D.RICCIARDO","RED BULL Honda",154],[17,"J.MIR","TORO ROSSO Honda",149],[18,"M.EMMIER","RED BULL Honda",143],[19,"P.LUTHER","FORCE INDIA Ferrari",135],[20,"L.HIRRO","ALFA ROMEO Ferrari",113]],"2018":[[1,"V.BOTTAS","TOYOTA",466],[2,"A.MINNORD","MCLAREN Acer",441],[3,"F.ALONSO","MCLAREN Acer",429],[4,"D.VALSECCHI","TOYOTA",343],[5,"K.RAIKKONEN","RENAULT",257],[6,"P.LUTHER","RACING POINT Mercedes",222],[7,"M.ARTURO","FERRARI",217],[8,"R.VAN LOTTER","ASTON MARTIN",209],[9,"H.VERREJAS","RACING POINT Mercedes",209],[10,"M.EMMIER","RED BULL Honda",206],[11,"C.MELAISE","ASTON MARTIN",202],[12,"B. FIGGULER","RENAULT",201],[13,"I.KORILEV","TORO ROSSO Honda",197],[14,"A.PETRUNIO","WILLIAMS Mercedes",171],[15,"J.MIR","TORO ROSSO Honda",164],[16,"S.URRUTIA","FERRARI",144],[17,"D.RICCIARDO","RED BULL Honda",124],[18,"T.PRENN","WILLIAMS Mercedes",122],[19,"L.HIRRO","ALFA ROMEO Ferrari",74],[20,"E.MELWAISSER","ALFA ROMEO Ferrari",62]],"2019":[[1,"F.ALONSO","MCLAREN Acer",474],[2,"V.BOTTAS","TOYOTA",458],[3,"R.VAN LOTTER","TOYOTA",432],[4,"A.MINNORD","MCLAREN Acer",395],[5,"M.EMMIER","RED BULL Honda",322],[6,"I.KORILEV","RED BULL Honda",294],[7,"K.RAIKKONEN","RENAULT",252],[8,"B. FIGGULER","RENAULT",241],[9,"P.LUTHER","RACING POINT Mercedes",180],[10,"D.VALSECCHI","ASTON MARTIN",180],[11,"A.PETRUNIO","WILLIAMS Mercedes",166],[12,"H.VERREJAS","RACING POINT Mercedes",156],[13,"S.URRUTIA","FERRARI",146],[14,"T.PRENN","WILLIAMS Mercedes",140],[15,"C.MELAISE","ASTON MARTIN",138],[16,"M.ARTURO","FERRARI",121],[17,"J.MIR","TORO ROSSO Honda",120],[18,"A.MARSH","TORO ROSSO Honda",118],[19,"L.HIRRO","ALFA ROMEO Ferrari",77],[20,"E.MELWAISSER","ALFA ROMEO Ferrari",50]],"2020":[[1,"Valtteri BOTTAS","TOYOTA",274],[2,"Rjns VAN LOTTER","TOYOTA",231],[3,"Kimi RAIKKONEN","RENAULT",167],[4,"Fernando ALONSO","MCLAREN Acer",151],[5,"Adam MINNORD","MCLAREN Acer",128],[6,"Bennoit FIGGULER","RENAULT",109],[7,"Markus EMMIER","RED BULL Honda",81],[8,"Martín ARTURO","FERRARI",69],[9,"Paul LUTHER","FERRARI",63],[10,"Thomas PRENN","WILLIAMS Toyota",41],[11,"Santiago URRUTIA","RACING POINT Renault",37],[12,"Calan MELAISE","ASTON MARTIN",32],[13,"Davide VALSECCHI","ASTON MARTIN",29],[14,"Hernán VERREJAS","RACING POINT Renault",28],[15,"Ian KORILEV","RED BULL Honda",25],[16,"Avedis DUVREYAT","ALFA ROMEO Ferrari",19],[17,"Sylen EKSEL","WILLIAMS Toyota",12],[18,"Sebastian VETTEL","TORO ROSSO Honda",10],[19,"Aaron MARSH","TORO ROSSO Honda",6],[20,"Pool Son HWONG","ALFA ROMEO Ferrari",3]],"2021":[[1,"Rjns VAN LOTTER","TOYOTA",285],[2,"Bennoit FIGGULER","RENAULT",257],[3,"Valtteri BOTTAS","TOYOTA",246],[4,"Markus EMMIER","RED BULL Honda",212],[5,"Kimi RAIKKONEN","RENAULT",210],[6,"Ian KORILEV","RED BULL Honda",172],[7,"Fernando ALONSO","MCLAREN Acer",110],[8,"Thomas PRENN","MCLAREN Acer",110],[9,"Martín ARTURO","FERRARI",73],[10,"Davide VALSECCHI","ASTON MARTIN",47],[11,"Paul LUTHER","FERRARI",39],[12,"Beene SAAMI","WILLIAMS Toyota",34],[13,"Angelo SARRÁN","TORO ROSSO Honda",31],[14,"Calan MELAISE","ASTON MARTIN",27],[15,"Sebastian VETTEL","TORO ROSSO Honda",19],[16,"Santiago URRUTIA","RACING POINT Renault",17],[17,"Hernán VERREJAS","RACING POINT Renault",16],[18,"Avedis DUVREYAT","ALFA ROMEO Ferrari",7],[19,"Sylen EKSEL","WILLIAMS Toyota",4],[20,"Pool Son HWONG","ALFA ROMEO Ferrari",3]],"2022":[[1,"Martín ARTURO","FERRARI",196],[2,"Ian KORILEV","RED BULL",185],[3,"Kimi RAIKKONEN","ALPINE",168],[4,"Davide VALSECCHI","ASTON MARTIN",165],[5,"Hugo LIMAZOS","RACING POINT",147],[6,"Rjns VAN LOTTER","TOYOTA",147],[7,"Avedis DUVREYAT","ASTON MARTIN",132],[8,"Sebastian VETTEL","RED BULL",124],[9,"Valtteri BOTTAS","TOYOTA",116],[10,"Paul LUTHER","FERRARI",111],[11,"Bennoit FIGGULER","ALPINE",85],[12,"Benlo SAAMI","WILLIAMS",77],[13,"Santiago URRUTIA","RACING POINT",74],[14,"Mauro SCHIAVINCHO","ALFA ROMEO",64],[15,"Calan MELAISE","WILLIAMS",56],[16,"Thomas PRENN","MCLAREN",45],[17,"Myris HEINZER","ALFA ROMEO",42],[18,"Hernán VERREJAS","RACING POINT",35],[19,"Allen STONES","ALPHATAURI",26],[20,"Fernando ALONSO","MCLAREN",13],[21,"Angelo SARRAN","ALPHATAURI",12]],"2023":[[1,"Fernando ALONSO","FERRARI",348],[2,"Martín ARTURO","FERRARI",320],[3,"Rjns VAN LOTTER","TOYOTA",219],[4,"Valtteri BOTTAS","TOYOTA",217],[5,"Max VERSTAPPEN","HAAS Ferrari",179],[6,"Miko KERTS","HAAS Ferrari",164],[7,"Calan MELAISE","WILLIAMS Toyota",142],[8,"Kimi RAIKKONEN","ALPINE Renault",133],[9,"Bennoit FIGGULER","ALPINE Renault",116],[10,"Benlo SAAMI","WILLIAMS Toyota",71],[11,"Thomas PRENN","MCLAREN Renault",54],[12,"Avedis DUVREYAT","ASTON MARTIN",37],[13,"Paul JOEBBES","MCLAREN Renault",37],[14,"Ian KORILEV","RED BULL Honda",26],[15,"Sebastian VETTEL","RED BULL Honda",21],[16,"Angelo SARRAN","ALPHATAURI Honda",18],[17,"Mauro SCHIAVINCHO","ALFA ROMEO Ferrari",10],[18,"Davide VALSECCHI","ASTON MARTIN",5],[19,"Myris HEINZER","ALFA ROMEO Ferrari",4],[20,"Allen STONES","ALPHATAURI Honda",0]]};
  const resolveDrvNameId = (rawName) => {
    if (!rawName) return '';
    const cleaned = norm(String(rawName).replace(/\./g, ' ')).replace(/\s+/g, ' ').trim();
    if (!cleaned) return String(rawName).trim();
    const toks = cleaned.split(' ');
    const isInit = toks.length >= 2 && toks[0].length === 1;
    const init = toks[0][0];
    const surRest = toks.slice(1).join(' ');
    if (/figg?ul+er/.test(cleaned)) {
      const fg = H.P.find(p => /figg?ul+er/.test(norm(p.s || '')) || /figg?ul+er/.test(norm(p.id || '')));
      if (fg) return fg.id;
    }
    if (/viskov|visikov/.test(cleaned)) {
      const vk = H.P.find(p => /viskov|visikov/.test(norm((p.s || '') + ' ' + (p.id || ''))));
      if (vk) return vk.id;
    }
    if (/^(t\s+)?(berr?haus|menaus|henaus)$|^e\s+thohaus$/.test(cleaned)) {
      const bh = H.P.find(p => /berr?haus/.test(norm(p.s || '')) && (!p.n || norm(p.n).startsWith('t')));
      if (bh) return bh.id;
    }
    if (/str?andsmoort/.test(cleaned)) {
      const st = H.P.find(p => /str?andsmoort/.test(norm((p.s || '') + ' ' + (p.id || ''))));
      if (st) return st.id;
    }
    if (/arr?quen[io]/.test(cleaned)) {
      const aq = H.P.find(p => /arr?quen[io]/.test(norm((p.s || '') + ' ' + (p.id || ''))));
      if (aq) return aq.id;
    }
    if (/de\s+gr[ae]a?ss?f|de\s+grasse/.test(cleaned) && init === 't') {
      const dg = H.P.find(p => /de\s+gr[ae]a?ss?f|de\s+grasse/.test(norm(p.s || '')) || /de[-_]?graasf/.test(norm(p.id || '')));
      if (dg) return dg.id;
    }
    if (/asjavelo|assauelo/.test(cleaned)) {
      const x = H.P.find(p => /assauelo|asjavelo/.test(norm((p.s || '') + ' ' + (p.id || ''))));
      if (x) return x.id;
    }
    if (/eneyam[ai]/.test(cleaned)) {
      const x = H.P.find(p => /eneyam[ai]/.test(norm((p.s || '') + ' ' + (p.id || ''))));
      if (x) return x.id;
    }
    if (/jorge\s+lanus/.test(cleaned)) {
      const x = H.P.find(p => /jorge[\s\-_]?lanus/.test(norm((p.s || '') + ' ' + (p.id || ''))));
      if (x) return x.id;
    }
    if (/^l\s+berr?haus$|^lewen\s+berr?haus$/.test(cleaned)) {
      const x = H.P.find(p => /berr?haus/.test(norm(p.s || '')) && norm(p.n || '').startsWith('l'));
      if (x) return x.id;
    }
    if (/itt?erutt?i/.test(cleaned)) {
      const x = H.P.find(p => /itt?erutt?i/.test(norm((p.s || '') + ' ' + (p.id || ''))));
      if (x) return x.id;
    }
    if (/costwood/.test(cleaned)) {
      const x = H.P.find(p => /costwood/.test(norm((p.s || '') + ' ' + (p.id || ''))));
      if (x) return x.id;
    }
    if (/\bsewan\b/.test(cleaned)) {
      const x = H.P.find(p => /\bsewan\b/.test(norm((p.s || '') + ' ' + (p.id || ''))));
      if (x) return x.id;
    }
    if (/a[mn]bueves/.test(cleaned)) {
      const x = H.P.find(p => /a[mn]bueves/.test(norm((p.s || '') + ' ' + (p.id || ''))));
      if (x) return x.id;
    }
    // 1. Exact full name match
    for (const p of H.P) {
      const fn = norm(p.n || '').trim(), sn = norm(p.s || '').trim();
      if (`${fn} ${sn}`.trim() === cleaned || `${sn} ${fn}`.trim() === cleaned) return p.id;
    }
    // 2. Surname + first initial match
    const bySur = H.P.filter(p => {
      const sn = norm(p.s || '').trim();
      if (!sn) return false;
      if (isInit) return sn === surRest || sn.replace(/\s+/g, '') === surRest.replace(/\s+/g, '');
      return sn === surRest || sn === toks[toks.length - 1] || (toks.length >= 3 && sn === toks.slice(-2).join(' '));
    });
    if (bySur.length === 1) return bySur[0].id;
    const byInit = bySur.filter(p => norm(p.n || '').trim().startsWith(init));
    if (byInit.length === 1) return byInit[0].id;
    return String(rawName).trim();
  };
  H.Z ??= {};
  H._v17Merged ??= {};
  for (const [yStr, rows] of Object.entries(FULL_DRIVER_STANDINGS)) {
    if (H._v17Merged[yStr]) continue;
    const z = (H.Z[yStr] ??= {src: 'folha', d: [], c: []});
    const origD = Array.isArray(z.d) ? z.d.slice() : [];
    const maxPos = Math.max(origD.length, ...rows.map(r => r[0]));
    const nextD = [];
    const byPos = new Map(rows.map(r => [r[0], r]));
    for (let pos = 1; pos <= maxPos; pos++) {
      const r = byPos.get(pos);
      const orig = origD[pos - 1];
      if (r) {
        const [, rawName, rawTeam, rawPts] = r;
        const resolvedId = resolveDrvNameId(rawName);
        let finalId = resolvedId;
        if (orig && X.P[orig[0]] && !X.P[resolvedId]) {
          const origSn = norm(X.P[orig[0]].s || '');
          if (origSn && norm(rawName).includes(origSn)) finalId = orig[0];
        }
        const finalTeam = rawTeam || (orig ? orig[1] : '');
        const finalPts = rawPts != null ? rawPts : (orig ? orig[2] : null);
        nextD.push([finalId, finalTeam, finalPts]);
      } else if (orig) {
        nextD.push(orig);
      }
    }
    z.d = nextD;
    H._v17Merged[yStr] = true;
  }
  // Constrói mapa ano -> cid -> motor (ex: 2020 -> mclaren -> 'Acer') para exibir CONSTRUTOR Motor em todo o site
  X.engByNorm = {};
  for (const e of H.E || []) {
    X.engByNorm[norm(e.nome)] = e.id;
    X.engByNorm[norm(e.id)] = e.id;
  }
  X.seasonTeamEngine = {};
  for (const [yStr, z] of Object.entries(H.Z || {})) {
    const m = (X.seasonTeamEngine[+yStr] ??= {});
    for (const [, eq] of z.d || []) {
      const te = parseTeamEngine(eq, null, z);
      if (te.cid && te.eName && !m[te.cid]) m[te.cid] = te.eName;
    }
    for (const r of z.r || []) {
      for (const sl of [...(r.pod || []), r.pole]) {
        if (!sl || !sl[1]) continue;
        const te = parseTeamEngine(sl[1], null, z);
        if (te.cid && te.eName && !m[te.cid]) m[te.cid] = te.eName;
      }
    }
  }
  X.seasonTeamEngine[2025] = {
    ferrari: 'Ferrari',
    'aston-martin': 'Aston Martin',
    haas: 'Ferrari',
    toyota: 'Toyota',
    'red-bull': 'RBPT',
    sauber: 'Aston Martin',
    alpine: 'Renault',
    alphatauri: 'RBPT',
    williams: 'Toyota',
    mclaren: 'Renault'
  };
  for (const [y, z] of Object.entries(H.Z || {})) {
    (z.d || []).forEach(([id, eq, pts], i) => (X.pS[id] ??= []).push({ano: +y, pos: i + 1, eq, pts, v: (z.vit || []).find(x => x[0] === id)?.[1] || 0, p: (z.pol || []).find(x => x[0] === id)?.[1] || 0, pod: (z.pod || []).find(x => x[0] === id)?.[1] || 0}));
    (z.c || []).forEach(([nome, cid, pts], i) => {
      if (cid && X.C[cid]) {
        X.eqToCid[norm(nome)] ??= cid;
        (X.cS[cid] ??= []).push({ano: +y, pos: i + 1, nome, pts});
      }
    });
  }
  injectMissingRaces();
  buildExtraStats();
}



const EXTRA_RACES_36 = {"1958":[{"r":1,"gp":"Grã-Bretanha","pod":[["S. CONTRERAS","Aston Martin"],["A. SAYN","Aston Martin"],["H. STOMAN","BRM"]],"pole":["Pierre BORDEAUX","Lotus"]},{"r":2,"gp":"Itália","pod":[["Pierre BORDEAUX","Lotus"],["S. CONTRERAS","Aston Martin"],["Z. STRANDSMOORT","Ferrari"]],"pole":["C. NAGANO","Technissan"]},{"r":3,"gp":"Países Baixos","pod":[["S. CONTRERAS","Aston Martin"],["C. NAGANO","Technissan"],["C. STEWART","Vanwall"]],"pole":["C. STEWART","Vanwall"]},{"r":4,"gp":"Alemanha","pod":[["Borus ERICSSON","Maserati"],["Z. STRANDSMOORT","Ferrari"],["P. SEIGGER","Maserati"]],"pole":["P. SEIGGER","Maserati"]},{"r":6,"gp":"França","pod":[["C. STEWART","Vanwall"],["H. STOMAN","BRM"],["T. AMURO","Technissan"]],"pole":["H. STOMAN","BRM"]},{"r":7,"gp":"Argentina","pod":[["J. ICXAN","Matra"],["P. SEIGGER","Maserati"],["Pierre BORDEAUX","Lotus"]],"pole":["C. NAGANO","Technissan"]},{"r":8,"gp":"Marrocos","pod":[["D. HULME","BRM"],["H. STOMAN","BRM"],["Z. STRANDSMOORT","Ferrari"]],"pole":["D. HULME","BRM"]},{"r":9,"gp":"Japão","pod":[["Borus ERICSSON","Maserati"],["S. VEHAM","AFM"],["Louis CHIRON","Ferrari"]],"pole":["F. ARQUENIO","Vanwall"]},{"r":10,"gp":"Estados Unidos","pod":[["Pierre BORDEAUX","Lotus"],["J. ICXAN","Matra"],["M. BORDOSSI","Lotus"]],"pole":["J. ICXAN","Matra"]},{"r":11,"gp":"Marrakesh","pod":[["C. STEWART","Vanwall"],["Pierre BORDEAUX","Lotus"],["M. BORDOSSI","Lotus"]],"pole":["Louis CHIRON","Ferrari"]}],"1959":[{"r":1,"gp":"Grã-Bretanha","pod":[["J. ICXAN","AFM"],["V. CAUZZI","Mercedes"],["F. ARQUENIO","Vanwall"]],"pole":["V. CAUZZI","Mercedes"]},{"r":2,"gp":"Mônaco","pod":[["Z. STRANDSMOORT","Ferrari"],["A. SAYN","Aston Martin"],["C. MERREGERS","AFM"]],"pole":["D. HULME","BRM"]},{"r":3,"gp":"Itália","pod":[["T. SUZON","Matra"],["P. SEIGGER","Maserati"],["T. AMURO","Technissan"]],"pole":["J. ICXAN","AFM"]},{"r":4,"gp":"França","pod":[["H. STOMAN","BRM"],["D. HULME","BRM"],["Z. STRANDSMOORT","Ferrari"]],"pole":["S. CONTRERAS","Aston Martin"]},{"r":5,"gp":"Países Baixos","pod":[["B. CONSTANÇA","Mercedes"],["Pierre BORDEAUX","Lotus"],["C. MERREGERS","AFM"]],"pole":["D. HULME","BRM"]},{"r":6,"gp":"Alemanha","pod":[["S. CONTRERAS","Aston Martin"],["A. SAYN","Aston Martin"],["T. SUZON","Matra"]],"pole":["P. SEIGGER","Maserati"]},{"r":7,"gp":"Argentina","pod":[["C. STEWART","Vanwall"],["Pierre BORDEAUX","Lotus"],["A. SAYN","Aston Martin"]],"pole":["C. STEWART","Vanwall"]},{"r":8,"gp":"Marrocos","pod":[["T. SUZON","Matra"],["S. VEHAM","Matra"],["Borus ERICSSON","Maserati"]],"pole":["C. STEWART","Vanwall"]},{"r":9,"gp":"Japão","pod":[["H. STOMAN","BRM"],["Pierre BORDEAUX","Lotus"],["P. SEIGGER","Maserati"]],"pole":["Pierre BORDEAUX","Lotus"]},{"r":10,"gp":"Estados Unidos","pod":[["A. SAYN","Aston Martin"],["P. SEIGGER","Maserati"],["H. STOMAN","BRM"]],"pole":["T. SUZON","Matra"]}],"1961":[{"r":1,"gp":"Argentina","pod":[["Pierre BORDEAUX","Lotus Renault"],["Borus ERICSSON","Aston Martin"],["B. CONSTANÇA","Lacroix Ferrari"]],"pole":["Borus ERICSSON","Aston Martin"]},{"r":2,"gp":"Japão","pod":[["Borus ERICSSON","Aston Martin"],["B. CONSTANÇA","Lacroix Ferrari"],["Pierre BORDEAUX","Lotus Renault"]],"pole":["Pierre BORDEAUX","Lotus Renault"]},{"r":3,"gp":"Estados Unidos","pod":[["Borus ERICSSON","Aston Martin"],["Pierre BORDEAUX","Lotus Renault"],["Z. STRANDSMOORT","Porsche"]],"pole":["Borus ERICSSON","Aston Martin"]},{"r":4,"gp":"Mônaco","pod":[["Pierre BORDEAUX","Lotus Renault"],["B. CONSTANÇA","Lacroix Ferrari"],["Borus ERICSSON","Aston Martin"]],"pole":["Pierre BORDEAUX","Lotus Renault"]},{"r":5,"gp":"Grã-Bretanha","pod":[["Pierre BORDEAUX","Lotus Renault"],["Borus ERICSSON","Aston Martin"],["J. MULLER","Lola Mercedes"]],"pole":["Pierre BORDEAUX","Lotus Renault"]},{"r":6,"gp":"Itália","pod":[["J. MULLER","Lola Mercedes"],["Borus ERICSSON","Aston Martin"],["Pierre BORDEAUX","Lotus Renault"]],"pole":["Borus ERICSSON","Aston Martin"]},{"r":7,"gp":"Alemanha","pod":[["Pierre BORDEAUX","Lotus Renault"],["Z. STRANDSMOORT","Porsche"],["C. STEWART","Lotus Renault"]],"pole":["Z. STRANDSMOORT","Porsche"]},{"r":8,"gp":"Bélgica","pod":[["Pierre BORDEAUX","Lotus Renault"],["Borus ERICSSON","Aston Martin"],["T. DE BROOSK","Porsche"]],"pole":["Pierre BORDEAUX","Lotus Renault"]},{"r":9,"gp":"Áustria","pod":[["Pierre BORDEAUX","Lotus Renault"],["J. ICXAN","AFM Mercedes"],["Z. STRANDSMOORT","Porsche"]],"pole":["Pierre BORDEAUX","Lotus Renault"]},{"r":10,"gp":"França","pod":[["Z. STRANDSMOORT","Porsche"],["Pierre BORDEAUX","Lotus Renault"],["Borus ERICSSON","Aston Martin"]],"pole":["Pierre BORDEAUX","Lotus Renault"]}],"1962":[{"r":1,"gp":"Alemanha","pod":[["Borus ERICSSON","Aston Martin"],["Pierre BORDEAUX","Lotus Renault"],["J. ICXAN","AFM Mercedes"]],"pole":["Pierre BORDEAUX","Lotus Renault"]},{"r":2,"gp":"Países Baixos","pod":[["J. MULLER","Aston Martin"],["Z. STRANDSMOORT","Lotus Renault"],["Borus ERICSSON","Aston Martin"]],"pole":["Borus ERICSSON","Aston Martin"]},{"r":3,"gp":"Portugal","pod":[["Pierre BORDEAUX","Lotus Renault"],["J. MULLER","Aston Martin"],["D. HULME","BRM Renault"]],"pole":["Pierre BORDEAUX","Lotus Renault"]},{"r":4,"gp":"Mônaco","pod":[["Borus ERICSSON","Aston Martin"],["Pierre BORDEAUX","Lotus Renault"],["D. HULME","BRM Renault"]],"pole":["C. AMANELI","Lola Mercedes"]},{"r":5,"gp":"Itália","pod":[["J. MULLER","Aston Martin"],["Borus ERICSSON","Aston Martin"],["D. HULME","BRM Renault"]],"pole":["Borus ERICSSON","Aston Martin"]},{"r":6,"gp":"Bélgica","pod":[["Pierre BORDEAUX","Lotus Renault"],["B. CONSTANÇA","Lacroix Ferrari"],["D. HULME","BRM Renault"]],"pole":["Pierre BORDEAUX","Lotus Renault"]},{"r":7,"gp":"França","pod":[["Borus ERICSSON","Aston Martin"],["Z. STRANDSMOORT","Lotus Renault"],["Pierre BORDEAUX","Lotus Renault"]],"pole":["Borus ERICSSON","Aston Martin"]},{"r":8,"gp":"Japão","pod":[["Z. STRANDSMOORT","Lotus Renault"],["C. AMANELI","Lola Mercedes"],["Pierre BORDEAUX","Lotus Renault"]],"pole":["B. CONSTANÇA","Lacroix Ferrari"]},{"r":10,"gp":"Estados Unidos","pod":[["Borus ERICSSON","Aston Martin"],["J. MULLER","Aston Martin"],["Z. STRANDSMOORT","Lotus Renault"]],"pole":["D. HULME","BRM Renault"]}],"1965":[{"r":1,"gp":"Canadá","pod":[["J. MULLER","Aston Martin"],["C. AMANELI","Lola Renault"],["M. BORDOSSI","Lola Renault"]],"pole":["J. ICXAN","AFM Porsche"]},{"r":2,"gp":"Alemanha","pod":[["C. AMANELI","Lola Renault"],["J. MULLER","Aston Martin"],["M. BORDOSSI","Lola Renault"]],"pole":["M. BORDOSSI","Lola Renault"]},{"r":3,"gp":"Itália","pod":[["M. BORDOSSI","Lola Renault"],["J. ICXAN","AFM Porsche"],["B. CONSTANÇA","Aston Martin"]],"pole":["M. BORDOSSI","Lola Renault"]},{"r":4,"gp":"França","pod":[["J. MULLER","Aston Martin"],["B. CONSTANÇA","Aston Martin"],["Z. STRANDSMOORT","Lotus Renault"]],"pole":["B. CONSTANÇA","Aston Martin"]},{"r":5,"gp":"Países Baixos","pod":[["M. BORDOSSI","Lola Renault"],["B. CONSTANÇA","Aston Martin"],["A. SAYN","Ferrari"]],"pole":["B. CONSTANÇA","Aston Martin"]},{"r":6,"gp":"Mônaco","pod":[["B. CONSTANÇA","Aston Martin"],["Pierre BORDEAUX","Lotus Renault"],["C. AMANELI","Lola Renault"]],"pole":["B. CONSTANÇA","Aston Martin"]},{"r":7,"gp":"México","pod":[["B. CONSTANÇA","Aston Martin"],["C. AMANELI","Lola Renault"],["D. HULME","BRM Renault"]],"pole":["B. CONSTANÇA","Aston Martin"]},{"r":8,"gp":"Áustria","pod":[["B. CONSTANÇA","Aston Martin"],["H. TERMUNN","Lacroix Renault"],["Pierre BORDEAUX","Lotus Renault"]],"pole":["Z. STRANDSMOORT","Lotus Renault"]},{"r":9,"gp":"Argentina","pod":[["J. MULLER","Aston Martin"],["M. BORDOSSI","Lola Renault"],["C. AMANELI","Lola Renault"]],"pole":["J. MULLER","Aston Martin"]},{"r":10,"gp":"Grã-Bretanha","pod":[["C. AMANELI","Lola Renault"],["J. MULLER","Aston Martin"],["D. HULME","BRM Renault"]],"pole":["J. MULLER","Aston Martin"]}],"1967":[{"r":1,"gp":"Canadá","pod":[["J. MULLER","Aston Martin"],["F. MIHAM","Aston Martin"],["Pierre BORDEAUX","Lotus Renault"]],"pole":["J. MULLER","Aston Martin"]},{"r":2,"gp":"Alemanha","pod":[["J. MULLER","Aston Martin"],["F. MIHAM","Aston Martin"],["M. BORDOSSI","Lola Renault"]],"pole":["M. BORDOSSI","Lola Renault"]},{"r":3,"gp":"Grã-Bretanha","pod":[["F. MIHAM","Aston Martin"],["J. MULLER","Aston Martin"],["J. ICXAN","Steiermark Aston Martin"]],"pole":["J. MULLER","Aston Martin"]},{"r":4,"gp":"França","pod":[["J. MULLER","Aston Martin"],["C. AMANELI","Lola Renault"],["E. ITERUTTI","AFM Porsche"]],"pole":["J. MULLER","Aston Martin"]},{"r":5,"gp":"Itália","pod":[["F. MIHAM","Aston Martin"],["J. ICXAN","Steiermark Aston Martin"],["C. AMANELI","Lola Renault"]],"pole":["C. AMANELI","Lola Renault"]},{"r":6,"gp":"Mônaco","pod":[["C. AMANELI","Lola Renault"],["A. SAYN","Ferrari"],["F. MIHAM","Aston Martin"]],"pole":["Pierre BORDEAUX","Lotus Renault"]},{"r":7,"gp":"Países Baixos","pod":[["J. MULLER","Aston Martin"],["J. ICXAN","Steiermark Aston Martin"],["Z. STRANDSMOORT","Lotus Renault"]],"pole":["D. HULME","BRM Renault"]},{"r":8,"gp":"México","pod":[["F. MIHAM","Aston Martin"],["J. MULLER","Aston Martin"],["M. BORDOSSI","Lola Renault"]],"pole":["Z. STRANDSMOORT","Lotus Renault"]},{"r":9,"gp":"Estados Unidos","pod":[["C. AMANELI","Lola Renault"],["M. BORDOSSI","Lola Renault"],["J. MULLER","Aston Martin"]],"pole":["F. MIHAM","Aston Martin"]},{"r":10,"gp":"Argentina","pod":[["J. MULLER","Aston Martin"],["D. HULME","BRM Renault"],["C. AMANELI","Lola Renault"]],"pole":["C. AMANELI","Lola Renault"]}],"1970":[{"r":1,"gp":"Canadá","pod":[["J. MULLER","Aston Martin"],["D. SANNEN","Ferrari"],["A. MÁRQUEZ","Lola Renault"]],"pole":["C. AMANELI","Lola Renault"]},{"r":2,"gp":"México","pod":[["J. MULLER","Aston Martin"],["C. AMANELI","Lola Renault"],["G. NANELI","Ferrari"]],"pole":["J. MULLER","Aston Martin"]},{"r":3,"gp":"Estados Unidos","pod":[["J. MULLER","Aston Martin"],["F. MIHAM","Aston Martin"],["J. ICXAN","Steiermark A.M"]],"pole":["J. ICXAN","Steiermark A.M"]},{"r":4,"gp":"África do Sul","pod":[["C. AMANELI","Lola Renault"],["J. MULLER","Aston Martin"],["J. ICXAN","Steiermark A.M"]],"pole":["A. MÁRQUEZ","Lola Renault"]},{"r":5,"gp":"Japão","pod":[["C. AMANELI","Lola Renault"],["A. MÁRQUEZ","Lola Renault"],["J. MULLER","Aston Martin"]],"pole":["F. MIHAM","Aston Martin"]},{"r":6,"gp":"Alemanha","pod":[["C. AMANELI","Lola Renault"],["J. MULLER","Aston Martin"],["J. ICXAN","Steiermark A.M"]],"pole":["J. MULLER","Aston Martin"]},{"r":7,"gp":"França","pod":[["J. ICXAN","Steiermark A.M"],["J. MULLER","Aston Martin"],["G. NANELI","Ferrari"]],"pole":["J. ICXAN","Steiermark A.M"]},{"r":8,"gp":"Mônaco","pod":[["C. AMANELI","Lola Renault"],["J. MULLER","Aston Martin"],["F. MIHAM","Aston Martin"]],"pole":["C. AMANELI","Lola Renault"]},{"r":9,"gp":"Países Baixos","pod":[["J. ICXAN","Steiermark A.M"],["C. AMANELI","Lola Renault"],["A. MÁRQUEZ","Lola Renault"]],"pole":["C. AMANELI","Lola Renault"]},{"r":10,"gp":"Itália","pod":[["D. SANNEN","Ferrari"],["F. MIHAM","Aston Martin"],["J. ICXAN","Steiermark A.M"]],"pole":["C. AMANELI","Lola Renault"]},{"r":11,"gp":"Portugal","pod":[["J. MULLER","Aston Martin"],["J. ICXAN","Steiermark A.M"],["F. MIHAM","Aston Martin"]],"pole":["J. MULLER","Aston Martin"]},{"r":12,"gp":"Grã-Bretanha","pod":[["G. NANELI","Ferrari"],["A. MÁRQUEZ","Lola Renault"],["J. MULLER","Aston Martin"]],"pole":["C. AMANELI","Lola Renault"]}],"1971":[{"r":1,"gp":"Canadá","pod":[["J. MULLER","Aston Martin"],["D. SANNEN","Ferrari"],["J. ICXAN","Steiermark A.M"]],"pole":["J. ICXAN","Steiermark A.M"]},{"r":2,"gp":"Estados Unidos","pod":[["J. MULLER","Aston Martin"],["C. AMANELI","Lola Renault"],["D. SANNEN","Ferrari"]],"pole":["J. ICXAN","Steiermark A.M"]},{"r":3,"gp":"México","pod":[["J. ICXAN","Steiermark A.M"],["J. MULLER","Aston Martin"],["F. MIHAM","Aston Martin"]],"pole":["J. ICXAN","Steiermark A.M"]},{"r":4,"gp":"África do Sul","pod":[["F. MIHAM","Aston Martin"],["D. SANNEN","Ferrari"],["T. OSTTONE","Steiermark A.M"]],"pole":["F. MIHAM","Aston Martin"]},{"r":5,"gp":"Japão","pod":[["J. MULLER","Aston Martin"],["J. ICXAN","Steiermark A.M"],["F. MIHAM","Aston Martin"]],"pole":["J. ICXAN","Steiermark A.M"]},{"r":6,"gp":"Espanha","pod":[["J. ICXAN","Steiermark A.M"],["F. MIHAM","Aston Martin"],["C. AMANELI","Lola Renault"]],"pole":["J. MULLER","Aston Martin"]},{"r":7,"gp":"Mônaco","pod":[["J. ICXAN","Steiermark A.M"],["C. AMANELI","Lola Renault"],["T. OSTTONE","Steiermark A.M"]],"pole":["J. ICXAN","Steiermark A.M"]},{"r":8,"gp":"França","pod":[["F. MIHAM","Aston Martin"],["J. MULLER","Aston Martin"],["T. OSTTONE","Steiermark A.M"]],"pole":["T. OSTTONE","Steiermark A.M"]},{"r":9,"gp":"Alemanha","pod":[["F. MIHAM","Aston Martin"],["J. MULLER","Aston Martin"],["D. SANNEN","Ferrari"]],"pole":["J. MULLER","Aston Martin"]},{"r":10,"gp":"Grã-Bretanha","pod":[["C. AMANELI","Lola Renault"],["J. MULLER","Aston Martin"],["T. OSTTONE","Steiermark A.M"]],"pole":["J. MULLER","Aston Martin"]},{"r":11,"gp":"Suíça","pod":[["D. SANNEN","Ferrari"],["J. ICXAN","Steiermark A.M"],["T. OSTTONE","Steiermark A.M"]],"pole":["J. ICXAN","Steiermark A.M"]},{"r":12,"gp":"Países Baixos","pod":[["J. MULLER","Aston Martin"],["J. ICXAN","Steiermark A.M"],["T. OSTTONE","Steiermark A.M"]],"pole":["J. ICXAN","Steiermark A.M"]}],"1972":[{"r":1,"gp":"Canadá","pod":[["D. SANNEN","Ferrari"],["F. MIHAM","Aston Martin"],["C. AMANELI","Lola Renault"]],"pole":["F. MIHAM","Aston Martin"]},{"r":2,"gp":"Estados Unidos","pod":[["F. MIHAM","Aston Martin"],["C. AMANELI","Lola Renault"],["G. NANELI","Ferrari"]],"pole":["J. MULLER","Aston Martin"]},{"r":3,"gp":"México","pod":[["J. MULLER","Aston Martin"],["C. AMANELI","Lola Renault"],["F. MIHAM","Aston Martin"]],"pole":["F. MIHAM","Aston Martin"]},{"r":4,"gp":"África do Sul","pod":[["J. MULLER","Aston Martin"],["F. MIHAM","Aston Martin"],["D. SANNEN","Ferrari"]],"pole":["F. MIHAM","Aston Martin"]},{"r":5,"gp":"Japão","pod":[["F. MIHAM","Aston Martin"],["J. MULLER","Aston Martin"],["A. SHOCKTER","Steiermark A.M"]],"pole":["J. MULLER","Aston Martin"]},{"r":6,"gp":"Espanha","pod":[["J. MULLER","Aston Martin"],["C. AMANELI","Lola Renault"],["E. NORDERIC","McLaren BRM"]],"pole":["J. MULLER","Aston Martin"]},{"r":7,"gp":"Mônaco","pod":[["J. MULLER","Aston Martin"],["D. SANNEN","Ferrari"],["F. MIHAM","Aston Martin"]],"pole":["F. MIHAM","Aston Martin"]},{"r":8,"gp":"França","pod":[["J. MULLER","Aston Martin"],["G. NANELI","Ferrari"],["S. FERRUCCI","Honda"]],"pole":["G. TOTTI","McLaren BRM"]},{"r":9,"gp":"Alemanha","pod":[["J. MULLER","Aston Martin"],["G. NANELI","Ferrari"],["A. MÁRQUEZ","Lola Renault"]],"pole":["J. MULLER","Aston Martin"]},{"r":10,"gp":"Grã-Bretanha","pod":[["J. MULLER","Aston Martin"],["A. SHOCKTER","Steiermark A.M"],["G. TOTTI","McLaren BRM"]],"pole":["C. AMANELI","Lola Renault"]},{"r":11,"gp":"Países Baixos","pod":[["J. MULLER","Aston Martin"],["C. AMANELI","Lola Renault"],["A. SHOCKTER","Steiermark A.M"]],"pole":["J. MULLER","Aston Martin"]},{"r":12,"gp":"Itália","pod":[["C. AMANELI","Lola Renault"],["G. NANELI","Ferrari"],["J. MULLER","Aston Martin"]],"pole":["J. MULLER","Aston Martin"]}],"1974":[{"r":1,"gp":"Canadá","pod":[["J. MULLER","Aston Martin"],["F. MIHAM","Aston Martin"],["D. SANNEN","Ferrari"]],"pole":["D. SANNEN","Ferrari"]},{"r":2,"gp":"Estados Unidos","pod":[["F. MIHAM","Aston Martin"],["T. OSTTONE","Steiermark A.M"],["D. SANNEN","Ferrari"]],"pole":["E. NORDERIC","McLaren BRM"]},{"r":3,"gp":"México","pod":[["J. MULLER","Aston Martin"],["G. NANELI","Ferrari"],["D. SANNEN","Ferrari"]],"pole":["G. NANELI","Ferrari"]},{"r":4,"gp":"África do Sul","pod":[["J. MULLER","Aston Martin"],["G. NANELI","Ferrari"],["D. SANNEN","Ferrari"]],"pole":["J. MULLER","Aston Martin"]},{"r":5,"gp":"Japão","pod":[["J. MULLER","Aston Martin"],["D. SANNEN","Ferrari"],["A. SHOCKTER","Steiermark A.M"]],"pole":["T. OSTTONE","Steiermark A.M"]},{"r":6,"gp":"Espanha","pod":[["J. MULLER","Aston Martin"],["T. OSTTONE","Steiermark A.M"],["F. MIHAM","Aston Martin"]],"pole":["F. MIHAM","Aston Martin"]},{"r":7,"gp":"Mônaco","pod":[["J. MULLER","Aston Martin"],["L. CHEVALIER","Lotus Renault"],["S. FERRUCCI","Honda"]],"pole":["S. FERRUCCI","Honda"]},{"r":8,"gp":"França","pod":[["J. MULLER","Aston Martin"],["F. MIHAM","Aston Martin"],["D. SANNEN","Ferrari"]],"pole":["M. SATO","Honda"]},{"r":9,"gp":"Alemanha","pod":[["F. MIHAM","Aston Martin"],["T. OSTTONE","Steiermark A.M"],["J. MULLER","Aston Martin"]],"pole":["G. NANELI","Ferrari"]},{"r":10,"gp":"Itália","pod":[["J. MULLER","Aston Martin"],["G. NANELI","Ferrari"],["G. TOTTI","McLaren BRM"]],"pole":["D. SANNEN","Ferrari"]},{"r":11,"gp":"Países Baixos","pod":[["L. CHEVALIER","Lotus Renault"],["G. NANELI","Ferrari"],["J. MULLER","Aston Martin"]],"pole":["J. MULLER","Aston Martin"]},{"r":12,"gp":"Grã-Bretanha","pod":[["J. MULLER","Aston Martin"],["F. MIHAM","Aston Martin"],["A. SHOCKTER","Steiermark A.M"]],"pole":["M. SATO","Honda"]}],"1975":[{"r":1,"gp":"Canadá","pod":[["D. SANNEN","Ferrari"],["F. MIHAM","Aston Martin"],["E. NORDERIC","McLaren BRM"]],"pole":["F. MIHAM","Aston Martin"]},{"r":2,"gp":"Estados Unidos","pod":[["F. MIHAM","Aston Martin"],["J. MULLER","Aston Martin"],["S. FERRUCCI","Honda"]],"pole":["F. MIHAM","Aston Martin"]},{"r":3,"gp":"México","pod":[["J. MULLER","Aston Martin"],["F. MIHAM","Aston Martin"],["D. SANNEN","Ferrari"]],"pole":["D. SANNEN","Ferrari"]},{"r":4,"gp":"Brasil","pod":[["D. SANNEN","Ferrari"],["J. MULLER","Aston Martin"],["G. TOTTI","Ferrari"]],"pole":["D. SANNEN","Ferrari"]},{"r":5,"gp":"Japão","pod":[["D. SANNEN","Ferrari"],["G. TOTTI","Ferrari"],["T. OSTTONE","Steiermark A.M"]],"pole":["D. SANNEN","Ferrari"]},{"r":6,"gp":"Espanha","pod":[["J. MULLER","Aston Martin"],["G. TOTTI","Ferrari"],["D. SANNEN","Ferrari"]],"pole":["D. SANNEN","Ferrari"]},{"r":7,"gp":"Mônaco","pod":[["G. TOTTI","Ferrari"],["J. MULLER","Aston Martin"],["D. SANNEN","Ferrari"]],"pole":["F. MIHAM","Aston Martin"]},{"r":8,"gp":"França","pod":[["D. SANNEN","Ferrari"],["J. MULLER","Aston Martin"],["F. MIHAM","Aston Martin"]],"pole":["G. TOTTI","Ferrari"]},{"r":9,"gp":"Alemanha","pod":[["D. SANNEN","Ferrari"],["J. MULLER","Aston Martin"],["G. TOTTI","Ferrari"]],"pole":["D. SANNEN","Ferrari"]},{"r":10,"gp":"Itália","pod":[["J. MULLER","Aston Martin"],["D. SANNEN","Ferrari"],["F. MIHAM","Aston Martin"]],"pole":["G. TOTTI","Ferrari"]},{"r":11,"gp":"Países Baixos","pod":[["D. SANNEN","Ferrari"],["G. TOTTI","Ferrari"],["E. NORDERIC","McLaren BRM"]],"pole":["G. TOTTI","Ferrari"]},{"r":12,"gp":"Grã-Bretanha","pod":[["D. SANNEN","Ferrari"],["J. MULLER","Aston Martin"],["F. MIHAM","Aston Martin"]],"pole":["D. SANNEN","Ferrari"]}],"1977":[{"r":1,"gp":"Canadá","pod":[["F. MIHAM","Aston Martin"],["L. CHEVALIER","Steiermark A.M"],["S. FERRUCCI","Honda"]],"pole":["F. MIHAM","Aston Martin"]},{"r":2,"gp":"México","pod":[["D. SANNEN","Ferrari"],["S. FERRUCCI","Honda"],["G. TOTTI","Ferrari"]],"pole":["D. SANNEN","Ferrari"]},{"r":3,"gp":"Brasil","pod":[["D. SANNEN","Ferrari"],["S. FERRUCCI","Honda"],["T. ANDRADA","Honda"]],"pole":["D. SANNEN","Ferrari"]},{"r":4,"gp":"Argentina","pod":[["D. SANNEN","Ferrari"],["G. TOTTI","Ferrari"],["T. ANDRADA","Honda"]],"pole":["D. SANNEN","Ferrari"]},{"r":5,"gp":"Japão","pod":[["S. FERRUCCI","Honda"],["D. SANNEN","Ferrari"],["F. MIHAM","Aston Martin"]],"pole":["D. SANNEN","Ferrari"]},{"r":6,"gp":"Espanha","pod":[["D. SANNEN","Ferrari"],["F. MIHAM","Aston Martin"],["S. FERRUCCI","Honda"]],"pole":["S. FERRUCCI","Honda"]},{"r":7,"gp":"Mônaco","pod":[["D. SANNEN","Ferrari"],["S. FERRUCCI","Honda"],["L. CHEVALIER","Steiermark A.M"]],"pole":["D. SANNEN","Ferrari"]},{"r":8,"gp":"França","pod":[["D. SANNEN","Ferrari"],["S. FERRUCCI","Honda"],["B. ANTONELLI","Steiermark A.M"]],"pole":["D. SANNEN","Ferrari"]},{"r":9,"gp":"Bélgica","pod":[["S. FERRUCCI","Honda"],["G. TOTTI","Ferrari"],["F. MIHAM","Aston Martin"]],"pole":["D. SANNEN","Ferrari"]},{"r":10,"gp":"Itália","pod":[["D. SANNEN","Ferrari"],["L. CHEVALIER","Steiermark A.M"],["S. FERRUCCI","Honda"]],"pole":["T. ANDRADA","Honda"]},{"r":11,"gp":"Alemanha","pod":[["D. SANNEN","Ferrari"],["G. TOTTI","Ferrari"],["S. FERRUCCI","Honda"]],"pole":["D. SANNEN","Ferrari"]},{"r":12,"gp":"Grã-Bretanha","pod":[["D. SANNEN","Ferrari"],["S. FERRUCCI","Honda"],["G. TOTTI","Ferrari"]],"pole":["D. SANNEN","Ferrari"]}],"1979":[{"r":1,"gp":"Canadá","pod":[["S. FERRUCCI","Honda"],["D. SANNEN","Ferrari"],["G. TOTTI","Ferrari"]],"pole":["S. FERRUCCI","Honda"]},{"r":2,"gp":"México","pod":[["S. FERRUCCI","Honda"],["D. SANNEN","Ferrari"],["H. COMAN","McLaren Cosworth"]],"pole":["S. FERRUCCI","Honda"]},{"r":3,"gp":"Brasil","pod":[["D. SANNEN","Ferrari"],["G. TOTTI","Ferrari"],["F. MIHAM","Aston Motorsport"]],"pole":["D. SANNEN","Ferrari"]},{"r":4,"gp":"Argentina","pod":[["S. FERRUCCI","Honda"],["T. OSTTONE","Aston Motorsport"],["D. SANNEN","Ferrari"]],"pole":["S. FERRUCCI","Honda"]},{"r":5,"gp":"Japão","pod":[["S. FERRUCCI","Honda"],["G. TOTTI","Ferrari"],["F. MIHAM","Aston Motorsport"]],"pole":["S. FERRUCCI","Honda"]},{"r":6,"gp":"Espanha","pod":[["H. COMAN","McLaren Cosworth"],["S. FERRUCCI","Honda"],["G. TOTTI","Ferrari"]],"pole":["D. SANNEN","Ferrari"]},{"r":7,"gp":"Mônaco","pod":[["D. SANNEN","Ferrari"],["G. TOTTI","Ferrari"],["S. FERRUCCI","Honda"]],"pole":["S. FERRUCCI","Honda"]},{"r":8,"gp":"França","pod":[["S. FERRUCCI","Honda"],["D. SANNEN","Ferrari"],["G. TOTTI","Ferrari"]],"pole":["D. SANNEN","Ferrari"]},{"r":9,"gp":"Bélgica","pod":[["S. FERRUCCI","Honda"],["D. SANNEN","Ferrari"],["T. ANDRADA","Honda"]],"pole":["S. FERRUCCI","Honda"]},{"r":10,"gp":"Itália","pod":[["F. MIHAM","Aston Motorsport"],["S. FERRUCCI","Honda"],["H. COMAN","McLaren Cosworth"]],"pole":["S. FERRUCCI","Honda"]},{"r":11,"gp":"Alemanha","pod":[["T. ANDRADA","Honda"],["D. SANNEN","Ferrari"],["F. MIHAM","Aston Motorsport"]],"pole":["S. FERRUCCI","Honda"]},{"r":12,"gp":"Grã-Bretanha","pod":[["G. TOTTI","Ferrari"],["D. SANNEN","Ferrari"],["S. FERRUCCI","Honda"]],"pole":["G. TOTTI","Ferrari"]}],"1981":[{"r":1,"gp":"Canadá","pod":[["T. ANDRADA","Honda"],["C. MILOSÍ","Lola Ferrari"],["S. FERRUCCI","Honda"]],"pole":["S. FERRUCCI","Honda"]},{"r":2,"gp":"Estados Unidos","pod":[["D. SANNEN","Ferrari"],["H. COMAN","McLaren Cosworth"],["G. TOTTI","Ferrari"]],"pole":["T. ANDRADA","Honda"]},{"r":3,"gp":"México","pod":[["T. ANDRADA","Honda"],["S. FERRUCCI","Honda"],["G. TOTTI","Ferrari"]],"pole":["S. FERRUCCI","Honda"]},{"r":4,"gp":"Brasil","pod":[["T. ANDRADA","Honda"],["S. FERRUCCI","Honda"],["D. SANNEN","Ferrari"]],"pole":["T. ANDRADA","Honda"]},{"r":5,"gp":"Espanha","pod":[["T. ANDRADA","Honda"],["S. FERRUCCI","Honda"],["H. COMAN","McLaren Cosworth"]],"pole":["S. FERRUCCI","Honda"]},{"r":6,"gp":"Mônaco","pod":[["T. ANDRADA","Honda"],["S. FERRUCCI","Honda"],["A. WURZ","McLaren Cosworth"]],"pole":["S. FERRUCCI","Honda"]},{"r":7,"gp":"França","pod":[["D. SANNEN","Ferrari"],["T. OSTTONE","Aston Motorsport"],["S. FERRUCCI","Honda"]],"pole":["S. FERRUCCI","Honda"]},{"r":8,"gp":"Grã-Bretanha","pod":[["S. FERRUCCI","Honda"],["T. OSTTONE","Aston Motorsport"],["T. ANDRADA","Honda"]],"pole":["S. FERRUCCI","Honda"]},{"r":9,"gp":"Alemanha","pod":[["T. ANDRADA","Honda"],["G. TOTTI","Ferrari"],["T. OSTTONE","Aston Motorsport"]],"pole":["S. FERRUCCI","Honda"]},{"r":10,"gp":"Bélgica","pod":[["S. FERRUCCI","Honda"],["T. ANDRADA","Honda"],["T. OSTTONE","Aston Motorsport"]],"pole":["S. FERRUCCI","Honda"]},{"r":11,"gp":"Itália","pod":[["T. ANDRADA","Honda"],["S. FERRUCCI","Honda"],["D. SANNEN","Ferrari"]],"pole":["S. FERRUCCI","Honda"]},{"r":12,"gp":"Países Baixos","pod":[["T. ANDRADA","Honda"],["D. SANNEN","Ferrari"],["G. TOTTI","Ferrari"]],"pole":["T. ANDRADA","Honda"]},{"r":13,"gp":"Austrália","pod":[["T. ANDRADA","Honda"],["S. FERRUCCI","Honda"],["A. WURZ","McLaren Cosworth"]],"pole":["S. FERRUCCI","Honda"]},{"r":14,"gp":"Japão","pod":[["S. FERRUCCI","Honda"],["T. ANDRADA","Honda"],["T. OSTTONE","Aston Motorsport"]],"pole":["S. FERRUCCI","Honda"]}],"1983":[{"r":1,"gp":"Canadá","pod":[["S. FERRUCCI","Honda"],["G. TOTTI","Ferrari"],["A. WURZ","Ferrari"]],"pole":["S. FERRUCCI","Honda"]},{"r":2,"gp":"Estados Unidos","pod":[["D. SANNEN","McLaren Cosworth"],["T. ANDRADA","Honda"],["S. FERRUCCI","Honda"]],"pole":["D. SANNEN","McLaren Cosworth"]},{"r":3,"gp":"México","pod":[["W. DEATSON","Tyrrell Honda"],["T. ANDRADA","Honda"],["S. FERRUCCI","Honda"]],"pole":["A. WURZ","Ferrari"]},{"r":4,"gp":"Brasil","pod":[["D. SANNEN","McLaren Cosworth"],["S. FERRUCCI","Honda"],["A. WURZ","Ferrari"]],"pole":["D. SANNEN","McLaren Cosworth"]},{"r":5,"gp":"Espanha","pod":[["T. ANDRADA","Honda"],["G. TOTTI","Ferrari"],["D. SANNEN","McLaren Cosworth"]],"pole":["T. ANDRADA","Honda"]},{"r":6,"gp":"Mônaco","pod":[["D. SANNEN","McLaren Cosworth"],["T. ANDRADA","Honda"],["H. COMAN","McLaren Cosworth"]],"pole":["S. FERRUCCI","Honda"]},{"r":7,"gp":"França","pod":[["T. ANDRADA","Honda"],["S. FERRUCCI","Honda"],["A. WURZ","Ferrari"]],"pole":["S. FERRUCCI","Honda"]},{"r":8,"gp":"Grã-Bretanha","pod":[["A. WURZ","Ferrari"],["S. FERRUCCI","Honda"],["C. ANBUEVES","Lotus Cosworth"]],"pole":["D. SANNEN","McLaren Cosworth"]},{"r":9,"gp":"Bélgica","pod":[["S. FERRUCCI","Honda"],["T. ANDRADA","Honda"],["D. SANNEN","McLaren Cosworth"]],"pole":["S. FERRUCCI","Honda"]},{"r":10,"gp":"Alemanha","pod":[["D. SANNEN","McLaren Cosworth"],["S. FERRUCCI","Honda"],["L. CHEVALIER","Aston Motorsport"]],"pole":["S. FERRUCCI","Honda"]},{"r":11,"gp":"Itália","pod":[["T. ANDRADA","Honda"],["S. FERRUCCI","Honda"],["D. SANNEN","McLaren Cosworth"]],"pole":["D. SANNEN","McLaren Cosworth"]},{"r":12,"gp":"Países Baixos","pod":[["A. WURZ","Ferrari"],["H. COMAN","McLaren Cosworth"],["G. TOTTI","Ferrari"]],"pole":["A. WURZ","Ferrari"]},{"r":13,"gp":"Suíça","pod":[["A. WURZ","Ferrari"],["T. ANDRADA","Honda"],["S. FERRUCCI","Honda"]],"pole":["T. ANDRADA","Honda"]},{"r":14,"gp":"Austrália","pod":[["T. ANDRADA","Honda"],["D. SANNEN","McLaren Cosworth"],["S. FERRUCCI","Honda"]],"pole":["S. FERRUCCI","Honda"]},{"r":15,"gp":"Japão","pod":[["T. ANDRADA","Honda"],["A. WURZ","Ferrari"],["G. TOTTI","Ferrari"]],"pole":["S. FERRUCCI","Honda"]}],"1985":[{"r":1,"gp":"Austrália","pod":[["T. ANDRADA","Honda"],["G. MAZZACANE","Lamborghini"],["B. FENNY","Honda"]],"pole":["B. FENNY","Honda"]},{"r":2,"gp":"Canadá","pod":[["T. ANDRADA","Honda"],["G. MAZZACANE","Lamborghini"],["D. LOYAL","Lamborghini"]],"pole":["T. ANDRADA","Honda"]},{"r":3,"gp":"Estados Unidos","pod":[["H. COMAN","Ferrari"],["A. WURZ","Ferrari"],["E. COULTHARD","Aston Motorsport"]],"pole":["E. COULTHARD","Aston Motorsport"]},{"r":4,"gp":"Brasil","pod":[["L. CHEVALIER","Aston Motorsport"],["D. SANNEN","McLaren Cosworth"],["M. DAMATTA","McLaren Cosworth"]],"pole":["M. DAMATTA","McLaren Cosworth"]},{"r":5,"gp":"Espanha","pod":[["D. LOYAL","Lamborghini"],["B. FENNY","Honda"],["M. DAMATTA","McLaren Cosworth"]],"pole":["B. FENNY","Honda"]},{"r":6,"gp":"Mônaco","pod":[["T. ANDRADA","Honda"],["B. FENNY","Honda"],["L. CHEVALIER","Aston Motorsport"]],"pole":["L. CHEVALIER","Aston Motorsport"]},{"r":7,"gp":"França","pod":[["H. COMAN","Ferrari"],["A. WURZ","Ferrari"],["B. FENNY","Honda"]],"pole":["A. WURZ","Ferrari"]},{"r":8,"gp":"Grã-Bretanha","pod":[["A. WURZ","Ferrari"],["H. COMAN","Ferrari"],["G. MAZZACANE","Lamborghini"]],"pole":["E. COULTHARD","Aston Motorsport"]},{"r":9,"gp":"Alemanha","pod":[["L. CHEVALIER","Aston Motorsport"],["A. WURZ","Ferrari"],["G. MAZZACANE","Lamborghini"]],"pole":["M. DAMATTA","McLaren Cosworth"]},{"r":10,"gp":"Itália","pod":[["H. COMAN","Ferrari"],["G. MAZZACANE","Lamborghini"],["A. WURZ","Ferrari"]],"pole":["D. LOYAL","Lamborghini"]},{"r":11,"gp":"Bélgica","pod":[["L. CHEVALIER","Aston Motorsport"],["T. ANDRADA","Honda"],["G. MAZZACANE","Lamborghini"]],"pole":["L. CHEVALIER","Aston Motorsport"]},{"r":12,"gp":"Países Baixos","pod":[["D. LOYAL","Lamborghini"],["T. ANDRADA","Honda"],["E. COULTHARD","Aston Motorsport"]],"pole":["A. WURZ","Ferrari"]},{"r":13,"gp":"Hungria","pod":[["A. WURZ","Ferrari"],["H. COMAN","Ferrari"],["D. LOYAL","Lamborghini"]],"pole":["H. COMAN","Ferrari"]},{"r":14,"gp":"Suíça","pod":[["A. WURZ","Ferrari"],["H. COMAN","Ferrari"],["E. COULTHARD","Aston Motorsport"]],"pole":["E. COULTHARD","Aston Motorsport"]},{"r":15,"gp":"Japão","pod":[["T. ANDRADA","Honda"],["E. COULTHARD","Aston Motorsport"],["B. FENNY","Honda"]],"pole":["E. COULTHARD","Aston Motorsport"]},{"r":16,"gp":"Lombardia","pod":[["H. COMAN","Ferrari"],["E. COULTHARD","Aston Motorsport"],["L. CHEVALIER","Aston Motorsport"]],"pole":["M. DAMATTA","McLaren Cosworth"]}],"1987":[{"r":1,"gp":"Austrália","pod":[["M. DAMATTA","McLaren Mercedes"],["G. MAZZACANE","Lamborghini"],["L. CHEVALIER","Aston Martin"]],"pole":["L. CHEVALIER","Aston Martin"]},{"r":2,"gp":"Canadá","pod":[["A. WURZ","Ferrari"],["G. MAZZACANE","Lamborghini"],["M. DAMATTA","McLaren Mercedes"]],"pole":["K. ROBERTS","McLaren Mercedes"]},{"r":3,"gp":"México","pod":[["D. LOYAL","Lamborghini"],["R. TODD","Lotus Renault"],["L. GHIOTTO","Ligier Renault"]],"pole":["M. DAMATTA","McLaren Mercedes"]},{"r":4,"gp":"Brasil","pod":[["K. ROBERTS","McLaren Mercedes"],["H. COMAN","Ferrari"],["B. FENNY","Honda"]],"pole":["E. COULTHARD","Aston Martin"]},{"r":5,"gp":"Espanha","pod":[["M. DAMATTA","McLaren Mercedes"],["D. LOYAL","Lamborghini"],["T. ANDRADA","Honda"]],"pole":["M. DAMATTA","McLaren Mercedes"]},{"r":6,"gp":"Mônaco","pod":[["E. COULTHARD","Aston Martin"],["M. DAMATTA","McLaren Mercedes"],["G. MAZZACANE","Lamborghini"]],"pole":["M. DAMATTA","McLaren Mercedes"]},{"r":7,"gp":"Áustria","pod":[["A. WURZ","Ferrari"],["H. COMAN","Ferrari"],["K. ROBERTS","McLaren Mercedes"]],"pole":["E. COULTHARD","Aston Martin"]},{"r":8,"gp":"França","pod":[["K. ROBERTS","McLaren Mercedes"],["L. CHEVALIER","Aston Martin"],["E. COULTHARD","Aston Martin"]],"pole":["E. COULTHARD","Aston Martin"]},{"r":9,"gp":"Alemanha","pod":[["T. ANDRADA","Honda"],["E. COULTHARD","Aston Martin"],["M. DAMATTA","McLaren Mercedes"]],"pole":["K. ROBERTS","McLaren Mercedes"]},{"r":10,"gp":"Hungria","pod":[["M. DAMATTA","McLaren Mercedes"],["K. ROBERTS","McLaren Mercedes"],["H. COMAN","Ferrari"]],"pole":["K. ROBERTS","McLaren Mercedes"]},{"r":11,"gp":"Bélgica","pod":[["M. DAMATTA","McLaren Mercedes"],["D. LOYAL","Lamborghini"],["H. COMAN","Ferrari"]],"pole":["M. DAMATTA","McLaren Mercedes"]},{"r":12,"gp":"Itália","pod":[["K. ROBERTS","McLaren Mercedes"],["B. FENNY","Honda"],["L. GHIOTTO","Ligier Renault"]],"pole":["K. ROBERTS","McLaren Mercedes"]},{"r":13,"gp":"Grã-Bretanha","pod":[["H. COMAN","Ferrari"],["K. ROBERTS","McLaren Mercedes"],["G. MAZZACANE","Lamborghini"]],"pole":["K. ROBERTS","McLaren Mercedes"]},{"r":14,"gp":"Turquia","pod":[["M. DAMATTA","McLaren Mercedes"],["D. LOYAL","Lamborghini"],["A. WURZ","Ferrari"]],"pole":["G. MAZZACANE","Lamborghini"]},{"r":15,"gp":"Japão","pod":[["H. COMAN","Ferrari"],["T. ANDRADA","Honda"],["B. FENNY","Honda"]],"pole":["K. ROBERTS","McLaren Mercedes"]}],"1988":[{"r":1,"gp":"Austrália","pod":[["M. DAMATTA","McLaren Mercedes"],["M. WICKELHOCK","Lotus Renault"],["K. ROBERTS","McLaren Mercedes"]],"pole":["B. FENNY","Honda"]},{"r":2,"gp":"Canadá","pod":[["K. ROBERTS","McLaren Mercedes"],["M. SALBORSKO","Honda"],["V. VIRTAANEN","Williams Renault"]],"pole":["V. VIRTAANEN","Williams Renault"]},{"r":3,"gp":"México","pod":[["A. WURZ","Ferrari"],["H. COMAN","Ferrari"],["K. ROBERTS","McLaren Mercedes"]],"pole":["L. CHEVALIER","Aston Martin"]},{"r":4,"gp":"Brasil","pod":[["E. COULTHARD","Aston Martin"],["K. ROBERTS","McLaren Mercedes"],["L. CHEVALIER","Aston Martin"]],"pole":["L. CHEVALIER","Aston Martin"]},{"r":5,"gp":"Espanha","pod":[["A. WURZ","Ferrari"],["B. FENNY","Honda"],["L. CHEVALIER","Aston Martin"]],"pole":["M. SALBORSKO","Honda"]},{"r":6,"gp":"Mônaco","pod":[["L. CHEVALIER","Aston Martin"],["M. DAMATTA","McLaren Mercedes"],["H. COMAN","Ferrari"]],"pole":["K. ROBERTS","McLaren Mercedes"]},{"r":7,"gp":"Áustria","pod":[["M. DAMATTA","McLaren Mercedes"],["G. MAZZACANE","Lamborghini"],["B. FENNY","Honda"]],"pole":["M. SALBORSKO","Honda"]},{"r":8,"gp":"França","pod":[["B. FENNY","Honda"],["A. WURZ","Ferrari"],["M. SALBORSKO","Honda"]],"pole":["B. FENNY","Honda"]},{"r":9,"gp":"Alemanha","pod":[["L. CHEVALIER","Aston Martin"],["K. ROBERTS","McLaren Mercedes"],["M. SALBORSKO","Honda"]],"pole":["L. CHEVALIER","Aston Martin"]},{"r":10,"gp":"Hungria","pod":[["D. LOYAL","Lamborghini"],["G. MAZZACANE","Lamborghini"],["B. FENNY","Honda"]],"pole":["A. WURZ","Ferrari"]},{"r":11,"gp":"Bélgica","pod":[["L. CHEVALIER","Aston Martin"],["B. FENNY","Honda"],["A. WURZ","Ferrari"]],"pole":["M. DAMATTA","McLaren Mercedes"]},{"r":12,"gp":"Itália","pod":[["D. LOYAL","Lamborghini"],["L. CHEVALIER","Aston Martin"],["M. SALBORSKO","Honda"]],"pole":["M. DAMATTA","McLaren Mercedes"]},{"r":13,"gp":"Grã-Bretanha","pod":[["D. LOYAL","Lamborghini"],["H. COMAN","Ferrari"],["G. MAZZACANE","Lamborghini"]],"pole":["G. MAZZACANE","Lamborghini"]},{"r":14,"gp":"Turquia","pod":[["M. DAMATTA","McLaren Mercedes"],["A. WURZ","Ferrari"],["L. CHEVALIER","Aston Martin"]],"pole":["M. SALBORSKO","Honda"]},{"r":15,"gp":"Japão","pod":[["M. DAMATTA","McLaren Mercedes"],["B. FENNY","Honda"],["M. WICKELHOCK","Lotus Renault"]],"pole":["E. COULTHARD","Aston Martin"]}],"1989":[{"r":1,"gp":"Austrália","pod":[["H. COMAN","Ferrari"],["M. SILESSEN","Aston Martin"],["B. FENNY","Honda"]],"pole":["M. DAMATTA","McLaren Mercedes"]},{"r":2,"gp":"Brasil","pod":[["B. FENNY","Honda"],["L. CHEVALIER","Aston Martin"],["M. DAMATTA","McLaren Mercedes"]],"pole":["M. SALBORSKO","Honda"]},{"r":3,"gp":"México","pod":[["H. COMAN","Ferrari"],["K. ROBERTS","McLaren Mercedes"],["G. MAZZACANE","Lamborghini"]],"pole":["K. ROBERTS","McLaren Mercedes"]},{"r":4,"gp":"Canadá","pod":[["H. COMAN","Ferrari"],["D. LOYAL","Lamborghini"],["A. WURZ","Ferrari"]],"pole":["H. COMAN","Ferrari"]},{"r":5,"gp":"Espanha","pod":[["M. SALBORSKO","Honda"],["B. FENNY","Honda"],["K. ROBERTS","McLaren Mercedes"]],"pole":["M. SALBORSKO","Honda"]},{"r":6,"gp":"Mônaco","pod":[["D. LOYAL","Lamborghini"],["A. WURZ","Ferrari"],["M. SALBORSKO","Honda"]],"pole":["M. SILESSEN","Aston Martin"]},{"r":7,"gp":"Áustria","pod":[["A. WURZ","Ferrari"],["M. SALBORSKO","Honda"],["G. MAZZACANE","Lamborghini"]],"pole":["M. SALBORSKO","Honda"]},{"r":8,"gp":"França","pod":[["H. COMAN","Ferrari"],["G. MAZZACANE","Lamborghini"],["B. FENNY","Honda"]],"pole":["B. FENNY","Honda"]},{"r":9,"gp":"Alemanha","pod":[["A. WURZ","Ferrari"],["H. COMAN","Ferrari"],["B. FENNY","Honda"]],"pole":["B. FENNY","Honda"]},{"r":10,"gp":"Hungria","pod":[["H. COMAN","Ferrari"],["D. LOYAL","Lamborghini"],["A. WURZ","Ferrari"]],"pole":["B. FENNY","Honda"]},{"r":11,"gp":"Bélgica","pod":[["M. DAMATTA","McLaren Mercedes"],["H. COMAN","Ferrari"],["K. ROBERTS","McLaren Mercedes"]],"pole":["K. ROBERTS","McLaren Mercedes"]},{"r":12,"gp":"Itália","pod":[["M. DAMATTA","McLaren Mercedes"],["M. SALBORSKO","Honda"],["B. FENNY","Honda"]],"pole":["M. DAMATTA","McLaren Mercedes"]},{"r":13,"gp":"Grã-Bretanha","pod":[["M. DAMATTA","McLaren Mercedes"],["A. WURZ","Ferrari"],["G. MAZZACANE","Lamborghini"]],"pole":["A. WURZ","Ferrari"]},{"r":14,"gp":"Turquia","pod":[["H. COMAN","Ferrari"],["V. VIRTAANEN","Williams Renault"],["M. WICKELHOCK","Lotus Renault"]],"pole":["V. VIRTAANEN","Williams Renault"]},{"r":15,"gp":"Japão","pod":[["B. FENNY","Honda"],["K. ROBERTS","McLaren Mercedes"],["D. LOYAL","Lamborghini"]],"pole":["B. FENNY","Honda"]}],"1991":[{"r":1,"gp":"Austrália","pod":[["M. SALBORSKO","McLaren Mercedes"],["M. ALBORETO","Lamborghini"],["M. SILESSEN","Aston Martin"]],"pole":["M. SALBORSKO","McLaren Mercedes"]},{"r":2,"gp":"Estados Unidos","pod":[["M. DAMATTA","McLaren Mercedes"],["M. SALBORSKO","McLaren Mercedes"],["Y. TSUNODA","Williams Honda"]],"pole":["M. DAMATTA","McLaren Mercedes"]},{"r":3,"gp":"México","pod":[["M. SILESSEN","Aston Martin"],["M. DAMATTA","McLaren Mercedes"],["L. CHEVALIER","Lamborghini"]],"pole":["M. SILESSEN","Aston Martin"]},{"r":4,"gp":"Brasil","pod":[["M. ALBORETO","Lamborghini"],["M. SILESSEN","Aston Martin"],["V. VIRTAANEN","Williams Honda"]],"pole":["M. SILESSEN","Aston Martin"]},{"r":5,"gp":"Espanha","pod":[["Y. TSUNODA","Williams Honda"],["M. SALBORSKO","McLaren Mercedes"],["M. SILESSEN","Aston Martin"]],"pole":["M. DAMATTA","McLaren Mercedes"]},{"r":6,"gp":"Mônaco","pod":[["J. ASTEN","Aston Martin"],["L. CHEVALIER","Lamborghini"],["Y. TSUNODA","Williams Honda"]],"pole":["J. ASTEN","Aston Martin"]},{"r":7,"gp":"Europa","pod":[["M. ALBORETO","Lamborghini"],["L. CHEVALIER","Lamborghini"],["J. ASTEN","Aston Martin"]],"pole":["M. DAMATTA","McLaren Mercedes"]},{"r":8,"gp":"Áustria","pod":[["L. CHEVALIER","Lamborghini"],["M. MARCHETTI","Ferrari"],["Y. TSUNODA","Williams Honda"]],"pole":["M. SALBORSKO","McLaren Mercedes"]},{"r":9,"gp":"Alemanha","pod":[["L. CHEVALIER","Lamborghini"],["M. ALBORETO","Lamborghini"],["M. SILESSEN","Aston Martin"]],"pole":["L. CHEVALIER","Lamborghini"]},{"r":10,"gp":"Hungria","pod":[["L. CHEVALIER","Lamborghini"],["M. ALBORETO","Lamborghini"],["A. WURZ","Ferrari"]],"pole":["M. ALBORETO","Lamborghini"]},{"r":11,"gp":"Bélgica","pod":[["M. ALBORETO","Lamborghini"],["L. CHEVALIER","Lamborghini"],["M. DAMATTA","McLaren Mercedes"]],"pole":["M. DAMATTA","McLaren Mercedes"]},{"r":12,"gp":"Itália","pod":[["M. SALBORSKO","McLaren Mercedes"],["L. CHEVALIER","Lamborghini"],["J. ASTEN","Aston Martin"]],"pole":["M. DAMATTA","McLaren Mercedes"]},{"r":13,"gp":"Grã-Bretanha","pod":[["M. ALBORETO","Lamborghini"],["A. WURZ","Ferrari"],["J. ASTEN","Aston Martin"]],"pole":["M. DAMATTA","McLaren Mercedes"]},{"r":14,"gp":"Turquia","pod":[["L. CHEVALIER","Lamborghini"],["M. SALBORSKO","McLaren Mercedes"],["M. DAMATTA","McLaren Mercedes"]],"pole":["J. ASTEN","Aston Martin"]},{"r":15,"gp":"Japão","pod":[["M. ALBORETO","Lamborghini"],["L. CHEVALIER","Lamborghini"],["M. MARCHETTI","Ferrari"]],"pole":["Y. TSUNODA","Williams Honda"]}],"1992":[{"r":1,"gp":"Estados Unidos","pod":[["M. ALBORETO","Lamborghini"],["A. SOMMER","Lamborghini"],["M. MARCHETTI","Ferrari"]],"pole":["A. SOMMER","Lamborghini"]},{"r":2,"gp":"Canadá","pod":[["M. MARCHETTI","Ferrari"],["M. ALBORETO","Lamborghini"],["A. SOMMER","Lamborghini"]],"pole":["M. ALBORETO","Lamborghini"]},{"r":3,"gp":"México","pod":[["M. ALBORETO","Lamborghini"],["A. SOMMER","Lamborghini"],["A. WURZ","Ferrari"]],"pole":["M. SILESSEN","Aston Martin"]},{"r":4,"gp":"Brasil","pod":[["J. ASTEN","Aston Martin"],["A. SOMMER","Lamborghini"],["M. ALBORETO","Lamborghini"]],"pole":["M. AUTODIT","McLaren Mercedes"]},{"r":5,"gp":"Espanha","pod":[["M. ALBORETO","Lamborghini"],["J. ASTEN","Aston Martin"],["M. MARCHETTI","Ferrari"]],"pole":["M. DAMATTA","Williams Honda"]},{"r":6,"gp":"Mônaco","pod":[["J. ASTEN","Aston Martin"],["M. ALBORETO","Lamborghini"],["M. SILESSEN","Aston Martin"]],"pole":["J. ASTEN","Aston Martin"]},{"r":7,"gp":"Europa","pod":[["M. ALBORETO","Lamborghini"],["M. SILESSEN","Aston Martin"],["Y. TSUNODA","Williams Honda"]],"pole":["M. ALBORETO","Lamborghini"]},{"r":8,"gp":"França","pod":[["M. MARCHETTI","Ferrari"],["A. SOMMER","Lamborghini"],["M. SALBORSKO","McLaren Mercedes"]],"pole":["M. SILESSEN","Aston Martin"]},{"r":9,"gp":"Alemanha","pod":[["M. ALBORETO","Lamborghini"],["A. SOMMER","Lamborghini"],["M. AUTODIT","McLaren Mercedes"]],"pole":["M. ALBORETO","Lamborghini"]},{"r":10,"gp":"Hungria","pod":[["A. SOMMER","Lamborghini"],["M. MARCHETTI","Ferrari"],["M. SALBORSKO","McLaren Mercedes"]],"pole":["M. SALBORSKO","McLaren Mercedes"]},{"r":11,"gp":"Bélgica","pod":[["J. ASTEN","Aston Martin"],["M. AUTODIT","McLaren Mercedes"],["M. SALBORSKO","McLaren Mercedes"]],"pole":["J. ASTEN","Aston Martin"]},{"r":12,"gp":"Itália","pod":[["A. SOMMER","Lamborghini"],["M. SILESSEN","Aston Martin"],["M. AUTODIT","McLaren Mercedes"]],"pole":["M. SILESSEN","Aston Martin"]},{"r":13,"gp":"Grã-Bretanha","pod":[["A. SOMMER","Lamborghini"],["M. MARCHETTI","Ferrari"],["M. SALBORSKO","McLaren Mercedes"]],"pole":["M. SILESSEN","Aston Martin"]},{"r":14,"gp":"Turquia","pod":[["M. DAMATTA","Williams Honda"],["M. ALBORETO","Lamborghini"],["M. MARCHETTI","Ferrari"]],"pole":["M. AUTODIT","McLaren Mercedes"]},{"r":15,"gp":"Austrália","pod":[["M. AUTODIT","McLaren Mercedes"],["M. WICKELHOCK","Ligier Renault"],["A. SOMMER","Lamborghini"]],"pole":["M. SALBORSKO","McLaren Mercedes"]},{"r":16,"gp":"Japão","pod":[["A. SOMMER","Lamborghini"],["M. AUTODIT","McLaren Mercedes"],["M. ALBORETO","Lamborghini"]],"pole":["M. SALBORSKO","McLaren Mercedes"]}],"1993":[{"r":1,"gp":"Estados Unidos","pod":[["M. ALBORETO","Lamborghini"],["A. SOMMER","Lamborghini"],["Y. TSUNODA","Williams Honda"]],"pole":["A. SOMMER","Lamborghini"]},{"r":2,"gp":"Canadá","pod":[["A. SOMMER","Lamborghini"],["M. ALBORETO","Lamborghini"],["M. DAMATTA","Williams Honda"]],"pole":["M. DAMATTA","Williams Honda"]},{"r":3,"gp":"México","pod":[["M. ALBORETO","Lamborghini"],["A. SOMMER","Lamborghini"],["M. MARCHETTI","Ferrari"]],"pole":["A. SOMMER","Lamborghini"]},{"r":4,"gp":"Brasil","pod":[["M. DAMATTA","Williams Honda"],["A. SOMMER","Lamborghini"],["M. AUTODIT","McLaren Mercedes"]],"pole":["J. ASTEN","Aston Martin"]},{"r":5,"gp":"Espanha","pod":[["M. ALBORETO","Lamborghini"],["J. ASTEN","Aston Martin"],["D. CUNNINHAM","Ligier Renault"]],"pole":["M. ALBORETO","Lamborghini"]},{"r":6,"gp":"Mônaco","pod":[["M. DAMATTA","Williams Honda"],["A. SOMMER","Lamborghini"],["J. ASTEN","Aston Martin"]],"pole":["A. SOMMER","Lamborghini"]},{"r":7,"gp":"Europa","pod":[["M. ALBORETO","Lamborghini"],["A. SOMMER","Lamborghini"],["A. WURZ","Ferrari"]],"pole":["M. ALBORETO","Lamborghini"]},{"r":8,"gp":"França","pod":[["M. DAMATTA","Williams Honda"],["J. ASTEN","Aston Martin"],["M. ALBORETO","Lamborghini"]],"pole":["M. DAMATTA","Williams Honda"]},{"r":9,"gp":"Alemanha","pod":[["A. SOMMER","Lamborghini"],["M. DAMATTA","Williams Honda"],["M. ALBORETO","Lamborghini"]],"pole":["A. SOMMER","Lamborghini"]},{"r":10,"gp":"Bélgica","pod":[["J. ASTEN","Aston Martin"],["A. SOMMER","Lamborghini"],["M. ALBORETO","Lamborghini"]],"pole":["M. SALBORSKO","McLaren Mercedes"]},{"r":11,"gp":"Hungria","pod":[["A. SOMMER","Lamborghini"],["M. ALBORETO","Lamborghini"],["A. WURZ","Ferrari"]],"pole":["A. SOMMER","Lamborghini"]},{"r":12,"gp":"Itália","pod":[["M. ALBORETO","Lamborghini"],["A. SOMMER","Lamborghini"],["Y. TSUNODA","Williams Honda"]],"pole":["M. SALBORSKO","McLaren Mercedes"]},{"r":13,"gp":"Grã-Bretanha","pod":[["A. SOMMER","Lamborghini"],["M. DAMATTA","Williams Honda"],["Y. TSUNODA","Williams Honda"]],"pole":["A. SOMMER","Lamborghini"]},{"r":14,"gp":"Turquia","pod":[["M. ALBORETO","Lamborghini"],["A. SOMMER","Lamborghini"],["Y. TSUNODA","Williams Honda"]],"pole":["Y. TSUNODA","Williams Honda"]},{"r":15,"gp":"Austrália","pod":[["Y. TSUNODA","Williams Honda"],["M. AUTODIT","McLaren Mercedes"],["A. SOMMER","Lamborghini"]],"pole":["Y. TSUNODA","Williams Honda"]},{"r":16,"gp":"Japão","pod":[["A. SOMMER","Lamborghini"],["M. AUTODIT","McLaren Mercedes"],["M. DAMATTA","Williams Honda"]],"pole":["N. JANET","Aston Martin"]}],"1994":[{"r":1,"gp":"Estados Unidos","pod":[["A. SOMMER","Lamborghini"],["M. ALBORETO","Lamborghini"],["J. ASTEN","Aston Martin"]],"pole":["N. JANET","Aston Martin"]},{"r":2,"gp":"Canadá","pod":[["A. SOMMER","Lamborghini"],["M. ALBORETO","Lamborghini"],["A. WURZ","Ferrari"]],"pole":["M. ALBORETO","Lamborghini"]},{"r":3,"gp":"México","pod":[["A. SOMMER","Lamborghini"],["M. ALBORETO","Lamborghini"],["M. WICKELHOCK","Ligier Renault"]],"pole":["M. SALBORSKO","McLaren Mercedes"]},{"r":4,"gp":"Brasil","pod":[["A. SOMMER","Lamborghini"],["D. CUNNINHAM","Ligier Renault"],["N. JANET","Aston Martin"]],"pole":["N. JANET","Aston Martin"]},{"r":5,"gp":"Espanha","pod":[["J. ASTEN","Aston Martin"],["A. SOMMER","Lamborghini"],["M. ALBORETO","Lamborghini"]],"pole":["N. JANET","Aston Martin"]},{"r":6,"gp":"Mônaco","pod":[["N. JANET","Aston Martin"],["M. WICKELHOCK","Ligier Renault"],["J. ASTEN","Aston Martin"]],"pole":["N. JANET","Aston Martin"]},{"r":7,"gp":"Europa","pod":[["A. SOMMER","Lamborghini"],["J. ASTEN","Aston Martin"],["N. JANET","Aston Martin"]],"pole":["A. SOMMER","Lamborghini"]},{"r":8,"gp":"França","pod":[["A. SOMMER","Lamborghini"],["N. JANET","Aston Martin"],["D. CUNNINHAM","Ligier Renault"]],"pole":["J. ASTEN","Aston Martin"]},{"r":9,"gp":"Alemanha","pod":[["M. WICKELHOCK","Ligier Renault"],["M. ALBORETO","Lamborghini"],["A. SOMMER","Lamborghini"]],"pole":["J. ASTEN","Aston Martin"]},{"r":10,"gp":"Bélgica","pod":[["J. ASTEN","Aston Martin"],["D. CUNNINHAM","Ligier Renault"],["A. SOMMER","Lamborghini"]],"pole":["A. SOMMER","Lamborghini"]},{"r":11,"gp":"Hungria","pod":[["M. ALBORETO","Lamborghini"],["D. CUNNINHAM","Ligier Renault"],["M. MARCHETTI","Ferrari"]],"pole":["N. JANET","Aston Martin"]},{"r":12,"gp":"Itália","pod":[["M. ALBORETO","Lamborghini"],["J. ASTEN","Aston Martin"],["M. SALBORSKO","McLaren Mercedes"]],"pole":["J. ASTEN","Aston Martin"]},{"r":13,"gp":"Grã-Bretanha","pod":[["A. SOMMER","Lamborghini"],["M. DAMATTA","Williams Honda"],["M. ALBORETO","Lamborghini"]],"pole":["N. JANET","Aston Martin"]},{"r":14,"gp":"Turquia","pod":[["A. WURZ","Ferrari"],["A. SOMMER","Lamborghini"],["M. MARCHETTI","Ferrari"]],"pole":["J. ASTEN","Aston Martin"]},{"r":15,"gp":"Austrália","pod":[["M. ALBORETO","Lamborghini"],["N. JANET","Aston Martin"],["M. AUTODIT","McLaren Mercedes"]],"pole":["M. AUTODIT","McLaren Mercedes"]},{"r":16,"gp":"Japão","pod":[["A. SOMMER","Lamborghini"],["M. ALBORETO","Lamborghini"],["Y. TSUNODA","Williams Honda"]],"pole":["M. SALBORSKO","McLaren Mercedes"]}],"1996":[{"r":1,"gp":"Estados Unidos","pod":[["D. CUNNINHAM","Ligier Renault"],["N. JANET","Aston Martin"],["A. SOMMER","Lamborghini"]],"pole":["M. WICKELHOCK","Ligier Renault"]},{"r":2,"gp":"Canadá","pod":[["M. ALBORETO","Lamborghini"],["D. CUNNINHAM","Ligier Renault"],["J. ASTEN","Aston Martin"]],"pole":["J. ASTEN","Aston Martin"]},{"r":3,"gp":"Brasil","pod":[["N. JANET","Aston Martin"],["J. ASTEN","Aston Martin"],["A. SOMMER","Lamborghini"]],"pole":["L. HASBAUSER","Williams Honda"]},{"r":4,"gp":"África do Sul","pod":[["N. JANET","Aston Martin"],["M. WICKELHOCK","Ligier Renault"],["L. HASBAUSER","Williams Honda"]],"pole":["N. JANET","Aston Martin"]},{"r":5,"gp":"Espanha","pod":[["D. CUNNINHAM","Ligier Renault"],["M. WICKELHOCK","Ligier Renault"],["J. ASTEN","Aston Martin"]],"pole":["J. ASTEN","Aston Martin"]},{"r":6,"gp":"Mônaco","pod":[["M. WICKELHOCK","Ligier Renault"],["A. SOMMER","Lamborghini"],["N. JANET","Aston Martin"]],"pole":["N. JANET","Aston Martin"]},{"r":7,"gp":"Países Baixos","pod":[["M. WICKELHOCK","Ligier Renault"],["D. CUNNINHAM","Ligier Renault"],["M. ALBORETO","Lamborghini"]],"pole":["M. ALBORETO","Lamborghini"]},{"r":8,"gp":"França","pod":[["D. CUNNINHAM","Ligier Renault"],["M. ALBORETO","Lamborghini"],["J. ASTEN","Aston Martin"]],"pole":["M. WICKELHOCK","Ligier Renault"]},{"r":9,"gp":"Alemanha","pod":[["M. ALBORETO","Lamborghini"],["M. WICKELHOCK","Ligier Renault"],["A. SOMMER","Lamborghini"]],"pole":["M. ALBORETO","Lamborghini"]},{"r":10,"gp":"Bélgica","pod":[["N. JANET","Aston Martin"],["J. ASTEN","Aston Martin"],["C. LUSTERO","McLaren Aston Martin"]],"pole":["N. JANET","Aston Martin"]},{"r":11,"gp":"Hungria","pod":[["N. JANET","Aston Martin"],["A. SOMMER","Lamborghini"],["J. ASTEN","Aston Martin"]],"pole":["M. WICKELHOCK","Ligier Renault"]},{"r":12,"gp":"Itália","pod":[["M. ALBORETO","Lamborghini"],["M. WICKELHOCK","Ligier Renault"],["B. THOMPSON","Benetton Mercedes"]],"pole":["M. WICKELHOCK","Ligier Renault"]},{"r":13,"gp":"Grã-Bretanha","pod":[["D. CUNNINHAM","Ligier Renault"],["M. ALBORETO","Lamborghini"],["A. SOMMER","Lamborghini"]],"pole":["N. JANET","Aston Martin"]},{"r":14,"gp":"Turquia","pod":[["I. STANON","Ferrari"],["J. ASTEN","Aston Martin"],["M. WICKELHOCK","Ligier Renault"]],"pole":["A. SOMMER","Lamborghini"]},{"r":15,"gp":"Austrália","pod":[["M. WICKELHOCK","Ligier Renault"],["J. ASTEN","Aston Martin"],["N. JANET","Aston Martin"]],"pole":["N. JANET","Aston Martin"]}],"1998":[{"r":1,"gp":"Estados Unidos","pod":[["A. SOMMER","Lamborghini"],["L. HASBAUSER","Williams Honda"],["N. JANET","Aston Martin"]],"pole":["N. JANET","Aston Martin"]},{"r":2,"gp":"Canadá","pod":[["M. ALBORETO","Ligier Renault"],["A. SOMMER","Lamborghini"],["D. CUNNINHAM","Ligier Renault"]],"pole":["A. SOMMER","Lamborghini"]},{"r":3,"gp":"Brasil","pod":[["N. JANET","Aston Martin"],["A. SOMMER","Lamborghini"],["M. WICKELHOCK","Lamborghini"]],"pole":["N. JANET","Aston Martin"]},{"r":4,"gp":"África do Sul","pod":[["D. CUNNINHAM","Ligier Renault"],["N. JANET","Aston Martin"],["J. ASTEN","Aston Martin"]],"pole":["L. HASBAUSER","Williams Honda"]},{"r":5,"gp":"Espanha","pod":[["M. WICKELHOCK","Lamborghini"],["J. ASTEN","Aston Martin"],["B. THOMPSON","Benetton Mercedes"]],"pole":["L. HASBAUSER","Williams Honda"]},{"r":6,"gp":"Mônaco","pod":[["J. ASTEN","Aston Martin"],["N. JANET","Aston Martin"],["M. WICKELHOCK","Lamborghini"]],"pole":["M. JARVVNEN","Williams Honda"]},{"r":7,"gp":"Países Baixos","pod":[["M. WICKELHOCK","Lamborghini"],["B. THOMPSON","Benetton Mercedes"],["M. JARVVNEN","Williams Honda"]],"pole":["J. ASTEN","Aston Martin"]},{"r":8,"gp":"Alemanha","pod":[["N. JANET","Aston Martin"],["M. ALBORETO","Ligier Renault"],["M. WICKELHOCK","Lamborghini"]],"pole":["N. JANET","Aston Martin"]},{"r":9,"gp":"Bélgica","pod":[["M. JARVVNEN","Williams Honda"],["M. MARCHETTI","Ferrari"],["J. ASTEN","Aston Martin"]],"pole":["J. ASTEN","Aston Martin"]},{"r":10,"gp":"Luxemburgo","pod":[["M. WICKELHOCK","Lamborghini"],["A. SOMMER","Lamborghini"],["L. HASBAUSER","Williams Honda"]],"pole":["A. SOMMER","Lamborghini"]},{"r":11,"gp":"Hungria","pod":[["M. ALBORETO","Ligier Renault"],["M. WICKELHOCK","Lamborghini"],["Y. MIZONIZIS","Benetton Mercedes"]],"pole":["N. JANET","Aston Martin"]},{"r":12,"gp":"Itália","pod":[["D. CUNNINHAM","Ligier Renault"],["A. SOMMER","Lamborghini"],["B. THOMPSON","Benetton Mercedes"]],"pole":["N. JANET","Aston Martin"]},{"r":13,"gp":"Grã-Bretanha","pod":[["J. ASTEN","Aston Martin"],["B. THOMPSON","Benetton Mercedes"],["M. WICKELHOCK","Lamborghini"]],"pole":["A. SOMMER","Lamborghini"]},{"r":14,"gp":"Turquia","pod":[["A. SOMMER","Lamborghini"],["M. WICKELHOCK","Lamborghini"],["J. ASTEN","Aston Martin"]],"pole":["A. SOMMER","Lamborghini"]},{"r":15,"gp":"Japão","pod":[["N. JANET","Aston Martin"],["M. MARCHETTI","Ferrari"],["L. HASBAUSER","Williams Honda"]],"pole":["J. ASTEN","Aston Martin"]},{"r":16,"gp":"Austrália","pod":[["N. JANET","Aston Martin"],["J. ASTEN","Aston Martin"],["B. THOMPSON","Benetton Mercedes"]],"pole":["J. ASTEN","Aston Martin"]}],"1999":[{"r":3,"gp":"Brasil","pod":[["N. JANET","Aston Martin"],["B. THOMPSON","Benetton Mercedes"],["A. SOMMER","Lamborghini"]],"pole":["N. JANET","Aston Martin"]},{"r":4,"gp":"África do Sul","pod":[["L. HASBAUSER","Williams Honda"],["J. ASTEN","Aston Martin"],["M. JARVVNEN","Williams Honda"]],"pole":["M. JARVVNEN","Williams Honda"]},{"r":5,"gp":"Espanha","pod":[["A. SOMMER","Lamborghini"],["B. THOMPSON","Benetton Mercedes"],["M. JARVVNEN","Williams Honda"]],"pole":["N. JANET","Aston Martin"]},{"r":6,"gp":"Mônaco","pod":[["M. JARVVNEN","Williams Honda"],["B. THOMPSON","Benetton Mercedes"],["I. STANON","Ferrari"]],"pole":["M. JARVVNEN","Williams Honda"]},{"r":7,"gp":"Países Baixos","pod":[["B. THOMPSON","Benetton Mercedes"],["D. CUNNINHAM","Ligier Renault"],["L. HASBAUSER","Williams Honda"]],"pole":["L. HASBAUSER","Williams Honda"]},{"r":8,"gp":"Alemanha","pod":[["A. SOMMER","Lamborghini"],["N. JANET","Aston Martin"],["M. JARVVNEN","Williams Honda"]],"pole":["N. JANET","Aston Martin"]},{"r":9,"gp":"Bélgica","pod":[["N. JANET","Aston Martin"],["M. WICKELHOCK","Lamborghini"],["M. MARCHETTI","Ferrari"]],"pole":["N. JANET","Aston Martin"]},{"r":10,"gp":"Luxemburgo","pod":[["N. JANET","Aston Martin"],["B. THOMPSON","Benetton Mercedes"],["A. SOMMER","Lamborghini"]],"pole":["L. HASBAUSER","Williams Honda"]},{"r":11,"gp":"Hungria","pod":[["M. ALBORETO","Ligier Renault"],["Y. MIZONIZIS","Benetton Mercedes"],["A. SOMMER","Lamborghini"]],"pole":["J. ASTEN","Aston Martin"]},{"r":12,"gp":"Itália","pod":[["B. THOMPSON","Benetton Mercedes"],["J. ASTEN","Aston Martin"],["I. STANON","Ferrari"]],"pole":["J. ASTEN","Aston Martin"]},{"r":13,"gp":"Grã-Bretanha","pod":[["Y. MIZONIZIS","Benetton Mercedes"],["M. WICKELHOCK","Lamborghini"],["D. CUNNINHAM","Ligier Renault"]],"pole":["L. HASBAUSER","Williams Honda"]},{"r":14,"gp":"Turquia","pod":[["M. JARVVNEN","Williams Honda"],["L. HASBAUSER","Williams Honda"],["M. ALBORETO","Ligier Renault"]],"pole":["M. JARVVNEN","Williams Honda"]},{"r":15,"gp":"Japão","pod":[["J. ASTEN","Aston Martin"],["L. HASBAUSER","Williams Honda"],["Y. MIZONIZIS","Benetton Mercedes"]],"pole":["L. HASBAUSER","Williams Honda"]},{"r":16,"gp":"Austrália","pod":[["N. JANET","Aston Martin"],["M. JARVVNEN","Williams Honda"],["M. WICKELHOCK","Lamborghini"]],"pole":["M. JARVVNEN","Williams Honda"]}],"2001":[{"r":1,"gp":"Brasil","pod":[["M. WICKELHOCK","Modena Arancia"],["A. SOMMER","Modena Arancia"],["B. THOMPSON","Benetton Mercedes"]],"pole":["A. SOMMER","Modena Arancia"]},{"r":2,"gp":"África do Sul","pod":[["M. WICKELHOCK","Modena Arancia"],["M. ALBORETO","Ligier Renault"],["A. SOMMER","Modena Arancia"]],"pole":["M. WICKELHOCK","Modena Arancia"]},{"r":3,"gp":"Espanha","pod":[["A. SOMMER","Modena Arancia"],["M. WICKELHOCK","Modena Arancia"],["I. STANON","Ferrari"]],"pole":["M. WICKELHOCK","Modena Arancia"]},{"r":4,"gp":"Mônaco","pod":[["M. WICKELHOCK","Modena Arancia"],["A. SOMMER","Modena Arancia"],["L. HASBAUSER","Williams Honda"]],"pole":["A. SOMMER","Modena Arancia"]},{"r":5,"gp":"Áustria","pod":[["M. WICKELHOCK","Modena Arancia"],["M. JARVVNEN","Williams Honda"],["A. SOMMER","Modena Arancia"]],"pole":["L. HASBAUSER","Williams Honda"]},{"r":6,"gp":"Países Baixos","pod":[["M. WICKELHOCK","Modena Arancia"],["C. HURNI","Ferrari"],["A. SOMMER","Modena Arancia"]],"pole":["M. WICKELHOCK","Modena Arancia"]},{"r":7,"gp":"Alemanha","pod":[["M. WICKELHOCK","Modena Arancia"],["B. THOMPSON","Benetton Mercedes"],["C. HURNI","Ferrari"]],"pole":["M. JARVVNEN","Williams Honda"]},{"r":8,"gp":"Bélgica","pod":[["B. THOMPSON","Benetton Mercedes"],["C. HURNI","Ferrari"],["A. SOMMER","Modena Arancia"]],"pole":["A. SOMMER","Modena Arancia"]},{"r":9,"gp":"Luxemburgo","pod":[["M. WICKELHOCK","Modena Arancia"],["A. SOMMER","Modena Arancia"],["C. HURNI","Ferrari"]],"pole":["M. WICKELHOCK","Modena Arancia"]},{"r":10,"gp":"Grã-Bretanha","pod":[["M. WICKELHOCK","Modena Arancia"],["I. STANON","Ferrari"],["A. SOMMER","Modena Arancia"]],"pole":["A. SOMMER","Modena Arancia"]},{"r":11,"gp":"Hungria","pod":[["M. WICKELHOCK","Modena Arancia"],["L. SARGEANT","Ligier Renault"],["I. STANON","Ferrari"]],"pole":["M. WICKELHOCK","Modena Arancia"]},{"r":12,"gp":"Itália","pod":[["A. SOMMER","Modena Arancia"],["M. WICKELHOCK","Modena Arancia"],["L. HASBAUSER","Williams Honda"]],"pole":["M. WICKELHOCK","Modena Arancia"]},{"r":13,"gp":"Japão","pod":[["A. SOMMER","Modena Arancia"],["M. ALBORETO","Ligier Renault"],["L. SARGEANT","Ligier Renault"]],"pole":["M. JARVVNEN","Williams Honda"]},{"r":14,"gp":"Turquia","pod":[["A. SOMMER","Modena Arancia"],["C. HURNI","Ferrari"],["O. AMBRUGES","Benetton Mercedes"]],"pole":["M. WICKELHOCK","Modena Arancia"]},{"r":15,"gp":"Malásia","pod":[["A. SOMMER","Modena Arancia"],["M. WICKELHOCK","Modena Arancia"],["L. HASBAUSER","Williams Honda"]],"pole":["M. WICKELHOCK","Modena Arancia"]},{"r":16,"gp":"Austrália","pod":[["A. SOMMER","Modena Arancia"],["M. WICKELHOCK","Modena Arancia"],["M. JARVVNEN","Williams Honda"]],"pole":["M. WICKELHOCK","Modena Arancia"]}],"2002":[{"r":1,"gp":"Brasil","pod":[["M. JARVVNEN","Williams Honda"],["E. IRVINE","McLaren Honda"],["A. SOMMER","Modena Arancia"]],"pole":["L. HASBAUSER","Williams Honda"]},{"r":2,"gp":"África do Sul","pod":[["M. WICKELHOCK","Modena Arancia"],["A. SOMMER","Modena Arancia"],["I. STANON","Ferrari"]],"pole":["L. SARGEANT","Ligier Renault"]},{"r":3,"gp":"Espanha","pod":[["L. HASBAUSER","Williams Honda"],["M. JARVVNEN","Williams Honda"],["E. IRVINE","McLaren Honda"]],"pole":["E. IRVINE","McLaren Honda"]},{"r":4,"gp":"Mônaco","pod":[["I. STANON","Ferrari"],["A. SOMMER","Modena Arancia"],["L. HASBAUSER","Williams Honda"]],"pole":["E. IRVINE","McLaren Honda"]},{"r":5,"gp":"Áustria","pod":[["M. WICKELHOCK","Modena Arancia"],["A. SOMMER","Modena Arancia"],["M. JARVVNEN","Williams Honda"]],"pole":["A. SOMMER","Modena Arancia"]},{"r":6,"gp":"Países Baixos","pod":[["A. SOMMER","Modena Arancia"],["B. THOMPSON","Benetton Mercedes"],["M. WICKELHOCK","Modena Arancia"]],"pole":["L. HASBAUSER","Williams Honda"]},{"r":7,"gp":"Alemanha","pod":[["M. WICKELHOCK","Modena Arancia"],["I. STANON","Ferrari"],["A. SOMMER","Modena Arancia"]],"pole":["M. LAINE","McLaren Honda"]},{"r":8,"gp":"Bélgica","pod":[["M. WICKELHOCK","Modena Arancia"],["L. HASBAUSER","Williams Honda"],["M. JARVVNEN","Williams Honda"]],"pole":["M. WICKELHOCK","Modena Arancia"]},{"r":9,"gp":"Portugal","pod":[["I. STANON","Ferrari"],["M. LAINE","McLaren Honda"],["A. SOMMER","Modena Arancia"]],"pole":["M. JARVVNEN","Williams Honda"]},{"r":10,"gp":"Grã-Bretanha","pod":[["A. SOMMER","Modena Arancia"],["M. WICKELHOCK","Modena Arancia"],["L. HASBAUSER","Williams Honda"]],"pole":["A. SOMMER","Modena Arancia"]},{"r":11,"gp":"Hungria","pod":[["I. STANON","Ferrari"],["M. ALBORETO","Ligier Renault"],["C. HURNI","Ferrari"]],"pole":["E. IRVINE","McLaren Honda"]},{"r":12,"gp":"Itália","pod":[["A. SOMMER","Modena Arancia"],["M. LAINE","McLaren Honda"],["M. ALBORETO","Ligier Renault"]],"pole":["M. JARVVNEN","Williams Honda"]},{"r":13,"gp":"Japão","pod":[["M. WICKELHOCK","Modena Arancia"],["E. IRVINE","McLaren Honda"],["L. HASBAUSER","Williams Honda"]],"pole":["L. HASBAUSER","Williams Honda"]},{"r":14,"gp":"Turquia","pod":[["I. STANON","Ferrari"],["M. WICKELHOCK","Modena Arancia"],["C. HURNI","Ferrari"]],"pole":["M. LAINE","McLaren Honda"]},{"r":15,"gp":"Malásia","pod":[["M. WICKELHOCK","Modena Arancia"],["C. HURNI","Ferrari"],["A. SOMMER","Modena Arancia"]],"pole":["L. HASBAUSER","Williams Honda"]},{"r":16,"gp":"Austrália","pod":[["M. JARVVNEN","Williams Honda"],["L. HASBAUSER","Williams Honda"],["A. SOMMER","Modena Arancia"]],"pole":["M. LAINE","McLaren Honda"]}],"2006":[{"r":1,"gp":"Bahrein","pod":[["M. SERRABLIAN","Caterham Petronas"],["A. DE CHAINGY","Modena Arancia"],["A. YOONG","Caterham Petronas"]],"pole":["M. SERRABLIAN","Caterham Petronas"]},{"r":2,"gp":"China","pod":[["M. JARVVNEN","Mercedes"],["E. ZENTURINI","Mercedes"],["A. SOMMER","Peugeot"]],"pole":["V. GHIRELLI","Modena Arancia"]},{"r":3,"gp":"Austrália","pod":[["M. SERRABLIAN","Caterham Petronas"],["A. DE CHAINGY","Modena Arancia"],["A. YOONG","Caterham Petronas"]],"pole":["A. SOMMER","Peugeot"]},{"r":4,"gp":"Espanha","pod":[["V. GHIRELLI","Modena Arancia"],["O. AMBRUGES","Peugeot"],["S. URRUTIA","Red Bull Renault"]],"pole":["A. DE CHAINGY","Modena Arancia"]},{"r":5,"gp":"Mônaco","pod":[["A. YOONG","Caterham Petronas"],["M. SERRABLIAN","Caterham Petronas"],["A. SOMMER","Peugeot"]],"pole":["M. SERRABLIAN","Caterham Petronas"]},{"r":6,"gp":"Áustria","pod":[["A. DE CHAINGY","Modena Arancia"],["V. GHIRELLI","Modena Arancia"],["O. AMBRUGES","Peugeot"]],"pole":["A. DE CHAINGY","Modena Arancia"]},{"r":7,"gp":"Alemanha","pod":[["M. JARVVNEN","Mercedes"],["A. SOMMER","Peugeot"],["M. SERRABLIAN","Caterham Petronas"]],"pole":["M. SERRABLIAN","Caterham Petronas"]},{"r":8,"gp":"Bélgica","pod":[["M. JARVVNEN","Mercedes"],["O. AMBRUGES","Peugeot"],["M. SERRABLIAN","Caterham Petronas"]],"pole":["V. GHIRELLI","Modena Arancia"]},{"r":9,"gp":"Portugal","pod":[["O. AMBRUGES","Peugeot"],["A. DE CHAINGY","Modena Arancia"],["R. DE BEER","Sauber Ferrari"]],"pole":["A. SOMMER","Peugeot"]},{"r":10,"gp":"Grã-Bretanha","pod":[["M. EMMIER","Red Bull Renault"],["A. SOMMER","Peugeot"],["G. SPAZZIE","Sauber Ferrari"]],"pole":["O. AMBRUGES","Peugeot"]},{"r":11,"gp":"Hungria","pod":[["G. SPAZZIE","Sauber Ferrari"],["A. DE CHAINGY","Modena Arancia"],["V. GHIRELLI","Modena Arancia"]],"pole":["R. DE BEER","Sauber Ferrari"]},{"r":12,"gp":"Itália","pod":[["C. MENEZES","Toyota"],["M. SERRABLIAN","Caterham Petronas"],["R. DE BEER","Sauber Ferrari"]],"pole":["A. YOONG","Caterham Petronas"]},{"r":13,"gp":"Canadá","pod":[["G. SPAZZIE","Sauber Ferrari"],["S. URRUTIA","Red Bull Renault"],["O. AMBRUGES","Peugeot"]],"pole":["A. YOONG","Caterham Petronas"]},{"r":14,"gp":"México","pod":[["M. SERRABLIAN","Caterham Petronas"],["E. ZENTURINI","Mercedes"],["V. GHIRELLI","Modena Arancia"]],"pole":["M. SERRABLIAN","Caterham Petronas"]},{"r":15,"gp":"Japão","pod":[["M. SERRABLIAN","Caterham Petronas"],["A. YOONG","Caterham Petronas"],["V. GHIRELLI","Modena Arancia"]],"pole":["A. SOMMER","Peugeot"]},{"r":16,"gp":"Malásia","pod":[["A. YOONG","Caterham Petronas"],["M. SERRABLIAN","Caterham Petronas"],["S. URRUTIA","Red Bull Renault"]],"pole":["M. SERRABLIAN","Caterham Petronas"]}],"2010":[{"r":1,"gp":"Austrália","pod":[["S. LAAKSONEN","BMW Sauber"],["M. EMMIER","Red Bull Renault"],["C. HURNI","McLaren Honda"]],"pole":["S. LAAKSONEN","BMW Sauber"]},{"r":2,"gp":"Bahrein","pod":[["S. URRUTIA","Red Bull Renault"],["S. LAAKSONEN","BMW Sauber"],["A. FONTANA","Toyota"]],"pole":["M. EMMIER","Red Bull Renault"]},{"r":3,"gp":"China","pod":[["M. EMMIER","Red Bull Renault"],["S. URRUTIA","Red Bull Renault"],["C. PIRONI","BMW Sauber"]],"pole":["S. URRUTIA","Red Bull Renault"]},{"r":4,"gp":"Malásia","pod":[["S. URRUTIA","Red Bull Renault"],["S. LAAKSONEN","BMW Sauber"],["M. EMMIER","Red Bull Renault"]],"pole":["M. EMMIER","Red Bull Renault"]},{"r":5,"gp":"Espanha","pod":[["S. URRUTIA","Red Bull Renault"],["S. LAAKSONEN","BMW Sauber"],["A. FONTANA","Toyota"]],"pole":["M. EMMIER","Red Bull Renault"]},{"r":6,"gp":"Mônaco","pod":[["S. URRUTIA","Red Bull Renault"],["M. EMMIER","Red Bull Renault"],["S. LAAKSONEN","BMW Sauber"]],"pole":["M. EMMIER","Red Bull Renault"]},{"r":7,"gp":"Alemanha","pod":[["S. URRUTIA","Red Bull Renault"],["M. EMMIER","Red Bull Renault"],["A. FONTANA","Toyota"]],"pole":["C. PIRONI","BMW Sauber"]},{"r":8,"gp":"Áustria","pod":[["S. URRUTIA","Red Bull Renault"],["I. FUJIMOTO","Toyota"],["C. HURNI","McLaren Honda"]],"pole":["M. EMMIER","Red Bull Renault"]},{"r":9,"gp":"Grã-Bretanha","pod":[["M. EMMIER","Red Bull Renault"],["S. URRUTIA","Red Bull Renault"],["S. LAAKSONEN","BMW Sauber"]],"pole":["M. EMMIER","Red Bull Renault"]},{"r":10,"gp":"Bélgica","pod":[["M. EMMIER","Red Bull Renault"],["A. DE CHAINGY","Ferrari"],["C. PIRONI","BMW Sauber"]],"pole":["M. EMMIER","Red Bull Renault"]},{"r":11,"gp":"Itália","pod":[["M. EMMIER","Red Bull Renault"],["C. PIRONI","BMW Sauber"],["S. URRUTIA","Red Bull Renault"]],"pole":["S. URRUTIA","Red Bull Renault"]},{"r":12,"gp":"França","pod":[["S. URRUTIA","Red Bull Renault"],["M. EMMIER","Red Bull Renault"],["S. LAAKSONEN","BMW Sauber"]],"pole":["M. EMMIER","Red Bull Renault"]},{"r":13,"gp":"Europa","pod":[["S. URRUTIA","Red Bull Renault"],["M. EMMIER","Red Bull Renault"],["C. PIRONI","BMW Sauber"]],"pole":["M. EMMIER","Red Bull Renault"]},{"r":14,"gp":"Canadá","pod":[["S. URRUTIA","Red Bull Renault"],["M. EMMIER","Red Bull Renault"],["A. FONTANA","Toyota"]],"pole":["S. URRUTIA","Red Bull Renault"]},{"r":15,"gp":"Estados Unidos","pod":[["S. URRUTIA","Red Bull Renault"],["C. PIRONI","BMW Sauber"],["A. FONTANA","Toyota"]],"pole":["M. EMMIER","Red Bull Renault"]},{"r":16,"gp":"Argentina","pod":[["S. URRUTIA","Red Bull Renault"],["I. FUJIMOTO","Toyota"],["A. DE CHAINGY","Ferrari"]],"pole":["M. EMMIER","Red Bull Renault"]},{"r":17,"gp":"Japão","pod":[["M. EMMIER","Red Bull Renault"],["S. URRUTIA","Red Bull Renault"],["S. LAAKSONEN","BMW Sauber"]],"pole":["S. URRUTIA","Red Bull Renault"]},{"r":18,"gp":"Abu Dhabi","pod":[["S. URRUTIA","Red Bull Renault"],["S. LAAKSONEN","BMW Sauber"],["M. EMMIER","Red Bull Renault"]],"pole":["S. URRUTIA","Red Bull Renault"]}],"2011":[{"r":1,"gp":"Austrália","pod":[["Markus EMMIER","Red Bull Renault"],["Santiago URRUTIA","Red Bull Renault"],["O. AMBRUGES","Peugeot"]],"pole":["Santiago URRUTIA","Red Bull Renault"]},{"r":2,"gp":"Bahrein","pod":[["Santiago URRUTIA","Red Bull Renault"],["C. PIRONI","BMW Sauber"],["S. LAAKSONEN","BMW Sauber"]],"pole":["Santiago URRUTIA","Red Bull Renault"]},{"r":3,"gp":"China","pod":[["Markus EMMIER","Red Bull Renault"],["Santiago URRUTIA","Red Bull Renault"],["C. PIRONI","BMW Sauber"]],"pole":["Santiago URRUTIA","Red Bull Renault"]},{"r":4,"gp":"Malásia","pod":[["Santiago URRUTIA","Red Bull Renault"],["Markus EMMIER","Red Bull Renault"],["I. FUJIMOTO","Toyota"]],"pole":["Markus EMMIER","Red Bull Renault"]},{"r":5,"gp":"Espanha","pod":[["Santiago URRUTIA","Red Bull Renault"],["Markus EMMIER","Red Bull Renault"],["S. LAAKSONEN","BMW Sauber"]],"pole":["Santiago URRUTIA","Red Bull Renault"]},{"r":6,"gp":"Mônaco","pod":[["C. PIRONI","BMW Sauber"],["Santiago URRUTIA","Red Bull Renault"],["Markus EMMIER","Red Bull Renault"]],"pole":["Santiago URRUTIA","Red Bull Renault"]},{"r":7,"gp":"Alemanha","pod":[["A. FONTANA","Toyota"],["Markus EMMIER","Red Bull Renault"],["S. LAAKSONEN","BMW Sauber"]],"pole":["Santiago URRUTIA","Red Bull Renault"]},{"r":8,"gp":"Áustria","pod":[["Santiago URRUTIA","Red Bull Renault"],["Markus EMMIER","Red Bull Renault"],["C. PIRONI","BMW Sauber"]],"pole":["Markus EMMIER","Red Bull Renault"]},{"r":9,"gp":"Grã-Bretanha","pod":[["Santiago URRUTIA","Red Bull Renault"],["S. LAAKSONEN","BMW Sauber"],["Markus EMMIER","Red Bull Renault"]],"pole":["Santiago URRUTIA","Red Bull Renault"]},{"r":10,"gp":"Bélgica","pod":[["Markus EMMIER","Red Bull Renault"],["O. AMBRUGES","Peugeot"],["Santiago URRUTIA","Red Bull Renault"]],"pole":["Markus EMMIER","Red Bull Renault"]},{"r":11,"gp":"Itália","pod":[["Markus EMMIER","Red Bull Renault"],["C. PIRONI","BMW Sauber"],["Martín ARTURO","Peugeot"]],"pole":["Markus EMMIER","Red Bull Renault"]},{"r":12,"gp":"França","pod":[["Markus EMMIER","Red Bull Renault"],["C. PIRONI","BMW Sauber"],["I. FUJIMOTO","Toyota"]],"pole":["S. LAAKSONEN","BMW Sauber"]},{"r":13,"gp":"Europa","pod":[["Markus EMMIER","Red Bull Renault"],["Santiago URRUTIA","Red Bull Renault"],["C. PIRONI","BMW Sauber"]],"pole":["C. PIRONI","BMW Sauber"]},{"r":14,"gp":"Canadá","pod":[["Markus EMMIER","Red Bull Renault"],["A. FONTANA","Toyota"],["I. FUJIMOTO","Toyota"]],"pole":["Markus EMMIER","Red Bull Renault"]},{"r":15,"gp":"Estados Unidos","pod":[["O. AMBRUGES","Peugeot"],["S. LAAKSONEN","BMW Sauber"],["C. PIRONI","BMW Sauber"]],"pole":["O. AMBRUGES","Peugeot"]},{"r":16,"gp":"Argentina","pod":[["I. FUJIMOTO","Toyota"],["Markus EMMIER","Red Bull Renault"],["Santiago URRUTIA","Red Bull Renault"]],"pole":["Santiago URRUTIA","Red Bull Renault"]},{"r":17,"gp":"Japão","pod":[["Santiago URRUTIA","Red Bull Renault"],["Markus EMMIER","Red Bull Renault"],["O. AMBRUGES","Peugeot"]],"pole":["C. PIRONI","BMW Sauber"]},{"r":18,"gp":"Abu Dhabi","pod":[["Markus EMMIER","Red Bull Renault"],["Santiago URRUTIA","Red Bull Renault"],["I. FUJIMOTO","Toyota"]],"pole":["Markus EMMIER","Red Bull Renault"]}],"2015":[{"r":1,"gp":"Austrália","pod":[["Markus EMMIER","BMW Sauber"],["S. LAAKSONEN","Ferrari"],["I. FUJIMOTO","Toyota"]],"pole":["S. LAAKSONEN","Ferrari"]},{"r":2,"gp":"Bahrein","pod":[["A. FONTANA","Ferrari"],["C. WILLIAMS","BMW Sauber"],["I. FUJIMOTO","Toyota"]],"pole":["A. FONTANA","Ferrari"]},{"r":3,"gp":"China","pod":[["I. FUJIMOTO","Toyota"],["Markus EMMIER","BMW Sauber"],["Davide VALSECCHI","Toyota"]],"pole":["C. WILLIAMS","BMW Sauber"]},{"r":4,"gp":"Espanha","pod":[["Davide VALSECCHI","Toyota"],["I. FUJIMOTO","Toyota"],["S. LAAKSONEN","Ferrari"]],"pole":["S. LAAKSONEN","Ferrari"]},{"r":5,"gp":"Mônaco","pod":[["A. FONTANA","Ferrari"],["T. NAKAJIMA","Williams Cosworth"],["Davide VALSECCHI","Toyota"]],"pole":["A. FONTANA","Ferrari"]},{"r":6,"gp":"Canadá","pod":[["Adam MINNORD","McLaren Mercedes"],["Davide VALSECCHI","Toyota"],["A. FONTANA","Ferrari"]],"pole":["A. FONTANA","Ferrari"]},{"r":7,"gp":"Alemanha","pod":[["I. FUJIMOTO","Toyota"],["Davide VALSECCHI","Toyota"],["Markus EMMIER","BMW Sauber"]],"pole":["I. FUJIMOTO","Toyota"]},{"r":8,"gp":"Áustria","pod":[["I. FUJIMOTO","Toyota"],["Davide VALSECCHI","Toyota"],["S. LAAKSONEN","Ferrari"]],"pole":["S. LAAKSONEN","Ferrari"]},{"r":9,"gp":"Grã-Bretanha","pod":[["Markus EMMIER","BMW Sauber"],["Davide VALSECCHI","Toyota"],["A. FONTANA","Ferrari"]],"pole":["Davide VALSECCHI","Toyota"]},{"r":10,"gp":"Hungria","pod":[["S. LAAKSONEN","Ferrari"],["Davide VALSECCHI","Toyota"],["C. WILLIAMS","BMW Sauber"]],"pole":["S. LAAKSONEN","Ferrari"]},{"r":11,"gp":"Bélgica","pod":[["S. LAAKSONEN","Ferrari"],["Davide VALSECCHI","Toyota"],["A. PETRUNIO","Williams Cosworth"]],"pole":["I. FUJIMOTO","Toyota"]},{"r":12,"gp":"Itália","pod":[["Davide VALSECCHI","Toyota"],["I. FUJIMOTO","Toyota"],["A. FONTANA","Ferrari"]],"pole":["C. WILLIAMS","BMW Sauber"]},{"r":13,"gp":"Rússia","pod":[["Davide VALSECCHI","Toyota"],["T. NAKAJIMA","Williams Cosworth"],["I. FUJIMOTO","Toyota"]],"pole":["Davide VALSECCHI","Toyota"]},{"r":14,"gp":"Japão","pod":[["I. FUJIMOTO","Toyota"],["Davide VALSECCHI","Toyota"],["A. FONTANA","Ferrari"]],"pole":["Davide VALSECCHI","Toyota"]},{"r":15,"gp":"Turquia","pod":[["I. FUJIMOTO","Toyota"],["Davide VALSECCHI","Toyota"],["A. FONTANA","Ferrari"]],"pole":["Davide VALSECCHI","Toyota"]},{"r":16,"gp":"Estados Unidos","pod":[["A. FONTANA","Ferrari"],["P. OSENGHANI","Force India Ferrari"],["Davide VALSECCHI","Toyota"]],"pole":["C. WILLIAMS","BMW Sauber"]},{"r":17,"gp":"México","pod":[["Davide VALSECCHI","Toyota"],["A. FONTANA","Ferrari"],["S. LAAKSONEN","Ferrari"]],"pole":["I. FUJIMOTO","Toyota"]},{"r":18,"gp":"Abu Dhabi","pod":[["Davide VALSECCHI","Toyota"],["S. LAAKSONEN","Ferrari"],["A. FONTANA","Ferrari"]],"pole":["Davide VALSECCHI","Toyota"]},{"r":19,"gp":"Brasil","pod":[["I. FUJIMOTO","Toyota"],["S. LAAKSONEN","Ferrari"],["A. FONTANA","Ferrari"]],"pole":["I. FUJIMOTO","Toyota"]}],"2019":[{"r":1,"gp":"Austrália","pod":[["Rjns VAN LOTTER","Toyota"],["Fernando ALONSO","McLaren Acer"],["Paul LUTHER","Racing Point Mercedes"]],"pole":["Rjns VAN LOTTER","Toyota"]},{"r":2,"gp":"Bahrein","pod":[["Rjns VAN LOTTER","Toyota"],["Kimi RAIKKONEN","Renault"],["Fernando ALONSO","McLaren Acer"]],"pole":["Rjns VAN LOTTER","Toyota"]},{"r":3,"gp":"China","pod":[["Fernando ALONSO","McLaren Acer"],["Rjns VAN LOTTER","Toyota"],["Valtteri BOTTAS","Toyota"]],"pole":["Rjns VAN LOTTER","Toyota"]},{"r":4,"gp":"Malásia","pod":[["Rjns VAN LOTTER","Toyota"],["Fernando ALONSO","McLaren Acer"],["Adam MINNORD","McLaren Acer"]],"pole":["Fernando ALONSO","McLaren Acer"]},{"r":5,"gp":"Espanha","pod":[["Markus EMMIER","Red Bull Honda"],["Valtteri BOTTAS","Toyota"],["Paul LUTHER","Racing Point Mercedes"]],"pole":["Valtteri BOTTAS","Toyota"]},{"r":6,"gp":"Mônaco","pod":[["Valtteri BOTTAS","Toyota"],["Fernando ALONSO","McLaren Acer"],["Markus EMMIER","Red Bull Honda"]],"pole":["Adam MINNORD","McLaren Acer"]},{"r":7,"gp":"Azerbaijão","pod":[["Fernando ALONSO","McLaren Acer"],["Valtteri BOTTAS","Toyota"],["Rjns VAN LOTTER","Toyota"]],"pole":["Valtteri BOTTAS","Toyota"]},{"r":8,"gp":"Canadá","pod":[["Fernando ALONSO","McLaren Acer"],["Markus EMMIER","Red Bull Honda"],["Valtteri BOTTAS","Toyota"]],"pole":["Adam MINNORD","McLaren Acer"]},{"r":9,"gp":"França","pod":[["Fernando ALONSO","McLaren Acer"],["Valtteri BOTTAS","Toyota"],["Adam MINNORD","McLaren Acer"]],"pole":["Fernando ALONSO","McLaren Acer"]},{"r":10,"gp":"Áustria","pod":[["Valtteri BOTTAS","Toyota"],["Fernando ALONSO","McLaren Acer"],["Adam MINNORD","McLaren Acer"]],"pole":["Fernando ALONSO","McLaren Acer"]},{"r":11,"gp":"Grã-Bretanha","pod":[["Rjns VAN LOTTER","Toyota"],["Adam MINNORD","McLaren Acer"],["Valtteri BOTTAS","Toyota"]],"pole":["Adam MINNORD","McLaren Acer"]},{"r":12,"gp":"Alemanha","pod":[["Fernando ALONSO","McLaren Acer"],["Valtteri BOTTAS","Toyota"],["Adam MINNORD","McLaren Acer"]],"pole":["Fernando ALONSO","McLaren Acer"]},{"r":13,"gp":"Hungria","pod":[["Valtteri BOTTAS","Toyota"],["Rjns VAN LOTTER","Toyota"],["Adam MINNORD","McLaren Acer"]],"pole":["Kimi RAIKKONEN","Renault"]},{"r":14,"gp":"Tchéquia","pod":[["Rjns VAN LOTTER","Toyota"],["Valtteri BOTTAS","Toyota"],["Fernando ALONSO","McLaren Acer"]],"pole":["Rjns VAN LOTTER","Toyota"]},{"r":15,"gp":"Bélgica","pod":[["Ian KORILEV","Red Bull Honda"],["Adam MINNORD","McLaren Acer"],["Fernando ALONSO","McLaren Acer"]],"pole":["Fernando ALONSO","McLaren Acer"]},{"r":16,"gp":"Itália","pod":[["Bennoit FIGULLER","Renault"],["Adam MINNORD","McLaren Acer"],["Valtteri BOTTAS","Toyota"]],"pole":["Adam MINNORD","McLaren Acer"]},{"r":17,"gp":"Rússia","pod":[["Fernando ALONSO","McLaren Acer"],["Valtteri BOTTAS","Toyota"],["Adam MINNORD","McLaren Acer"]],"pole":["Valtteri BOTTAS","Toyota"]},{"r":18,"gp":"Japão","pod":[["Rjns VAN LOTTER","Toyota"],["Valtteri BOTTAS","Toyota"],["Adam MINNORD","McLaren Acer"]],"pole":["Fernando ALONSO","McLaren Acer"]},{"r":19,"gp":"Abu Dhabi","pod":[["Rjns VAN LOTTER","Toyota"],["Valtteri BOTTAS","Toyota"],["Bennoit FIGULLER","Renault"]],"pole":["Rjns VAN LOTTER","Toyota"]},{"r":20,"gp":"Brasil","pod":[["Fernando ALONSO","McLaren Acer"],["Ian KORILEV","Red Bull Honda"],["Hernán VERREJAS","Racing Point Mercedes"]],"pole":["Ian KORILEV","Red Bull Honda"]}],"2020":[{"r":1,"gp":"Áustria","pod":[["Kimi RAIKKONEN","Renault"],["Fernando ALONSO","McLaren Acer"],["Rjns VAN LOTTER","Toyota"]],"pole":["Rjns VAN LOTTER","Toyota"]},{"r":2,"gp":"San Marino","pod":[["Fernando ALONSO","McLaren Acer"],["Rjns VAN LOTTER","Toyota"],["Bennoit FIGULLER","Renault"]],"pole":["Rjns VAN LOTTER","Toyota"]},{"r":3,"gp":"Grã-Bretanha","pod":[["Kimi RAIKKONEN","Renault"],["Valtteri BOTTAS","Toyota"],["Rjns VAN LOTTER","Toyota"]],"pole":["Valtteri BOTTAS","Toyota"]},{"r":4,"gp":"Hungria","pod":[["Valtteri BOTTAS","Toyota"],["Rjns VAN LOTTER","Toyota"],["Fernando ALONSO","McLaren Acer"]],"pole":["Fernando ALONSO","McLaren Acer"]},{"r":5,"gp":"Espanha","pod":[["Kimi RAIKKONEN","Renault"],["Rjns VAN LOTTER","Toyota"],["Valtteri BOTTAS","Toyota"]],"pole":["Rjns VAN LOTTER","Toyota"]},{"r":6,"gp":"Bélgica","pod":[["Valtteri BOTTAS","Toyota"],["Adam MINNORD","McLaren Acer"],["Kimi RAIKKONEN","Renault"]],"pole":["Adam MINNORD","McLaren Acer"]},{"r":7,"gp":"Itália","pod":[["Valtteri BOTTAS","Toyota"],["Kimi RAIKKONEN","Renault"],["Fernando ALONSO","McLaren Acer"]],"pole":["Valtteri BOTTAS","Toyota"]},{"r":8,"gp":"Rússia","pod":[["Valtteri BOTTAS","Toyota"],["Adam MINNORD","McLaren Acer"],["Rjns VAN LOTTER","Toyota"]],"pole":["Valtteri BOTTAS","Toyota"]},{"r":9,"gp":"Portugal","pod":[["Valtteri BOTTAS","Toyota"],["Rjns VAN LOTTER","Toyota"],["Fernando ALONSO","McLaren Acer"]],"pole":["Valtteri BOTTAS","Toyota"]},{"r":10,"gp":"Europa","pod":[["Rjns VAN LOTTER","Toyota"],["Adam MINNORD","McLaren Acer"],["Valtteri BOTTAS","Toyota"]],"pole":["Valtteri BOTTAS","Toyota"]},{"r":11,"gp":"Turquia","pod":[["Valtteri BOTTAS","Toyota"],["Rjns VAN LOTTER","Toyota"],["Bennoit FIGULLER","Renault"]],"pole":["Fernando ALONSO","McLaren Acer"]},{"r":12,"gp":"Cingapura","pod":[["Kimi RAIKKONEN","Renault"],["Valtteri BOTTAS","Toyota"],["Ian KORILEV","Red Bull Honda"]],"pole":["Kimi RAIKKONEN","Renault"]},{"r":13,"gp":"Catar","pod":[["Rjns VAN LOTTER","Toyota"],["Davide VALSECCHI","Aston Martin"],["Valtteri BOTTAS","Toyota"]],"pole":["Rjns VAN LOTTER","Toyota"]},{"r":14,"gp":"Bahrein","pod":[["Valtteri BOTTAS","Toyota"],["Rjns VAN LOTTER","Toyota"],["Adam MINNORD","McLaren Acer"]],"pole":["Bennoit FIGULLER","Renault"]},{"r":15,"gp":"Abu Dhabi","pod":[["Martín ARTURO","Ferrari"],["Paul LUTHER","Ferrari"],["Markus EMMIER","Red Bull Honda"]],"pole":["Rjns VAN LOTTER","Toyota"]}],"2021":[{"r":1,"gp":"Bahrein","pod":[["Bennoit FIGULLER","Renault"],["Kimi RAIKKONEN","Renault"],["Markus EMMIER","Red Bull Honda"]],"pole":["Ian KORILEV","Red Bull Honda"]},{"r":2,"gp":"San Marino","pod":[["Valtteri BOTTAS","Toyota"],["Bennoit FIGULLER","Renault"],["Fernando ALONSO","McLaren Acer"]],"pole":["Valtteri BOTTAS","Toyota"]},{"r":3,"gp":"Portugal","pod":[["Rjns VAN LOTTER","Toyota"],["Ian KORILEV","Red Bull Honda"],["Valtteri BOTTAS","Toyota"]],"pole":["Markus EMMIER","Red Bull Honda"]},{"r":4,"gp":"Espanha","pod":[["Valtteri BOTTAS","Toyota"],["Bennoit FIGULLER","Renault"],["Markus EMMIER","Red Bull Honda"]],"pole":["Markus EMMIER","Red Bull Honda"]},{"r":5,"gp":"Mônaco","pod":[["Rjns VAN LOTTER","Toyota"],["Bennoit FIGULLER","Renault"],["Martín ARTURO","Ferrari"]],"pole":["Markus EMMIER","Red Bull Honda"]},{"r":6,"gp":"Azerbaijão","pod":[["Valtteri BOTTAS","Toyota"],["Ian KORILEV","Red Bull Honda"],["Rjns VAN LOTTER","Toyota"]],"pole":["Ian KORILEV","Red Bull Honda"]},{"r":7,"gp":"França","pod":[["Valtteri BOTTAS","Toyota"],["Rjns VAN LOTTER","Toyota"],["Bennoit FIGULLER","Renault"]],"pole":["Kimi RAIKKONEN","Renault"]},{"r":8,"gp":"Áustria","pod":[["Bennoit FIGULLER","Renault"],["Markus EMMIER","Red Bull Honda"],["Valtteri BOTTAS","Toyota"]],"pole":["Ian KORILEV","Red Bull Honda"]},{"r":9,"gp":"Canadá","pod":[["Kimi RAIKKONEN","Renault"],["Valtteri BOTTAS","Toyota"],["Rjns VAN LOTTER","Toyota"]],"pole":["Kimi RAIKKONEN","Renault"]},{"r":10,"gp":"Grã-Bretanha","pod":[["Ian KORILEV","Red Bull Honda"],["Fernando ALONSO","McLaren Acer"],["Rjns VAN LOTTER","Toyota"]],"pole":["Markus EMMIER","Red Bull Honda"]},{"r":11,"gp":"Alemanha","pod":[["Rjns VAN LOTTER","Toyota"],["Bennoit FIGULLER","Renault"],["Valtteri BOTTAS","Toyota"]],"pole":["Valtteri BOTTAS","Toyota"]},{"r":12,"gp":"Hungria","pod":[["Rjns VAN LOTTER","Toyota"],["Kimi RAIKKONEN","Renault"],["Bennoit FIGULLER","Renault"]],"pole":["Fernando ALONSO","McLaren Acer"]},{"r":13,"gp":"Bélgica","pod":[["Kimi RAIKKONEN","Renault"],["Markus EMMIER","Red Bull Honda"],["Fernando ALONSO","McLaren Acer"]],"pole":["Kimi RAIKKONEN","Renault"]},{"r":14,"gp":"Itália","pod":[["Bennoit FIGULLER","Renault"],["Valtteri BOTTAS","Toyota"],["Rjns VAN LOTTER","Toyota"]],"pole":["Markus EMMIER","Red Bull Honda"]},{"r":15,"gp":"Rússia","pod":[["Rjns VAN LOTTER","Toyota"],["Ian KORILEV","Red Bull Honda"],["Kimi RAIKKONEN","Renault"]],"pole":["Markus EMMIER","Red Bull Honda"]},{"r":16,"gp":"Europa","pod":[["Valtteri BOTTAS","Toyota"],["Kimi RAIKKONEN","Renault"],["Bennoit FIGULLER","Renault"]],"pole":["Kimi RAIKKONEN","Renault"]},{"r":17,"gp":"Cingapura","pod":[["Markus EMMIER","Red Bull Honda"],["Rjns VAN LOTTER","Toyota"],["Thomas PRENN","McLaren Acer"]],"pole":["Ian KORILEV","Red Bull Honda"]},{"r":18,"gp":"Catar","pod":[["Markus EMMIER","Red Bull Honda"],["Bennoit FIGULLER","Renault"],["Rjns VAN LOTTER","Toyota"]],"pole":["Markus EMMIER","Red Bull Honda"]},{"r":19,"gp":"Abu Dhabi","pod":[["Rjns VAN LOTTER","Toyota"],["Markus EMMIER","Red Bull Honda"],["Thomas PRENN","McLaren Acer"]],"pole":["Markus EMMIER","Red Bull Honda"]}],"2022":[{"r":1,"gp":"Bahrein","pod":[["Sebastian VETTEL","Red Bull"],["Martín ARTURO","Ferrari"],["Thomas PRENN","McLaren"]],"pole":["Martín ARTURO","Ferrari"]},{"r":2,"gp":"San Marino","pod":[["Hugo LIMAZOS","Racing Point"],["Ian KORILEV","Red Bull"],["Martín ARTURO","Ferrari"]],"pole":["Ian KORILEV","Red Bull"]},{"r":3,"gp":"Austrália","pod":[["Kimi RAIKKONEN","Alpine"],["Martín ARTURO","Ferrari"],["Hugo LIMAZOS","Racing Point"]],"pole":["Bënlo SAAMI","Williams"]},{"r":4,"gp":"Portugal","pod":[["Hugo LIMAZOS","Racing Point"],["Martín ARTURO","Ferrari"],["Artem DUVREYAT","Aston Martin"]],"pole":["Martín ARTURO","Ferrari"]},{"r":5,"gp":"Espanha","pod":[["Martín ARTURO","Ferrari"],["Artem DUVREYAT","Aston Martin"],["Bennoit FIGULLER","Alpine"]],"pole":["Bennoit FIGULLER","Alpine"]},{"r":6,"gp":"Mônaco","pod":[["Davide VALSECCHI","Aston Martin"],["Rjns VAN LOTTER","Toyota"],["Bennoit FIGULLER","Alpine"]],"pole":["Bennoit FIGULLER","Alpine"]},{"r":7,"gp":"Azerbaijão","pod":[["Hugo LIMAZOS","Racing Point"],["Davide VALSECCHI","Aston Martin"],["Santiago URRUTIA","Racing Point"]],"pole":["Calan MELAISE","Williams"]},{"r":8,"gp":"França","pod":[["Davide VALSECCHI","Aston Martin"],["Kimi RAIKKONEN","Alpine"],["Bënlo SAAMI","Williams"]],"pole":["Kimi RAIKKONEN","Alpine"]},{"r":9,"gp":"Áustria","pod":[["Hugo LIMAZOS","Racing Point"],["Kimi RAIKKONEN","Alpine"],["Bënlo SAAMI","Williams"]],"pole":["Ian KORILEV","Red Bull"]},{"r":10,"gp":"Canadá","pod":[["Kimi RAIKKONEN","Alpine"],["Ian KORILEV","Red Bull"],["Bënlo SAAMI","Williams"]],"pole":["Ian KORILEV","Red Bull"]},{"r":11,"gp":"Grã-Bretanha","pod":[["Ian KORILEV","Red Bull"],["Bennoit FIGULLER","Alpine"],["Thomas PRENN","McLaren"]],"pole":["Bennoit FIGULLER","Alpine"]},{"r":12,"gp":"Alemanha","pod":[["Valtteri BOTTAS","Toyota"],["Ian KORILEV","Red Bull"],["Bennoit FIGULLER","Alpine"]],"pole":["Ian KORILEV","Red Bull"]},{"r":13,"gp":"Hungria","pod":[["Ian KORILEV","Red Bull"],["Artem DUVREYAT","Aston Martin"],["Kimi RAIKKONEN","Alpine"]],"pole":["Ian KORILEV","Red Bull"]},{"r":14,"gp":"Bélgica","pod":[["Martín ARTURO","Ferrari"],["Paul LUTHER","Ferrari"],["Rjns VAN LOTTER","Toyota"]],"pole":["Martín ARTURO","Ferrari"]},{"r":15,"gp":"Itália","pod":[["Martín ARTURO","Ferrari"],["Paul LUTHER","Ferrari"],["Valtteri BOTTAS","Toyota"]],"pole":["Sebastian VETTEL","Red Bull"]},{"r":16,"gp":"Japão","pod":[["Artem DUVREYAT","Aston Martin"],["Rjns VAN LOTTER","Toyota"],["Santiago URRUTIA","Racing Point"]],"pole":["Martín ARTURO","Ferrari"]},{"r":17,"gp":"Cingapura","pod":[["Artem DUVREYAT","Aston Martin"],["Myris HEINZER","Alfa Romeo"],["Paul LUTHER","Ferrari"]],"pole":["Artem DUVREYAT","Aston Martin"]},{"r":18,"gp":"Estados Unidos","pod":[["Rjns VAN LOTTER","Toyota"],["Martín ARTURO","Ferrari"],["Paul LUTHER","Ferrari"]],"pole":["Rjns VAN LOTTER","Toyota"]},{"r":19,"gp":"Brasil","pod":[["Davide VALSECCHI","Aston Martin"],["Martín ARTURO","Ferrari"],["Sebastian VETTEL","Red Bull"]],"pole":["Martín ARTURO","Ferrari"]},{"r":20,"gp":"Abu Dhabi","pod":[["Sebastian VETTEL","Red Bull"],["Valtteri BOTTAS","Toyota"],["Mauro SCHIAVINCHO","Alfa Romeo"]],"pole":["Hernán VERREJAS","Racing Point"]}]};
function injectMissingRaces() {
  if (!H?.P) return;
  const byFull = {}, byInit = {}, bySur = {};
  for (const p of H.P) {
    const fn = norm(pRaw(p));
    byFull[fn] = p.id;
    const sn = norm(p.s || '');
    if (p.n) {
      const k1 = norm(p.n[0]) + ' ' + sn;
      byInit[k1] = p.id;
    }
    (bySur[sn] ??= []).push(p.id);
  }
  const resolvePid = raw => {
    if (!raw) return raw;
    if (X.P[raw]) return raw;
    const k = norm(raw).replace(/\./g, ' ').replace(/\s+/g, ' ').trim();
    if (byFull[k]) return byFull[k];
    if (byInit[k]) return byInit[k];
    const parts = k.split(' ');
    if (parts.length >= 2) {
      const initK = parts[0][0] + ' ' + parts.slice(1).join(' ');
      if (byInit[initK]) return byInit[initK];
      const sur = parts.slice(1).join(' ');
      if (bySur[sur]?.length === 1) return bySur[sur][0];
    }
    if (bySur[k]?.length === 1) return bySur[k][0];
    return raw;
  };
  H.Z ??= {};
  for (const [y, list] of Object.entries(EXTRA_RACES_36)) {
    const z = (H.Z[y] ??= {n: list.length, d: [], c: [], vit: [], pol: [], pod: [], veq: [], peq: [], nac: []});
    if (z.r && z.r.length) continue;
    z.r = list.map(rc => ({
      r: rc.r,
      gp: rc.gp,
      pod: (rc.pod || []).map(([p, eq]) => [resolvePid(p), eq]),
      pole: rc.pole ? [resolvePid(rc.pole[0]), rc.pole[1]] : null
    }));
    z.src = 'corridas';
    if (!z.n) z.n = z.r.length;
  }
}

function reconcileFichas() {
  if (!D?.fichas || !H) return;
  const F = D.fichas;
  const setDrvPos = (fid, ano, nameKey, newPos) => {
    const row = F[fid]?.anos?.find(r => r[0] === ano);
    if (!row) return;
    for (const d of row[3] || []) {
      const k = norm((d[1] && X.P[d[1]] ? pRaw(X.P[d[1]]) : d[2]) || '');
      if (k === norm(nameKey) || (d[1] && norm(d[1]).includes(norm(nameKey).split(' ').pop()))) {
        d[3] = newPos;
      }
    }
  };
  const setTeamPos = (fid, ano, newPos) => {
    const row = F[fid]?.anos?.find(r => r[0] === ano);
    if (row) row[2] = newPos;
  };
  // Correções de posições de pilotos e equipes (prevalece o site)
  setDrvPos('ferrari', 1959, 'Zenen Strandsmoort', 6);
  setDrvPos('ferrari', 1959, 'Louis Chiron', null);
  setDrvPos('ferrari', 1987, 'Alexander Wurz', 7);
  setDrvPos('ferrari', 1987, 'Harry Coman', 3);
  setDrvPos('ferrari', 1999, 'Ian Stanon', null);
  setDrvPos('ferrari', 1999, 'Mario Marchetti', 10);
  setDrvPos('aston-martin', 1995, 'Nathan Janet', 6);
  setDrvPos('aston-martin', 1995, 'Jan Asten', 5);
  setDrvPos('mclaren', 1973, 'Edmond Norderic', null);
  setDrvPos('mclaren', 1973, 'Gio Totti', 7);
  setDrvPos('mclaren', 1985, 'Daniel Sannen', 9);
  setDrvPos('mclaren', 1985, 'Marcelo Damatta', 8);
  setTeamPos('mclaren', 1979, 4);
  setTeamPos('mclaren', 2023, 6);
  // McLaren: MR25-Q de 2024 -> 2025 e títulos de pilotos 4 -> 5
  if (F.mclaren) {
    F.mclaren.tp = 5;
    const mr = (F.mclaren.anos || []).find(r => r[0] === 2024 && String(r[1] || '').toUpperCase().includes('MR25-Q'));
    if (mr) mr[0] = 2025;
  }
  // Sincronizar totais de vitórias e poles das fichas com o site (Aston Martin 154V/159P, Lamborghini 93V/44P, McLaren 101P, etc.)
  for (const [id, f] of Object.entries(F)) {
    const c = X.C?.[id];
    if (!c) continue;
    if (c.v != null) f.v = c.v;
    if (c.p != null) f.p = c.p;
  }
  // Divergências resolvidas
  D.fichasDiv = [];
}

function buildExtraStats() {
  reconcileFichas();
  // 1. Estatísticas GP a GP (vitórias, pódios e poles de pilotos, construtores e motores a partir de H.Z[y].r)
  const podP = {}, podC = {}, gpEd = {}, vitP = {}, polP = {}, polC = {};
  const engPod = {}, engPol = {};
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
        if (k === 0) {
          const vp = ((vitP[gid] ??= {})[pid] ??= {ref: pid, n: 0});
          vp.n++;
        }
        const peParsed = parseTeamEngine(eq, X.C[cid] ? cid : null, z, y);
        const engIdPod = peParsed.eid || (peParsed.cid ? resolveEid(X.C[peParsed.cid]?.nome || peParsed.cid) : resolveEid(eq));
        if (engIdPod && X.E[engIdPod]) engPod[engIdPod] = (engPod[engIdPod] || 0) + 1;
      }
      if (r.pole && r.pole[0]) {
        const ppid = r.pole[0];
        const pp = ((polP[gid] ??= {})[ppid] ??= {ref: ppid, n: 0});
        pp.n++;
        const peq = r.pole[1] || drvTeam[ppid] || drvTeam[norm(ppid)] || (X.P[ppid] ? drvTeam[norm(pRaw(X.P[ppid]))] : '') || '';
        const pcid = resolveCid(peq, z) || 'raw:Não informado';
        const pc = ((polC[gid] ??= {})[pcid] ??= {ref: pcid, n: 0});
        pc.n++;
        const polParsed = parseTeamEngine(peq, X.C[pcid] ? pcid : null, z, y);
        const engIdPol = polParsed.eid || (polParsed.cid ? resolveEid(X.C[polParsed.cid]?.nome || polParsed.cid) : resolveEid(peq));
        if (engIdPol && X.E[engIdPol]) engPol[engIdPol] = (engPol[engIdPol] || 0) + 1;
      }
    }
  }
  // Atualiza pódios por construtor e poles/pódios por motor (a partir dos dados GP a GP)
  for (const c of H.C) {
    const gpSum = Object.values(X.cPodGP[c.id] || {}).reduce((s, x) => s + (x.n || 0), 0);
    c.pod = Math.max(c.pod || 0, gpSum);
  }
  const rkC = (arr, f) => { const s = arr.filter(x => x[f]).sort((a, b) => b[f] - a[f]); const m = {}; let pos = 0, prev = null; s.forEach((x, i) => { if (x[f] !== prev) pos = i + 1; prev = x[f]; m[x.id] = pos; }); return m; };
  if (X.rankC) X.rankC.pod = rkC(H.C, 'pod');
  for (const e of H.E) {
    e.p = Math.max(e.p || 0, engPol[e.id] || 0);
    e.pod = Math.max(e.pod || 0, engPod[e.id] || 0);
  }
  const sortSimple = obj => Object.values(obj || {}).sort((a, b) => b.n - a.n || String(a.ref).localeCompare(String(b.ref), 'pt'));
  X.gpVitP = Object.fromEntries(Object.entries(vitP).map(([gid, o]) => [gid, sortSimple(o)]));
  X.gpPolP = Object.fromEntries(Object.entries(polP).map(([gid, o]) => [gid, sortSimple(o)]));
  X.gpPolC = Object.fromEntries(Object.entries(polC).map(([gid, o]) => [gid, sortSimple(o)]));
  const sortPod = obj => Object.values(obj || {}).sort((a, b) => b.n - a.n || b.p1 - a.p1 || b.p2 - a.p2 || b.p3 - a.p3 || String(a.ref).localeCompare(String(b.ref), 'pt'));
  X.gpPodP = {}; X.gpPodC = {}; X.gpPodEd = gpEd;
  for (const g of H.G) {
    X.gpPodP[g.id] = sortPod(podP[g.id]);
    X.gpPodC[g.id] = sortPod(podC[g.id]);
  }
  X.gpPodMeta = {seasons: raceSeasons, races: totalRaces};

  // 2. Países dos pilotos por temporada (dois modos: 'all' = top 10 + corridas/líderes + fichas; 'top10' = só z.d)
  const yearsSet = new Set([...H.T.map(t => t.ano), ...Object.keys(H.Z || {}).map(Number), ...Object.keys(fichaByYear).map(Number), 2025]);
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
    if (y === 2025) {
      try {
        const s25 = typeof getS25 === 'function' ? getS25() : null;
        const c25 = (s25 && typeof calcS25 === 'function') ? calcS25(s25) : null;
        const list25 = c25?.drivers?.length ? c25.drivers : (s25?.drivers || []);
        list25.forEach((d, idx) => {
          const f1 = typeof matchF1Driver === 'function' ? matchF1Driver(d.nome, d.nac) : null;
          const pos25 = c25?.doneCount > 0 ? idx + 1 : null;
          const nac25 = f1?.nac || d.nac || '';
          addDrv(mAll, f1 ? f1.id : null, f1 ? pRaw(f1) : (typeof formatBaseName === 'function' ? formatBaseName(d.nome) : d.nome), nac25, pos25);
          if (idx < 10) addDrv(mTop, f1 ? f1.id : null, f1 ? pRaw(f1) : (typeof formatBaseName === 'function' ? formatBaseName(d.nome) : d.nome), nac25, pos25);
        });
      } catch (e) {}
      for (const pid of X.activeP || []) {
        const p = X.P[pid];
        if (p) addDrv(mAll, p.id, pRaw(p), p.nac, null);
      }
    }
    X.natSeason.all[y] = summarize(mAll);
    X.natSeason.top10[y] = summarize(mTop);
  }

  // 3. Índice cronológico de corridas (#/corrida/:ano/:r) e marcos ("Você sabia?")
  X.races = [];
  X.raceMap = {};
  X.gpEditions = {};
  const zYears = Object.keys(H.Z || {}).map(Number).filter(Boolean).sort((a, b) => a - b);
  const pWinC = {}, pPolC = {}, pPodC = {}, pGpWinC = {};
  const cWinC = {}, cPolC = {}, cPodC = {};
  const nWinC = {}, nPolC = {};
  const gpSeqC = {};
  let seq = 0;
  for (const y of zYears) {
    const z = H.Z[y];
    if (!z?.r?.length) continue;
    const drvTeam = {...(fichaByYear[y]?.drvTeam || {})};
    for (const [id, eq] of z.d || []) {
      if (eq) {
        drvTeam[id] = eq;
        if (X.P[id]) drvTeam[norm(pRaw(X.P[id]))] = eq;
      }
    }
    const sortedR = z.r.slice().sort((a, b) => (a.r || 0) - (b.r || 0));
    for (const r of sortedR) {
      seq++;
      const gid = resolveGP(r.gp);
      if (gid) gpSeqC[gid] = (gpSeqC[gid] || 0) + 1;
      const pod = [0, 1, 2].map(k => {
        const slot = r.pod?.[k];
        if (!slot || !slot[0]) return null;
        const pid = slot[0];
        const eq = slot[1] || drvTeam[pid] || drvTeam[norm(pid)] || (X.P[pid] ? drvTeam[norm(pRaw(X.P[pid]))] : '') || '';
        const cid = resolveCid(eq, z);
        return {pid, eq, cid};
      });
      const pole = r.pole?.[0] ? {
        pid: r.pole[0],
        eq: r.pole[1] || drvTeam[r.pole[0]] || drvTeam[norm(r.pole[0])] || '',
        cid: resolveCid(r.pole[1] || drvTeam[r.pole[0]] || '', z)
      } : null;

      // Marcos acumulados até esta corrida (nas temporadas com corrida a corrida)
      const ms = {p: [], c: [], n: []};
      const w = pod[0];
      if (w) {
        pWinC[w.pid] = (pWinC[w.pid] || 0) + 1;
        ms.p.push({k: 'win', pid: w.pid, n: pWinC[w.pid]});
        if (gid) {
          const gk = w.pid + '@' + gid;
          pGpWinC[gk] = (pGpWinC[gk] || 0) + 1;
          if (pGpWinC[gk] === 1 || pGpWinC[gk] >= 3) ms.p.push({k: 'gpwin', pid: w.pid, n: pGpWinC[gk], gid});
        }
        if (w.cid) {
          cWinC[w.cid] = (cWinC[w.cid] || 0) + 1;
          ms.c.push({k: 'win', cid: w.cid, n: cWinC[w.cid]});
        }
        const wnac = X.P[w.pid]?.nac;
        if (wnac) {
          nWinC[wnac] = (nWinC[wnac] || 0) + 1;
          ms.n.push({k: 'win', nac: wnac, n: nWinC[wnac]});
        }
      }
      if (pole) {
        pPolC[pole.pid] = (pPolC[pole.pid] || 0) + 1;
        ms.p.push({k: 'pole', pid: pole.pid, n: pPolC[pole.pid]});
        if (pole.cid) {
          cPolC[pole.cid] = (cPolC[pole.cid] || 0) + 1;
          ms.c.push({k: 'pole', cid: pole.cid, n: cPolC[pole.cid]});
        }
        const pnac = X.P[pole.pid]?.nac;
        if (pnac) {
          nPolC[pnac] = (nPolC[pnac] || 0) + 1;
          ms.n.push({k: 'pole', nac: pnac, n: nPolC[pnac]});
        }
      }
      const podCidsSeen = new Set();
      pod.forEach((slot, idx) => {
        if (!slot) return;
        pPodC[slot.pid] = (pPodC[slot.pid] || 0) + 1;
        if (idx > 0 || pPodC[slot.pid] === 1) ms.p.push({k: 'pod', pid: slot.pid, n: pPodC[slot.pid]});
        if (slot.cid) {
          cPodC[slot.cid] = (cPodC[slot.cid] || 0) + 1;
          if (!podCidsSeen.has(slot.cid)) {
            podCidsSeen.add(slot.cid);
            ms.c.push({k: 'pod', cid: slot.cid, n: cPodC[slot.cid]});
          }
        }
      });
      // Dobradinha ou pódio triplo
      if (pod[0]?.cid && pod[1]?.cid && pod[0].cid === pod[1].cid) {
        const triple = pod[2]?.cid && pod[2].cid === pod[0].cid;
        ms.c.push({k: triple ? 'triple' : 'oneTwo', cid: pod[0].cid});
      }

      const rec = {ano: y, r: r.r, totalInSeason: z.n || sortedR.length, seq, gp: r.gp, gid, gpEd: gid ? gpSeqC[gid] : null, pod, pole, ms};
      X.races.push(rec);
      X.raceMap[`${y}/${r.r}`] = rec;
      if (gid) (X.gpEditions[gid] ??= []).push(rec);
    }
  }
  X.raceTotals = {pWinC, pPolC, pPodC, cWinC, cPolC, cPodC};
  buildConstructorAndFichaStats();
}

function buildConstructorAndFichaStats() {
  const Tmap = Object.fromEntries((H.T || []).map(t => [t.ano, t]));
  const cDrvMap = {}; // cid -> Map(key -> obj)
  const ensureDrv = (cid, pid, rawName, rawNac) => {
    if (!cid || cid.startsWith('raw:')) return null;
    const p = pid && X.P[pid] ? X.P[pid] : null;
    const key = p ? 'id:' + p.id : 'nm:' + norm(rawName || pid || '');
    if (!key || key === 'nm:') return null;
    const m = (cDrvMap[cid] ??= new Map());
    let rec = m.get(key);
    if (!rec) {
      rec = {
        id: p ? p.id : null,
        name: p ? pRaw(p) : (rawName || pid || ''),
        nac: p ? p.nac : (rawNac || ''),
        iso: p ? p.iso : (rawNac ? (H.ISO?.[rawNac] || '') : ''),
        seasons: new Set(),
        v: 0, p: 0, pod: 0, p2: 0, p3: 0, pts: 0,
        bestPos: null,
        titles: new Set()
      };
      m.set(key, rec);
    } else {
      if (!rec.id && p) { rec.id = p.id; rec.name = pRaw(p); }
      if (!rec.nac && (p?.nac || rawNac)) { rec.nac = p?.nac || rawNac; rec.iso = p?.iso || H.ISO?.[rec.nac] || ''; }
    }
    return rec;
  };

  // Mapa auxiliar de equipe por ano a partir de D.fichas
  const fichaTeamByYear = {};
  if (D?.fichas) {
    for (const [cid, f] of Object.entries(D.fichas)) {
      for (const [y, , , L] of f.anos || []) {
        const fy = (fichaTeamByYear[y] ??= {});
        for (const [nac, pid, n, dp] of L || []) {
          if (pid) fy[pid] ??= cid;
          if (n) fy[norm(n)] ??= cid;
          const rec = ensureDrv(cid, pid, n, nac);
          if (rec) {
            rec.seasons.add(+y);
            if (dp && (!rec.bestPos || dp < rec.bestPos)) rec.bestPos = +dp;
            if (pid && Tmap[+y]?.cp === pid) rec.titles.add(+y);
          }
        }
      }
    }
  }

  // Percorre todas as temporadas de H.Z para estatísticas por piloto dentro de cada construtor
  for (const [yStr, z] of Object.entries(H.Z || {})) {
    const y = +yStr;
    const drvTeam = {...(fichaTeamByYear[y] || {})};
    (z.d || []).forEach(([pid, eq, pts], idx) => {
      const cid = resolveCid(eq, z);
      if (cid) {
        drvTeam[pid] = cid;
        if (X.P[pid]) drvTeam[norm(pRaw(X.P[pid]))] = cid;
        const rec = ensureDrv(cid, pid, pid, '');
        if (rec) {
          rec.seasons.add(y);
          if (pts != null && !isNaN(Number(pts))) rec.pts += Number(pts);
          const pos = idx + 1;
          if (!rec.bestPos || pos < rec.bestPos) rec.bestPos = pos;
          if (Tmap[y]?.cp === pid) rec.titles.add(y);
        }
      }
    });

    if (z.r && z.r.length) {
      for (const r of z.r) {
        // Pódios e vitórias
        for (let k = 0; k < 3; k++) {
          const slot = r.pod?.[k];
          if (!slot || !slot[0]) continue;
          const pid = slot[0];
          const eq = slot[1] || drvTeam[pid] || drvTeam[norm(pid)] || (X.P[pid] ? drvTeam[norm(pRaw(X.P[pid]))] : '') || '';
          const cid = resolveCid(eq, z);
          const rec = ensureDrv(cid, pid, pid, '');
          if (rec) {
            rec.seasons.add(y);
            rec.pod++;
            if (k === 0) rec.v++;
            else if (k === 1) rec.p2++;
            else rec.p3++;
          }
        }
        // Pole-position
        if (r.pole && r.pole[0]) {
          const pid = r.pole[0];
          const eq = r.pole[1] || drvTeam[pid] || drvTeam[norm(pid)] || (X.P[pid] ? drvTeam[norm(pRaw(X.P[pid]))] : '') || '';
          const cid = resolveCid(eq, z);
          const rec = ensureDrv(cid, pid, pid, '');
          if (rec) {
            rec.seasons.add(y);
            rec.p++;
          }
        }
      }
    } else {
      // Temporadas sem corrida a corrida: usa folhas z.vit, z.pol, z.pod
      for (const [pid, n] of z.vit || []) {
        const cid = resolveCid(drvTeam[pid] || drvTeam[norm(pid)] || '', z);
        const rec = ensureDrv(cid, pid, pid, '');
        if (rec && n) { rec.seasons.add(y); rec.v += +n; }
      }
      for (const [pid, n] of z.pol || []) {
        const cid = resolveCid(drvTeam[pid] || drvTeam[norm(pid)] || '', z);
        const rec = ensureDrv(cid, pid, pid, '');
        if (rec && n) { rec.seasons.add(y); rec.p += +n; }
      }
      for (const [pid, n] of z.pod || []) {
        const cid = resolveCid(drvTeam[pid] || drvTeam[norm(pid)] || '', z);
        const rec = ensureDrv(cid, pid, pid, '');
        if (rec && n) { rec.seasons.add(y); rec.pod += +n; }
      }
    }
  }

  // Inclui pilotos com eqAtual / equipes em H.P e grid/resultados da Central 2025
  for (const p of H.P || []) {
    if (p.eqAtual) {
      const cid = resolveCid(p.eqAtual);
      const rec = ensureDrv(cid, p.id, pRaw(p), p.nac);
      if (rec) rec.seasons.add(2025);
    }
  }
  try {
    if (typeof getS25 === 'function' && typeof calcS25 === 'function') {
      const s25 = getS25();
      const c25 = calcS25(s25);
      for (const d of c25.drivers || []) {
        const cid = resolveCid(d.team);
        const f1 = typeof matchF1Driver === 'function' ? matchF1Driver(d.nome, d.nac) : null;
        const rec = ensureDrv(cid, f1 ? f1.id : null, d.nome, d.nac);
        if (rec) {
          rec.seasons.add(2025);
          if (c25.doneCount > 0) {
            rec.v += d.v || 0;
            rec.p += d.p || 0;
            rec.pod += d.pod || 0;
            rec.pts += d.pts || 0;
          }
        }
      }
    }
  } catch (e) {}

  X.cDrivers = {};
  for (const [cid, m] of Object.entries(cDrvMap)) {
    const c = X.C[cid];
    if (c && !c._edited) {
      const vals = [...m.values()];
      const sumV = vals.reduce((s, d) => s + (d.v || 0), 0);
      const sumP = vals.reduce((s, d) => s + (d.p || 0), 0);
      const sumPod = vals.reduce((s, d) => s + (d.pod || 0), 0);
      if (!c.v && sumV) c.v = sumV;
      if (!c.p && sumP) c.p = sumP;
      if (!c.pod && sumPod) c.pod = sumPod;
    }
  }
  for (const [cid, m] of Object.entries(cDrvMap)) {
    X.cDrivers[cid] = [...m.values()].map(r => ({
      ...r,
      seasons: [...r.seasons].sort((a, b) => a - b),
      titles: [...r.titles].sort((a, b) => a - b)
    })).sort((a, b) => b.v - a.v || b.pod - a.pod || b.p - a.p || b.pts - a.pts || b.seasons.length - a.seasons.length || a.name.localeCompare(b.name, 'pt'));
  }

  // Chassis unificados por construtor (D.chassis + D.fichas + D.carros.mod + c.chassis customizados)
  const cChasMap = {};
  const addChas = (cid, y, m, t, ch, lin) => {
    if (!cid || !m) return;
    const yr = +y || 0;
    const arr = (cChasMap[cid] ??= []);
    const key = `${yr}|${norm(m)}`;
    const exists = arr.find(x => `${x.y}|${norm(x.m)}` === key);
    if (exists) {
      if (ch) exists.ch = true;
      if (!exists.lin && lin) exists.lin = lin;
      return;
    }
    arr.push({y: yr, m: String(m).trim(), t: t || X.C[cid]?.nome || cid.toUpperCase(), c: cid, ch: Boolean(ch || (yr && Tmap[yr]?.cc === cid)), lin: lin || ''});
  };
  if (D?.chassis) {
    for (const L of D.chassis) {
      for (const [y, m, t, c, ch] of L.m || []) {
        const cid = c || resolveCid(t);
        if (cid) addChas(cid, y, m, t, ch, L.lin);
      }
    }
  }
  if (D?.fichas) {
    for (const [cid, f] of Object.entries(D.fichas)) {
      for (const [y, mod] of f.anos || []) {
        if (mod && mod !== '—') addChas(cid, y, mod, f.nome, Tmap[+y]?.cc === cid, '');
      }
    }
  }
  if (D?.carros?.mod) {
    for (const [yStr, rows] of Object.entries(D.carros.mod)) {
      for (const row of rows || []) {
        const team = Array.isArray(row) ? row[0] : row?.e || row?.t;
        const mod = Array.isArray(row) ? row[1] : row?.m;
        const cid = resolveCid(team);
        if (cid && mod) addChas(cid, +yStr, mod, team, Tmap[+yStr]?.cc === cid, '');
      }
    }
  }
  for (const c of H.C || []) {
    for (const item of c.chassis || []) {
      if (item && item.m) addChas(c.id, item.y, item.m, c.nome, item.ch, '');
    }
  }
  X.cChassis = {};
  for (const [cid, arr] of Object.entries(cChasMap)) {
    X.cChassis[cid] = arr.sort((a, b) => b.y - a.y || a.m.localeCompare(b.m, 'pt'));
  }

  // Fichas completas de TODAS as equipes (oficiais D.fichas + geradas para todos os construtores)
  const allIds = new Set([
    ...(H.C || []).map(c => c.id),
    ...Object.keys(D?.fichas || {}),
    ...Object.keys(X.cDrivers || {}),
    ...Object.keys(X.cChassis || {})
  ]);
  X.allFichas = {};
  for (const cid of allIds) {
    if (!cid || cid.startsWith('raw:')) continue;
    const c = X.C[cid] || null;
    const off = D?.fichas?.[cid] || null;
    const drvs = X.cDrivers[cid] || [];
    const chas = X.cChassis[cid] || [];
    const cSeasons = X.cS[cid] || [];

    // Mapa ano -> linha completa [y, mod, pos, driversList, pts]
    const yearMap = new Map();
    if (off) {
      for (const [y, mod, pos, L] of off.anos || []) {
        yearMap.set(+y, {y: +y, mod: mod || '—', pos: pos ?? null, pts: null, drivers: (L || []).map(x => [...x])});
      }
    }
    for (const s of cSeasons) {
      const row = yearMap.get(s.ano) || {y: s.ano, mod: '—', pos: s.pos ?? null, pts: s.pts ?? null, drivers: []};
      if (row.pos == null && s.pos != null) row.pos = s.pos;
      if (s.pts != null) row.pts = s.pts;
      yearMap.set(s.ano, row);
    }
    for (const ch of chas) {
      if (!ch.y) continue;
      const row = yearMap.get(ch.y) || {y: ch.y, mod: ch.m, pos: null, pts: null, drivers: []};
      if (!row.mod || row.mod === '—') row.mod = ch.m;
      yearMap.set(ch.y, row);
    }
    // Completa pilotos ano a ano a partir de H.Z[y].d e X.cDrivers
    for (const [yStr, z] of Object.entries(H.Z || {})) {
      const y = +yStr;
      (z.d || []).forEach(([pid, eq], idx) => {
        if (resolveCid(eq, z) !== cid) return;
        const row = yearMap.get(y) || {y, mod: '—', pos: null, pts: null, drivers: []};
        const p = X.P[pid];
        const has = row.drivers.some(d => (d[1] && d[1] === pid) || (p && norm(d[2] || '') === norm(pRaw(p))));
        if (!has) row.drivers.push([p?.nac || '', p ? p.id : null, p ? pRaw(p) : pid, idx + 1]);
        yearMap.set(y, row);
      });
    }
    for (const d of drvs) {
      for (const y of d.seasons || []) {
        const row = yearMap.get(y) || {y, mod: '—', pos: null, pts: null, drivers: []};
        const has = row.drivers.some(x => (x[1] && d.id && x[1] === d.id) || norm(x[2] || '') === norm(d.name));
        if (!has) row.drivers.push([d.nac || '', d.id || null, d.name, null]);
        yearMap.set(y, row);
      }
    }
    // Garante chassi do ano quando houver em X.cChassis
    const chByY = {};
    for (const ch of chas) if (ch.y && !chByY[ch.y]) chByY[ch.y] = ch.m;
    const anos = [...yearMap.values()].sort((a, b) => a.y - b.y).map(r => [
      r.y,
      (r.mod && r.mod !== '—') ? r.mod : (chByY[r.y] || '—'),
      r.pos,
      r.drivers,
      r.pts
    ]);

    const yearsAll = anos.map(r => r[0]).filter(Boolean);
    const est = off?.est || (yearsAll.length ? Math.min(...yearsAll) : (c?.tit?.[0] || null));
    const ult = yearsAll.length ? Math.max(...yearsAll) : est;
    const podTotal = Object.values(X.cPodGP?.[cid] || {}).reduce((s, g) => s + (g.n || 0), 0) || drvs.reduce((s, d) => s + (d.pod || 0), 0);
    const tpCount = anos.filter(r => r[3].some(x => x[1] && Tmap[r[0]]?.cp === x[1])).length;
    const tcCount = c?.tit?.length ?? off?.tc ?? 0;

    X.allFichas[cid] = {
      id: cid,
      nome: fmtConsName(c?.nome || off?.nome || cid),
      nac: c?.nac || '',
      iso: c?.iso || '',
      cor: c?.cor || '#176AC7',
      logo: c?.logo || '',
      official: Boolean(off),
      ativo: Boolean(c && isActiveCons(c)),
      est,
      ult,
      sede: off?.sede || c?.sede || (c?.nac ? countryName(c.nac) : ''),
      logos: (() => { const ls = off?.logos ? off.logos.map(x => [...x]) : []; if (cid === 'toyota' && c?.logo) { const fn = c.logo.replace(/^img\/equipes\//, ''); if (ls.length) ls[ls.length - 1] = [ls[ls.length - 1][0], fn]; else ls.push(['2019–', fn]); } return ls; })(),
      eras: off?.eras || [],
      tc: tcCount,
      tp: off ? off.tp : tpCount,
      tpCalc: tpCount,
      v: c?.v ?? off?.v ?? drvs.reduce((s, d) => s + (d.v || 0), 0),
      p: c?.p ?? off?.p ?? drvs.reduce((s, d) => s + (d.p || 0), 0),
      pod: podTotal,
      npil: off?.npil || [drvs.length, ult || 2025],
      anos
    };
  }
}

function buildFullSeasonStandings(y) {
  const z = H.Z?.[y];
  if (!z) return {fullD: [], fullC: []};
  // Estatísticas de vitórias/poles/pódios por piloto e equipe nesta temporada
  const dStat = {}, cStat = {};
  const addDS = (pid, k) => { if (!pid) return; const o = (dStat[pid] ??= {v: 0, p: 0, pod: 0}); o[k]++; };
  const addCS = (cid, k) => { if (!cid) return; const o = (cStat[cid] ??= {v: 0, p: 0, pod: 0}); o[k]++; };

  const drvTeam = {};
  if (D?.fichas) {
    for (const [cid, f] of Object.entries(D.fichas)) {
      const row = (f.anos || []).find(r => +r[0] === +y);
      if (row) for (const [, pid, n] of row[3] || []) { if (pid) drvTeam[pid] = cid; if (n) drvTeam[norm(n)] = cid; }
    }
  }
  for (const [pid, eq] of z.d || []) { if (eq) drvTeam[pid] = resolveCid(eq, z) || eq; }

  if (z.r && z.r.length) {
    for (const r of z.r) {
      for (let k = 0; k < 3; k++) {
        const slot = r.pod?.[k];
        if (!slot || !slot[0]) continue;
        const pid = slot[0];
        addDS(pid, 'pod'); if (k === 0) addDS(pid, 'v');
        const cid = resolveCid(slot[1] || drvTeam[pid] || '', z);
        if (cid) { addCS(cid, 'pod'); if (k === 0) addCS(cid, 'v'); }
      }
      if (r.pole && r.pole[0]) {
        addDS(r.pole[0], 'p');
        const cid = resolveCid(r.pole[1] || drvTeam[r.pole[0]] || '', z);
        if (cid) addCS(cid, 'p');
      }
    }
  } else {
    for (const [pid, n] of z.vit || []) (dStat[pid] ??= {v: 0, p: 0, pod: 0}).v += +n;
    for (const [pid, n] of z.pol || []) (dStat[pid] ??= {v: 0, p: 0, pod: 0}).p += +n;
    for (const [pid, n] of z.pod || []) (dStat[pid] ??= {v: 0, p: 0, pod: 0}).pod += +n;
    for (const [eq, n] of z.veq || []) { const cid = resolveCid(eq, z); if (cid) (cStat[cid] ??= {v: 0, p: 0, pod: 0}).v += +n; }
    for (const [eq, n] of z.peq || []) { const cid = resolveCid(eq, z); if (cid) (cStat[cid] ??= {v: 0, p: 0, pod: 0}).p += +n; }
  }

  // Classificação completa de pilotos
  const dMap = new Map();
  const dKey = (pid, name) => (pid && X.P[pid]) ? 'id:' + pid : 'nm:' + norm(name || pid || '');
  (z.d || []).forEach(([pid, eq, pts], idx) => {
    const k = dKey(pid, pid);
    const cid = resolveCid(eq, z);
    const st = dStat[pid] || {v: 0, p: 0, pod: 0};
    dMap.set(k, {pos: idx + 1, id: pid, name: X.P[pid] ? pRaw(X.P[pid]) : pid, eq: eq || '', cid, pts: pts ?? null, v: st.v, p: st.p, pod: st.pod});
  });
  // Mescla pilotos extras das fichas oficiais e de todas as equipes para este ano
  if (D?.fichas) {
    for (const [cid, f] of Object.entries(D.fichas)) {
      const row = (f.anos || []).find(r => +r[0] === +y);
      if (!row) continue;
      for (const [, pid, n, dp] of row[3] || []) {
        const k = dKey(pid, n);
        if (!k || k === 'nm:') continue;
        const ex = dMap.get(k);
        if (ex) {
          if (!ex.cid) ex.cid = cid;
          if (!ex.eq) ex.eq = f.nome;
        } else {
          const st = (pid && dStat[pid]) || {v: 0, p: 0, pod: 0};
          dMap.set(k, {pos: dp ? +dp : null, id: pid || null, name: pid && X.P[pid] ? pRaw(X.P[pid]) : (n || ''), eq: f.nome, cid, pts: null, v: st.v, p: st.p, pod: st.pod});
        }
      }
    }
  }
  // Mescla pilotos que apareceram em corridas / líderes desta temporada
  for (const [pid, st] of Object.entries(dStat)) {
    const k = dKey(pid, pid);
    if (!dMap.has(k)) {
      const cid = resolveCid(drvTeam[pid] || '', z);
      dMap.set(k, {pos: null, id: pid, name: X.P[pid] ? pRaw(X.P[pid]) : pid, eq: cid && X.C[cid] ? X.C[cid].nome : '', cid, pts: null, v: st.v, p: st.p, pod: st.pod});
    }
  }
  const fullD = [...dMap.values()].sort((a, b) => {
    const pa = a.pos ?? 9999, pb = b.pos ?? 9999;
    if (pa !== pb) return pa - pb;
    return (b.pts ?? -1) - (a.pts ?? -1) || b.v - a.v || b.pod - a.pod || b.p - a.p || a.name.localeCompare(b.name, 'pt');
  });

  // Classificação completa de construtores
  const cMap = new Map();
  const cKey = (cid, nome) => cid ? 'id:' + cid : 'nm:' + norm(nome || '');
  const chasFor = (cid, nome) => {
    if (cid && X.cChassis?.[cid]) {
      const hit = X.cChassis[cid].find(x => +x.y === +y);
      if (hit) return hit.m;
    }
    return '';
  };
  (z.c || []).forEach(([nome, cidRaw, pts], idx) => {
    const cid = cidRaw || resolveCid(nome, z);
    const k = cKey(cid, nome);
    const st = (cid && cStat[cid]) || {v: 0, p: 0, pod: 0};
    cMap.set(k, {pos: idx + 1, nome: (cid && X.C[cid] ? X.C[cid].nome : nome) || '', cid, pts: pts ?? null, v: st.v, p: st.p, pod: st.pod, chassi: chasFor(cid, nome)});
  });
  if (D?.fichas) {
    for (const [cid, f] of Object.entries(D.fichas)) {
      const row = (f.anos || []).find(r => +r[0] === +y);
      if (!row) continue;
      const k = cKey(cid, f.nome);
      const ex = cMap.get(k);
      if (ex) {
        if (!ex.chassi && row[1] && row[1] !== '—') ex.chassi = row[1];
      } else {
        const st = cStat[cid] || {v: 0, p: 0, pod: 0};
        cMap.set(k, {pos: row[2] ? +row[2] : null, nome: X.C[cid]?.nome || f.nome, cid, pts: null, v: st.v, p: st.p, pod: st.pod, chassi: (row[1] && row[1] !== '—') ? row[1] : chasFor(cid, f.nome)});
      }
    }
  }
  for (const d of fullD) {
    if (!d.cid && !d.eq) continue;
    const k = cKey(d.cid, d.eq);
    if (!k || k === 'nm:' || cMap.has(k)) continue;
    const st = (d.cid && cStat[d.cid]) || {v: 0, p: 0, pod: 0};
    cMap.set(k, {pos: null, nome: d.cid && X.C[d.cid] ? X.C[d.cid].nome : d.eq, cid: d.cid, pts: null, v: st.v, p: st.p, pod: st.pod, chassi: chasFor(d.cid, d.eq)});
  }
  const fullC = [...cMap.values()].sort((a, b) => {
    const pa = a.pos ?? 9999, pb = b.pos ?? 9999;
    if (pa !== pb) return pa - pb;
    return (b.pts ?? -1) - (a.pts ?? -1) || b.v - a.v || b.pod - a.pod || b.p - a.p || a.nome.localeCompare(b.nome, 'pt');
  });

  return {fullD, fullC};
}

/* ---------------- HELPERS DE UI ---------------- */
const countryName = code => H.PAIS[code] || code || '';
const flg = (iso, code, title) => iso ? `<img class="flg" src="https://flagcdn.com/w40/${esc(iso)}.png" alt="" width="20" height="14" loading="lazy" title="${esc(title || countryName(code))}">` : '';
const nat = (iso, code) => `${flg(iso, code)}<a href="#/nacao/${esc(code)}" class="natcode" title="${esc(countryName(code))}">${esc(code)}</a>`;
const GRID_2025_SURNAMES = new Set([
  'arturo','alonso','hessels','verstappen','schiavincho','kerts','van lotter','bottas',
  'korilev','sarran','figguler','sampieri','vincel','becinu','giardini',
  'melaise','valsecchi','joebbes','raikkonen'
]);
const GRID_2025_CONSTRUCTORS = new Set([
  'ferrari','aston martin','haas','toyota','red bull','sauber','alpine',
  'alphatauri','alpha tauri','williams','mclaren'
]);
const isActiveF1 = p => Boolean(p && !(norm(p.n || '').trim() === 'leonor' && norm(p.s || '').trim() === 'smith') && (p.camp === 'ativo' || p.ativo || (X.activeP && X.activeP.has(p.id))));
const isActiveCons = c => Boolean(c && (c.camp === 'ativo' || c.ativo || (X.activeC && X.activeC.has(c.id))));
const champCls = x => x?.camp === 'ativo' ? 'ch-a' : x?.camp === 'ex' ? 'ch-x' : (x && (X.activeP?.has(x.id) || X.activeC?.has(x.id)) ? 'act-cur' : '');
const pRaw = p => p ? `${(p.s || '').toUpperCase()}${p.n ? ' ' + p.n : ''}`.trim() : '—';
const pFullNormal = p => p ? `${p.n ? p.n + ' ' : ''}${cap(p.s || '')}`.trim() : '—';
const pName = p => esc(pRaw(p));
const pLink = (id, short) => { const p = X.P[id]; if (!p) return esc(id || '—'); return `<a href="#/piloto/${p.id}" class="${champCls(p)}">${short ? esc((p.s || '').toUpperCase()) : pName(p)}</a>`; };
const pCell = id => { const p = X.P[id]; if (!p) return '—'; return `${flg(p.iso, p.nac)} ${pLink(id)}`; };
const cLink = id => { const c = X.C[id]; if (!c) return esc(fmtConsName(id || '—')); return `<a href="#/construtor/${c.id}" class="${champCls(c)}">${esc(fmtConsName(c.nome))}</a>`; };
const cCell = id => { const c = X.C[id]; if (!c) return '—'; return `${flg(c.iso, c.nac)} ${cLink(id)}`; };
const eLink = id => { const e = X.E[id]; if (!e) return esc(fmtEngName(id || '—')); return `<a href="#/motor/${e.id}" class="${champCls(e)}">${esc(fmtEngName(e.nome))}</a>`; };
const eCell = id => { const e = X.E[id]; if (!e) return id === '—' ? '<span class="muted">Não houve</span>' : '—'; return `${flg(e.iso, e.nac)} ${eLink(id)}`; };
const gName = g => g.nome.replace(/^GP (da|de|do|dos|das) /, '');
const gLink = (id, txt) => { const g = X.G[id]; if (!g) return esc(id); return `<a href="#/gp/${g.id}">${esc(txt ?? g.nome)}</a>`; };
const gCell = id => { const g = X.G[id]; return g ? `${flg(g.iso, '', g.nome)} ${gLink(id)}` : esc(id); };
const posCls = p => p === 1 ? 'hl1' : p === 2 ? 'hl2' : p === 3 ? 'hl3' : '';
const initials = p => ((p.n || '')[0] || '') + (p.s || '')[0];
const NAT_COLORS = {ITA: '#C8102E', GBR: '#012169', ALE: '#222', FRA: '#0055A4', AUT: '#C8102E', AUS: '#00843D', BRA: '#009739', ARG: '#5DA9E9', JAP: '#BC002D', FIN: '#003580', LUX: '#00A1DE', CHL: '#D52B1E', ESP: '#C60B1E', HOL: '#FF6A13', SUE: '#006AA7', EUA: '#3C3B6E', CAN: '#D80621', SUI: '#D52B1E', BEL: '#C8A200', MON: '#CE1126'};
function driverBodySVG(helmet, suit, height = 172) {
  const h = helmet || {base:'#176AC7', stripe:'#FFFFFF', visor:'#111827', style:'classic', num:''};
  const s = suit || {main:'#176AC7', sec:'#1E293B', accent:'#FFFFFF', gloves:'#111827', boots:'#111827', style:'classic'};
  const main = s.main || '#176AC7', sec = s.sec || '#1E293B', acc = s.accent || '#FFFFFF', glv = s.gloves || '#111827', bts = s.boots || '#111827', st = s.style || 'classic';
  const hb = h.base || main, hs = h.stripe || acc, hv = h.visor || '#111827', hst = h.style || 'classic';

  let hDeco = '';
  if (hst === 'classic') hDeco = `<path d="M36 22 Q50 18 64 22 L64 27 Q50 23 36 27 Z" fill="${hs}"/>`;
  else if (hst === 'diagonal') hDeco = `<path d="M35 30 L58 10 L64 14 L41 34 Z" fill="${hs}"/>`;
  else if (hst === 'top') hDeco = `<path d="M40 10 Q50 6 60 10 L58 16 Q50 13 42 16 Z" fill="${hs}"/>`;
  else if (hst === 'star') hDeco = `<polygon points="50,11 52,16 57,16 53,19 54,24 50,21 46,24 47,19 43,16 48,16" fill="${hs}"/>`;
  else if (hst === 'check') hDeco = `<rect x="42" y="12" width="5" height="5" fill="${hs}"/><rect x="52" y="12" width="5" height="5" fill="${hs}"/><rect x="47" y="17" width="5" height="5" fill="${hs}"/>`;

  let sDeco = '';
  if (st === 'classic') sDeco = `<rect x="33" y="48" width="5" height="44" fill="${acc}"/><rect x="62" y="48" width="5" height="44" fill="${acc}"/><rect x="38" y="88" width="24" height="5" fill="${sec}"/>`;
  else if (st === 'chest') sDeco = `<rect x="30" y="56" width="40" height="12" fill="${acc}"/><rect x="30" y="68" width="40" height="4" fill="${sec}"/>`;
  else if (st === 'chevron') sDeco = `<polygon points="30,52 50,70 70,52 70,62 50,80 30,62" fill="${acc}"/>`;
  else if (st === 'split') sDeco = `<rect x="50" y="46" width="20" height="48" fill="${sec}"/><rect x="48" y="46" width="4" height="48" fill="${acc}"/>`;

  const w = Math.round(height * 0.56);
  return `<svg class="drv-body-svg" viewBox="0 0 100 180" width="${w}" height="${height}" aria-label="Piloto personalizado">
    <!-- Pescoço / Balaclava -->
    <rect x="43" y="37" width="14" height="11" rx="3" fill="#1f2937"/>
    <!-- Ombros e Braços (Macacão) -->
    <path d="M29 48 C21 50 16 58 15 74 L13 96 L23 97 L27 72 L31 66 Z" fill="${sec}" stroke="#111827" stroke-width="1.6"/>
    <path d="M71 48 C79 50 84 58 85 74 L87 96 L77 97 L73 72 L69 66 Z" fill="${sec}" stroke="#111827" stroke-width="1.6"/>
    <!-- Tronco (Macacão) -->
    <path d="M30 47 Q50 43 70 47 L68 96 L32 96 Z" fill="${main}" stroke="#111827" stroke-width="1.8"/>
    ${sDeco}
    <!-- Zíper central e Cinto -->
    <line x1="50" y1="47" x2="50" y2="95" stroke="rgba(0,0,0,.35)" stroke-width="1.2"/>
    <rect x="32" y="88" width="36" height="6" rx="2" fill="${sec}" stroke="#111827" stroke-width="1.2"/>
    <rect x="45" y="88" width="10" height="6" rx="1" fill="${acc}"/>
    <!-- Luvas -->
    <path d="M13 95 L23 96 L24 108 C24 112 19 114 15 112 C12 110 12 104 13 95 Z" fill="${glv}" stroke="#111827" stroke-width="1.5"/>
    <path d="M87 95 L77 96 L76 108 C76 112 81 114 85 112 C88 110 88 104 87 95 Z" fill="${glv}" stroke="#111827" stroke-width="1.5"/>
    <!-- Pernas (Macacão) -->
    <path d="M32 95 L49 95 L47 152 L31 152 Z" fill="${main}" stroke="#111827" stroke-width="1.8"/>
    <path d="M51 95 L68 95 L69 152 L53 152 Z" fill="${main}" stroke="#111827" stroke-width="1.8"/>
    <rect x="32" y="100" width="4" height="50" fill="${sec}" opacity=".85"/>
    <rect x="64" y="100" width="4" height="50" fill="${sec}" opacity=".85"/>
    <!-- Botas de corrida -->
    <path d="M30 151 L47 151 L48 167 C48 171 42 173 32 173 L24 173 C21 173 21 168 25 165 L30 160 Z" fill="${bts}" stroke="#111827" stroke-width="1.6"/>
    <path d="M53 151 L70 151 L70 160 L75 165 C79 168 79 173 76 173 L68 173 C58 173 52 171 52 167 Z" fill="${bts}" stroke="#111827" stroke-width="1.6"/>
    <line x1="25" y1="170" x2="47" y2="170" stroke="${acc}" stroke-width="1.6"/>
    <line x1="53" y1="170" x2="75" y2="170" stroke="${acc}" stroke-width="1.6"/>
    <!-- Capacete -->
    <path d="M34 26 C34 11 41 6 50 6 C59 6 66 11 66 26 C66 36 60 40 50 40 C40 40 34 36 34 26 Z" fill="${hb}" stroke="#111827" stroke-width="1.8"/>
    ${hDeco}
    <path d="M38 22 Q50 19 62 22 C63 26 62 30 60 32 Q50 30 40 32 C38 30 37 26 38 22 Z" fill="${hv}" stroke="#e5e7eb" stroke-width="1.2"/>
    <path d="M41 24 Q50 22 59 24" stroke="rgba(255,255,255,.45)" stroke-width="1.4" stroke-linecap="round" fill="none"/>
    ${h.num ? `<text x="50" y="75" text-anchor="middle" font-family="Archivo,sans-serif" font-weight="800" font-size="11" fill="${acc}" stroke="#000" stroke-width="0.4">${esc(h.num)}</text>` : ''}
  </svg>`;
}

function teamCarSVG(cor = '#176AC7', size = 84) {
  const c = cor || '#176AC7';
  const h = Math.round(size * 0.56);
  return `<svg class="team-car-svg" viewBox="0 0 120 68" width="${size}" height="${h}" aria-label="Carro da equipe">
    <ellipse cx="60" cy="59" rx="50" ry="4.5" fill="rgba(0,0,0,.16)"/>
    <!-- Asa traseira -->
    <rect x="7" y="18" width="12" height="14" rx="2" fill="#1f2937"/>
    <rect x="9" y="20" width="8" height="4" rx="1" fill="${esc(c)}"/>
    <path d="M16 32 L24 38 L20 40 L13 32 Z" fill="#111827"/>
    <!-- Chassi / Carroceria -->
    <path d="M18 35 L34 25 L54 25 L66 32 L104 39 L107 43 L92 47 L22 47 L16 42 Z" fill="${esc(c)}" stroke="#111827" stroke-width="1.6" stroke-linejoin="round"/>
    <!-- Faixa aerodinâmica lateral -->
    <path d="M36 33 L74 37 L96 42 L34 42 Z" fill="rgba(255,255,255,.22)"/>
    <!-- Airbox e Halo / Cockpit -->
    <path d="M44 25 L50 18 L57 25 Z" fill="#111827"/>
    <path d="M54 27 Q62 24 68 31 L63 33 Q58 29 53 31 Z" fill="#1f2937" stroke="#e5e7eb" stroke-width="1"/>
    <!-- Capacete no cockpit -->
    <circle cx="56" cy="28" r="3.4" fill="#f8fafc" stroke="#111827" stroke-width="1"/>
    <!-- Asa dianteira -->
    <path d="M100 41 L114 43 L113 48 L96 48 Z" fill="#1f2937"/>
    <path d="M103 43 L112 44.5 L111.5 46.5 L102 45.5 Z" fill="${esc(c)}"/>
    <!-- Rodas (traseira e dianteira) -->
    <circle cx="29" cy="46" r="11" fill="#111827" stroke="#374151" stroke-width="1.5"/>
    <circle cx="29" cy="46" r="6" fill="#334155"/>
    <circle cx="29" cy="46" r="2.3" fill="${esc(c)}"/>
    <circle cx="91" cy="46.5" r="10.2" fill="#111827" stroke="#374151" stroke-width="1.5"/>
    <circle cx="91" cy="46.5" r="5.5" fill="#334155"/>
    <circle cx="91" cy="46.5" r="2.2" fill="${esc(c)}"/>
  </svg>`;
}

function engineSVG(cor = '#374151', size = 80) {
  const c = cor || '#374151';
  const h = Math.round(size * 0.84);
  return `<svg class="engine-icon-svg" viewBox="0 0 100 84" width="${size}" height="${h}" aria-label="Motor">
    <!-- Cornetas de admissão (V8/V10) -->
    <rect x="24" y="10" width="9" height="12" rx="2" fill="#94a3b8" stroke="#1e293b" stroke-width="1.4"/>
    <rect x="38" y="10" width="9" height="12" rx="2" fill="#94a3b8" stroke="#1e293b" stroke-width="1.4"/>
    <rect x="53" y="10" width="9" height="12" rx="2" fill="#94a3b8" stroke="#1e293b" stroke-width="1.4"/>
    <rect x="67" y="10" width="9" height="12" rx="2" fill="#94a3b8" stroke="#1e293b" stroke-width="1.4"/>
    <!-- Tampa de válvulas -->
    <rect x="19" y="21" width="62" height="9" rx="3" fill="${esc(c)}" stroke="#111827" stroke-width="1.6"/>
    <!-- Bloco principal do motor -->
    <path d="M16 30 L84 30 L88 46 L82 64 L68 72 L32 72 L18 64 L12 46 Z" fill="#475569" stroke="#111827" stroke-width="1.8" stroke-linejoin="round"/>
    <!-- Coletor lateral / Escapamento -->
    <path d="M12 40 L5 43 L5 55 L14 57" fill="none" stroke="#cbd5e1" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M88 40 L95 43 L95 55 L86 57" fill="none" stroke="#cbd5e1" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <!-- Engrenagem / Virabrequim central -->
    <circle cx="50" cy="50" r="14" fill="#1e293b" stroke="#cbd5e1" stroke-width="2"/>
    <circle cx="50" cy="50" r="7" fill="${esc(c)}" stroke="#f8fafc" stroke-width="1.5"/>
    <circle cx="50" cy="50" r="2.5" fill="#f8fafc"/>
    <!-- Parafusos e detalhe metálico -->
    <circle cx="26" cy="40" r="2.2" fill="#cbd5e1"/>
    <circle cx="74" cy="40" r="2.2" fill="#cbd5e1"/>
    <circle cx="26" cy="60" r="2.2" fill="#cbd5e1"/>
    <circle cx="74" cy="60" r="2.2" fill="#cbd5e1"/>
  </svg>`;
}

function helmetSVG(h, size = 68) {
  if (!h) return '';
  if (h.img) return `<img class="helmet-img" src="${h.img}" alt="Capacete" width="${size}" height="${size}">`;
  const base = h.base || '#176AC7', stripe = h.stripe || '#FFFFFF', visor = h.visor || '#111827', style = h.style || 'classic', num = h.num || '';
  let deco = '';
  if (style === 'classic') deco = `<path d="M16 42 Q48 34 84 44 L84 52 Q48 42 16 50 Z" fill="${stripe}"/>`;
  else if (style === 'diagonal') deco = `<path d="M14 54 L66 18 L78 24 L26 60 Z" fill="${stripe}"/>`;
  else if (style === 'top') deco = `<path d="M26 16 Q50 10 74 22 L70 30 Q48 20 28 24 Z" fill="${stripe}"/>`;
  else if (style === 'star') deco = `<polygon points="44,20 47,29 56,29 49,34 51,43 44,38 37,43 39,34 32,29 41,29" fill="${stripe}"/>`;
  else if (style === 'check') deco = `<rect x="26" y="22" width="10" height="10" fill="${stripe}"/><rect x="46" y="22" width="10" height="10" fill="${stripe}"/><rect x="36" y="32" width="10" height="10" fill="${stripe}"/>`;
  return `<svg class="helmet-svg" viewBox="0 0 100 84" width="${size}" height="${Math.round(size * 0.84)}" aria-label="Capacete">
    <path d="M14 50 C14 22 34 10 58 12 C78 14 88 28 88 48 L88 60 C88 68 80 72 68 72 L24 72 C16 72 14 66 14 58 Z" fill="${base}" stroke="#1f2937" stroke-width="2.5"/>
    ${deco}
    <path d="M52 34 L86 36 C89 40 89 48 86 53 L54 53 C49 48 49 39 52 34 Z" fill="${visor}" stroke="#e5e7eb" stroke-width="1.6"/>
    <path d="M56 38 L80 39" stroke="rgba(255,255,255,.45)" stroke-width="2" stroke-linecap="round"/>
    ${num ? `<text x="33" y="64" font-family="Archivo,sans-serif" font-weight="800" font-size="14" fill="${stripe}" stroke="#000" stroke-width="0.6">${esc(num)}</text>` : ''}
  </svg>`;
}
const pBadge = (id, size = '') => {
  const p = X.P[id];
  if (!p) return '';
  if (p.avatar) return `<span class="badge ${size} badge-photo" style="--c:${NAT_COLORS[p.nac] || '#176AC7'}" aria-hidden="true"><img src="${p.avatar}" alt="${esc(pFullNormal(p))}"></span>`;
  return `<span class="badge ${size}" style="--c:${NAT_COLORS[p.nac] || '#176AC7'}" aria-hidden="true"><span>${esc(initials(p).toUpperCase())}</span></span>`;
};
const yrs = a => (a || []).join(', ');
const zP = x => X.P[x] ? pCell(x) : `<span>${esc(x)}</span>`;
const resolveEid = engRaw => {
  if (!engRaw) return null;
  const nm = fmtEngName(engRaw);
  const k = norm(nm);
  if (X.E?.[engRaw]) return engRaw;
  if (X.engByNorm?.[k]) return X.engByNorm[k];
  const slug = k.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (X.E?.[slug]) return slug;
  return null;
};
const parseTeamEngine = (raw, fallbackCid = null, z = null, year = null) => {
  const cleaned = normalizeRawTeamStr(raw);
  const kAll = norm(cleaned);
  let consStr = cleaned, engStr = '';
  if (cleaned && !WORKS_SINGLE_TEAMS.has(kAll)) {
    for (const ek of KNOWN_ENGINE_KEYS) {
      const suf = ' ' + ek;
      if (kAll.endsWith(suf) && kAll.length > suf.length) {
        consStr = cleaned.slice(0, cleaned.length - suf.length).trim();
        engStr = fmtEngName(ek);
        break;
      }
    }
  }
  let cid = (fallbackCid && X.C?.[fallbackCid]) ? fallbackCid : resolveCid(consStr || cleaned, z);
  if (cid && String(cid).startsWith('raw:')) cid = null;
  if (!engStr && cid && year && X.seasonTeamEngine?.[+year]?.[cid]) {
    engStr = fmtEngName(X.seasonTeamEngine[+year][cid]);
  }
  const cObj = cid ? X.C?.[cid] : null;
  const cName = cObj ? fmtConsName(cObj.nome) : fmtConsName(consStr || cleaned);
  // Não duplica se o motor for igual ao nome do construtor (equipe de fábrica, ex: FERRARI, TOYOTA)
  if (engStr && norm(engStr) === norm(cName)) engStr = '';
  const eid = engStr ? resolveEid(engStr) : null;
  const eName = eid && X.E?.[eid] ? fmtEngName(X.E[eid].nome) : (engStr ? fmtEngName(engStr) : '');
  return {cid, cName, eid, eName};
};
const teamEngineHTML = (raw, fallbackCid = null, opts = {}) => {
  const {flag = true, z = null, year = null} = opts || {};
  if (!raw && !fallbackCid) return '—';
  const {cid, cName, eid, eName} = parseTeamEngine(raw, fallbackCid, z, year);
  const cObj = cid ? X.C?.[cid] : null;
  const flagHtml = (flag && cObj) ? `${flg(cObj.iso, cObj.nac)} ` : '';
  const cHtml = cObj
    ? `<a href="#/construtor/${cObj.id}" class="${champCls(cObj)}">${esc(cName)}</a>`
    : (cName ? `<span>${esc(cName)}</span>` : '—');
  const eHtml = eName
    ? (eid && X.E?.[eid]
        ? ` <a href="#/motor/${eid}" class="eng-link">${esc(eName)}</a>`
        : ` <span class="eng-link">${esc(eName)}</span>`)
    : '';
  return flagHtml + cHtml + eHtml;
};
const zC = (nome, cid, opts) => teamEngineHTML(nome, cid, {flag: true, ...(opts || {})});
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
  const alias = {
    catherham: 'caterham', caterham: 'caterham',
    'aston motorsport': 'aston-martin', 'racing pnt': 'racing-point',
    porshe: 'porsche', porsche: 'porsche',
    montreau: 'montreau', 'repco int': 'repco', repco: 'repco',
    dams: 'dams', jaguar: 'jaguar', dallara: 'dallara',
    'muller rt': 'muller', 'muller audi': 'muller', muller: 'muller',
    tyrell: 'tyrrell', tyrrell: 'tyrrell', modena: 'modena',
    steiermark: 'steiermark', montverdi: 'montverdi',
    cooper: 'cooper', 'kurtis-kraft': 'kurtis-kraft', 'kurtis kraft': 'kurtis-kraft',
    'alpha tauri': 'alphatauri'
  };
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
const cRawName = ref => X.C[ref] ? fmtConsName(X.C[ref].nome) : fmtConsName(String(ref || '').replace(/^raw:/, ''));
const cLinkAny = ref => X.C[ref] ? cLink(ref) : `<span>${esc(cRawName(ref))}</span>`;
const cCellAny = ref => X.C[ref] ? cCell(ref) : `<span>${esc(cRawName(ref))}</span>`;
const pRawAny = ref => X.P[ref] ? pRaw(X.P[ref]) : String(ref || '—');
const pLinkAny = ref => X.P[ref] ? pLink(ref) : `<span>${esc(ref || '—')}</span>`;
const pCellAny = ref => X.P[ref] ? pCell(ref) : `<span>${esc(ref || '—')}</span>`;
const zG = n => { const id = X.Gn[GAL[norm(n)] || norm(n)]; return id ? `${flg(X.G[id].iso, '', X.G[id].nome)} <a href="#/gp/${id}">${esc(n)}</a>` : esc(n); };
const yLink = y => H.Z?.[y] ? `<a href="#/temporada/${y}">${y}</a>` : (+y === 2025 ? `<a href="#/temporada-2025">2025</a>` : String(y));
const pct = (a, b) => b ? fmt(a / b * 100, 1) + '%' : '—';
const SIG_B64 = {"thomas suzon":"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","borus ericsson":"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","cooper hill":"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","zenen strandsmoort":"iVBORw0KGgoAAAANSUhEUgAAADEAAAAxCAYAAABznEEcAAAEBklEQVR42t3Ze2iVdRgH8M9y0nWyUZiMwDAxpJJhlklWggaxilGEBDIYapmkhoxsWYFWdGWSImkkIkjRKpjkwqjoYiv/SMIisaQLkoWUEkmhQrX+8AleDud9d27v0fnA4bzn/V2/z+37/H6nobW11UiXs5wBcjqD2IBnsBVDWJzWseE0cqdmTMEinMD8gvYhNJxKS6zETmxOab8NH2Av5hUB0Iy3ToU73RgusQhPxe8jRfr1YyymprRPxOPoqIc7NWMF9uPdUNDBRPvtOIqP43dXbHAtfkuZ80H8jk1ZC9cCxEr0YBm2ZPT7C+fH83L8hDcz+rfjB3wz3AYaK9j0XRiPQ7HIlnCXLHkkAWA93sFARv87sAc/lrKhUkF0YgH2ZaW6FFmR0PjmCNq5Gf1nRZyULFkg5mIyDuCzyNflyj04jm+xDs/F+xbMxGCRMR+Vu0gWiNerjJWb4ntdfB6NwBYWHRwJjN2Gl/ECVicASMRHpdKKSdUEdikyEAQGM4LEduAX/Iul+BDjMDoY+myMCittS/GEiyIp7EpmwjzKjnl4JaXtqgBzOAL8i5R+z2JacEQP/gx3vD/4ZqDaFJslLaHVpDyAc0PD07FqOPLCQ/HdgRcjpU8MBQ3kXQC+hrvjeVuUEjPwc8IdDpdIoFdELO2PeXcHmKV5glgT6fgfzI6S4bsyxk+LKva8yFx74n1PKGErrscNYZ2jtQbxfSKIfy1z7Fi8ijfwUkHb+kgKGwreb8LCWsTElND4mnChvjLHTw4/b8OcFOY+UASAQkavlCd24M4w6bUVAHgaF2A7nkjpcy+ezygOK85OC9AbZTcswedljJ+DJ3HdMP2O45yUtsORIMoGsTzMvy4AXBrpb22J42dGeu0rAcCqFAATcWshgFLd6TEcC/N+nTBnqQD+Z9begkNSMbkcfxR534VP09ZsHGbC7sgQXxWk0tXDbGZ25PllEfS7SwB7YWSnWQXkOT9c9uJKTnYbcV8RjWwZZjP9cTzdUAVRwpXB0A9XWooPhh8XajcriLujNlocp75y5JawOEyI+uhQKQDSQHQWAdARJLY3Y67eKjinK6zQjy8juKs6FBVqe3xUk7tyKtv7o0TZGGfrmhyK/k48j4tSYmdOAOYGYzcWib+KLXFJQdHW5eR9aF7SJ+VqshpLJPP4zTkCGCPjbrVaEGMSQfpejhZoxzW1mqzQnaZGTHTLVyYEL9QcxPS43VuSM4BP4mBTM6n3/xPtEQdv13LSev9TNKnWAOoNYqHKrkJPGxBXxzngyEgG0Z4nadYDRBvez3OBeoDozLF4rBuIlrwXqAeI0WcCiBN5LzCqqakp7zWO4TIn/6QcsZY4iKaR7k77JC5/RzrZDeU1+X/Fbs244IPrPgAAAABJRU5ErkJggg==","manuel bordossi":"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","collin asmarth":"iVBORw0KGgoAAAANSUhEUgAAAD4AAAAoCAYAAACmTknCAAAE3klEQVR42uWae2iVdRjHP1O7WE2zldtO1tJpBXMyzUzKyO6ypJpYnjnCkuYqRi3sYivCqKjIy5i2GkjY7I52WVOiEFfMFDPJtlFJYMtL6yLVokAJ6p/voYcf533P+56dczjHPfDyvu95n9/l+3ue5/s8vx8nLxKJMBRlGENURqSp3+nAWOA3YDRwCOg+noG/LLCtwG7zexnQDNybLcDzUhTj83VFE+jdDqw/HmI8ArwrK0cDhkDOu/p8YAFQFVB/L3B9rrP6c8BR4JaA+iuAm4D+XLb4j7LyzgC6tUBdNrl4ssAfAq4FegLq92Uj6LDAa4HeEKABPtJ9vPigCGjIpRivAWYBm5Mc5yLgWeCPXCO384BFSY5xH7BR9xdzCfgu4Okk+x8NfKfnW7OJ1RMBf10TDio3OO/lCo964DKPNmOzDfgUoAv4PkR/zeb5TLUHOOjT5h5gTDYBXwq0hOirUXEckxt1r1fuxzC8lZ9U8p6dDcD3JkFmFUCHnu/WTu02jXG+fp+mhbC1/nBgAPgm4Dhz0pXHpwBvhOynEig27+/oPlJV3pV6XwksBKYClwJPaZGrtHB+Ug6sEUF+mA6L1wLrErSbbJ4bFNs1ei+W+7YA9xvQhbLwLnnASHHAcmAr8LMzRqvAApSo9H3L8ZiUAR+jIuNXD/3x2lP3GGLqA0qBH/TbDOBO4BhQbdr2C+BUAZgDrAU69f1Uo7saWGJObRYKcIXP3KycrkWOyss+Bf614TQ8Pz/fNugFbvbobBnwF/CesfQO4BKgCdhnssAZsmib2Z1tAv4BtojxT1C6tOHyicrajSLXHeKatSp+2oF8hyztXr8aOEnzHAFsV9l8IrDfptthTj79wAN0g05Otum9VPfdeu4AvgTmaiHKNPGYTAJWmdS4GrjDGSOW8h4Gjki/BXgFmClPOwDsiVNVdgAny7qd0uszXlrpHntZcpsXZwNxjvbRTarCChW/1SKmmGtHdRKzSvdiJ1bf1nOnFmQUcJWzsJvV/yRgscKiTQtUKQ9y2b1Ciz/Xw2AXytPK/FjdJZcJmsBj2lkdEyh0ktIr9n4AeEnWWazy9lFzSrNExIQsXqsJWZmmxd0PXKMyd57GGwDGOfrtwPva+PjJmnigXeBFzrcS4HlNfqshlUe0U5sh69TLG17V979NzDUCeXGs4MpnIp/twOWmzQJ5R0zqFOOLVPQkkm+9PrinrD1OqorJxcCTwJtyyV/Mt2e0sof5/wi5HPhKWeL3AAx8EHhCCx1PipTvZwNfh8harcbbfAuYycALwCla0aNKCxs8KqaJYvnDet+ksrVGXjDgM6kLxB/nAqf56F2t/gqTTNkThGOcvLE7nsUzIUUqZ1/T5SftygDbEvTX73OOsEzc0mU2TRkHvkIxWhfg4ONjufYhD52J8piVyUwkE8ArFCYHVCcMJNB/UFZc6vG9TBllUOJWbqmWncCfskq3Ys1P9ogUl3sUUaXKMGnZnQ1WqoAClaQzQ7Rbp5phi1NAjRL5NaVykqkEHgWuk3XDuGJEqarUhEGBssP6VLh1uoDPVvHfrDwfNv6vAM4yu8MSpcLH0xmDgyG3RlmoLQBheTF3l5h5FvC5KriMSDIWnw7cZXZRycoGU4N/keliIqzFC3TtI8clrMWPDNLKWSND9l9P/wHwSgUy9kaH/gAAAABJRU5ErkJggg==","denny hulme":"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","pierre bordeaux":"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","aarden sayn":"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","carlos amaneli":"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","benu constanca":"iVBORw0KGgoAAAANSUhEUgAAAFUAAAAsCAYAAAAU2PRTAAAHGElEQVR42u2ae5BOZRzHP8sSZVk2l5atXJakhIS0WbmMtiWXWi1JdnQbYUpMqiVF6EbJGEqTZN0KXcZEmJBJ0oUQIrYbm8u4FNtadvvj/Z7pmTPvOe/9lfX+Zs685znPOed5nu/zu3x/v/PGJScnE5PwSrkYBNEFdRdQLwZReEE9BKTFIAovqFuAhVGax03Am2UF1HiXvr+jNIdMoCfww8WgqceAxAiPXx1IAh4CflO7TGvqtiiM/zWQqvPT2sgyraknIjz2POBRo13hYvCp5YESo31Evz8CZ4CaQCHQLsjAtBz4zLh2aRjWUwrERRnDq4HJQC1gH1DiBuo/QEUFkb7AtaJZdqkH/B7gRJ4AHjbaNYFrQlxc8yDAaA2sNRTGH2kMNAAqAclSvOcU2JOAIjfzLwHGAGOBXAdACQLQJsABm3uZLcsIRQJlD6uADcCTtusv2zbfkmdlmUOBFcCHwAzgEyAdOCkautMN1CrAEOAloFoYzeUDYITRHiRrKA7T+98AbgGu1FEqQExJB7oBBcBxW18v/T4G1ND8SoHuQGVguHHvbfqdaSpJ+YSEBKfJXQ/sUQLQVOehSluxiu3GtQ4ynXhgRwjv7qCFTZU76Q+8DmRp7qd1WEGxVGzjC2nccmAaMA74GMgWsA2Ar4D79GxPMZbDwE7gr0ACVQWpeTmpdjhkrMi+JVU1xmyb9gYjfWWS+TqOA18CK9X/mkACSLGtqYVS8mHAdwLxc6AVkCEgW8vvzwsl+p8EiuTEz4W44PrAzdp1S7rKr90OrPdihoHIdaJnQ41r/YBRRruhNq6qwC8WmBny89nAHcBe4FMgDxig/lbS9m9C5alFWmgicEkIC75cWtQWeNu41knn3RUIvaXFKT7ePVSU7m7grJdxTekOLNVmHpQL6gFMUt8WgTlYmd1moAvwvbTXb97uBmqxjvLyP4OAxX680x5NXwFeBG7QRFEASJXJbRY4BcYzE4DeQG0FNrskKrXdLlDXiCNaMhfIsQE6R3GiPfCrro+XJm4EOmvuTaRMT9l8f1jIf7H86gGZ/xxgndrm54KZ8jUd1U6wmVxDTbi/Iuc6vTdTY+wHphvP9JbmWjISeEB+15JpwEDgHuBbYIF8syV5xnmyaM8hBbAtwL0Kiqnyl22A3UBdjR+xNPUk8Iu0opKu7ZezH6J2F+AR4B3gRpnJBuMdE6VpKdqMOrpeUZvQD3hafZY0s80jX67I0tDJArQh8KA09KAKMgB3KtA01dh/yO3Ulk/soazwBWAZMEXkfZyNLkUE1ESDBZgccrGc/VXig8iEE4BThqa21MLyjGzpkKHNm7yMORGYpfP7bSkzeGquo3X+kTalPrBVGmilwDvVLhA9mmkkHh2U+eRqDj9FM/e3ovFhL9F/sujKArUbCPxNRg7/rvzSGfksRFOQ+a33MuYVGg/DOjJFZ9IU8NAmLdC9aUodmwvkxvKd62UZq4DnBXw/23hno11QKSd/VGyYnymz5IMAGimHXiiTailXsVz9p/RbCKyWyXmTHGCRIrfl216VaXc17tsl87WymluVVneU714oRSiVP50ezQpLnMsn6kaiEUVy5Ksd8v56OpoLxDgvHLWaYZ7+cM5tCkCpenaStN7OKoaJmi1QgWaH4kC23ECCrXCDjScXOVhMxDS1xCj9Od03GLgLWKII39rLPS0DLHYUAvOVff1slPSsSD5CLmaTwZ9TBO5l0vKjUohsl3FGa85EG1QrRS1xuGelzHOJfKhTSW5pAHM6rWJOpqiT5T7eF8mvZqSYOcrIvNVQV9holl1aRcr83aL/ORvATrLVxlsJMRhUFy2apoXPAZ4R64gToN20mYXiqsGktd3OB6gWjUrykfvPlX9zkr2iX/5KpoLcIaCPeGobaWonBZ2VqnUG+wk9Xb436qCaWZUvqeHStzYAUNeKNi0VfyzVphQKzMq2okkw0kI++M9IgRrvZ0HFF7BHXfoK/PBfMwTYCGVllqSJrO8JA5iWDFDqy/nQ1GNGEuDre3xbPxbixEtL5ZNzbICmKwWe6JB9BSOPK3GJqMT7eV9NH/3LfPTnqoa5Ak+lPEuVo41KHc1UsY6C0HyXzQhG+ig+HPm/gNrEx+6P8vH8PjzffqYomq+xlfosqaXiTEYE1pobSRoVDKhJPsi6k7RTHl6Ipwjt9slkoH4zIrTWqAAaCKhVHa73UjppSl35wVoqE77lZ9TPdtDeC078BdXpw199+UpEwvPkX7MCmMMYPAXoMgGoPfq7ccnh/FeYNgsaU432IjwF5qwA5/CeghZlEdQqLvcdwVNwtmSkA9fbHcQc8l0qSRe8+Sf5uHe8tDPfR1oajJy4WEGtI2o0g5j4bf4tXO5rhqdWGQM0QE1t76V/Ap4q1I4YVP6L+Tmls2hNFeXyB/D+R4aYBABqTMIk/wKTzaCADxdUJgAAAABJRU5ErkJggg==","jorgen muller":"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","daniel sannen":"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","santino ferrucci":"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","tomas andrada":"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","alexander wurz":"iVBORw0KGgoAAAANSUhEUgAAAEoAAAAnCAYAAACout71AAAFnklEQVR42u2aeWxVRRTGf0ArlKC4IJpClVZUlCiIIEiCQozIkggqagmLYowFrCUukIIKJqJAogERTNy3YNnUmJBGcUFBBaOiwQUUZXFpm2psIQ2LIPUPvpccJzP33vdCG2re+efOzH2zffcs3zl5rfLz88lKvLTOQnDsgGoExmSBipZ5eq7OAhUtFwBTsoYXD9TJwD9prFcOlPwPcOkDjEsKVD4wOE2gNgF7WjBApwB/AuOBzsDy1IuciElVAmoIcCrwK3Ai8FzEnAZt0BLlPilFJ2MdxUmAKgImAZuBhRrrIq0ZEJjzN/BXCwRpFTAd2KV+b9OONb1ngFuAtmbsd2AmcHNgzkHgyxYG0t3ADwaY7kCZNbs4jXpezyPO+DpgA7DCM+cQ0L4FgdQReFCuBaNNtyWNeg8BFRG/eQB4MhBFczI48KvAFc0ATA/gF+AJadDjDkjlIc4YAqrOtGs87z8CrvaM7wG6pnn464AJwIwML580yo4HJgJnAdMUeE4z768H5qfDo0YIcYDJwM7A3MtdrgG0AXanccnzgTfVPjMDkIYDJwXeTRNhTslUYJbp95S/TWnSG+kSTrvxLGmPT4aImLnrfRKx3wKnbzlaZQZAXQa8KGLsyyoK1P4CGOgQSoBtogUvZcLMN5p2QWDea8B6j/YMk0MPyb3AMtM/oGdnYHYGQHUH9gH1Hk0tBNbKtK913r8A3KV2ScC9xAJlL/+x5/0a4BExWDciDjZmi2P/y4GxQC9pwiBFHIBaz5yvE4Ll06alRks6iDxbqQeWGK1cFpd6RfGoAuBz0+8icMqB7zTWzryfBOwAtnh8xU9ylJ8Cc/S1y/Qh5gb275UApDrgUs/4AWC/oSyubHHWGCftW58UqI6mPQa4R+2x8j2dgG/Nb2y7FigFfnRM7WcdrL8I6+vAywLsPeNQXVkh/5OSTgF/2sNj3hMU0Ra4xNFEbVd2imCXJwHK+qTOwEjgeyWL3TzzGx2GO91Qi3kCaA3QV+HY+sFFQHWEtrztZAW3e2jFxoCW1QmoosDaewPjOzW3JA4oSxanA3nAhcBTMRp5hxxipQ64TeH2XRPtrBOfr1Tnfq1xkbPuJcAfCuGp0L7Sk3qs9VQ8qsz5bwz4tIaID/Q0cJPLB12gahxqEFfZ3Gcix3iZ3lRgqEll+gJ3mjkjZbIz5Z+KZIZWZgjsi9UfJf9nZZCH4y01/udg4Mz1qoJEyQ3A6CigLEHLTeBM98v8KpQSdAUeVpqQa4jkNjNnrnxVKmvfoahopVC+zbqBkLyjDzNMeVqVuWxICmPuVe8S2RyHhK0L0ISQ5KkMc0Q+7BXjd/KkLXsdkOwFdkgzNjjr9tdzPXCGGL/7/gPD3TYBJzgAfBZx7rcS3K0hBNQIXTol1QkWq3LCs01sj8gUhht6UeWYUK4ownbgK/kmjMkXy+w6OPtOBK4y/QFpEtWaBL85FALqsGmfTrIS8Hanf7ZpD3XCcImHfTeadQ5Jo1cbIluts7im0rYZKg1tQkBZs2vvYd1xMtkx1z4yK4ArnYqEW6VYJw0ZomqANdf3PaT0cDMA1TrUse0paaQQNhuv9ABfwNE6+0LPnFzgHAHcTrWhWlGHVL1rk7NuN6c80hRS6ijOf8ApcMxmb5qLF4icpmQ2R0vG/YBzA3MqBM4qheO1ytFG66DblfWPFJsHeBR4tglBGqWI940dbGX+pDFMbBjgQyW46UijyOnWY3zwXQK9n770Vu3TFNJb914UZYcpL981ogYVJ1ub4PDdxKPygGuOMUilxm2UAef5QHKBqjOT52SwaXETmsNjyvUGAr8FEuRMpFAV1gZgsSdN8ppeT5VPVirXOZ6lVDSiprk2tPQgVWPazPEvS5p7wxxP/lNBViJ9VLn4ye4sLNFA5QK3ZiGJd+ZZSZrPZCUs/wIJ4jC6npe7UAAAAABJRU5ErkJggg==","marcelo damatta":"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","harry coman":"iVBORw0KGgoAAAANSUhEUgAAADoAAAApCAYAAABk+TodAAAEsklEQVR42uWafWhWVRzHP5uPTNOVxlg202mtFyolpLIotYhMI7BAeiMKpcz6QwicZdELRdgLRa6o1ps0h5V/pDXNXuiFWOWYZYuNRSaVOldsVhtradbWH8/30vF4nnufo/c5BvvBeO49z2+/c3739/b9/e5TVFFRwVCgYoYIZaz7C4HGAu95JnAVUA6UAO8Cb4ZW9D1gVAH3e14P8iFj7VWgGdgZynWnAZ0F3GsV8DFQb63fBKwLadEqoKlA+9wD1ElRFw0PmYzKgYEC7TM2RkmAl4ErQ2bd5gLs8SmwNIGnBqgMpWgG2JOy/PuBmXnyVoRS9Bhgf8ryx3nw/hZK0T5gd4qyZwCb/y/gxRTeAfzk4HkcGHMIsp9WjcyHLgO6Q5WX3bKqTdWHKNunZEwFdoSy6L6YODnLU+4VwDMe/OVASyhFR8fwjQbGe8idBTznwT8T+DaUoiP1ZF30M3Cxh1zfmnhuSGQ0IPd1Ua9nVjzW8xzdIRX9CyiK4dvnIdeH9xR1TcEU/Sehh+zxkPu3B+9Cgf6grvt7TBnygYcuhHVNDt4Tc9Tvw6WyuPISRz94bNLrWHsdmJ0j0aVN5wPfA2t8YVexZ8Kwi/9x+vzKwevTGtYAl+TB95TQ3F6XoiNi/nGMI5vWxPA3q2RM1/3JObLri8BLHopebZz5AmP9HEPO6cBHtreYik7Q5zK58Vrd36eDnqE4rTJAe6T4pYacScCvwAPA4oSHeDPQquvLgUeVmO5y8B6tc0XtXKOxfovywkRgI7Bc35W4FK0CPtDGJbLiILCL7MAsgnSDBsCYpIz8viGnHjgJmGKUq7MdOWChoSR6KHcCDwOTtdZq7PmNlCxW+zdgWLlaE4zHNLI5KO+Yio4HXgPe0f1sHfQVQcBWlY3t+n4YcKsRfxguNSg5lUYcllh812mEAjCfA0eem4Al8qLVZIdnldq7D5gDtBsW7VH2Pk/N/kGKmt3LF1IqVx3dD9Qaa0/K1ZqANq1NAT4B7gVKZYFOZcG7LZkfKmkAPGvBz7nAIuAGecgsYINc/U+y49J6GWeH0eptzgVcMnkChhmKgy7gBE0jOoHvgNu0yRtkB+AR+F8PzBNg/xHYaslsiJkuLFLHNFKHPR54W61ftR7wdIVVFB79Kikkue5RCRmvQa5Tq5hcr9hbraZ9DfCgBeyXA9t0b8PLNuO6X1YEWKma3QL8ISuNklFqtb5KTf1UQ8YW1erExntsjJKtwC/6u8NCSVGZectYu16utUX3kx0WNWmrMvMcXW8ygMcuYeGoVCwxQs2kbXrgzjnUsNLS0uj6IrKjSRe18N8rgz2Kk6R+dJ0y5QolrjpZzkWfKTyaVAO75HY9wJfk97piuPJIr9XQb7ddNw60f+4JwUYYwL5HLt6V0KatNGLMPEu+OHivw2vaXTGa5kuer4FTdf2Ial3SKOVwqQ1YYK3tdCma5gumDsGyiCYm8E9Iad+GfNq0/hQVbQduVKlZAVwL3J6Dd77iMGg/miYtVu19QjW2T8jFpnEEoIxVQtKkRg58e14HvKC46TBKWlkIRYsC/1ijTO3UAtW47lCKZghL3WTfgy4FTgul5JGw6BGjIfPzm38BXYgIVdBOwJwAAAAASUVORK5CYII=","michele alboreto":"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","adrien sommer":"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","marcus wickelhock":"iVBORw0KGgoAAAANSUhEUgAAAEwAAAAmCAYAAABu+H0XAAAEkElEQVR42u2abWiVZRjHf2vJTFylMxlnijqGY9hKTPMl8QWyrbB84cQSQ7aGSTI1nFYDaU4JRIg0/dBg6WiJQaKOjYoyYlKipKYuy2QUyxfmG06JUMzZh3MduLl5nvt5Pztsu76cc+7rebmf/3Nd/+t/3ffJiMViDJh7e2gAAm/2cD985hFADnAXyAJuAlfFlwt0mU7OzM7OdnujkcB84KzhmGXA6TQFahMwTADJAP4DeoBtAuB14GKYEbZLADPZ7TQDaRiwErgPvK/5JsoLfjWqlLzv4F/uEH2ptFygDPgd+EDzlQF/AJ3A2qg4rBRodjhmp3BClPYlMB542nBMA/AjsF0bfx5YDbySCtJ/C1hg8H8DTIgYrAZJn8fk4Q9p/lnAWKAWuKSMjwNKgLagYHmRFTkGXyFwDeiIEKydwFb5fgv4V/O/DQwCPtPAqgPuAZ9IeqZEVuwGZhr864GPIwRrMfALcF4ZO6J8rwb2A38pY/Mk4mt7Q4cNN/gqgT3AzxEC9jJQYTGeDyzRSH2ikHoN8F2Ic5gFHHYD2JvAKYP/EWA28ENEYK0ANlqM5wFxDay4yIiakO49A4hJqu91G2EvAVU2vrnCLdMM5+cDfwaY9CSgXht7Xfhyq6Lc48JTfq0QKAbOibC9rqW9q5TcIoD8Y+O/AewAVtn45wF/B3iIy/KGda3XCRxVXshSYLPPeywTmVIP7AvCYaOA74EnLcp3noD0nlaRrELaL48sAt61iKyTwAmF2zp9gFUsL3sMcNBrd2IH2FB5WCttFRewipNEaCN06wJEV55Ed9KOAVOV3z8Bz3m85jhgjUiQZASHUiULgG5DVUwWgR67PAeGBACrGBis/N6mgVXpEayYcOFFBaxQZUU5sEEBRdU7zYpANYnZGwHmdEZWEwDWKQ+5UPj0Uw9E/izQ5Dea3AC2VAEL4DfROpNkoh1a2trZoz7nUyUPCvAF8Jp8ny73O+jiGk8Azwi/NkUtXPXFs0OyDrbXwzW3CMf5nc95eWlJsOZIin7uslicld42ElN7yQ+lMup21ebcewZ9puqoB5p/vIGUu4FGpdXKkchyAmCOFKMDWgsVKWDVHs+1S8lO+SySAvKR5h9tc95xKfXlSqlfBLQ68NQLElX7SIH5XdNfLz2kqUJukuUY/Y1fsekohgMtylgRcMcwh7hc+1tSaBk+t9lUQrYi7m6Fcx4XIfyr/H5Ker425ZyTwBsOfWvSRorMOCxLPSk1vxE22mHtSrVuYLIC2BmLfrHRJVjThEZa6CXzuy951+Pxpga92uV62lxTU5zuEeY1j0cYGuzJLtqkEhK7Vr1ufgG7E0JFrZLKdtmhgS/yoO7TFrBMj8dnWfSLpZj3OReLkE4bsIJwWEeACCsQ4jeB9TVwobf5KswIG+Px+Appoq8pytxkLwJTSGyp3UonwPzqsHJpmb6in5nflGx0WN7RLbe/AwaJ9XS3IrdrALDELnO9wT+bxAbwhb6Ukl7+H4ZFy9MKvCNNdiaJldIVIiPaSWxb9SnLCPE/rrkkVjvb+zLph/mXza6+xFV29j9M79nT5GaSjQAAAABJRU5ErkJggg==","benjamin thompson":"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","cristian hurni":"iVBORw0KGgoAAAANSUhEUgAAAFQAAAApCAYAAACr1w7eAAAFw0lEQVR42u2aaWxUVRiGnxYEJbaVNGBbgQriQqiIWkREqqAGbNqgolBAEA3RalBRKUGtRgKSahUJbUT9YxGN4gpKNHVhCxJRNBWXihKhihUBbSENUo3gj743PTmeO53O1pk435+Zc+5Z7nnvt773puTk5JCUyElqhNfLA4YlAQ1fpgJVwNfADmApcN3/EdCUME2+ADgReN9xrTdQDLyQ1NDgZDlQ7wMmQJPAnBDD87wLpHcloN1DnFcK3BXk2JYYnaUKKExEDX0DeKYT41uAi2Nwlt8TzeQzgPnApE7uUQeMjvI5SoFHEgnQDGA68HiI++RG+Rz5iRSUhgArgKfD2CeafrQQWJNIgA4FpoW5z/4Q5mQEOW4xsM7qmx+vgK4HXo/APmeFMGdWEGNmA/dbfenAecBl8QZoKTAuQvucHMKcQ0GMGQTUWtp8GDgGbIonQEs7mRp1JJkB3Ak+VVZjEOuOVko21eofGU+JfbFq8kjJePm4AUBPYApwENgD7AJuB7YBXxhzsgRqIFkN3ArsBCYa/VeqiosLQC8E/gS2RHCPy4F+8sc7FURMudQCE+AS4LUAay4E9mm9fIHryUrgtBhiOAf4EPjOZfIDdTESMgioAE4AZujwLnKlxtE/Qb7Qz01MBe5We7KKBy8zWBRjpZzhgWlr6HCgNQIbDARmymS3BMgSihzpDorOd/rMOVcR3OMRrrJSpDOA92II5i1Y5I+poc8B74S5Qbl88ELgY4E5EbA5wit8wPS0c5/RzjP+D5N/36X2Tw6Nb4ghoD1pY9WcPjQzxEVnyTx7GP5xEfAQcLN8cqNhkqnARwHWe8L4fw7QbAS3l4AyoFJ9Ry0L+yaGYA5wETKplrksDnKxAuATHb4GeBN4RQBMEZgPA89LY3KBA4rKTUGyRpnyTduAH5Rv5tHOv861tLEE+CBGYFYAu4FXO4ryu4E7ZFINCiQX6HDdgF4y6bX8l5IbpTGrgYuADcDZ8nG9gT4a9wCwxOdG+wHHjShfSRtJ7Wn4TdJQgJ+NeYN1T7GQfFnaZNdFv1cgGSIdWoGtMq3mTmy6SP5zFPAb8JZxzTRZL0quMoLMeGCekvNi2vjXnsD3wJnSWFvmAsvCBOqaIEmW7eImnGR2t7S0NFd/q5x/vZiio524sZeBjcBYpWAbjGunAH8ZwaRQgHm+87AexCGgWnvXAZ8rn20UqEeBI8a61wN91R8K0bwYeFGuar1RXNgs2RK5rmf9gl/3MJ/qYG3qReVp+l8HbJZ2mvIYcJvRrtfvOLmbI8oAimUZlbRzqT2AP4BsYIGS9xZp8mzgU6tYaLDcgktO19hytc3s4l4Fz1rj4WcZZyMagGYp71wlNzFH/g/cpPIx4/9Ew+/1lnatkc9uMsZmCZzjKlk3WcTHPAtMBHhRgPteoZJ3jOFukPYBPKnqrda4do8AXh4OfddRSVmuGyqRjy0zTLvBUeGYJWJ//Y4RvddX7X/kc71c86AC2duOe7jPSrNQZrHUURAMNfx0g8zcDGTZ0vrpWjfTyoVPBX4Nh77rSDaKiGiVNlUpmUfR3ZZs2t8tFYocuVb95yvt6gN8aYxfBqTh/9FEvdUeDlxt+EFP1ho5ai+lPeVWeTtTAc87w4/Gta+kDCtDYZtCIVdyjXq6kLb34zgO6330sAO4kbbXKoflC/9WDlttVEEV0ly/d/sHrPY6Ry59g2H+01UcuCRPleIetU8yUrWUYAFJidDHYn208WeETuwuEIA4mKetPhVajWXq1fLHJsGzWYWI3/p+UqYHUATsjTWgACOU1vwShUR6u6P/QeBRH0sYK80foqBVIpcSdUlJgM8ZCxxpyggl+4F420y64OOH1DgHswj3G9P+dEyCd8mXJPEO6CQM8taQb+P1huMd0B2OvnSrokkCGqSMBJ7yqc6ak4CGloq5ZH88m1Q8A9rNp785CWho0kICSjwDujcJaOTEowUTTv4FoIo78pMpXMMAAAAASUVORK5CYII=","martin serrablian":"iVBORw0KGgoAAAANSUhEUgAAAGEAAAAjCAYAAACElmTEAAAFc0lEQVR42u2afWiVVRzHP4u0GeHKps1pLVNr4SxjiplWlrJGWSmt1Fb9YZkZMy1WWawyKBPshZHZ2xKDXpQMiyJmuF5kWuudhivKXDpdastNizCa2h/7PvDjcO5z7+69253rfmE855x7ds55ft/f67k3Izc3lzRSi+PSIjh2SJiUFlVqSTgLyDL9KcBqICctvu4jYQrwvdpjgRrgKeCEtPgSxtWxkpAHNAEjgN811gzsSMswbuQAi4E3YiVhq56jjODzeoEgzgYmpGDfucCFwDLgvVhJOASUAO+asb4pFN77wHNJWOd64LNuPvtlQD3wjvonAhwfoyXsM/1CYFuKCDhXZnxqEtba08n5NwMfAbvj3O8WoBX42Ixti8USzgH6BIyZ4NzimTtWcaM4yprTpM0POuNTpSnRsBcYmCABQ0KEWaP3sLhG7zcgzv2uArYH7sdNjKKRkAWMUSAO8GaEuUVAGdAY8uJ3AqeIiKXA8+bzX0TgmJDzHFHKfHKCJFwCVHvG7wVWeCx9CDBSriQMvrNfBJwO1Ho+uycaCUulmU1mbBhwMML8OmBRiLYsAlbKpAP8bNqN2qtPyJn+Eok/JkhCkWfsDKDBuOjtxjIqgKed+VcA002/BLjLSVrGSbFeiLdO+BAoBTaZsTABBdp51PNZoTSMIC2LYFXjgS9D9vhbVnQwAQIWRrCCy+WidgFviYQ79P5bgI1m7gwpxHr1HwDW6Vw2dT8PeDiRYu0Tj9+OFMhLgTa1G/S0seFrPYfKpyO/+5uzzst6zlf2Mkr96/TsB5xvisd4MBZY6+TsE7XXKmVMdVKGvcBwYIGZf5uC62ZTzD6hdvA+2cAS4JVkVMy1TkrXEGHeEpntQqOlbg6+Q1q22rg2F5uAa4FPVRhuBT5QP7hCWZCgK9rlcbubtdds7TFb/v8LYL/JpG4HqozC2SxrhiG3VDJJyrVFm1Pc+HCmsqccoNKU46s8hOYD/dW3bucR4HHj1hpE0sXAlcrGponYphjea77TX26sc4MZf9asNxK4X9beFyiQe8qQ1d4KvORkc4WmmD0M/ArcZOSQMAn5pp0tP+lDubQ324kBrQp2SJgTdfAaCTog+EUd+hvgB+BVjQ8C2p0irQ74w3OGo57sx2KnMpFMuVkk1EwpQJAYzNG9WIFxxfsVG1zXslFnxpBYDryWzAu8Eqf9U4glfCWhB77+GfnKIFP4V5q+R26mTVpZAsxTf5mKMYAbta5b0e7zJALFugqwCtNsMrKgttgJTNbfBAm13VhEldorpP0BHpVwiSKr+xxLiRlhFXOjk5WEXSOgAmq31jygQm+9IarC+b9qJ9gtduLPXM9eQdF4gwheLgt7yLHCLWoPN/HpbhEUWMIsYI3O+Zj5/w1xyLEWOC3eIBXJEi4FXnfLaw/mAd+q/Z3J5Z9UBjFCGrYmyjmqgLedFLAlhIQ5un8ZCZzkOXuziPoTGK0ib7yTWOQp4I8zGVt3XYHERMKwGOaNlnto9WQf5fLfgZYnC/nG5V0ADBZ5Q82cZrmhgfLr9XJFK52a55CeLaQYkdzRP57rCxeD5W4Ghayf7Iu+I6pSD6jyDgS4Fpgpt1JhCsMAlZ6MZYBcYnFPJCHHuenDc6FVpIo6ljS3K85c6IzNpOOOvqIT66xTDUJPJKG/JxOqVEBrVy5sXUx3fs2ZIeH58Hkn16qnh8BHQiShTo7RdXUVyhXwex18rqSzX5h0tSVM1bOJXgofCWWdXKMrLWGSKtMC59Kt15OQ2Z05chQc1rMfvRg+Eqp7yNmy6LhIKyP8O4ZjHhnOD4Jn6R6nmjRSZgnTif/XBGkkiYScnpQ//x9JKKHjpx1ppDgmpNFDsqM0uhn/AZdrIV87GF08AAAAAElFTkSuQmCC","santiago urrutia":"iVBORw0KGgoAAAANSUhEUgAAAFUAAAAmCAYAAAC1Q9c1AAAFTklEQVR42u2be2wUVRTGf8X6DKVqLehSBNpCUUEKFmsfVmvRqEUpxmeASKgPjKgRJRoMaqJREySaKkFIVGIr+KrUKEaNBqNYIWmkRB4qGhCsbzRVrAqG+ke/MTc3MzvT3el2a+Ykzc7OvXfm3m/O+c537mwzYrEYkYVrgyII0gfUIcDIAbjeSmBKuoH6MFAO/AZ8DcwGcgYYsIf19Q0yA/arBhqBPOt8I3AWsG8Agfp9OnjqbcA5LoA6thFYnCaAne3TfhWwu79BnQ90Aff79NsHFKUBqLU+7T+khF+ysrLitZ8MNAW4zl4gPxVe4GPfAT95tD0OLOrv7D8C+DLgdY5Ng4SVD2yL035aOkiqvUChZIifXQ9sSAN5mO3RNhl4IF106isCqxJYCczz6Dc6xKy60oXD8136DQcWGt+zgc446uWDdBP/G4AbgKeAS4BrLPH/Xkjzma37ZLlwu2kjgYnAEuA8nTs6znUnBLh3aPSVmcCY1/VZDEwFyoDrdG6clMA/wK/WuGJgvJLZ4cAOy7svBCqkfX924WzHcqWNXwSGAYMN4Nwo6EbgmQDrGgt83N+1fzvwNFAvrToJ+EzZd67V9yaFX5MWvh6oAUYZfe4FGnS8Stc1w9exuQIU4D4jOZV7zHNpwNAf7tNemMoNlUnAy4bXDQM2W30mAquN0AV43pBgC4Ajge36frvKyVrgCaBV508C1hnXLQW+0nGry9zmKDr87FrD402LySGQEpqZKlDb5Q1DDAHeZrRvVoLbBlQZQN6sz1nyvKVAHfAq8KQS1mDgFuBbg/eckvgiIyLqgddc5pah+43x8bSZLo7gVGjLDfpqSwWoZrL6XNxarA0XVNp+I3XQpTB+RJy4SYBuUvm4GmgRpewxEqQ5z63AZTo+Edii49MN4B0bY8yjAnjMYw1X6AGXAadYbYeMCPlda5zQl6CO006VaRXyMMcqlbDuAK6WNzXIA6vFsTslzE/Vwp3wfhTo0LF5n2VAt1TIQy4P17EmoFn3XGXxsk1fO+UAgzx2tC4QzeQYSdlTQWQmCGiOkpJtx2iBW4HLgReAWxU2C4BPjXLyXWNcvcGlaMydRnuWIuCgwjgf2GW077DmMUMPsRSYDhSIUgDuVrQATAOO0PEWl4rsEPCWlImTJJd5YDJe607YU0e4nFskMLqB81U4VCqszjQA7Y1scx7gUB1fLLrYZfU/zioChqrPQZ0rU+hijW0G/vZQD43AXwIV8f1LHvOdZ8rDREAtVXKyLU9gX6lwcjixBLinF9evtBZeZxQXSzwqt43ACZrDGmCFzjsZ/S7gWRUR3ca45ZpbjYs2LgTeV1TUie/3AwesflPkof+Nz+jliz8z+3ppveqAO1vxtu/WGQAH3VOoEwc2u7TtF8ANwHOiowcFdCfwDnCuwF0LnCEQ7YgcJYrbbnBtjh5kwonK771Uh8uT7I1VWTq0oxdjWzwAzZXWnaU+DiUUqVCZCrwtpeCUqgUeFLfboIk58uI1die//VSb/Nf79MkDfiHx1ysxSbBCyaT2EHR0l/Rqm5JRLXCpZNR0VVstBt8WqMze43G9TxRBHwEfunUIGv41ATdNFie5xWZm5v6yhUpSCe+6BfHUGcCPLuLatiJVQ8na8aTg5VwcaxUH99ku1VjxzFqffpOBo0JYUH9vdKdk6+8L/fnZAXFNZCFtqGQ7lURkyYMaU2nWGcEYDqhVSlyRh4YEagkpfIn2fwd1Gj17mG0RbMllf+h56VYOvBHBFQ6oJcCfwJsRVMmH/3x9thH/pzSR+ZSpufT8mOGPyDOTs4zoHynCt38BfuYSYNrloxwAAAAASUVORK5CYII=","markus emmier":"iVBORw0KGgoAAAANSUhEUgAAAEEAAAAmCAYAAACbBvanAAAEhklEQVR42u2afWhWVRzHP0+bkOVWE5trJcgY6SxsEA86kHBUSxyarJlosp6iZaMyjQpNDat/RMKaZJJhbhX4MjHBl3ypLDAwrAgy1JJI7WVmsdApCmH9833gcHruec69z71rQ3/wsHN2zz0v3/v7fX/fc+5NVVZWcrnbVQn33zgQQChOqN/rgauBHZezJ9wIdANlBfQxExg5UEF4Gjisck/EPlYA64E7+wKEopKSEp92I4AzHu0eAN5ReQJwIuR87gBuBtapfrYAIGP1hJHAEk8e+Niojw05lxnAV8BB1auAH/tLODwKbPNodzfwp8oNwJsh5rHAApC+AsAnO6SBxR79ZIAOo344JIcs68/ZoUp/xzvajLKe4kzgpOf4c/pDGnUR403Ab8DUPBNNA1+rXA18D/R6jH0XcNq4N6xNAB4DhgLlwLXARf1i84R3gZ+0qCBrBr4x6jXSBz5WBXwaYfFLgEPA3wrVzernO88M5s0JaeB+lS8EtCkD/jIWfZ0FiMvagNUh5tksr6kBXtEvcWIcp1RV7lhYDfCRUb/F80lkgA2e82sF6oFZqn/Wl8S4yyJG28qBX3OActRjzNMeAqgReBk4ZgCQhJUGgdCswV2yd574ImtNVt21uP2O62OB3cBx4EVgX0KLr5C3nwkKh1Kj3BuQ1l6wOjzpSIulwMPAYGBQQKYpk2IsBe6NsKjJwM4QfHTcbG+nyIyh27Pa3Q6Dny0PaRCiubJIvVTkPmCSNkYXc4ilYmAT8HkEADJAl4ekX6jt/QbgBxcnXDLKjwfIW1vOVhp637SlWvwf2hQtzkGcXUC7RbBhrMtSqrlsqrRIu8F1gdmh1toj2KlxPvCM9b9XgY2GS/cYJLnUaDdUHmQ+vSJgegEx3eJx/xvAeQfB/8cTRllu3mER1gfWvbUaIOsFRca1nhzqMGunFBJrIwIwHugEludx/38Uos+HSZHd1kCmDcrB/q3AFpVb5PZZOWv2NQ14zagP14FJFJvkQZ4TgQ+B24CVYXWCKUR+N8qva59v22YJqXJJ7CwY+3Mwdxy2RjG9J+D6gxprEVAnGe1lqYAj9ynihybjaeezakNfmB7VK60f1Rq1uCcc2qJeTz9jpe+CFGMaeN9TrFQHAABwrgAAbhdv/BIAQBPwpDJOOzA3CgAuT/C12RI/twYowSBw8tlaIAU8EkCM85SuszzVCTwUdRGFgDBCGaECOODwkgU6ostn90g17jXSrnl0N1iAdhvZJ5sqlyd5suSyIYrBA442x4CtwHuONnXajKUF1kYrJN5SSG3TsZ0JwCeFAuDaSvumqw6PdtuBL4Dn9BS7gWvkSRUCynbH+5QKv9VexbZhkttj4kg7UcOhVenxYMy7u5eUctvytDsCjE76UCXfsVg98HaMi69VWHTiPmofJo4ZHSfyUThhcswHHSu1T1lN/ncNy4Bn4z5cSP2P3yfUidnbPNuvcgimAQdCi/YiW/B/zzhRyvPLJCZU3IeLX6Xziqci3NsQVQ32BxBuAEq05S7ElRN9M5268s1S8t8sDQj7F3Rd7pQ6tdwbAAAAAElFTkSuQmCC","davide valsecchi":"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","fernando alonso":"iVBORw0KGgoAAAANSUhEUgAAAD0AAAAoCAYAAABNefLBAAADbElEQVR42uWaW0hUQRiAv7WLBWluam2bXShJuxBGSD2EkUmEdKOHIOghgogo6qWgqEcjiF4qinoMqoewiDISNLtSUIgSdMFio5tYq5l2Nbs97L8wDLvHc/acM7vWDzJz5szszDf/zP//M8dAOBwmgyQI5ANRoMfD3w0BX4FegKwMAl4BdAPPPQYG6ACq4w9D0wxaLGkvcNnnvl6kG3oRMB84aKi/CuBWuqCDAlsP3DTYb0R9MLmnF8uerU/DyuozDT0HWAZct1F3oU9jiJqE3gy8daDdnz6MoUov8As6D9gOnAS6ErxfALxJUD7TRZ8T9L0LlAONJqCXA2XAEYs6I4Ei1XeK5DroZ7SmzRKZaFUeJGroNfQBoA64MUC935K+1srH2exnLjAVKJTnj+IG62QyCoFZyRp7BV0is73HRt3Virvq0979sQhgimQF5QIt8hdVOFZKPiDlj/yE3iS/02iz/j4lX6i965b0kKSTJCw9KjagNR4/i0wRjd4HTgClSSbOU+gq4BrwxEGbx8lcCTBK0p2i4TEJDNx4JT9MCbA+AWE7cbsb6L2i3YiDNtVAjfLcZrGPR4hm0bQbVPLPgC+SPws02RlEqtBrgf0ptJsmoKrskGUM0K+UVyr5u0lWimoUbUsq0KuAcylO1vkE1nqXosmXyrsrSv6DhdtyfCEwJCcnx0n9JcBVF1tiHdAs+QsC81D8dhswXdFkt9KuxSKmfuWnpneL0XIjY8W1bATWABeBbPGvAN8tLLsuBakOImDzuugYsNUlcD7QKYPtEvjhQC0wT1ZAmbzvVIyY52LnPL3BA2AEtEKCh/Wyj2uVWLzZT1An0E2aFXUrtyU9rZX3yHKOmoDOGsAtVWJG3mkHCCsJue0smfXeApwyeLPxOcHhw6qu55qerUVAxq9z0rG884AzhqF70gldDdzhHxcdup//QLK0wL8hQ8dZ6hd0OANh42N66hd0doaAlokxBWj3e3nfSzNsgYSnrcQu+nwT/cBRLsas1RBoiNhXjQaTbkuPyNqBicTupCI+910D/AAumQ5Okh0tiyUW/uWx1mcAk4FvmP1q6eg8vVQGethlP9uI3WUdzwRLafcSIUjs6+N7pSzZtW+8Xgexr5XtxK6EMkYCKfyjjX7uDQngoA1D7Yh+0B9UwKlCD3r5C5wHpH2ZhQUgAAAAAElFTkSuQmCC","valtteri bottas":"iVBORw0KGgoAAAANSUhEUgAAADMAAAAkCAYAAAAkcgIJAAACjElEQVR42t2YO2gUQRzGf+cFLPQ0QSPxUKIQLogIQfMSxCcoiKCNNjYmCJouoEUIKaysUkhq0SpNBF+IhWAjip4v9MC3iYKip/GIik0atfkWliWzu3e7s9nLB8uyMzv/mW//j/lmM/l8noWCRQnOtWKhkNkDVNJEZgfwokr7LbrfTluYnQHWVvF+4smYCVEAeoG/QBb4BzywsI6VQFtU2w0B/QeAH8BDhUw5ZGj5vdcHrAI+AwXgq0i02yRzAngCPNbzpoBFNonIKz23u/q2Ae80/qJnXAF4CzyL6l4TmXPA4ByLDfLGjJ5PA6Ou/jee9/ep7aOI1IL9wE1Fzw1TzhwCrnraLgD9PoYLVSzqKDAe0Qkd8mQPUDRVs0GgNMfgTwajjcD6kEQO6j4eQ8FwQrJoKs1DCq8pz8DlwLTB6AbgQ4hK1Q1ci0igLY7SfBi45GnrdBUGP2wH7hj2oF5gVtcfefm18shPElVqLc24ktrBmpBERrQ3dQFLge+6zwJjwGVD2A4DZw02K1E9s1p7gYN+FQSb6FMJ79YetxW4H4ecafHklW0iyJuISGsYIgDZXC7n19+oUJlRnkwkQGQncBf4BjQDX+ISmieBSWAgZJ5EwW7glDbT58AWnypaU850AEuAexZJLJM33gMvbR0BBnSVLRI5DmSA6y4irTaEZha4Avy2QGKv5j7v8o4zzy8bZHZpgukYSThK+pan3f3Bfto8nMWFUalpE5qjfrgkyKxTGJXq/e/MMWmtUhKut0mmx6C/rKHBgs0mHRuKSf+dseGZxQEyvq7IlJknxEWmkxQgDjKbI/xhSRWZI8BTS5InsWq2URpqghQh6HDmxZA+wKO0eGO+tFldK4DE8R8fzXo+UFJkWQAAAABJRU5ErkJggg==","rjns van lotter":"iVBORw0KGgoAAAANSUhEUgAAADEAAAArCAYAAADR0WDhAAAEFElEQVR42tXZa4hVVRQH8J9jJlmmViM1UZbZqBWTSRaCkYUfDInCsSIwemBZX7IMCbInpRAVGgWRvYwe9n58iUghLDClrNCREsbJUMmcLO0xFan0oXVhc7gzc++5596hPwznzDp777P/e6/132udO6ilpcX/HYcNwDvHxrUrrsdhKHpwCE0Yja2VDjh4+PDh9Z70/bFYl2E9fom/EnrwG/7C33HdG0Tm4QQcwM+9vWBQndxpFkbFaq+rcax5QfL1RpCYi434HTtyjjEd47AhdmtnJZ2KIPEwlmF3zv434yCOinGqRl4SUyIYu6sJwMCM8Hs5+xeiTi9gYSY4K8FLsVuLBlJip2EYrq+w/YloxvGhNtcM9DkxFy9X2HZmuNuD2JVzXg/gS7xfVExch5X9tBmNiWjBqhoWtQ0XY3mRgT0DazAB35Z5Pidc5eMCvGI2OrGpSHe6PZG8fZlnV0V6sKpA1+7JQ6AvEjdmNHs3xoes/trX6ZkTM0PxdmFz7PBblXZu6sW/P8jYFkUasQnbc0zy6D6efYofcUsQgG9q3YkJ+CSO/2YcjkdqXOmzQp7XJLaRkRwuxlc4PezjcRqOxJ5KFq2pl1T51giyz7A27K0hfXnwfUw6xT7cFu4p0o6SJ7Tikoi5Z/OQGINXytiH4YmcJHbFoVcOB+NaqgnG4VG8jakYXC2JK2O195Zp+zWOyEmiNZPZPpTcH4rrkOQ90IFT8Hw1JObijX7a78BFZezN/fQ7NuqKVkzC3WGfii1xv6dUqCX9zovAr5jE2jid+8OIzP+TIhtd0EefYdGmDZMT+4XJ/ZAk50pjqSp12hHpxYJwm9XhVgejtOwO0rMi6DtCSfbFSj8e49yFa9EebSSpdzP+jPjYjS/SUrmURSS2DXkltjSZUbHq/+DdJJkrVW5n4B4sxTN4LNpeihdxH67IvGdoEB4ZJFLJ7YzrmXivqLQjLejHZez7w0WuDts6fBj3r2FJxm1Kq7y8n/eJHVxSj1T8QHJfCsRz8EOi7afGZBeGO84PpVkdLlQpJterntheZsW6MiTbQ987EwE4G9vCvabVqyhqqrDdiDJVXro723Byps3+SF+EYKzoRZ5rRiUfz05KNDwln+7Eenwe6XQ5DMVTsYuLw712NnInpvTyfSiLn/oY449kd+7FuSHVDXWnch8NqkG22Hky4mx+P2l6ISTG450y9s0FLOAWPF1tPZ2HxNY+stKicEMclJc30p2mJzJaFO6Ik7ytUSRmJulykXgudmVOI0iMUj+UKr0V9SZxjPriI9wUdcTEepFo1I98F+B8vFkPEt0ah5WRzr9aNImNGo+lIcNjiiLx3QCQ6AgZnl0EibEq/8RfDyzz389rNZHoMvC4M75J1ZwADjTa09rkX3TP2qM8W3HtAAAAAElFTkSuQmCC","martin arturo":"iVBORw0KGgoAAAANSUhEUgAAADcAAAApCAYAAACRB7GtAAAEoElEQVR42t2aW2xVRRSGv9MLBki1SBEsKLdyMT5oEKQiSKIkgHKtrUVBJTaSpjQmoKCoKOIDxhijcgkBEZFLQgAvGJEHaoQIBQUkUUKwVGgKCFVR1AS1Jvrgv5OVyT6ne59zNj2cP2n27JnpzPyzZv1r7WljxcXFZCtyyGJkArli4IZsJfdQVOsIM+j0JOe4I0HbcKAEaEqRR1fgmWTJvQJ8lcSkLwKbErTvB55NYtwK532R1hia3EvAGeC7gBN/aBZwAbglTr+n9LwQcNzrZJ1JwBbgA+AuYCtwEZgSllxfYAKwNOACRgGtwBItoAX4LU7fm4BzIaz1gqyzHegJ1AF7gHzgeaAemBmG3JPA4hALeAQ4ACwAaoHNcfrNAn4BdoYYu9ax+jJtZp3qzst1ZrRFrq+OVT3wUcDJVwHfAq8BY3Vs/HC3dvgscDRJAXlDz7GOTx8FbmuL3DjgC+DPgJOtAA4DO/Q+SH7qYjXwOjAC6CJ/iYfRpjxQygow2KjrT0Bn5/f+SERuA/CJzLutDVIPqF8NkAs0AH2AEz597wceB07q/Qxwyukz0ZS/dyx1QOWrnPoJUssqnbiFXmPMyS3HAJ3k6CeMklX6+E8tcEQWLpQlTkpVBzp9F0hk0FF/FejgjLnRxD0XPwLdVL5Pmx86iA+VGp03xCqAXkCp6bcEiIkYwBARK3XizTip3D69vw3sBiYDvxvVrNSCK4FfVf+1OUkjVb5Zsh8IeaY8GdhlIn4TcL0k/XbJOsCbwBMi5+EzPUdKUADWK0Y+aBS3Sr6ULwu9r/7Wgv8As4Eb9V4IHFe5OYwIeZYrAdYBB6Vmh4GrNZGXQrUq3k13iFk06vko8DAwDXjHHOOhQHfJ93jgOWNVgDvlm7nKXvqbTQXonUxuuQsYJjHwlCims+6Rr5VlBquupzNWqVnIOuPDu03/Q/JNTxiOOWPs1eZuk281AgWm/Zuw5GYooDYA/czue2e7u3zuCFAu+cU4fpEsNVyLs0eszIxRb+JhTRv5qA0ja1L5KphrJmv06bMWeBqY47Rfo+c8WaorUO1kHZ4oTTVSXqUAvz/gGnemQm6HdnWALGixUmHhMeBWp+2SLDlAQbtJvrnWZ55KKfAaqeoPji9F9iWeY5TOJrl9pGydgL+Al53cbpoWWibyXWRdF9UKB6O1eZ6ydtbGRAYviFf5nO2V8sHZ8q+3EizmuOKbn9WadY1wTDHNw1zFyS+jIpeXoK1auWCDfhLt8qA49b1k8X7Ae05bq4gVGZFK+7Eco/jmYjkwP8Xx7wU+1lfAu05bi0l+I/O5pcBpp74QuNZHYMKit8RjvJ4W3S6HoJQDPzv1CyXxqaDI5I9NcXwxcnJ+uVq+jzXDYrPJVct92k9fDnIu5qXhqg190hxM0H4oanIxn78V/JsgMQ6KmcCnCtzthhwf+a9Lw7gj2puYH7l7FBpSRQsZAJdcRRrGnGi+0NsVeRGMuT0NPhuZWqaCEoLfc15x5Bbjc2efLeSaySCkk9x8/C9js0JQaoj/56or2nJl/H9FdzGTyMXS9K8al4COZBhyCwoKUh2jB/A38HmmkfsPozT58sPk1KYAAAAASUVORK5CYII="};
const SIG_ALIAS = {"zenen stransmoort":"zenen strandsmoort","christian hurni":"cristian hurni"};
const sigSrc = p => {
  if (!p) return '';
  const k1 = norm(pFullNormal(p));
  const k2 = norm(pRaw(p));
  const b = SIG_B64[k1] || SIG_B64[SIG_ALIAS[k1]] || SIG_B64[k2] || SIG_B64[SIG_ALIAS[k2]];
  return b ? 'data:image/png;base64,' + b : '';
};
const sigImg = (p, cls = 'sig') => { const s = sigSrc(p); return s ? `<img class="${cls}" src="${s}" alt="Assinatura de ${pName(p)}" loading="lazy">` : ''; };
const champLegend = () => `<span class="legend"><span class="ch-a">■ Campeão em atividade</span> <span class="act-cur">■ Piloto ativo (Grid atual)</span> <span class="ch-x">■ Ex-campeão</span></span>`;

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
      <div class="homebloc">
        <span class="label-right"><a href="#/f2">Ver todas »</a></span>
        <h4>Categorias de <b>base</b></h4>
        <div class="base-home-grid">
          <a href="#/f2" class="bh-card"><b>Fórmula 2 / GP2</b><span>1983–2024 · 42 temporadas</span><small>2024: SAMPIERI Filippo (ITA)</small></a>
          <a href="#/f3" class="bh-card"><b>Fórmula 3 / GP3</b><span>1984–2024 · 41 temporadas</span><small>2024: PEDERSEN Will (EUA)</small></a>
          <a href="#/f4-internacional" class="bh-card"><b>F4 Internacional</b><span>2005–2023 · 19 temporadas</span><small>2023: PEDERSEN W. (EUA)</small></a>
          <a href="#/seletivas" class="bh-card"><b>Seletivas (F4 Reg.)</b><span>Américas · Europa · AF-AS-OC</span><small>62 títulos regionais</small></a>
        </div>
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
  ['Pilotos', [['campeoes', 'Campeões do mundo'], ['vitorias', 'Vitórias'], ['poles', 'Pole-positions'], ['podios', 'Pódios'], ['gps', 'Grandes Prêmios disputados'], ['vices', 'Vice-campeonatos'], ['pct-vitorias', '% de vitórias'], ['gp-nacional-vitorias', 'Vitórias em GP nacional'], ['gp-nacional-poles', 'Poles em GP nacional'], ['gp-nacional-podios', 'Pódios em GP nacional']]],
  ['Construtores', [['con-campeoes', 'Campeões do mundo'], ['con-vitorias', 'Vitórias'], ['con-poles', 'Pole-positions'], ['con-podios', 'Pódios'], ['con-vices', 'Vice-campeonatos']]],
  ['Motores', [['mot-vitorias', 'Vitórias (desde 1960)'], ['mot-poles', 'Pole-positions'], ['mot-podios', 'Pódios'], ['mot-titulos', 'Títulos de construtores']]],
  ['Nações', [['nac-campeoes', 'Campeões do mundo'], ['nac-vitorias', 'Vitórias'], ['nac-podios', 'Pódios'], ['nac-pilotos', 'Pilotos']]]
];
function pageEstatisticas(cat = 'vitorias') {
  const all = STAT_CATS.flatMap(([g, l]) => l.map(x => [...x, g])); const cur = all.find(x => x[0] === cat) || all[0];
  const i = all.indexOf(cur), pv = all[i - 1], nx = all[i + 1];
  setChrome(`Estatísticas · ${cur[2]} · ${cur[1]}`, pv && {href: `#/estatisticas/${pv[0]}`, text: pv[1]}, nx && {href: `#/estatisticas/${nx[0]}`, text: nx[1]}, 'estatisticas');
  const menu = `<div class="statcat">${STAT_CATS.map(([g, l]) => `<h5>${g}</h5>${l.map(([k, n]) => `<a href="#/estatisticas/${k}" class="${k === cur[0] ? 'on' : ''}">${n}</a>`).join('')}`).join('')}</div>`;
  let rows = [], cols = ['Total', 'Detalhe'], note = champLegend();
  const P = f => H.P.filter(p => p[f]).map(p => ({who: pCell(p.id), v: p[f], extra: p.gp ? `${fmt(p.gp)} GPs` : ''}));
  if (cur[0] === 'campeoes') {
    const pt = H.P.filter(p => p.tit).sort((a, b) => b.tit.length - a.tit.length || a.tit[0] - b.tit[0]);
    let pos = 0, prev = null;
    const trows = pt.map((p, k) => {
      if (p.tit.length !== prev) pos = k + 1; prev = p.tit.length;
      return `<tr><td class="n ${posCls(pos)}">${pos}</td><td>${pCell(p.id)}</td><td class="n"><b>${p.tit.length}</b></td><td class="muted wrap">${p.tit.map(yLink).join(', ')}</td><td class="c sigcell">${sigImg(p)}</td></tr>`;
    }).join('');
    return menu + `<p class="subtitle">Títulos mundiais de pilotos (1950–2024; sem campeão em 2005) · ${champLegend()}</p><div class="table-wrap" style="max-width:820px;margin:0 auto"><table class="datatable"><thead><tr><th class="n">#</th><th>Piloto</th><th class="n">Títulos</th><th>Temporadas</th><th class="c">Assinatura</th></tr></thead><tbody>${trows}</tbody></table></div>`;
  }
  if (cur[0] === 'con-campeoes') {
    const ct = H.C.filter(c => c.tit && c.tit.length).sort((a, b) => b.tit.length - a.tit.length || a.tit[0] - b.tit[0]);
    let pos = 0, prev = null;
    const trows = ct.map((c, k) => {
      if (c.tit.length !== prev) pos = k + 1; prev = c.tit.length;
      return `<tr><td class="n ${posCls(pos)}">${pos}</td><td>${cCell(c.id)}</td><td class="n"><b>${c.tit.length}</b></td><td class="muted wrap">${c.tit.map(yLink).join(', ')}</td></tr>`;
    }).join('');
    return menu + `<p class="subtitle">Títulos mundiais de construtores (1950–2024; sem campeão em 2005) · ${champLegend().replace('Piloto ativo', 'Construtor ativo')}</p><div class="table-wrap" style="max-width:820px;margin:0 auto"><table class="datatable"><thead><tr><th class="n">#</th><th>Construtor</th><th class="n">Títulos</th><th>Temporadas</th></tr></thead><tbody>${trows}</tbody></table></div>`;
  }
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
    case 'con-podios': rows = H.C.filter(c => c.pod).map(c => ({who: cCell(c.id), v: c.pod, extra: c.v ? `${c.v} vitória(s)` : ''})); cols = ['Pódios', '']; note = 'Pódios de construtores contabilizados a partir das corridas GP a GP'; break;
    case 'con-vices': rows = H.C.filter(c => c.vice).map(c => ({who: cCell(c.id), v: c.vice.length, extra: yrs(c.vice)})); cols = ['Vices', 'Temporadas']; break;
    case 'mot-vitorias': rows = H.E.map(e => ({who: eCell(e.id), v: e.v, extra: e.tit.length ? `${e.tit.length} título(s)` : ''})); cols = ['Vitórias', '']; break;
    case 'mot-poles': rows = H.E.filter(e => e.p).map(e => ({who: eCell(e.id), v: e.p, extra: ''})); cols = ['Poles', '']; note = 'Pole-positions por motor contabilizadas a partir das corridas GP a GP'; break;
    case 'mot-podios': rows = H.E.filter(e => e.pod).map(e => ({who: eCell(e.id), v: e.pod, extra: e.v ? `${e.v} vitória(s)` : ''})); cols = ['Pódios', '']; note = 'Pódios por motor contabilizados a partir das corridas GP a GP'; break;
    case 'mot-titulos': rows = H.E.filter(e => e.tit.length).map(e => ({who: eCell(e.id), v: e.tit.length, extra: yrs(e.tit)})); cols = ['Títulos', 'Temporadas']; note = 'Motores campeões de construtores 1960–2024 (lista não-oficial; em 2005 não houve campeão)'; break;
    case 'nac-campeoes': rows = Object.values(X.N).filter(n => n.tit).map(n => ({who: `${flg(n.iso, n.code)} <a href="#/nacao/${n.code}">${esc(countryName(n.code))}</a>`, v: n.tit, extra: `${n.camp} campeão(ões)`})); cols = ['Títulos', 'Campeões']; note = 'Títulos mundiais de pilotos por nacionalidade (1950–2024; sem campeão em 2005)'; break;
    case 'nac-vitorias': rows = Object.values(X.N).filter(n => n.v).map(n => ({who: `${flg(n.iso, n.code)} <a href="#/nacao/${n.code}">${esc(countryName(n.code))}</a>`, v: n.v, extra: `${n.venc} piloto(s) vencedor(es)`})); cols = ['Vitórias', '']; note = 'Soma das vitórias dos pilotos de cada nacionalidade'; break;
    case 'nac-podios': rows = Object.values(X.N).filter(n => n.pod).map(n => ({who: `${flg(n.iso, n.code)} <a href="#/nacao/${n.code}">${esc(countryName(n.code))}</a>`, v: n.pod, extra: `${n.pilotos} piloto(s)`})); cols = ['Pódios', '']; note = 'Soma dos pódios dos pilotos de cada nacionalidade'; break;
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
function computeDynamicRecords() {
  const topN = (arr, n = 5) => arr.slice(0, n);
  const maxConsec = years => {
    if (!years || !years.length) return {n: 0, span: ''};
    const s = [...years].sort((a, b) => a - b);
    let best = 1, cur = 1, bEnd = s[0], bStart = s[0], cStart = s[0];
    for (let i = 1; i < s.length; i++) {
      if (s[i] === s[i - 1] + 1) { cur++; if (cur > best) { best = cur; bStart = cStart; bEnd = s[i]; } }
      else { cur = 1; cStart = s[i]; }
    }
    return {n: best, span: best > 1 ? `${bStart}–${bEnd}` : String(bStart)};
  };
  const podNoWin = topN(H.P.filter(p => !p.v && p.pod > 0).sort((a, b) => b.pod - a.pod || (b.gp || 0) - (a.gp || 0)).map(p => ({r: p.id, v: p.pod, x: p.gp ? `${p.gp} GPs` : ''})));
  const gpNoWin = topN(H.P.filter(p => !p.v && p.gp > 0).sort((a, b) => b.gp - a.gp).map(p => ({r: p.id, v: p.gp, x: p.pod ? `${p.pod} pódios` : '0 pódios'})));
  const gpNoPod = topN(H.P.filter(p => !p.pod && p.gp > 0).sort((a, b) => b.gp - a.gp).map(p => ({r: p.id, v: p.gp})));
  const polNoWin = topN(H.P.filter(p => !p.v && p.p > 0).sort((a, b) => b.p - a.p).map(p => ({r: p.id, v: p.p, x: p.gp ? `${p.gp} GPs` : ''})));
  const pctWin = topN(H.P.filter(p => p.gp >= 20 && p.v > 0).map(p => ({r: p.id, v: `${(p.v / p.gp * 100).toFixed(1)}%`, raw: p.v / p.gp, x: `${p.v} em ${p.gp} GPs`})).sort((a, b) => b.raw - a.raw));
  const pctPol = topN(H.P.filter(p => p.gp >= 20 && p.p > 0).map(p => ({r: p.id, v: `${(p.p / p.gp * 100).toFixed(1)}%`, raw: p.p / p.gp, x: `${p.p} em ${p.gp} GPs`})).sort((a, b) => b.raw - a.raw));
  const pctPod = topN(H.P.filter(p => p.gp >= 20 && p.pod > 0).map(p => ({r: p.id, v: `${(p.pod / p.gp * 100).toFixed(1)}%`, raw: p.pod / p.gp, x: `${p.pod} em ${p.gp} GPs`})).sort((a, b) => b.raw - a.raw));
  const consecP = topN(H.P.filter(p => p.tit?.length > 1).map(p => { const c = maxConsec(p.tit); return {r: p.id, v: c.n, x: c.span}; }).sort((a, b) => b.v - a.v));
  const spanTit = topN(H.P.filter(p => p.tit?.length > 1).map(p => { const s = [...p.tit].sort((a, b) => a - b); return {r: p.id, v: `${s[s.length - 1] - s[0]} anos`, raw: s[s.length - 1] - s[0], x: `${s[0]}–${s[s.length - 1]}`}; }).sort((a, b) => b.raw - a.raw));
  const mostVice = topN(H.P.filter(p => p.vice?.length).map(p => ({r: p.id, v: p.vice.length, x: p.vice.join(', ')})).sort((a, b) => b.v - a.v));
  const sameGPWin = topN(H.G.flatMap(g => (g.vit || []).map(([pid, n]) => ({r: pid, v: n, x: g.nome}))).sort((a, b) => b.v - a.v));
  const sameGPPol = topN(H.G.flatMap(g => (g.pol || []).map(([pid, n]) => ({r: pid, v: n, x: g.nome}))).sort((a, b) => b.v - a.v));
  const consecC = topN(H.C.filter(c => c.tit?.length > 1).map(c => { const m = maxConsec(c.tit); return {r: c.id, v: m.n, x: m.span}; }).sort((a, b) => b.v - a.v));
  const sameGPConsPol = topN(H.G.flatMap(g => (g.polc || []).map(([cid, n]) => ({r: cid, v: n, x: g.nome}))).sort((a, b) => b.v - a.v));
  const sameGPConsPod = topN(Object.entries(X.cPodGP || {}).flatMap(([cid, m]) => Object.entries(m).map(([gid, o]) => ({r: cid, v: o.n, x: X.G[gid]?.nome || gid}))).sort((a, b) => b.v - a.v));
  return {
    pilotos: [
      ['Eficiência & Aproveitamento (mín. 20 GPs)', [
        ['Maior % de vitórias na carreira', pctWin],
        ['Maior % de pole positions na carreira', pctPol],
        ['Maior % de pódios na carreira', pctPod]
      ]],
      ['Sequências, Títulos & Vices', [
        ['Mais títulos mundiais consecutivos', consecP],
        ['Maior intervalo entre 1º e último título', spanTit],
        ['Mais vice-campeonatos mundiais', mostVice]
      ]],
      ['Domínio em um Mesmo GP', [
        ['Mais vitórias no mesmo Grande Prêmio', sameGPWin],
        ['Mais pole positions no mesmo Grande Prêmio', sameGPPol]
      ]],
      ['Sem Vitória / Sem Pódio', [
        ['Mais pódios sem vencer um GP', podNoWin],
        ['Mais pole positions sem vencer um GP', polNoWin],
        ['Mais GPs disputados sem vitória', gpNoWin],
        ['Mais GPs disputados sem pódio', gpNoPod]
      ]]
    ],
    construtores: [
      ['Construtores — Sequências & Domínio por GP', [
        ['Mais títulos consecutivos de construtores', consecC],
        ['Mais pole positions de um construtor no mesmo GP', sameGPConsPol],
        ['Mais pódios de um construtor no mesmo GP', sameGPConsPod]
      ]]
    ]
  };
}

function pageRecordes(kind = 'pilotos') {
  const cur = ['pilotos', 'construtores', 'calculados'].includes(kind) ? kind : 'pilotos';
  const lbls = {pilotos: 'Pilotos', construtores: 'Construtores', calculados: 'Outros'};
  setChrome(`Recordes · ${lbls[cur]}`, cur === 'construtores' ? {href: '#/recordes/pilotos', text: 'Pilotos'} : cur === 'calculados' ? {href: '#/recordes/construtores', text: 'Construtores'} : null, cur === 'pilotos' ? {href: '#/recordes/construtores', text: 'Construtores'} : cur === 'construtores' ? {href: '#/recordes/calculados', text: 'Outros'} : null, 'recordes');
  const tabs = `<div class="contenttab">${[['pilotos', 'Pilotos'], ['construtores', 'Construtores'], ['calculados', 'Outros']].map(([k, l]) => k === cur ? `<span class="on">${l}</span>` : `<a href="#/recordes/${k}">${l}</a>`).join('')}</div>`;
  const renderGroups = (list, whoFn) => list.map(([grp, cats]) => `
    <section class="recgroup"><h4><b>${esc(grp)}</b></h4>
    ${cats.filter(([, items]) => items && items.length).map(([title, items]) => `<div class="rec"><div class="rect">${esc(title)}</div>${items.map(it => `<div class="reci"><span class="recv">${esc(it.v)}</span><span>${whoFn(it.r)}${it.r2 ? ` <span class="muted">sobre</span> ${whoFn(it.r2)}` : ''}${it.x ? ` <span class="muted">(${esc(it.x)})</span>` : ''}</span></div>`).join('')}</div>`).join('')}
    </section>`).join('');
  if (cur === 'calculados') {
    const dyn = computeDynamicRecords();
    return tabs + `<p class="subtitle">Novos recordes calculados automaticamente a partir de todos os números do site (pilotos, construtores, GPs e temporadas) · ${champLegend()}</p>
    <div class="records">${renderGroups(dyn.pilotos, pCell)}${renderGroups(dyn.construtores, cCell)}</div>`;
  }
  const isP = cur === 'pilotos';
  const list = isP ? H.RP : H.RC;
  const who = r => isP ? pCell(r) : cCell(r);
  return tabs + `<p class="subtitle">Recordes até a temporada 2024 · ${champLegend()} · <a href="#/recordes/calculados">Ver novos recordes calculados »</a></p><div class="records">${renderGroups(list, who)}</div>`;
}

/* ---------------- TEMPORADAS ---------------- */
const seasonTabs = (cur) => `<div class="contenttab">${[['temporadas', 'Lista de temporadas'], ['campeoes', 'Campeões e títulos'], ['recordes-temporada', 'Recordes de temporada'], ['paises-temporada', 'Países por temporada'], ['temporada-2025', '★ Temporada 2025']].map(([k, l]) => k === cur ? `<span class="on">${l}</span>` : `<a href="#/${k}">${l}</a>`).join('')}</div>`;
function pageTemporadas(dec) {
  const has2025 = H.T.some(t => t.ano === 2025);
  const allT = has2025 ? H.T.slice() : [...H.T, {ano: 2025, emAndamento: true}];
  setChrome('Temporadas 1950–2025', null, null, 'temporadas');
  const decs = [...new Set(allT.map(t => Math.floor(t.ano / 10) * 10))].sort((a, b) => b - a);
  const d = dec ? +dec : null;
  const tabs = `<div class="alpha"><a href="#/temporadas" class="${d ? '' : 'Fav'}">Todas</a>${decs.map(x => `<a href="#/temporadas/${x}" class="${d === x ? 'Fav' : ''}">${x}s</a>`).join('')}</div>`;
  const list = allT.filter(t => !d || Math.floor(t.ano / 10) * 10 === d).slice().sort((a, b) => b.ano - a.ano);
  const margin = y => { const D = H.Z?.[y]?.d; return D && D[1] && D[0][2] != null && D[1][2] != null ? D[0][2] - D[1][2] : null; };
  return seasonTabs('temporadas') + tabs + `<p class="subtitle">Campeões e vices de cada ano, a partir das classificações finais do caderno (1950–2024) e dos documentos de vice-campeões. Clique no ano para ver a classificação completa, corrida a corrida e os líderes da temporada. Em 2005 a temporada foi cancelada após 13 GPs.</p>
  <div class="table-wrap"><table class="datatable seasons"><thead><tr><th class="n">Ano</th><th class="n">GPs</th><th>Campeão de pilotos</th><th class="n">Margem</th><th>Vice de pilotos</th><th>Campeão de construtores</th><th>Vice de construtores</th><th>Motor campeão</th></tr></thead><tbody>${
    list.map(t => { const m = margin(t.ano); if (t.emAndamento) return `<tr class="season-live"><td class="n"><b>${yLink(t.ano)}</b></td><td class="n muted">${D?.hist?.[2025]?.cal?.length || '—'}</td><td colspan="6"><span class="era-tag">Em andamento</span> <span class="muted small">Temporada 2025 em disputa · <a href="#/temporada-2025"><b>Abrir Central da Temporada 2025 »</b></a></span></td></tr>`; return `<tr><td class="n"><b>${yLink(t.ano)}</b></td><td class="n">${H.Z?.[t.ano]?.n || ''}</td><td>${t.cp ? pCell(t.cp) : '<span class="muted">Cancelada</span>'}</td><td class="n muted">${m != null ? m + ' pts' : ''}</td><td>${t.vp ? pCell(t.vp) : '—'}</td><td>${t.cc ? cCell(t.cc) : '<span class="muted">—</span>'}</td><td>${t.vc ? cCell(t.vc) : '—'}</td><td>${t.mot ? eCell(t.mot) : '<span class="muted">—</span>'}</td></tr>`; }).join('')
  }</tbody></table></div>`;
}

function resolveNatCode(raw) {
  if (!raw) return '';
  const s = String(raw).trim();
  const up = s.toUpperCase();
  if (H?.PAIS?.[up] || BASE_PAIS?.[up]) return up;
  const k = norm(s);
  const aliases = {
    'estados unidos': 'EUA', 'eua': 'EUA', 'usa': 'EUA',
    'reino unido': 'GBR', 'gra-bretanha': 'GBR', 'gra bretanha': 'GBR', 'inglaterra': 'GBR', 'escocia': 'GBR',
    'paises baixos': 'HOL', 'holanda': 'HOL', 'nld': 'HOL',
    'alemanha': 'ALE', 'ger': 'ALE', 'deu': 'ALE',
    'suica': 'SUI', 'japao': 'JAP', 'jpn': 'JAP',
    'franca': 'FRA', 'italia': 'ITA', 'brasil': 'BRA', 'espanha': 'ESP', 'argentina': 'ARG',
    'austria': 'AUT', 'australia': 'AUS', 'belgica': 'BEL', 'canada': 'CAN', 'finlandia': 'FIN',
    'suecia': 'SUE', 'swe': 'SUE', 'dinamarca': 'DIN', 'dnk': 'DIN', 'mexico': 'MEX',
    'monaco': 'MON', 'mco': 'MON', 'nova zelandia': 'NZL', 'polonia': 'POL', 'portugal': 'POR',
    'russia': 'RUS', 'africa do sul': 'AFS', 'rsa': 'AFS', 'zaf': 'AFS', 'irlanda': 'IRL',
    'colombia': 'COL', 'chile': 'CHI', 'uruguai': 'URU', 'venezuela': 'VEN', 'israel': 'ISR',
    'ucrania': 'UCR', 'romenia': 'ROM', 'hungria': 'HUN', 'tchequia': 'TCH', 'republica tcheca': 'TCH'
  };
  if (aliases[k]) return aliases[k];
  for (const [code, nm] of Object.entries(H?.PAIS || {})) {
    if (norm(nm) === k) return code;
  }
  for (const [code, nm] of Object.entries(BASE_PAIS || {})) {
    if (norm(nm) === k) return code;
  }
  return '';
}
function leaderList(title, rows, kind, ctx = {}) {
  if (!rows || !rows.length) return '';
  let list = rows;
  if (kind === 'c') {
    const merged = new Map();
    for (const [a, n] of rows) {
      const te = parseTeamEngine(a, null, ctx.z || null, ctx.year || null);
      const key = te.cid ? `c:${te.cid}|e:${te.eid || norm(te.eName)}` : `r:${norm(a)}`;
      const prev = merged.get(key);
      if (prev) prev[1] += (+n || 0);
      else merged.set(key, [a, (+n || 0)]);
    }
    list = [...merged.values()].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]), 'pt'));
  } else if (kind === 'n') {
    const merged = new Map();
    for (const [a, n] of rows) {
      const code = resolveNatCode(a) || a;
      const prev = merged.get(code);
      if (prev) prev[1] += (+n || 0);
      else merged.set(code, [code, (+n || 0)]);
    }
    list = [...merged.values()].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]), 'pt'));
  }
  const cell = x => {
    if (kind === 'p') return zP(x);
    if (kind === 'c') return zC(x, null, {z: ctx.z || null, year: ctx.year || null});
    if (kind === 'n') {
      const code = resolveNatCode(x);
      if (code) {
        const iso = H?.ISO?.[code] || BASE_ISO?.[code] || '';
        const nm = countryName(code) || baseCountryName(code) || code;
        return `${flg(iso, code)} <a href="#/nacao/${esc(code)}">${esc(nm)}</a>`;
      }
      return esc(x);
    }
    return esc(x);
  };
  return `<div><h5>${title}</h5><div class="table-wrap"><table class="datatable"><tbody>${list.map(([a, n]) => `<tr><td>${cell(a)}</td><td class="n"><b>${n}</b></td></tr>`).join('')}</tbody></table></div></div>`;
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
  const {fullD, fullC} = buildFullSeasonStandings(+y);
  const stD = fullD.length ? `<div><h5>Classificação completa de <b>pilotos</b> <span class="muted">(${fullD.length} piloto${fullD.length > 1 ? 's' : ''})</span></h5><div class="table-wrap"><table class="datatable" data-sortable><thead><tr><th class="n" data-sort="n">Pos.</th><th data-sort="s">Piloto</th><th data-sort="s">Equipe</th><th class="n" data-sort="n" title="Vitórias">V</th><th class="n" data-sort="n" title="Poles">P</th><th class="n" data-sort="n" title="Pódios">Pod</th><th class="n" data-sort="n">Pts</th></tr></thead><tbody>${fullD.map((r, k) => `<tr class="${r.pos === 1 ? 'champrow' : ''}"><td class="n ${r.pos ? posCls(r.pos) : ''}" data-v="${r.pos ?? 999}">${r.pos ?? '—'}</td><td>${r.id && X.P[r.id] ? zP(r.id) : esc(r.name)}</td><td>${r.eq || r.cid ? zC(r.eq, r.cid, {z, year: +y}) : '<span class="muted">—</span>'}</td><td class="n">${r.v || ''}</td><td class="n">${r.p || ''}</td><td class="n">${r.pod || ''}</td><td class="n" data-v="${r.pts ?? -1}"><b>${r.pts ?? '—'}</b></td></tr>`).join('')}</tbody></table></div></div>` : '';
  const stC = fullC.length ? `<div><h5>Classificação completa de <b>construtores</b> <span class="muted">(${fullC.length} equipe${fullC.length > 1 ? 's' : ''})</span></h5><div class="table-wrap"><table class="datatable" data-sortable><thead><tr><th class="n" data-sort="n">Pos.</th><th data-sort="s">Construtor</th><th class="n" data-sort="n" title="Vitórias">V</th><th class="n" data-sort="n" title="Poles">P</th><th class="n" data-sort="n" title="Pódios">Pod</th><th class="n" data-sort="n">Pts</th></tr></thead><tbody>${fullC.map((r, k) => `<tr class="${r.pos === 1 ? 'champrow' : ''}"><td class="n ${r.pos ? posCls(r.pos) : ''}" data-v="${r.pos ?? 999}">${r.pos ?? '—'}</td><td>${zC(r.nome, r.cid, {z, year: +y})}</td><td class="n">${r.v || ''}</td><td class="n">${r.p || ''}</td><td class="n">${r.pod || ''}</td><td class="n" data-v="${r.pts ?? -1}"><b>${r.pts ?? '—'}</b></td></tr>`).join('')}</tbody></table></div></div>` : '<div><p class="muted">Classificação de construtores não disponível no caderno.</p></div>';
  const shortCalDrv = id => { const p = X.P[id]; return p ? esc(`${p.n ? p.n[0].toUpperCase() + '. ' : ''}${(p.s || '').toUpperCase()}`) : esc(id || '—'); };
  const calGrid = z.r?.length ? `<div class="separator"></div><h5>Calendário da temporada <b>${y}</b> <span class="muted small">(${z.r.length} etapa${z.r.length > 1 ? 's' : ''} · clique em uma etapa para abrir a ficha completa do GP)</span></h5><div class="season-cal-grid">${z.r.map(r => {
    const gid = resolveGP(r.gp);
    const giso = gid ? X.G[gid].iso : '';
    const win = r.pod?.[0];
    const wTe = win?.[1] ? parseTeamEngine(win[1], null, z, +y) : null;
    const wCor = (wTe?.cid && X.C[wTe.cid]?.cor) ? X.C[wTe.cid].cor : '#176AC7';
    const wTeamLbl = wTe ? `${wTe.cName}${wTe.eName ? ' ' + wTe.eName : ''}` : (win?.[1] || '');
    return `<a href="#/corrida/${y}/${r.r}" class="scal-card" style="--tc:${esc(wCor)}">
      <div class="scal-top"><span class="scal-rd">Etapa ${r.r}</span>${giso ? `<img class="scal-flg" src="https://flagcdn.com/w40/${esc(giso)}.png" alt="" width="24" height="16" loading="lazy">` : ''}</div>
      <div class="scal-gp">${esc(r.gp)}</div>
      <div class="scal-win">${win ? `<span>🏆 <b>${shortCalDrv(win[0])}</b></span>${wTeamLbl ? `<small>${esc(wTeamLbl)}</small>` : ''}` : '<small>Resultado não registrado</small>'}</div>
      ${r.pole?.[0] ? `<div class="scal-pole">Pole: ${shortCalDrv(r.pole[0])}</div>` : ''}
    </a>`;
  }).join('')}</div>` : '';
  const races = z.r ? `${calGrid}<div class="separator"></div><h5>Corrida a <b>corrida</b> <span class="muted small">(tabela resumida da temporada ${y})</span></h5><div class="table-wrap"><table class="datatable"><thead><tr><th class="n">#</th><th>Grande Prêmio</th><th>Vencedor</th><th>2º</th><th>3º</th><th>Pole-position</th></tr></thead><tbody>${z.r.map(r => { const gid = resolveGP(r.gp); const giso = gid ? X.G[gid].iso : ''; return `<tr><td class="n"><a href="#/corrida/${y}/${r.r}"><b>${r.r}</b></a></td><td>${giso ? flg(giso, '', r.gp) : ''}<a href="#/corrida/${y}/${r.r}"><b>${esc(r.gp)}</b></a></td>${[0, 1, 2].map(k => `<td>${r.pod[k] ? `${zP(r.pod[k][0])}${r.pod[k][1] ? ` <span class="race-team">${teamEngineHTML(r.pod[k][1], null, {flag: false, z, year: +y})}</span>` : ''}` : '—'}</td>`).join('')}<td>${r.pole ? `${zP(r.pole[0])}${r.pole[1] ? ` <span class="race-team">${teamEngineHTML(r.pole[1], null, {flag: false, z, year: +y})}</span>` : ''}` : '<span class="muted">—</span>'}</td></tr>`; }).join('')}</tbody></table></div>` : '';
  const src = z.src === 'corridas' ? 'Líderes recontados a partir dos resultados GP a GP do caderno.' : 'Líderes da folha de estatísticas da temporada (resultados GP a GP não transcritos).';
  const leaders = `<div class="separator"></div><h5>Líderes da <b>temporada</b></h5><p class="subtitle">${src}</p><div class="leaders">${leaderList('Vitórias', z.vit, 'p')}${leaderList('Pole-positions', z.pol, 'p')}${leaderList('Pódios', z.pod, 'p')}${leaderList('Vitórias por equipe', z.veq, 'c', {z, year: +y})}${leaderList('Poles por equipe', z.peq, 'c', {z, year: +y})}${leaderList('Vitórias por nação', z.nac, 'n')}</div>`;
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
  <h5>Títulos de <b>pilotos</b> <span class="muted">(${pt.length} campeões do mundo)</span></h5>
  ${tbl(pt.map((p, k) => `<tr><td class="n ${posCls(rp[k])}">${rp[k]}</td><td>${pCell(p.id)}</td><td class="n"><b>${p.tit.length}</b></td><td class="muted wrap">${p.tit.map(yLink).join(', ')}</td><td class="c sigcell">${sigImg(p)}</td></tr>`).join(''), '<th>Piloto</th><th class="n">Títulos</th><th>Temporadas</th><th class="c">Assinatura</th>')}
  <div class="separator"></div>
  <div class="two-col">
    <div><h5>Títulos de <b>construtores</b></h5>${tbl(ct.map((c, k) => `<tr><td class="n ${posCls(rc[k])}">${rc[k]}</td><td>${cCell(c.id)}</td><td class="n"><b>${c.tit.length}</b></td><td class="muted wrap">${c.tit.map(yLink).join(', ')}</td></tr>`).join(''), '<th>Construtor</th><th class="n">Títulos</th><th>Temporadas</th>')}</div>
    <div><h5>Títulos de pilotos por <b>nação</b></h5>${tbl(nt.map((n, k) => `<tr><td class="n ${posCls(rn[k])}">${rn[k]}</td><td>${flg(n.iso, n.code)} <a href="#/nacao/${n.code}">${esc(countryName(n.code))}</a></td><td class="n"><b>${n.t}</b></td><td class="muted">${n.ps} campeão(ões)</td></tr>`).join(''), '<th>Nação</th><th class="n">Títulos</th><th></th>')}</div>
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
  const teamW = k => top(Z.flatMap(([y, z]) => (z[k] || []).map(([who, v]) => ({who, v, y: +y, n: z.n, cid: resolveCid(who, z)}))).filter(x => x.v > 0));
  const zCUp = (nome, cid) => {
    const c = cid && X.C[cid];
    const lbl = esc((c ? c.nome : nome || '').toUpperCase());
    return c ? `${flg(c.iso, c.nac)} <a href="#/construtor/${c.id}" class="${champCls(c)}">${lbl}</a>` : lbl;
  };
  const block = (title, rows, cell, extra) => `<div><h5>${title}</h5><div class="table-wrap"><table class="datatable"><tbody>${rows.map(r => `<tr><td class="n"><b>${fmt(r.v, Number.isInteger(r.v) ? 0 : 1)}</b></td><td>${cell(r)}${extra && extra(r) ? `<div class="muted small">${extra(r)}</div>` : ''}</td><td class="n">${yLink(r.y)}</td></tr>`).join('')}</tbody></table></div></div>`;
  const P = r => zP(r.who), Cc = r => zCUp(r.who[0], r.who[1]), Tc = r => zCUp(r.who, r.cid);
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
    ${block('Maior <b>margem</b> de título (construtores)', top(mgC.slice()), Cc, r => `sobre ${zCUp(r.r2[0], r.r2[1])}`)}
    ${block('Menor <b>margem</b> de título (construtores)', mgC.slice().sort((a, b) => a.v - b.v).slice(0, 10), Cc, r => `sobre ${zCUp(r.r2[0], r.r2[1])}`)}
    ${block('Mais <b>vitórias de uma equipe</b> em uma temporada', teamW('veq'), Tc, r => r.n ? `${r.n} GPs` : '')}
    ${block('Mais <b>poles de uma equipe</b> em uma temporada', teamW('peq'), Tc, r => r.n ? `${r.n} GPs` : '')}
  </div>`;
}

/* ---------------- GRANDES PRÊMIOS ---------------- */
const gpsTabs = cur => `<div class="contenttab">${[['', 'Visão geral'], ['podios-pilotos', 'Pódios de pilotos por GP'], ['podios-construtores', 'Pódios de construtores por GP']].map(([k, l]) => k === cur ? `<span class="on">${l}</span>` : `<a href="#/gps${k ? '/' + k : ''}">${l}</a>`).join('')}</div>`;

function pageGPs(mode = '') {
  const gpList = H.G.filter(g => (X.gpPodEd[g.id] || 0) > 0);
  if (mode === 'podios-pilotos' || mode === 'podios-construtores') {
    const isC = mode === 'podios-construtores';
    setChrome(isC ? 'Pódios de construtores por GP' : 'Pódios de pilotos por GP', null, null, 'gps');
    const src = isC ? X.gpPodC : X.gpPodP;
    const sub = isC ? 'podios-construtores' : 'podios';
    const cell = isC ? cCellAny : pCellAny;
    const fmtTop = (list, idx) => {
      const it = list[idx];
      if (!it) return '<span class="muted">—</span>';
      return `${cell(it.ref)} <span class="muted">(${it.n})</span>`;
    };
    return gpsTabs(mode) + `<p class="subtitle">Contagem exclusiva dos resultados GP a GP (1º, 2º e 3º lugares) em ${X.gpPodMeta.races} corridas de ${X.gpPodMeta.seasons} temporada(s). Clique no nome do GP para ver o ranking completo e o pódio visual.</p>
    <div class="table-wrap"><table class="datatable" data-sortable><thead><tr><th data-sort="s">Grande Prêmio</th><th class="n" data-sort="n">Edições (GP a GP)</th><th data-sort="s">1º em pódios</th><th class="n" data-sort="n">Pód.</th><th data-sort="s">2º em pódios</th><th data-sort="s">3º em pódios</th><th class="n" data-sort="n">Total pódios</th></tr></thead><tbody>${
      gpList.map(g => {
        const list = src[g.id] || [];
        const top1 = list[0];
        const ties = top1 ? list.filter(x => x.n === top1.n).length : 0;
        const tot = list.reduce((s, x) => s + x.n, 0);
        const ed = X.gpPodEd[g.id] || 0;
        return `<tr><td data-v="${esc(gName(g))}">${flg(g.iso, '', g.nome)} <a href="#/gp/${g.id}/${sub}">${esc(g.nome)}</a></td><td class="n"><b>${ed}</b></td><td>${top1 ? cell(top1.ref) + (ties > 1 ? ` <span class="muted">+${ties - 1}</span>` : '') : '<span class="muted">—</span>'}</td><td class="n"><b>${top1?.n ?? ''}</b></td><td>${fmtTop(list, 1)}</td><td>${fmtTop(list, 2)}</td><td class="n muted">${tot || ''}</td></tr>`;
      }).join('')
    }</tbody></table></div>`;
  }
  setChrome('Grandes Prêmios', null, null, 'gps');
  return gpsTabs('') + `<p class="subtitle">${gpList.length} Grandes Prêmios realizados (${X.gpPodMeta.races} corridas em ${X.gpPodMeta.seasons} temporadas) · clique nos cabeçalhos para ordenar</p><div class="table-wrap"><table class="datatable" data-sortable><thead><tr><th data-sort="s">Grande Prêmio</th><th class="n" data-sort="n">Edições</th></tr></thead><tbody>${
    gpList.map(g => {
      const ed = X.gpPodEd[g.id] || 0;
      return `<tr><td data-v="${esc(gName(g))}">${gCell(g.id)}</td><td class="n"><b>${ed}</b></td></tr>`;
    }).join('')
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
    ['poles-construtores', 'Pole-positions (construtores)'],
    ['edicoes', 'Corridas']
  ];
  const tabs = `<div class="contenttab">${subs.map(([k, lb]) => k === sub ? `<span class="on">${lb}</span>` : `<a href="#/gp/${g.id}/${k}">${lb}</a>`).join('')}</div>`;
  if (sub === 'edicoes') {
    const eds = (X.gpEditions[g.id] || []).slice().reverse();
    const tblEd = eds.length ? `<div class="table-wrap"><table class="datatable" data-sortable><thead><tr><th class="n" data-sort="n">Ano</th><th class="n" data-sort="n">Etapa</th><th>Vencedor</th><th>2º</th><th>3º</th><th>Pole-position</th></tr></thead><tbody>${
      eds.map(rc => `<tr><td class="n"><a href="#/corrida/${rc.ano}/${rc.r}"><b>${rc.ano}</b></a></td><td class="n"><a href="#/corrida/${rc.ano}/${rc.r}">${rc.r}ª</a></td>${[0, 1, 2].map(k => `<td>${rc.pod[k] ? `${pCellAny(rc.pod[k].pid)}${(rc.pod[k].eq || rc.pod[k].cid) ? ` <span class="race-team">${teamEngineHTML(rc.pod[k].eq || '', rc.pod[k].cid, {flag: false, z: H.Z?.[rc.ano], year: rc.ano})}</span>` : ''}` : '—'}</td>`).join('')}<td>${rc.pole ? `${pCellAny(rc.pole.pid)}${(rc.pole.eq || rc.pole.cid) ? ` <span class="race-team">${teamEngineHTML(rc.pole.eq || '', rc.pole.cid, {flag: false, z: H.Z?.[rc.ano], year: rc.ano})}</span>` : ''}` : '<span class="muted">—</span>'}</td></tr>`).join('')
    }</tbody></table></div><p class="subtitle">${eds.length} corrida(s) com resultados GP a GP. Clique no ano para abrir a página completa da corrida.</p>` : '<p class="empty">Sem corridas GP a GP registradas para este Grande Prêmio.</p>';
    return tabs + tblEd;
  }
  const isPod = sub === 'podios' || sub === 'podios-construtores';
  const isC = sub === 'poles-construtores' || sub === 'podios-construtores';
  const rawList = isPod
    ? (isC ? (X.gpPodC[g.id] || []) : (X.gpPodP[g.id] || []))
    : (sub === 'poles' ? (X.gpPolP[g.id] || []) : sub === 'poles-construtores' ? (X.gpPolC[g.id] || []) : (X.gpVitP[g.id] || []));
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
  const onlyActive = letter === 'ativos';
  const letters = [...new Set(H.P.map(p => norm(p.s)[0].toUpperCase()))].sort();
  const L = !onlyActive && letter && letters.includes(letter.toUpperCase()) ? letter.toUpperCase() : null;
  const list = H.P.filter(p => {
    if (onlyActive) return isActiveF1(p);
    return !L || norm(p.s)[0].toUpperCase() === L;
  }).sort((a, b) => (b.v || 0) - (a.v || 0) || (b.pod || 0) - (a.pod || 0) || (b.gp || 0) - (a.gp || 0));
  const actCount = H.P.filter(isActiveF1).length;
  return `<div class="alpha"><a href="#/pilotos" class="${(!L && !onlyActive) ? 'Fav' : ''}">Todos</a><a href="#/pilotos/ativos" class="${onlyActive ? 'Fav' : ''} act-pill">● Apenas ativos (${actCount})</a>${letters.map(x => `<a href="#/pilotos/${x}" class="${L === x ? 'Fav' : ''}">${x}</a>`).join('')}</div>
  <p class="subtitle">${list.length} ${onlyActive ? 'pilotos ativos no grid atual' : 'pilotos'} · ${champLegend()} · clique nos cabeçalhos para ordenar</p>
  <div class="table-wrap"><table class="datatable" data-sortable><thead><tr><th data-sort="s">Piloto</th><th data-sort="s">Nac.</th><th class="n" data-sort="n">GPs</th><th class="n" data-sort="n">Vitórias</th><th class="n" data-sort="n">Poles</th><th class="n" data-sort="n">Pódios</th><th class="n" data-sort="n">Vices</th><th class="n" data-sort="n">% V</th></tr></thead><tbody>${
    list.map(p => `<tr><td data-v="${esc(norm(p.s))}">${pLink(p.id)}</td><td data-v="${esc(p.nac)}">${nat(p.iso, p.nac)}</td><td class="n">${p.gp || ''}</td><td class="n"><b>${p.v || ''}</b></td><td class="n">${p.p || ''}</td><td class="n">${p.pod || ''}</td><td class="n">${p.vice?.length || ''}</td><td class="n" data-v="${p.gp ? (p.v || 0) / p.gp : 0}">${p.v && p.gp ? pct(p.v, p.gp) : ''}</td></tr>`).join('')
  }</tbody></table></div>`;
}
function pagePiloto(id) {
  const p = X.P[id]; if (!p) return notFound();
  const order = H.P.slice().sort((a, b) => (b.v || 0) - (a.v || 0) || (b.pod || 0) - (a.pod || 0) || (b.gp || 0) - (a.gp || 0));
  const [l, r] = neigh(order, id, x => `#/piloto/${x.id}`, x => pRaw(x));
  setChrome(pFullNormal(p), l, r, 'pilotos');
  const byGP = Object.entries(X.pGP[id] || {}).sort((a, b) => (b[1].v || 0) - (a[1].v || 0) || (b[1].pod || 0) - (a[1].pod || 0) || (b[1].p || 0) - (a[1].p || 0));
  const recs = X.recOf[id] || [];
  const seasonsAsVice = (p.vice || []).map(y => H.T.find(t => t.ano === y));
  const rk = f => X.rank[f][id] ? `${ord(X.rank[f][id])} no ranking` : '';
  const status = p.camp === 'ativo' ? '<span class="ch-a">Campeão do mundo — em atividade</span>' : p.camp === 'ex' ? '<span class="ch-x">Campeão do mundo — não ativo</span>' : isActiveF1(p) ? '<span class="act-cur">Piloto ativo no grid atual da F1</span>' : 'Sem título mundial';
  return `<div class="profile">
    <div class="pic"><div class="pic-hero">${p.iso ? `<span class="pic-flag-wrap"><img class="pic-flag" src="https://flagcdn.com/w160/${esc(p.iso)}.png" alt="" width="140"><i class="pic-flag-sheen"></i></span>` : ''}${pBadge(id, 'lg')}</div><div class="num">${p.v ? `${p.v} <i>vitórias</i>` : `${p.gp || 0} <i>GPs</i>`}</div>${sigImg(p, 'sig-profile')}</div>
    <fieldset class="facts">
      <div class="field"><div>Piloto</div><div class="${champCls(p)}">${pName(p)}</div></div>
      <div class="field"><div>Nacionalidade</div><div>${nat(p.iso, p.nac)} ${esc(countryName(p.nac))}</div></div>
      <div class="field"><div>Status</div><div>${status}</div></div>
      ${p.eqAtual ? `<div class="field"><div>Equipe atual</div><div><b>${teamEngineHTML(p.eqAtual, null, {flag: true})}</b></div></div>` : ''}
      ${p.equipes ? `<div class="field"><div>Equipes</div><div>${esc(p.equipes)}</div></div>` : ''}
      ${(p.helmet || p.suit) ? `<div class="field"><div>Equipamento</div><div class="drv-equip-box">${driverBodySVG(p.helmet, p.suit, 138)}${p.helmet ? helmetSVG(p.helmet, 64) : ''}</div></div>` : ''}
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
      ${X.pS[id] ? `<h5>Temporadas <b>registradas</b></h5><div class="table-wrap"><table class="datatable" data-sortable><thead><tr><th class="n" data-sort="n">Ano</th><th class="n" data-sort="n">Pos.</th><th data-sort="s">Equipe</th><th class="n" data-sort="n">Pts</th><th class="n" data-sort="n">V</th><th class="n" data-sort="n">P</th><th class="n" data-sort="n">Pód.</th></tr></thead><tbody>${X.pS[id].map(s => `<tr><td class="n">${yLink(s.ano)}</td><td class="n ${posCls(s.pos)}">${s.pos}º</td><td>${teamEngineHTML(s.eq, null, {flag: true, z: H.Z?.[s.ano], year: s.ano})}</td><td class="n">${s.pts ?? '—'}</td><td class="n">${s.v || ''}</td><td class="n">${s.p || ''}</td><td class="n">${s.pod || ''}</td></tr>`).join('')}</tbody></table></div>` : ''}
    </div>
  </div>`;
}

/* ---------------- CONSTRUTORES ---------------- */
function pageConstrutores(letter) {
  setChrome('Construtores', null, null, 'construtores');
  const onlyActive = letter === 'ativos';
  const letters = [...new Set(H.C.map(c => (norm(c.nome)[0] || '').toUpperCase()).filter(Boolean))].sort();
  const L = !onlyActive && letter && letters.includes(letter.toUpperCase()) ? letter.toUpperCase() : null;
  const list = H.C.filter(c => {
    if (onlyActive) return isActiveCons(c);
    return !L || (norm(c.nome)[0] || '').toUpperCase() === L;
  }).sort((a, b) => (b.v || 0) - (a.v || 0) || (b.pod || 0) - (a.pod || 0) || (b.p || 0) - (a.p || 0));
  const actCount = H.C.filter(isActiveCons).length;
  return `<div class="alpha"><a href="#/construtores" class="${(!L && !onlyActive) ? 'Fav' : ''}">Todos</a><a href="#/construtores/ativos" class="${onlyActive ? 'Fav' : ''} act-pill">● Apenas ativos (${actCount})</a>${letters.map(x => `<a href="#/construtores/${x}" class="${L === x ? 'Fav' : ''}">${x}</a>`).join('')}</div>
  <p class="subtitle">${list.length} ${onlyActive ? 'construtores ativos no grid atual' : 'construtores'} · ${champLegend().replace('Piloto ativo', 'Construtor ativo')} · clique nos cabeçalhos para ordenar</p>
  <div class="table-wrap"><table class="datatable" data-sortable><thead><tr><th data-sort="s">Construtor</th><th data-sort="s">Nac.</th><th class="n" data-sort="n">Vitórias</th><th class="n" data-sort="n">Poles</th><th class="n" data-sort="n">Pódios</th><th class="n" data-sort="n">Vices</th><th class="n" data-sort="n">Títulos*</th></tr></thead><tbody>${
    list.map(c => `<tr><td data-v="${esc(norm(c.nome))}">${cLink(c.id)}</td><td data-v="${esc(c.nac)}">${nat(c.iso, c.nac)}</td><td class="n"><b>${c.v || ''}</b></td><td class="n">${c.p || ''}</td><td class="n">${c.pod || ''}</td><td class="n">${c.vice?.length || ''}</td><td class="n">${c.tit?.length || ''}</td></tr>`).join('')
  }</tbody></table></div><p class="subtitle">* Títulos contados pelas classificações finais de construtores (1950–2024).</p>`;
}
function formatSeasonsSpan(arr) {
  if (!arr || !arr.length) return '—';
  const s = [...new Set(arr)].sort((a, b) => a - b);
  if (s.length === 1) return String(s[0]);
  return `${s[0]}–${s[s.length - 1]} (${s.length})`;
}

function teamDriversBlock(id) {
  const drvs = X.cDrivers?.[id] || [];
  if (!drvs.length) return `<p class="muted">Nenhum piloto registrado para esta equipe nas classificações ou corridas.</p>`;
  const topV = drvs.filter(d => d.v > 0).sort((a, b) => b.v - a.v || b.pod - a.pod).slice(0, 10);
  const topP = drvs.filter(d => d.p > 0).sort((a, b) => b.p - a.p || b.v - a.v).slice(0, 10);
  const topPod = drvs.filter(d => d.pod > 0).sort((a, b) => b.pod - a.pod || b.v - a.v).slice(0, 10);
  const drvLink = d => d.id && X.P[d.id] ? pLink(d.id) : esc(d.name);
  const miniCard = (title, list, key) => `<div><h6>${title}</h6>${list.length ? `<div class="table-wrap"><table class="datatable"><tbody>${list.map((d, i) => `<tr><td class="n ${posCls(i + 1)}">${i + 1}</td><td>${d.iso ? flg(d.iso, d.nac) : ''} ${drvLink(d)}</td><td class="n"><b>${d[key]}</b></td></tr>`).join('')}</tbody></table></div>` : '<p class="muted small">Sem registros.</p>'}</div>`;
  const highlights = (topV.length || topP.length || topPod.length) ? `<div class="leaders c-drv-summary">${miniCard('Vitórias por piloto na equipe', topV, 'v')}${miniCard('Poles por piloto na equipe', topP, 'p')}${miniCard('Pódios por piloto na equipe', topPod, 'pod')}</div>` : '';
  return `${highlights}<div class="table-wrap"><table class="datatable" data-sortable><thead><tr><th data-sort="s">Piloto</th><th data-sort="s">Nac.</th><th data-sort="n">Temporadas</th><th class="n" data-sort="n">Vitórias</th><th class="n" data-sort="n">Poles</th><th class="n" data-sort="n">Pódios</th><th class="n" data-sort="n">Melhor pos.</th><th class="n" data-sort="n">Pts equipe</th></tr></thead><tbody>${
    drvs.map(d => `<tr class="${d.titles?.length ? 'champrow' : ''}"><td data-v="${esc(norm(d.name))}">${drvLink(d)}${d.titles?.length ? ` <span class="star" title="Campeão pela equipe: ${d.titles.join(', ')}">★</span>` : ''}</td><td data-v="${esc(d.nac)}">${d.nac ? nat(d.iso, d.nac) : '—'}</td><td data-v="${d.seasons.length}" class="muted small">${esc(formatSeasonsSpan(d.seasons))}</td><td class="n"><b>${d.v || ''}</b></td><td class="n">${d.p || ''}</td><td class="n">${d.pod || ''}</td><td class="n ${d.bestPos ? posCls(d.bestPos) : ''}" data-v="${d.bestPos ?? 999}">${d.bestPos ? d.bestPos + 'º' : '—'}</td><td class="n" data-v="${d.pts || 0}">${d.pts ? fmt(d.pts, Number.isInteger(d.pts) ? 0 : 1) : ''}</td></tr>`).join('')
  }</tbody></table></div>`;
}

function chasOfAll(id) {
  const rows = X.cChassis?.[id] || [];
  if (!rows.length) return '';
  const lin = rows.find(r => r.lin)?.lin || '';
  return `<h5>Chassis da equipe <b>(${rows.length})</b>${lin ? ` <span class="muted">· <a href="#/chassis/${encodeURIComponent(lin)}">linhagem completa »</a></span>` : ''}</h5><div class="table-wrap"><table class="datatable" data-sortable><thead><tr><th class="n" data-sort="n">Ano</th><th data-sort="s">Modelo / Chassi</th><th data-sort="s">Equipe</th></tr></thead><tbody>${
    rows.map(r => `<tr class="${r.ch ? 'champrow' : ''}"><td class="n">${r.y ? yLink(r.y) : '—'}</td><td><b>${esc(r.m)}</b>${r.ch ? ' <span class="star" title="Modelo campeão mundial de construtores">★</span>' : ''}</td><td>${teamEngineHTML(r.t, id, {flag: false, z: r.y ? H.Z?.[r.y] : null, year: r.y})}</td></tr>`).join('')
  }</tbody></table></div>`;
}

function pageConstrutor(id) {
  if (!X.C[id] && id === 'catherham') id = 'caterham';
  const c = X.C[id]; if (!c) return notFound();
  const order = H.C.slice().sort((a, b) => (b.v || 0) - (a.v || 0) || (b.p || 0) - (a.p || 0));
  const [l, r] = neigh(order, id, x => `#/construtor/${x.id}`, x => x.nome);
  setChrome(c.nome, l, r, 'construtores');
  const gpSet = new Set([...Object.keys(X.cGP[id] || {}), ...Object.keys(X.cPodGP[id] || {})]);
  const byGP = [...gpSet].map(g => ({g, p: X.cGP[id]?.[g] || 0, pod: X.cPodGP[id]?.[g]?.n || 0, p1: X.cPodGP[id]?.[g]?.p1 || 0, p2: X.cPodGP[id]?.[g]?.p2 || 0, p3: X.cPodGP[id]?.[g]?.p3 || 0})).sort((a, b) => b.pod - a.pod || b.p - a.p);
  const recs = X.recOf[id] || [];
  const eng = X.E[id];
  const years = H.T.filter(t => t.vc === id || t.cc === id);
  const drvs = X.cDrivers?.[id] || [];
  const chas = X.cChassis?.[id] || [];
  const ficha = X.allFichas?.[id];
  const podTot = ficha?.pod || byGP.reduce((s, x) => s + (x.pod || 0), 0);
  const heroLogo = c.logo || (ficha?.logos?.length ? `img/equipes/${ficha.logos[ficha.logos.length - 1][1]}` : '');
  return `<div class="profile">
    <div class="pic"><div class="pic-hero">${c.iso ? `<span class="pic-flag-wrap"><img class="pic-flag" src="https://flagcdn.com/w160/${esc(c.iso)}.png" alt="" width="140"><i class="pic-flag-sheen"></i></span>` : ''}${heroLogo ? `<span class="badge lg badge-photo badge-logo" style="--c:${esc(c.cor || '#176AC7')};border-radius:8px"><img src="${logoSrc(heroLogo)}" alt="${esc(c.nome)}"></span>` : `<span class="badge lg badge-car" style="--c:${esc(c.cor || '#176AC7')}">${teamCarSVG(c.cor || '#176AC7', 86)}</span>`}</div><div class="num">${c.v || 0} <i>vitórias</i></div></div>
    <fieldset class="facts">
      <div class="field"><div>Construtor</div><div class="${champCls(c)}">${esc(c.nome)}</div></div>
      <div class="field"><div>Nacionalidade</div><div>${nat(c.iso, c.nac)} ${esc(countryName(c.nac))}</div></div>
      <div class="field"><div>Status</div><div>${c.camp === 'ativo' ? '<span class="ch-a">Campeão — em atividade</span>' : c.camp === 'ex' ? '<span class="ch-x">Campeão — não ativo</span>' : isActiveCons(c) ? '<span class="act-cur">Construtor ativo no grid atual da F1</span>' : 'Sem título de construtores'}</div></div>
      ${c.sede || ficha?.sede ? `<div class="field"><div>Sede</div><div>${esc(cap(c.sede || ficha.sede))}</div></div>` : ''}
      ${c.motorAtual ? `<div class="field"><div>Motor</div><div>${resolveEid(c.motorAtual) ? eLink(resolveEid(c.motorAtual)) : esc(fmtEngName(c.motorAtual))}</div></div>` : ''}
      ${c.pilotosAtuais ? `<div class="field"><div>Pilotos atuais</div><div>${esc(c.pilotosAtuais)}</div></div>` : ''}
      <div class="field"><div>Vitórias</div><div>${c.v || 0}${X.rankC.v[id] ? ` · ${ord(X.rankC.v[id])} no ranking` : ''}</div></div>
      <div class="field"><div>Pole-positions</div><div>${c.p || 0}${X.rankC.p[id] ? ` · ${ord(X.rankC.p[id])} no ranking` : ''}</div></div>
      <div class="field"><div>Pódios</div><div>${podTot || '—'}</div></div>
      <div class="field"><div>Pilotos na equipe</div><div>${drvs.length ? `<b>${drvs.length}</b> piloto${drvs.length > 1 ? 's' : ''}` : '—'}${chas.length ? ` · <b>${chas.length}</b> chassi${chas.length > 1 ? 's' : ''}` : ''}</div></div>
      <div class="field"><div>Títulos</div><div>${c.tit ? `${c.tit.length} (${c.tit.map(yLink).join(', ')})` : '—'}</div></div>
      <div class="field"><div>Vice-campeonatos</div><div>${c.vice ? `${c.vice.length} (${yrs(c.vice)})` : '—'}</div></div>
      ${chefeOf(id)}
      ${eng ? `<div class="field"><div>Como motor</div><div>${eLink(eng.id)} · ${eng.v} vitórias · ${eng.tit.length} título(s)</div></div>` : ''}
    </fieldset></div>
  ${fichaOf(id)}
  <div class="separator"></div>
  <h5>Pilotos que correram pela <b>${esc(c.nome)}</b> <span class="muted">(${drvs.length} piloto${drvs.length !== 1 ? 's' : ''} · vitórias, poles e pódios dentro da equipe)</span></h5>
  ${teamDriversBlock(id)}
  <div class="separator"></div>
  <div class="two-col">
    <div><h5>Pódios e poles por <b>Grande Prêmio</b></h5>${byGP.length ? `<div class="table-wrap"><table class="datatable" data-sortable><thead><tr><th data-sort="s">GP</th><th class="n" data-sort="n">Pódios*</th><th class="n" data-sort="n">1º</th><th class="n" data-sort="n">2º</th><th class="n" data-sort="n">3º</th><th class="n" data-sort="n">Poles</th></tr></thead><tbody>${byGP.map(x => `<tr><td>${gCell(x.g)}</td><td class="n"><b>${x.pod || ''}</b></td><td class="n">${x.p1 || ''}</td><td class="n">${x.p2 || ''}</td><td class="n">${x.p3 || ''}</td><td class="n">${x.p || ''}</td></tr>`).join('')}</tbody></table></div><p class="small muted">* Pódios por GP contados a partir dos resultados corrida a corrida.</p>` : '<p class="muted">Sem pódios ou poles por GP registradas.</p>'}</div>
    <div><h5><b>Recordes</b></h5>${recs.length ? `<ul class="reclist">${recs.map(x => `<li><b>${esc(x.title)}</b> — ${esc(x.v)}${x.x ? ` <span class="muted">(${esc(x.x)})</span>` : ''}</li>`).join('')}</ul>` : '<p class="muted">Nenhum recorde absoluto.</p>'}
    ${chasOfAll(id)}
    ${X.cS[id] ? `<h5>Temporadas nos <b>construtores</b></h5><div class="table-wrap"><table class="datatable" data-sortable><thead><tr><th class="n" data-sort="n">Ano</th><th class="n" data-sort="n">Pos.</th><th data-sort="s">Equipe</th><th class="n" data-sort="n">Pts</th></tr></thead><tbody>${X.cS[id].map(s => `<tr><td class="n">${yLink(s.ano)}</td><td class="n ${posCls(s.pos)}">${s.pos}º</td><td>${teamEngineHTML(s.nome, id, {flag: false, z: H.Z?.[s.ano], year: s.ano})}</td><td class="n">${s.pts ?? '—'}</td></tr>`).join('')}</tbody></table></div>` : ''}
    ${years.length && !X.cS[id] ? `<h5>Temporadas em <b>destaque</b></h5><div class="table-wrap"><table class="datatable"><thead><tr><th class="n">Ano</th><th>Posição</th><th>Motor campeão</th></tr></thead><tbody>${years.reverse().map(t => `<tr><td class="n">${t.ano}</td><td>${t.cc === id ? '<b class="ch-a">Campeão</b>' : 'Vice-campeão'}</td><td>${t.mot ? eCell(t.mot) : '—'}</td></tr>`).join('')}</tbody></table></div>` : ''}</div>
  </div>`;
}

/* ---------------- MOTORES ---------------- */
function pageMotores() {
  setChrome('Motores', null, null, 'motores');
  const decs = [...new Set(H.T.filter(t => t.mot).map(t => Math.floor(t.ano / 10) * 10))];
  return `<div class="two-col"><div><h5>Estatísticas por <b>motor</b> <span class="muted">(desde 1960)</span></h5>
  <div class="table-wrap"><table class="datatable" data-sortable><thead><tr><th class="n" data-sort="n">#</th><th data-sort="s">Motor</th><th data-sort="s">Nac.</th><th class="n" data-sort="n">Vitórias</th><th class="n" data-sort="n">Poles</th><th class="n" data-sort="n">Pódios</th><th class="n" data-sort="n">Títulos</th></tr></thead><tbody>${
    H.E.map((e, k) => `<tr><td class="n ${posCls(k + 1)}">${k + 1}</td><td>${eLink(e.id)}</td><td>${nat(e.iso, e.nac)}</td><td class="n"><b>${e.v || ''}</b></td><td class="n">${e.p || ''}</td><td class="n">${e.pod || ''}</td><td class="n">${e.tit.length || ''}</td></tr>`).join('')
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
    <div class="pic"><div class="pic-hero">${e.iso ? `<span class="pic-flag-wrap"><img class="pic-flag" src="https://flagcdn.com/w160/${esc(e.iso)}.png" alt="" width="140"><i class="pic-flag-sheen"></i></span>` : ''}<span class="badge lg badge-eng" style="--c:#334155">${engineSVG('#176AC7', 76)}</span></div><div class="num">${e.v} <i>vitórias</i></div></div>
    <fieldset class="facts">
      <div class="field"><div>Motor</div><div class="${champCls(e)}">${esc(e.nome)}</div></div>
      <div class="field"><div>Nacionalidade</div><div>${nat(e.iso, e.nac)} ${esc(countryName(e.nac))}</div></div>
      <div class="field"><div>Vitórias (desde 1960)</div><div>${e.v} · ${ord(H.E.indexOf(e) + 1)} no ranking</div></div>
      <div class="field"><div>Pole-positions</div><div><b>${e.p || 0}</b></div></div>
      <div class="field"><div>Pódios</div><div><b>${e.pod || 0}</b></div></div>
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
  return `<div class="contenttab"><span class="on">Somatório do site</span><a href="#/paises-temporada">Países por temporada</a></div><p class="subtitle">Somatório por nacionalidade dos pilotos e construtores · clique nos cabeçalhos para ordenar</p><div class="table-wrap"><table class="datatable" data-sortable><thead><tr><th data-sort="s">Nação</th><th class="n" data-sort="n">Pilotos</th><th class="n" data-sort="n">Vencedores</th><th class="n" data-sort="n">Vitórias</th><th class="n" data-sort="n">Poles</th><th class="n" data-sort="n">Pódios</th><th class="n" data-sort="n">Campeões</th><th class="n" data-sort="n">Vices</th><th class="n" data-sort="n">Construtores</th><th class="n" data-sort="n">Vit. constr.</th></tr></thead><tbody>${
    list.map(n => `<tr><td data-v="${esc(countryName(n.code))}">${flg(n.iso, n.code)} <a href="#/nacao/${n.code}">${esc(countryName(n.code))}</a></td><td class="n">${n.pilotos || ''}</td><td class="n">${n.venc || ''}</td><td class="n"><b>${n.v || ''}</b></td><td class="n">${n.p || ''}</td><td class="n">${n.pod || ''}</td><td class="n">${n.camp || ''}</td><td class="n">${n.vice || ''}</td><td class="n">${n.cons || ''}</td><td class="n">${n.vc || ''}</td></tr>`).join('')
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

  const tabs = `<div class="contenttab"><a href="#/nacoes">Somatório do site</a><span class="on">Países por temporada</span></div>`;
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
  ['fichas', 'Fichas das equipes', 'Fichas completas de todas as equipes da história da F1 Fantasy: chassis, temporadas, estatísticas e pilotos ano a ano'],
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
const arqTabs = cur => `<div class="contenttab">${[['arquivo', 'Arquivo'], ['fichas', 'Equipes'], ['historia', 'História'], ['linhagens', 'Linhagens'], ['chassis', 'Chassis'], ['carros', 'Carros'], ['regulamentos', 'Regulamentos'], ['reservas', 'Reservas'], ['testes', 'Testes'], ['superlicenca', 'Superlicença'], ['patrocinadores', 'Patrocinadores']].map(([k, l]) => k === cur ? `<span class="on">${l}</span>` : `<a href="#/${k}">${l}</a>`).join('')}</div>`;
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
function slFormatDriver(n, pid) {
  if (pid && X.P[pid]) return pCell(pid);
  const f1 = matchF1Driver(n, '');
  if (f1) return pCell(f1.id);
  const clean = String(n || '').trim();
  if (!clean) return '—';
  // Normaliza nomes em maiúsculas ou "Nome Sobrenome" para "SOBRENOME Nome"
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) {
    const first = cap(parts[0]);
    const rest = parts.slice(1).join(' ').toUpperCase();
    return esc(`${rest} ${first}`);
  }
  return esc(clean.toUpperCase());
}

function pageSuperlicenca(sub = '') {
  const isAptos = sub === 'aptos';
  setChrome(`Pontos da superlicença · ${isAptos ? 'Aptos' : 'Em busca da superlicença'}`, {href: '#/testes', text: 'Testes'}, {href: '#/editor/superlicenca', text: 'Editar Superlicença'}, 'arquivo');
  if (!D || !D.sl) return noDocs();
  const S = D.sl;
  const reg = (S.reg || []).map((row, idx) => ({n: row[0], v: Number(row[1]) || 0, p: row[2] || '', idx}));
  const naoAptos = reg.filter(r => r.v < S.min).sort((a, b) => b.v - a.v);
  const aptos = reg.filter(r => r.v >= S.min).sort((a, b) => b.v - a.v);
  const shown = isAptos ? aptos : naoAptos;
  const slTabs = `<div class="alpha" style="margin-bottom:10px">
    <a href="#/superlicenca" class="${!isAptos ? 'Fav' : ''}">Não aptos (${naoAptos.length})</a>
    <a href="#/superlicenca/aptos" class="${isAptos ? 'Fav' : ''}">Aptos — ${S.min}+ pts (${aptos.length})</a>
    <a href="#/editor/superlicenca" style="margin-left:auto">✎ Editar pontos</a>
  </div>`;
  const listTitle = isAptos ? `Pilotos <b>aptos à Superlicença</b> (${S.min}+ pontos)` : `Pilotos <b>ainda não aptos</b> (abaixo de ${S.min} pontos)`;
  const listTable = shown.length
    ? tblw('<th class="n">#</th><th>Piloto</th><th class="n">Pontos</th><th class="n">Faltam</th>', shown.map((r, k) => `<tr>
        <td class="n">${k + 1}</td>
        <td>${slFormatDriver(r.n, r.p)}</td>
        <td class="n"><b>${r.v}</b></td>
        <td class="n">${r.v >= S.min ? '<span class="up">Apto</span>' : `<span class="muted">-${S.min - r.v}</span>`}</td>
      </tr>`).join(''))
    : `<div class="empty">Nenhum piloto nesta categoria.</div>`;
  return arqTabs('superlicenca') + slTabs + `<p class="subtitle">Superlicença da FIA: mínimo de <b>${S.min} pontos</b> necessários. ${champLegend()}</p>
  <div class="two-col">
    <div>${(S.cat || []).map(c => `<h5>${esc(cap(c.n))}</h5>${tblw('<th class="n">Pos.</th><th class="n">Pontos</th>', c.p.map(([p, v]) => `<tr><td class="n">${p}º</td><td class="n"><b>${v}</b></td></tr>`).join(''))}`).join('')}</div>
    <div><h5>${listTitle}</h5>${listTable}</div>
  </div>`;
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
  if (h && h.t) out += `<div class="separator"></div><div class="prose"><h5>História da <b>temporada</b></h5><p>${esc(h.t)}</p><p class="small"><a href="#/historia/${Math.floor(y / 10) * 10}">História da F1 — ${Math.floor(y / 10) * 10}s »</a></p></div>`;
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
const fichaOf = id => {
  const f = X.allFichas?.[id];
  if (!f) return '';
  const logosHtml = f.logos?.length ? `<div class="fichalogos">${f.logos.map(([per, fn]) => `<figure><img src="${logoSrc(`img/equipes/${fn}`)}" alt="Logo ${esc(f.nome)} ${esc(per)}" loading="lazy"><figcaption>${esc(per.replace(/\s*-\s*/g, '–'))}</figcaption></figure>`).join('')}</div>` : '';
  const meta = [f.est ? `estreia ${f.est}` : '', f.sede ? `sede ${cap(f.sede)}` : '', f.anos?.length ? `${f.anos.length} temporada(s)` : ''].filter(Boolean).join(' · ');
  return `<div class="separator"></div><div class="fichamini">${logosHtml}<p><b>${esc(f.nome)}</b>${meta ? ` · ${esc(meta)}` : ''}. <a href="#/ficha/${id}">Ficha completa da equipe: chassis, temporadas e pilotos ano a ano »</a></p></div>`;
};

function pageFichas(filter = '') {
  setChrome('Fichas das equipes', null, null, 'arquivo');
  const all = Object.values(X.allFichas || {}).sort((a, b) => (b.tc || 0) - (a.tc || 0) || (b.v || 0) - (a.v || 0) || (b.p || 0) - (a.p || 0) || a.nome.localeCompare(b.nome, 'pt'));
  const fKey = ['ativas', 'oficiais', 'vencedoras'].includes(filter) ? filter : '';
  const list = all.filter(f => {
    if (fKey === 'ativas') return f.ativo;
    if (fKey === 'oficiais') return f.official;
    if (fKey === 'vencedoras') return (f.v || 0) > 0;
    return true;
  });
  const nAt = all.filter(f => f.ativo).length;
  const nOf = all.filter(f => f.official).length;
  const nWn = all.filter(f => (f.v || 0) > 0).length;
  const cardImg = f => {
    if (f.logos?.length) return `<span class="fl"><img src="${logoSrc(`img/equipes/${f.logos[f.logos.length - 1][1]}`)}" alt="Logo ${esc(f.nome)}" loading="lazy"></span>`;
    if (f.logo) return `<span class="fl"><img src="${logoSrc(f.logo)}" alt="Logo ${esc(f.nome)}" loading="lazy"></span>`;
    return `<span class="fl ficha-badge-card ficha-car-card" style="--c:${esc(f.cor || '#176AC7')}">${teamCarSVG(f.cor || '#176AC7', 66)}</span>`;
  };
  return arqTabs('fichas') + `<div class="ficha-toolbar">
    <div class="alpha" style="margin:0">
      <a href="#/fichas" class="${!fKey ? 'Fav' : ''}">Todas (${all.length})</a>
      <a href="#/fichas/ativas" class="${fKey === 'ativas' ? 'Fav' : ''} act-pill">● Ativas 2025 (${nAt})</a>
      ${nOf ? `<a href="#/fichas/oficiais" class="${fKey === 'oficiais' ? 'Fav' : ''}">Dossiê oficial (${nOf})</a>` : ''}
      <a href="#/fichas/vencedoras" class="${fKey === 'vencedoras' ? 'Fav' : ''}">Com vitórias (${nWn})</a>
    </div>
    <input id="fichaFilterInput" type="search" placeholder="Filtrar equipe…" aria-label="Filtrar equipe">
  </div>
  <p class="subtitle">Fichas completas de todas as ${all.length} equipes da Fórmula 1 Fantasy: chassis, temporadas, estatísticas e pilotos ano a ano.</p>
  <div class="fichagrid" id="fichaGrid">${list.map(f => {
    const c = X.C[f.id];
    const per = f.est ? `${f.est}–${f.ativo || (f.ult >= 2025) ? '' : (f.ult || f.est)}` : 'Histórica';
    return `<a class="fichacard" data-name="${esc(norm(f.nome))}" href="#/ficha/${f.id}">${cardImg(f)}<b class="${c ? champCls(c) : ''}">${esc(f.nome)}</b><span>${esc(per)}${f.sede ? ` · ${esc(cap(f.sede))}` : ''}</span><span>${f.tc || 0} título(s) · ${f.v || 0}V · ${f.p || 0}P · ${(X.cDrivers?.[f.id] || []).length} pil.</span></a>`;
  }).join('')}</div>
  ${D?.fichasDiv?.length ? `<div class="separator"></div><h5>Divergências entre as fichas e o restante do site</h5><p class="small muted">Os números do site vêm das folhas de estatísticas e dos resultados GP a GP; quando a ficha diverge, o site mantém esses valores e registra a diferença aqui.</p><ul class="reclist small">${D.fichasDiv.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}`;
}

function pageFicha(id) {
  if (!X.allFichas?.[id] && id === 'catherham') id = 'caterham';
  const f = X.allFichas?.[id];
  if (!f) return notFound();
  const ids = Object.keys(X.allFichas).sort((a, b) => (X.allFichas[b].tc || 0) - (X.allFichas[a].tc || 0) || (X.allFichas[b].v || 0) - (X.allFichas[a].v || 0) || X.allFichas[a].nome.localeCompare(X.allFichas[b].nome, 'pt'));
  const i = ids.indexOf(id);
  const nm = k => X.allFichas[k]?.nome || k;
  setChrome(fmtConsName(f.nome), ids[i - 1] && {href: `#/ficha/${ids[i - 1]}`, text: fmtConsName(nm(ids[i - 1]))}, ids[i + 1] && {href: `#/ficha/${ids[i + 1]}`, text: fmtConsName(nm(ids[i + 1]))}, 'arquivo');
  const T = Object.fromEntries((H.T || []).map(t => [t.ano, t]));
  const c = X.C[id];
  const row = ([y, mod, pos, L, pts]) => {
    const cc = T[y]?.cc === id;
    return `<tr class="${cc ? 'champrow' : ''}"><td class="n">${H.Z?.[y] || D?.hist?.[y] ? yLink(y) : y}</td><td><b>${esc(mod || '—')}</b>${cc ? ' <span class="star" title="Campeão de construtores">★</span>' : ''}</td><td class="n ${pos ? posCls(pos) : ''}">${pos === 0 ? '<span class="muted">cancelada</span>' : pos ? pos + 'º' : '—'}</td><td class="n">${pts != null ? `<b>${pts}</b>` : '<span class="muted">—</span>'}</td><td>${(L || []).length ? L.map(([nac, p, n, dp]) => `<span class="fp">${nac ? natc(nac) : ''} ${dName(n, p)}${dp ? ` <span class="muted">(${dp}º)</span>` : ''}${p && T[y]?.cp === p ? ' <span class="tag champtag" title="Campeão de pilotos">campeão</span>' : ''}</span>`).join('') : '<span class="muted">—</span>'}</td></tr>`;
  };
  let secs = '';
  if (f.eras?.length) {
    secs = f.eras.map(([e, img]) => {
      const [a, b] = ERAS[e - 1];
      const rows = f.anos.filter(r => r[0] >= a && r[0] <= b);
      return rows.length ? `<section class="fichaera"><h5>${eraLbl(e)}</h5><div class="fichaerabox"><figure class="fichacar"><img src="img/equipes/${img}" alt="Carro ${esc(f.nome)} ${eraLbl(e)}" loading="lazy"></figure>${tblw('<th class="n">Ano</th><th>Chassi / Modelo</th><th class="n">Pos.</th><th class="n">Pts</th><th>Pilotos (posição final)</th>', rows.map(row).join(''), 'fichatbl')}</div></section>` : '';
    }).join('');
  } else if (f.anos?.length) {
    secs = `<section class="fichaera"><h5>Histórico temporada a temporada <span class="muted">(${f.anos.length} temporada${f.anos.length > 1 ? 's' : ''})</span></h5>${tblw('<th class="n">Ano</th><th>Chassi / Modelo</th><th class="n">Pos.</th><th class="n">Pts</th><th>Pilotos (posição final)</th>', f.anos.slice().reverse().map(row).join(''), 'fichatbl')}</section>`;
  } else {
    secs = `<p class="muted">Sem registro detalhado ano a ano para esta equipe.</p>`;
  }
  const drvs = X.cDrivers?.[id] || [];
  const chas = X.cChassis?.[id] || [];
  const heroPic = f.logos?.length
    ? `<div class="pic fichalogos">${f.logos.map(([per, fn]) => `<figure><img src="${logoSrc(`img/equipes/${fn}`)}" alt="Logo ${esc(f.nome)} ${esc(per)}"><figcaption>${esc(per.replace(/\s*-\s*/g, '–'))}</figcaption></figure>`).join('')}</div>`
    : `<div class="pic"><div class="pic-hero">${f.iso ? `<span class="pic-flag-wrap"><img class="pic-flag" src="https://flagcdn.com/w160/${esc(f.iso)}.png" alt="" width="140"><i class="pic-flag-sheen"></i></span>` : ''}${f.logo ? `<span class="badge lg badge-photo badge-logo" style="--c:${esc(f.cor || '#176AC7')};border-radius:8px"><img src="${logoSrc(f.logo)}" alt="${esc(f.nome)}"></span>` : `<span class="badge lg badge-car" style="--c:${esc(f.cor || '#176AC7')}">${teamCarSVG(f.cor || '#176AC7', 86)}</span>`}</div><div class="num">${f.v || 0} <i>vitórias</i></div></div>`;
  return arqTabs('fichas') + `<div class="profile">
    ${heroPic}
    <fieldset class="facts">
      <div class="field"><div>Equipe</div><div><b class="${c ? champCls(c) : ''}">${esc(f.nome)}</b>${c ? ` · <a href="#/construtor/${id}">página do construtor »</a>` : ''}</div></div>
      ${f.nac ? `<div class="field"><div>Nacionalidade</div><div>${nat(f.iso, f.nac)} ${esc(countryName(f.nac))}</div></div>` : ''}
      ${f.est ? `<div class="field"><div>Estreia</div><div>${H.Z?.[f.est] ? yLink(f.est) : f.est}</div></div>` : ''}
      ${f.sede ? `<div class="field"><div>Sede</div><div>${esc(cap(f.sede))}</div></div>` : ''}
      <div class="field"><div>Títulos de construtores</div><div>${f.tc}${c?.tit ? ` <span class="muted">(${c.tit.map(yLink).join(', ')})</span>` : ''}</div></div>
      <div class="field"><div>Títulos de pilotos</div><div>${f.tp}${f.official && f.tpCalc !== f.tp ? ` <span class="muted">(a lista ano a ano mostra ${f.tpCalc})</span>` : ''}</div></div>
      <div class="field"><div>Vitórias</div><div>${f.v}</div></div>
      <div class="field"><div>Pole-positions</div><div>${f.p}</div></div>
      <div class="field"><div>Pódios</div><div>${f.pod || '—'}</div></div>
      <div class="field"><div>Pilotos</div><div><b>${drvs.length || f.npil[0]}</b>${chas.length ? ` · <b>${chas.length}</b> chassi(s)` : ''}</div></div>
      ${f.anos.length ? `<div class="field"><div>Temporadas</div><div>${f.anos.length} <span class="muted">(${f.anos[0][0]}–${f.anos[f.anos.length - 1][0]})</span></div></div>` : ''}
      ${chefeOf(id)}
    </fieldset></div>
  <div class="separator"></div>${secs}
  <div class="separator"></div>
  <h5>Pilotos que correram pela <b>${esc(f.nome)}</b> <span class="muted">(${drvs.length} piloto${drvs.length !== 1 ? 's' : ''})</span></h5>
  ${teamDriversBlock(id)}`;
}


/* ---------------- FICHA DA CORRIDA (modelo STATS F1) ---------------- */
function pageCorrida(y, round) {
  const rc = X.raceMap[`${y}/${round}`];
  if (!rc) return notFound();
  const idx = X.races.indexOf(rc);
  const prevR = X.races[idx - 1], nextR = X.races[idx + 1];
  const g = rc.gid ? X.G[rc.gid] : null;
  const gpShort = g ? gName(g) : rc.gp;
  setChrome(
    `${rc.r}. ${gpShort} ${rc.ano}`,
    prevR && {href: `#/corrida/${prevR.ano}/${prevR.r}`, text: `${prevR.r}. ${prevR.gp} ${prevR.ano}`},
    nextR && {href: `#/corrida/${nextR.ano}/${nextR.r}`, text: `${nextR.r}. ${nextR.gp} ${nextR.ano}`},
    'temporadas'
  );

  // Pódio visual (2º | 1º | 3º) com degraus metálicos estilo STATS F1
  const shortDrv = pid => {
    const p = X.P[pid];
    if (!p) return esc(pid);
    return esc(`${p.n ? p.n[0].toUpperCase() + '.' : ''}${p.s.toUpperCase()}`);
  };
  const stepSlot = (slot, pos) => {
    if (!slot) return `<div class="rp-slot rp-p${pos}"></div>`;
    const p = X.P[slot.pid];
    const badge = p ? pBadge(slot.pid, 'lg') : `<span class="badge lg" style="--c:#176AC7"><span>${esc(String(slot.pid).slice(0, 2).toUpperCase())}</span></span>`;
    const teamTxt = (slot.eq || slot.cid) ? teamEngineHTML(slot.eq || '', slot.cid, {flag: false, z: H.Z?.[rc.ano], year: rc.ano}) : '—';
    return `<div class="rp-slot rp-p${pos}">
      <div class="rp-top">${badge}</div>
      <div class="rp-step">
        <div class="rp-pos">${pos}º</div>
        <div class="rp-drv">${p ? `<a href="#/piloto/${p.id}">${shortDrv(slot.pid)}</a>` : esc(slot.pid)}</div>
        <div class="rp-team">${teamTxt}</div>
      </div>
    </div>`;
  };
  const podiumArea = `<div class="race-podium-area">
    ${g?.iso ? `<img class="rp-flag" src="https://flagcdn.com/w160/${esc(g.iso)}.png" alt="" width="120" height="80">` : ''}
    <div class="rp-podium">${stepSlot(rc.pod[1], 2)}${stepSlot(rc.pod[0], 1)}${stepSlot(rc.pod[2], 3)}</div>
  </div>`;

  // Caixa azul lateral direita (modelo STATS F1)
  const z = H.Z?.[rc.ano];
  const t = H.T.find(x => x.ano === rc.ano);
  const carImg = D?.carros?.gal?.[rc.ano]?.[0];
  const reg = regOf(rc.ano);
  const poleHtml = rc.pole
    ? `${pCellAny(rc.pole.pid)}${(rc.pole.eq || rc.pole.cid) ? `<br><span class="small">${teamEngineHTML(rc.pole.eq || '', rc.pole.cid, {flag: false, z: H.Z?.[rc.ano], year: rc.ano})}</span>` : ''}`
    : '<span>Não registrada</span>';
  const infoBox = `<aside class="race-infobox">
    <div class="ri-head">${rc.seq}º Grande Prêmio registrado</div>
    <div class="ri-sub">
      <b>${g ? `<a href="#/gp/${g.id}">${esc(g.nome)}</a>` : esc(rc.gp)}</b>
      <div class="ri-meta">Temporada ${yLink(rc.ano)} · Etapa ${rc.r} de ${rc.totalInSeason}${rc.gpEd ? ` · ${rc.gpEd}ª edição GP a GP` : ''}</div>
      <div class="ri-pole"><span class="ri-lbl">Pole-position:</span> ${poleHtml}</div>
    </div>
    <div class="ri-body">
      <ul class="ri-links">
        <li>• <a href="#/temporada/${rc.ano}">Temporada ${rc.ano} (classificação)</a></li>
        ${g ? `<li>• <a href="#/gp/${g.id}">Histórico: ${esc(g.nome)}</a></li>` : ''}
        ${g ? `<li>• <a href="#/gp/${g.id}/podios">Pódios de pilotos no GP</a></li>` : ''}
        ${g ? `<li>• <a href="#/gp/${g.id}/podios-construtores">Pódios de construtores no GP</a></li>` : ''}
        ${g ? `<li>• <a href="#/gp/${g.id}/edicoes">Todas as edições do GP</a></li>` : ''}
        <li>• <a href="#/paises-temporada/${Math.floor(rc.ano / 10) * 10}">Países dos pilotos (${rc.ano})</a></li>
        ${D?.carros?.mod?.[rc.ano] || D?.carros?.spec?.[rc.ano] ? `<li>• <a href="#/carros/${rc.ano}">Carros e specs ${rc.ano}</a></li>` : ''}
        ${reg ? `<li>• <a href="#/regulamentos/${D.reg.indexOf(reg)}">Regulamento (${esc(reg.t.replace(/\s*-\s*/, '–'))})</a></li>` : ''}
      </ul>
      <div class="ri-poster">
        ${carImg ? `<img src="img/carros/${esc(carImg)}" alt="Carro ${rc.ano}" loading="lazy">` : (g?.iso ? `<img src="https://flagcdn.com/w160/${esc(g.iso)}.png" alt="${esc(gpShort)}">` : '')}
        <span>${rc.ano} · ${esc(gpShort)}</span>
      </div>
    </div>
    ${t?.cp ? `<div class="ri-foot">Campeão ${rc.ano}: ${pLink(t.cp)}${t.cc ? ` · ${cLink(t.cc)}` : ''}</div>` : ''}
  </aside>`;

  // Bloco inferior "Você sabia?" com 3 colunas brancas (Pilotos | Construtores | Nações & Temporada)
  const ordF = n => `${n}ª`;
  const ordM = n => `${n}º`;
  const pFacts = [];
  for (const m of rc.ms.p) {
    const nm = pLinkAny(m.pid);
    if (m.k === 'win') {
      const uniq = m.n === 1 && X.raceTotals.pWinC[m.pid] === 1;
      pFacts.push(`${uniq ? '1ª e única' : ordF(m.n)} vitória para ${nm}`);
    } else if (m.k === 'pole') {
      const uniq = m.n === 1 && X.raceTotals.pPolC[m.pid] === 1;
      pFacts.push(`${uniq ? '1ª e única' : ordF(m.n)} pole-position para ${nm}`);
    } else if (m.k === 'pod') {
      const uniq = m.n === 1 && X.raceTotals.pPodC[m.pid] === 1;
      pFacts.push(`${uniq ? '1º e único' : ordM(m.n)} pódio para ${nm}`);
    } else if (m.k === 'gpwin' && g) {
      pFacts.push(`${ordF(m.n)} vitória de ${nm} no ${esc(g.nome)}`);
    }
  }
  if (rc.pod[0] && g?.iso && X.P[rc.pod[0].pid]?.iso === g.iso) {
    pFacts.push(`Vitória em GP nacional para ${pLinkAny(rc.pod[0].pid)}`);
  }
  if (rc.pole && g?.iso && X.P[rc.pole.pid]?.iso === g.iso) {
    pFacts.push(`Pole-position em GP nacional para ${pLinkAny(rc.pole.pid)}`);
  }

  const cFacts = [];
  for (const m of rc.ms.c) {
    const nm = cLinkAny(m.cid);
    if (m.k === 'win') {
      const uniq = m.n === 1 && X.raceTotals.cWinC[m.cid] === 1;
      cFacts.push(`${uniq ? '1ª e única' : ordF(m.n)} vitória para ${nm}`);
    } else if (m.k === 'pole') {
      const uniq = m.n === 1 && X.raceTotals.cPolC[m.cid] === 1;
      cFacts.push(`${uniq ? '1ª e única' : ordF(m.n)} pole-position para ${nm}`);
    } else if (m.k === 'pod') {
      const uniq = m.n === 1 && X.raceTotals.cPodC[m.cid] === 1;
      cFacts.push(`${uniq ? '1º e único' : ordM(m.n)} pódio para ${nm}`);
    } else if (m.k === 'oneTwo') {
      cFacts.push(`Dobradinha (1º e 2º) para ${nm}`);
    } else if (m.k === 'triple') {
      cFacts.push(`Pódio triplo (1º, 2º e 3º) para ${nm}`);
    }
  }

  const nFacts = [];
  for (const m of rc.ms.n) {
    const nm = `${flg(H.ISO?.[m.nac], m.nac)}<a href="#/nacao/${esc(m.nac)}">${esc(countryName(m.nac))}</a>`;
    if (m.k === 'win') nFacts.push(`${ordF(m.n)} vitória para ${nm}`);
    else if (m.k === 'pole') nFacts.push(`${ordF(m.n)} pole-position para ${nm}`);
  }
  if (z?.d?.length) {
    rc.pod.forEach((slot, k) => {
      if (!slot) return;
      const pos = z.d.findIndex(x => x[0] === slot.pid);
      if (pos >= 0) nFacts.push(`${k + 1}º na corrida: ${pLinkAny(slot.pid)} terminou o ano em <b>${pos + 1}º</b>`);
    });
  }

  const colList = arr => arr.length ? `<ul>${arr.map(x => `<li>${x}</li>`).join('')}</ul>` : '<p class="muted small">Sem marcos registrados.</p>';
  const dyk = `<section class="race-dyk">
    <div class="rdyk-head">Você sabia? <span class="rdyk-note">(marcos nas temporadas com corrida a corrida)</span></div>
    <div class="rdyk-cols">
      <div class="rdyk-col"><h5>Pilotos</h5>${colList(pFacts)}</div>
      <div class="rdyk-col"><h5>Construtores</h5>${colList(cFacts)}</div>
      <div class="rdyk-col"><h5>Nações &amp; Temporada</h5>${colList(nFacts)}</div>
    </div>
  </section>`;

  // Navegação rápida pelas etapas da mesma temporada
  const seasonRaces = X.races.filter(x => x.ano === rc.ano);
  const strip = `<div class="race-strip"><b>Etapas de ${rc.ano}:</b> ${seasonRaces.map(x => x.r === rc.r ? `<span class="on">${x.r}. ${esc(x.gp)}</span>` : `<a href="#/corrida/${x.ano}/${x.r}">${x.r}. ${esc(x.gp)}</a>`).join(' · ')}</div>`;

  return `<div class="race-hero">${podiumArea}${infoBox}</div>${dyk}${strip}`;
}


/* ---------------- EDITOR NATIVO DO SITE (#/editor) ---------------- */
const ED_TABS = [
  ['pilotos', 'Pilotos'],
  ['construtores', 'Construtores'],
  ['temporadas', 'Temporadas & Corridas'],
  ['gps', 'Grandes Prêmios'],
  ['motores', 'Motores'],
  ['recordes', 'Recordes'],
  ['nacoes', 'Nações'],
  ['arquivo', 'Arquivo'],
  ['fontes', 'Fontes'],
  ['base', 'Base (F2/F3/F4)'],
  ['superlicenca', 'Superlicença'],
  ['json', 'JSON Avançado']
];
const ED = {tab: 'pilotos', q: '', sel: null, recKind: 'RP', arqSub: 'hist', jsonTarget: 'H', confirmDel: false, confirmReset: false};

function edToast(msg, isErr = false) {
  let t = $('#edToast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'edToast';
    t.className = 'ed-toast';
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.classList.toggle('err', isErr);
  t.classList.add('show');
  clearTimeout(t._tm);
  t._tm = setTimeout(() => t.classList.remove('show'), 3200);
}

function edPersist(which = 'H', msg = 'Alterações salvas no site!') {
  let savedDisk = true;
  if (which === 'H' || which === 'both') {
    if (!store.set('sff1.edit.H', H)) savedDisk = false;
    X.dirtyH = true;
  }
  if ((which === 'D' || which === 'both') && D) {
    if (!store.set('sff1.edit.D', D)) savedDisk = false;
    X.dirtyD = true;
  }
  index(H);
  const ls = $('#leagueSeason'); if (ls && X.lastYear) ls.textContent = `1950–${X.lastYear.ano}`;
  const lu = $('#leagueUpdated'); if (lu) lu.textContent = `${H.P.length} pilotos · ${H.G.length} GPs`;
  if (!savedDisk) {
    edToast('Salvo na sessão, mas o espaço do navegador lotou! Clique em "⬇ Baixar historia.json" para gravar no arquivo.', true);
  } else {
    edToast(msg);
  }
}

function edDownload(obj, filename) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], {type: 'application/json;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  edToast(`Arquivo ${filename} baixado! Substitua em data/${filename} no GitHub.`);
}

const parseYrs = s => String(s || '').split(/[,\s;]+/).map(x => parseInt(x, 10)).filter(n => !isNaN(n) && n > 1900);
const parseIntOr0 = s => { const n = parseInt(s, 10); return isNaN(n) ? 0 : n; };
const parsePairs = s => String(s || '').split('\n').map(l => l.trim()).filter(Boolean).map(l => {
  const [id, n] = l.split(/[,;:\t]+/).map(x => x.trim());
  return [id, parseInt(n, 10) || 0];
}).filter(x => x[0] && x[1] > 0);
const fmtPairs = arr => (arr || []).map(([id, n]) => `${id}, ${n}`).join('\n');
const slugify = s => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || ('item-' + Date.now());

function pageEditor(tab = 'pilotos', sel = null, sub = null) {
  if (ED_TABS.some(t => t[0] === tab)) ED.tab = tab;
  if (sel !== null && sel !== undefined) ED.sel = sel;
  ED.confirmDel = false;
  ED.confirmReset = false;
  setChrome('Editor do Site', null, null, '');

  const dirtyBadge = (X.dirtyH || X.dirtyD)
    ? '<span class="ed-badge">● Alterações locais salvas (baixe o JSON para publicar no GitHub)</span>'
    : '<span class="ed-badge clean">Sincronizado com o site</span>';

  const toolbar = `<div class="ed-toolbar">
    <div class="ed-tb-left">
      <button type="button" id="edSaveBtn" class="btn-small ed-btn-save">💾 Salvar alterações</button>
      <button type="button" id="edDlH" class="btn-small">⬇ Baixar historia.json</button>
      ${D ? '<button type="button" id="edDlD" class="btn-small">⬇ Baixar docs.json</button>' : ''}
      <label class="btn-small ghost ed-import-lbl">⬆ Importar JSON<input type="file" id="edImportFile" accept=".json,application/json" hidden></label>
      <button type="button" id="edResetBtn" class="btn-small ghost">↺ Restaurar original</button>
    </div>
    <div class="ed-tb-right">${dirtyBadge}</div>
  </div>
  <div id="edResetConfirm" class="ed-confirm" hidden>
    <span>Descartar todas as edições locais e voltar aos arquivos originais publicados?</span>
    <button type="button" id="edResetYes" class="btn-small ed-btn-danger">Sim, restaurar</button>
    <button type="button" id="edResetNo" class="btn-small ghost">Cancelar</button>
  </div>`;

  const tabs = `<div class="contenttab ed-tabs">${ED_TABS.map(([k, l]) => k === ED.tab ? `<span class="on">${l}</span>` : `<a href="#/editor/${k}">${l}</a>`).join('')}</div>`;

  let body = '';
  switch (ED.tab) {
    case 'pilotos': body = edPilotosHTML(); break;
    case 'construtores': body = edConstrutoresHTML(); break;
    case 'temporadas': body = edTemporadasHTML(); break;
    case 'gps': body = edGPsHTML(); break;
    case 'motores': body = edMotoresHTML(); break;
    case 'recordes': body = edRecordesHTML(); break;
    case 'nacoes': body = edNacoesHTML(); break;
    case 'arquivo': body = edArquivoHTML(); break;
    case 'fontes': body = edFontesHTML(); break;
    case 'base': if (sel) ED.baseCat = sel; body = edBaseHTML(sub); break;
    case 'superlicenca': body = edSuperlicencaHTML(sel); break;
    case 'json': body = edJsonHTML(); break;
  }
  return toolbar + tabs + `<div class="ed-workspace">${body}</div>`;
}

function edPilotosHTML() {
  const q = norm(ED.q);
  const list = H.P.filter(p => !q || norm(pRaw(p) + ' ' + p.nac + ' ' + p.id).includes(q))
    .slice().sort((a, b) => (b.v || 0) - (a.v || 0) || pRaw(a).localeCompare(pRaw(b), 'pt'));
  const cur = (ED.sel && X.P[ED.sel]) ? X.P[ED.sel] : list[0];
  if (cur) ED.sel = cur.id;
  const nacs = Object.keys(H.PAIS || {}).sort();
  return `<div class="ed-split">
    <aside class="ed-list">
      <div class="ed-list-top">
        <input id="edSearch" type="search" value="${esc(ED.q)}" placeholder="Filtrar piloto…">
        <button type="button" id="edAddPiloto" class="btn-small">+ Novo</button>
      </div>
      <div class="ed-items">${list.map(p => `<button type="button" class="ed-item ${cur?.id === p.id ? 'on' : ''}" data-ed-sel="${esc(p.id)}"><span>${flg(p.iso, p.nac)}${pName(p)}</span><small>${p.v || 0}V · ${p.pod || 0}Pód</small></button>`).join('')}</div>
    </aside>
    <form id="edForm" class="ed-form" novalidate data-kind="piloto">
      ${cur ? `<h4>Editar piloto: <b>${pName(cur)}</b> <a class="small" href="#/piloto/${esc(cur.id)}">ver página »</a></h4>
      <input type="hidden" name="origId" value="${esc(cur.id)}">
      <div class="ed-grid">
        <label>Nome<input name="n" value="${esc(cur.n || '')}"></label>
        <label>Sobrenome (CAIXA ALTA)<input name="s" value="${esc(cur.s || '')}" required></label>
        <label>ID (slug)<input name="id" value="${esc(cur.id)}" required></label>
        <label>Nacionalidade<select name="nac">${nacs.map(c => `<option value="${esc(c)}" ${cur.nac === c ? 'selected' : ''}>${esc(c)} — ${esc(countryName(c))}</option>`).join('')}</select></label>
        <label>Status de campeão<select name="camp"><option value="" ${!cur.camp ? 'selected' : ''}>Sem título</option><option value="ativo" ${cur.camp === 'ativo' ? 'selected' : ''}>Campeão em atividade</option><option value="ex" ${cur.camp === 'ex' ? 'selected' : ''}>Campeão (não ativo)</option></select></label>
        <label>GPs disputados<input type="number" min="0" name="gp" value="${cur.gp || 0}"></label>
        <label>Vitórias<input type="number" min="0" name="v" value="${cur.v || 0}"></label>
        <label>Pole-positions<input type="number" min="0" name="p" value="${cur.p || 0}"></label>
        <label>Pódios<input type="number" min="0" name="pod" value="${cur.pod || 0}"></label>
        <label>Vitórias GP nacional<input type="number" min="0" name="vn" value="${cur.vn || 0}"></label>
        <label>Poles GP nacional<input type="number" min="0" name="pn" value="${cur.pn || 0}"></label>
        <label>Pódios GP nacional<input type="number" min="0" name="podn" value="${cur.podn || 0}"></label>
        <label class="full">Anos dos títulos (separados por vírgula)<input name="tit" value="${esc((cur.tit || []).join(', '))}" placeholder="Ex.: 2021, 2024"></label>
        <label class="full">Anos de vice-campeonato (separados por vírgula)<input name="vice" value="${esc((cur.vice || []).join(', '))}" placeholder="Ex.: 2020, 2023"></label>
      </div>
      <fieldset class="ed-recgrp" style="margin-top:10px">
        <legend><b>Ícone, Capacete & Equipes</b></legend>
        <div class="ed-visual-row">
          <div class="ed-vis-box">
            <div class="small muted">Ícone / Foto do piloto</div>
            <div id="edAvatarPrev" style="margin:6px 0">${pBadge(cur.id)}</div>
            <input type="hidden" name="avatar" id="edAvatarVal" value="${esc(cur.avatar || '')}">
            <div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:center">
              <label class="btn-small ghost sp-up-lbl">📷 Trocar ícone<input type="file" id="edAvatarFile" accept="image/*" hidden></label>
              <button type="button" id="edAvatarClear" class="btn-small ghost">Limpar</button>
            </div>
          </div>
          <div class="ed-vis-box">
            <div class="small muted">Piloto (Macacão, Luvas & Botas)</div>
            <div id="edBodyPrev" style="margin:4px 0">${driverBodySVG(cur.helmet || {base: NAT_COLORS[cur.nac] || '#176AC7', stripe:'#FFFFFF', visor:'#111827', style:'classic', num:''}, cur.suit || {main: NAT_COLORS[cur.nac] || '#176AC7', sec:'#1E293B', accent:'#FFFFFF', gloves:'#111827', boots:'#111827', style:'classic'}, 156)}</div>
          </div>
          <div class="ed-vis-box">
            <div class="small muted">Capacete</div>
            <div id="edHelmetPrev" style="margin:6px 0">${helmetSVG(cur.helmet || {base: NAT_COLORS[cur.nac] || '#176AC7', stripe:'#FFFFFF', visor:'#111827', style:'classic', num:''}, 74)}</div>
            <input type="hidden" name="h_img" id="edHelmetImgVal" value="${esc(cur.helmet?.img || '')}">
            <div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:center">
              <label class="btn-small ghost sp-up-lbl">📷 PNG capacete<input type="file" id="edHelmetImgFile" accept="image/*" hidden></label>
              <button type="button" id="edHelmetImgClear" class="btn-small ghost">Usar SVG</button>
            </div>
          </div>
        </div>
        <div class="ed-grid" style="margin-top:8px">
          <label>Cor base capacete<input type="color" name="h_base" value="${esc(cur.helmet?.base || NAT_COLORS[cur.nac] || '#176AC7')}"></label>
          <label>Cor faixa capacete<input type="color" name="h_stripe" value="${esc(cur.helmet?.stripe || '#ffffff')}"></label>
          <label>Cor viseira<input type="color" name="h_visor" value="${esc(cur.helmet?.visor || '#111827')}"></label>
          <label>Desenho capacete<select name="h_style">
            <option value="classic" ${(cur.helmet?.style||'classic')==='classic'?'selected':''}>Faixa Clássica</option>
            <option value="diagonal" ${cur.helmet?.style==='diagonal'?'selected':''}>Diagonal</option>
            <option value="top" ${cur.helmet?.style==='top'?'selected':''}>Topo</option>
            <option value="star" ${cur.helmet?.style==='star'?'selected':''}>Estrela</option>
            <option value="check" ${cur.helmet?.style==='check'?'selected':''}>Xadrez</option>
          </select></label>
          <label>Número<input name="h_num" value="${esc(cur.helmet?.num || '')}" maxlength="3" placeholder="Ex: 1"></label>
          <label>Macacão (principal)<input type="color" name="s_main" value="${esc(cur.suit?.main || NAT_COLORS[cur.nac] || '#176AC7')}"></label>
          <label>Macacão (mangas/cinto)<input type="color" name="s_sec" value="${esc(cur.suit?.sec || '#1e293b')}"></label>
          <label>Macacão (detalhes)<input type="color" name="s_accent" value="${esc(cur.suit?.accent || '#ffffff')}"></label>
          <label>Estilo macacão<select name="s_style">
            <option value="classic" ${(cur.suit?.style||'classic')==='classic'?'selected':''}>Faixas Laterais</option>
            <option value="chest" ${cur.suit?.style==='chest'?'selected':''}>Faixa Peitoral</option>
            <option value="chevron" ${cur.suit?.style==='chevron'?'selected':''}>V Esportivo</option>
            <option value="split" ${cur.suit?.style==='split'?'selected':''}>Bicolor</option>
          </select></label>
          <label>Cor das luvas<input type="color" name="s_gloves" value="${esc(cur.suit?.gloves || '#111827')}"></label>
          <label>Cor das botas<input type="color" name="s_boots" value="${esc(cur.suit?.boots || '#111827')}"></label>
          <label>Equipe atual<input name="eqAtual" value="${esc(cur.eqAtual || '')}" placeholder="Ex: FERRARI"></label>
          <label class="full">Equipes na carreira (separadas por vírgula)<input name="equipes" value="${esc(cur.equipes || '')}" placeholder="Ex: SAUBER (2025), HAAS (2023–2024)"></label>
          <label style="flex-direction:row;align-items:center;gap:6px"><input type="checkbox" name="ativo" ${isActiveF1(cur) ? 'checked' : ''} style="width:auto"> Piloto ativo (grid atual)</label>
        </div>
      </fieldset>
      <div class="ed-actions">
        <button type="submit" class="btn-small ed-btn-save">💾 Salvar piloto</button>
        <button type="button" id="edDelItem" class="btn-small ghost ed-btn-danger-txt">Excluir piloto</button>
      </div>` : '<p class="empty">Nenhum piloto encontrado.</p>'}
    </form>
  </div>`;
}

function edConstrutoresHTML() {
  const q = norm(ED.q);
  const list = H.C.filter(c => !q || norm(c.nome + ' ' + c.nac + ' ' + c.id).includes(q))
    .slice().sort((a, b) => (b.v || 0) - (a.v || 0) || a.nome.localeCompare(b.nome, 'pt'));
  const cur = (ED.sel && X.C[ED.sel]) ? X.C[ED.sel] : list[0];
  if (cur) ED.sel = cur.id;
  const nacs = Object.keys(H.PAIS || {}).sort();
  return `<div class="ed-split">
    <aside class="ed-list">
      <div class="ed-list-top">
        <input id="edSearch" type="search" value="${esc(ED.q)}" placeholder="Filtrar construtor…">
        <button type="button" id="edAddConstrutor" class="btn-small">+ Novo</button>
      </div>
      <div class="ed-items">${list.map(c => `<button type="button" class="ed-item ${cur?.id === c.id ? 'on' : ''}" data-ed-sel="${esc(c.id)}"><span>${flg(c.iso, c.nac)}${esc(c.nome)}</span><small>${c.v || 0}V · ${c.p || 0}P</small></button>`).join('')}</div>
    </aside>
    <form id="edForm" class="ed-form" novalidate data-kind="construtor">
      ${cur ? `<h4>Editar construtor: <b>${esc(cur.nome)}</b> <a class="small" href="#/construtor/${esc(cur.id)}">ver página »</a></h4>
      <input type="hidden" name="origId" value="${esc(cur.id)}">
      <div class="ed-grid">
        <label>Nome<input name="nome" value="${esc(cur.nome)}" required></label>
        <label>ID (slug)<input name="id" value="${esc(cur.id)}" required></label>
        <label>Nacionalidade<select name="nac">${nacs.map(c => `<option value="${esc(c)}" ${cur.nac === c ? 'selected' : ''}>${esc(c)} — ${esc(countryName(c))}</option>`).join('')}</select></label>
        <label>Status de campeão<select name="camp"><option value="" ${!cur.camp ? 'selected' : ''}>Sem título</option><option value="ativo" ${cur.camp === 'ativo' ? 'selected' : ''}>Campeão em atividade</option><option value="ex" ${cur.camp === 'ex' ? 'selected' : ''}>Campeão (não ativo)</option></select></label>
        <label>Vitórias<input type="number" min="0" name="v" value="${cur.v || 0}"></label>
        <label>Pole-positions<input type="number" min="0" name="p" value="${cur.p || 0}"></label>
        <label class="full">Anos dos títulos<input name="tit" value="${esc((cur.tit || []).join(', '))}"></label>
        <label class="full">Anos de vice-campeonato<input name="vice" value="${esc((cur.vice || []).join(', '))}"></label>
      </div>
      <fieldset class="ed-recgrp" style="margin-top:10px">
        <legend><b>Ícone / Logo, Cor Oficial & Equipe</b></legend>
        <div class="ed-visual-row">
          <div class="ed-vis-box">
            <div class="small muted">Ícone / Logo do construtor</div>
            <div id="edLogoPrev" style="margin:6px 0">${cur.logo ? `<span class="badge badge-photo" style="--c:${esc(cur.cor || '#176AC7')};border-radius:8px"><img src="${cur.logo}"></span>` : `<span class="badge" style="--c:${esc(cur.cor || '#176AC7')};border-radius:8px"><span>${esc(cur.nome.slice(0, 3).toUpperCase())}</span></span>`}</div>
            <input type="hidden" name="logo" id="edLogoVal" value="${esc(cur.logo || '')}">
            <div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:center">
              <label class="btn-small ghost sp-up-lbl">📷 Trocar ícone<input type="file" id="edLogoFile" accept="image/*" hidden></label>
              <button type="button" id="edLogoClear" class="btn-small ghost">Limpar</button>
            </div>
          </div>
          <div class="ed-grid" style="flex:1">
            <label>Cor oficial da equipe<input type="color" name="cor" value="${esc(cur.cor || '#176AC7')}"></label>
            <label>Sede<input name="sede" value="${esc(cur.sede || '')}" placeholder="Ex: Maranello, Itália"></label>
            <label>Motor atual<input name="motorAtual" value="${esc(cur.motorAtual || '')}" placeholder="Ex: Ferrari"></label>
            <label>Pilotos atuais<input name="pilotosAtuais" value="${esc(cur.pilotosAtuais || '')}" placeholder="Ex: ARTURO, ALONSO"></label>
            <label style="flex-direction:row;align-items:center;gap:6px"><input type="checkbox" name="ativo" ${isActiveCons(cur) ? 'checked' : ''} style="width:auto"> Construtor ativo (grid atual)</label>
            <label class="full">Chassis personalizados (um por linha: <code>Ano, Modelo</code>)<textarea name="chassisText" rows="3" placeholder="2025, SF-25&#10;2024, SF-24">${esc((cur.chassis || []).map(x => `${x.y || ''}, ${x.m || ''}`).join('\n'))}</textarea></label>
          </div>
        </div>
      </fieldset>
      <div class="ed-actions">
        <button type="submit" class="btn-small ed-btn-save">💾 Salvar construtor</button>
        <button type="button" id="edDelItem" class="btn-small ghost ed-btn-danger-txt">Excluir construtor</button>
      </div>` : '<p class="empty">Nenhum construtor encontrado.</p>'}
    </form>
  </div>`;
}

function edTemporadasHTML() {
  const list = H.T.slice().sort((a, b) => b.ano - a.ano);
  const curY = (ED.sel && H.T.some(t => String(t.ano) === String(ED.sel))) ? +ED.sel : list[0]?.ano;
  if (curY) ED.sel = String(curY);
  const t = H.T.find(x => x.ano === curY);
  const z = (H.Z ??= {})[curY] ??= {n: 0, src: 'corridas', d: [], c: [], r: [], vit: [], pol: [], pod: [], veq: [], peq: [], nac: []};
  const pOpts = sel => `<option value="">—</option>` + H.P.slice().sort((a, b) => pRaw(a).localeCompare(pRaw(b), 'pt')).map(p => `<option value="${esc(p.id)}" ${sel === p.id ? 'selected' : ''}>${pName(p)} (${p.nac})</option>`).join('');
  const cOpts = sel => `<option value="">—</option>` + H.C.slice().sort((a, b) => a.nome.localeCompare(b.nome, 'pt')).map(c => `<option value="${esc(c.id)}" ${sel === c.id ? 'selected' : ''}>${esc(c.nome)}</option>`).join('');
  const eOpts = sel => `<option value="">—</option>` + H.E.slice().sort((a, b) => a.nome.localeCompare(b.nome, 'pt')).map(e => `<option value="${esc(e.id)}" ${sel === e.id ? 'selected' : ''}>${esc(e.nome)}</option>`).join('');
  const gpNames = H.G.map(g => gName(g)).sort((a, b) => a.localeCompare(b, 'pt'));
  return `<div class="ed-split">
    <aside class="ed-list">
      <div class="ed-list-top">
        <input id="edNewYear" type="number" min="1950" max="2100" placeholder="Novo ano (ex. 2025)" style="width:130px">
        <button type="button" id="edAddSeason" class="btn-small">+ Ano</button>
      </div>
      <div class="ed-items">${list.map(x => `<button type="button" class="ed-item ${curY === x.ano ? 'on' : ''}" data-ed-sel="${x.ano}"><span><b>${x.ano}</b></span><small>${H.Z?.[x.ano]?.r?.length || 0} GP a GP</small></button>`).join('')}</div>
    </aside>
    <form id="edForm" class="ed-form" novalidate data-kind="temporada">
      ${t ? `<h4>Editar temporada <b>${t.ano}</b> <a class="small" href="#/temporada/${t.ano}">ver página »</a></h4>
      <input type="hidden" name="ano" value="${t.ano}">
      <div class="ed-grid">
        <label>Nº de GPs<input type="number" min="0" name="n" value="${z.n || 0}"></label>
        <label>Observação<input name="obs" value="${esc(z.obs || '')}" placeholder="Ex.: Cancelada após 13 GPs"></label>
        <label>Campeão de pilotos<select name="cp">${pOpts(t.cp)}</select></label>
        <label>Vice de pilotos<select name="vp">${pOpts(t.vp)}</select></label>
        <label>Campeão de construtores<select name="cc">${cOpts(t.cc)}</select></label>
        <label>Vice de construtores<select name="vc">${cOpts(t.vc)}</select></label>
        <label>Motor campeão<select name="mot">${eOpts(t.mot)}</select></label>
      </div>

      <div class="separator"></div>
      <h5>Classificação de <b>pilotos</b> <button type="button" class="btn-small ghost" id="edAddStandD">+ Linha</button></h5>
      <div class="table-wrap"><table class="datatable ed-tbl" id="edTblD"><thead><tr><th>#</th><th>Piloto (ID ou nome)</th><th>Equipe</th><th>Pts</th><th></th></tr></thead><tbody>
        ${(z.d || []).map(([id, eq, pts], i) => `<tr><td class="n">${i + 1}</td><td><input data-f="id" value="${esc(id || '')}" list="dlPilotos"></td><td><input data-f="eq" value="${esc(eq || '')}" list="dlConstrutores"></td><td><input type="number" data-f="pts" value="${pts ?? ''}" style="width:70px"></td><td><button type="button" class="ed-x" title="Remover">✕</button></td></tr>`).join('')}
      </tbody></table></div>

      <h5>Classificação de <b>construtores</b> <button type="button" class="btn-small ghost" id="edAddStandC">+ Linha</button></h5>
      <div class="table-wrap"><table class="datatable ed-tbl" id="edTblC"><thead><tr><th>#</th><th>Nome da equipe</th><th>ID Construtor</th><th>Pts</th><th></th></tr></thead><tbody>
        ${(z.c || []).map(([nm, cid, pts], i) => `<tr><td class="n">${i + 1}</td><td><input data-f="nm" value="${esc(nm || '')}"></td><td><input data-f="cid" value="${esc(cid || '')}" list="dlConstrutores"></td><td><input type="number" data-f="pts" value="${pts ?? ''}" style="width:70px"></td><td><button type="button" class="ed-x" title="Remover">✕</button></td></tr>`).join('')}
      </tbody></table></div>

      <h5>Corrida a <b>corrida</b> (${(z.r || []).length} etapas) <button type="button" class="btn-small ghost" id="edAddRace">+ Corrida</button></h5>
      <div class="table-wrap"><table class="datatable ed-tbl" id="edTblR"><thead><tr><th>#</th><th>Grande Prêmio</th><th>1º Piloto</th><th>1º Eq.</th><th>2º Piloto</th><th>2º Eq.</th><th>3º Piloto</th><th>3º Eq.</th><th>Pole</th><th>Pole Eq.</th><th></th></tr></thead><tbody>
        ${(z.r || []).map(r => `<tr>
          <td><input type="number" data-f="r" value="${r.r || 1}" style="width:44px"></td>
          <td><input data-f="gp" value="${esc(r.gp || '')}" list="dlGPs" style="width:115px"></td>
          <td><input data-f="p1" value="${esc(r.pod?.[0]?.[0] || '')}" list="dlPilotos" style="width:115px"></td>
          <td><input data-f="e1" value="${esc(r.pod?.[0]?.[1] || '')}" list="dlConstrutores" style="width:88px"></td>
          <td><input data-f="p2" value="${esc(r.pod?.[1]?.[0] || '')}" list="dlPilotos" style="width:115px"></td>
          <td><input data-f="e2" value="${esc(r.pod?.[1]?.[1] || '')}" list="dlConstrutores" style="width:88px"></td>
          <td><input data-f="p3" value="${esc(r.pod?.[2]?.[0] || '')}" list="dlPilotos" style="width:115px"></td>
          <td><input data-f="e3" value="${esc(r.pod?.[2]?.[1] || '')}" list="dlConstrutores" style="width:88px"></td>
          <td><input data-f="pol" value="${esc(r.pole?.[0] || '')}" list="dlPilotos" style="width:115px"></td>
          <td><input data-f="epol" value="${esc(r.pole?.[1] || '')}" list="dlConstrutores" style="width:88px"></td>
          <td><button type="button" class="ed-x" title="Remover">✕</button></td>
        </tr>`).join('')}
      </tbody></table></div>

      <datalist id="dlPilotos">${H.P.map(p => `<option value="${esc(p.id)}">${pName(p)}</option>`).join('')}</datalist>
      <datalist id="dlConstrutores">${H.C.map(c => `<option value="${esc(c.id)}">${esc(c.nome)}</option>`).join('')}</datalist>
      <datalist id="dlGPs">${gpNames.map(n => `<option value="${esc(n)}"></option>`).join('')}</datalist>

      <div class="ed-actions">
        <button type="submit" class="btn-small ed-btn-save">💾 Salvar temporada ${t.ano}</button>
      </div>` : '<p class="empty">Selecione ou crie uma temporada.</p>'}
    </form>
  </div>`;
}

function edGPsHTML() {
  const q = norm(ED.q);
  const list = H.G.filter(g => !q || norm(g.nome + ' ' + g.id).includes(q));
  const cur = (ED.sel && X.G[ED.sel]) ? X.G[ED.sel] : list[0];
  if (cur) ED.sel = cur.id;
  return `<div class="ed-split">
    <aside class="ed-list">
      <div class="ed-list-top">
        <input id="edSearch" type="search" value="${esc(ED.q)}" placeholder="Filtrar GP…">
        <button type="button" id="edAddGP" class="btn-small">+ Novo</button>
      </div>
      <div class="ed-items">${list.map(g => `<button type="button" class="ed-item ${cur?.id === g.id ? 'on' : ''}" data-ed-sel="${esc(g.id)}"><span>${flg(g.iso, '', g.nome)}${esc(gName(g))}</span><small>${g.n} ed.</small></button>`).join('')}</div>
    </aside>
    <form id="edForm" class="ed-form" novalidate data-kind="gp">
      ${cur ? `<h4>Editar Grande Prêmio: <b>${esc(cur.nome)}</b> <a class="small" href="#/gp/${esc(cur.id)}">ver página »</a></h4>
      <input type="hidden" name="origId" value="${esc(cur.id)}">
      <div class="ed-grid">
        <label>Nome completo<input name="nome" value="${esc(cur.nome)}" required></label>
        <label>ID (slug)<input name="id" value="${esc(cur.id)}" required></label>
        <label>ISO da bandeira (2 letras)<input name="iso" value="${esc(cur.iso || '')}" placeholder="Ex.: br, gb, it"></label>
        <label>Nº de edições<input type="number" min="0" name="n" value="${cur.n || 0}"></label>
        <label class="full">Vitórias por piloto (um por linha: <code>id-piloto, qtd</code>)<textarea name="vit" rows="5">${esc(fmtPairs(cur.vit))}</textarea></label>
        <label class="full">Pole-positions por piloto (um por linha: <code>id-piloto, qtd</code>)<textarea name="pol" rows="5">${esc(fmtPairs(cur.pol))}</textarea></label>
        <label class="full">Pole-positions por construtor (um por linha: <code>id-construtor, qtd</code>)<textarea name="polc" rows="4">${esc(fmtPairs(cur.polc))}</textarea></label>
      </div>
      <div class="ed-actions">
        <button type="submit" class="btn-small ed-btn-save">💾 Salvar GP</button>
        <button type="button" id="edDelItem" class="btn-small ghost ed-btn-danger-txt">Excluir GP</button>
      </div>` : '<p class="empty">Nenhum GP encontrado.</p>'}
    </form>
  </div>`;
}

function edMotoresHTML() {
  const list = H.E;
  const cur = (ED.sel && X.E[ED.sel]) ? X.E[ED.sel] : list[0];
  if (cur) ED.sel = cur.id;
  const nacs = Object.keys(H.PAIS || {}).sort();
  return `<div class="ed-split">
    <aside class="ed-list">
      <div class="ed-list-top">
        <span class="small muted">${list.length} motores</span>
        <button type="button" id="edAddMotor" class="btn-small">+ Novo</button>
      </div>
      <div class="ed-items">${list.map(e => `<button type="button" class="ed-item ${cur?.id === e.id ? 'on' : ''}" data-ed-sel="${esc(e.id)}"><span>${flg(e.iso, e.nac)}${esc(e.nome)}</span><small>${e.v || 0}V</small></button>`).join('')}</div>
    </aside>
    <form id="edForm" class="ed-form" novalidate data-kind="motor">
      ${cur ? `<h4>Editar motor: <b>${esc(cur.nome)}</b> <a class="small" href="#/motor/${esc(cur.id)}">ver página »</a></h4>
      <input type="hidden" name="origId" value="${esc(cur.id)}">
      <div class="ed-grid">
        <label>Nome<input name="nome" value="${esc(cur.nome)}" required></label>
        <label>ID (slug)<input name="id" value="${esc(cur.id)}" required></label>
        <label>Nacionalidade<select name="nac">${nacs.map(c => `<option value="${esc(c)}" ${cur.nac === c ? 'selected' : ''}>${esc(c)} — ${esc(countryName(c))}</option>`).join('')}</select></label>
        <label>Vitórias (desde 1960)<input type="number" min="0" name="v" value="${cur.v || 0}"></label>
        <label class="full">Anos dos títulos de construtores<input name="tit" value="${esc((cur.tit || []).join(', '))}"></label>
      </div>
      <div class="ed-actions">
        <button type="submit" class="btn-small ed-btn-save">💾 Salvar motor</button>
        <button type="button" id="edDelItem" class="btn-small ghost ed-btn-danger-txt">Excluir motor</button>
      </div>` : '<p class="empty">Nenhum motor.</p>'}
    </form>
  </div>`;
}

function edRecordesHTML() {
  const isP = ED.recKind !== 'RC';
  const groups = isP ? H.RP : H.RC;
  return `<div class="modebar">
    <span>Grupo de recordes:</span>
    <button type="button" class="btn-small ${isP ? '' : 'ghost'}" data-ed-rec="RP">Recordes de Pilotos</button>
    <button type="button" class="btn-small ${!isP ? '' : 'ghost'}" data-ed-rec="RC">Recordes de Construtores</button>
  </div>
  <form id="edForm" class="ed-form" novalidate data-kind="recordes">
    <input type="hidden" name="recKind" value="${isP ? 'RP' : 'RC'}">
    ${groups.map(([grp, cats], gi) => `<fieldset class="ed-recgrp"><legend><b>${esc(grp)}</b></legend>
      ${cats.map(([title, items], ci) => `<div class="ed-reccat">
        <div class="ed-reccat-hd"><b>${esc(title)}</b></div>
        ${items.map((it, ii) => `<div class="ed-recrow" data-gi="${gi}" data-ci="${ci}" data-ii="${ii}">
          <input data-f="v" value="${esc(it.v || '')}" placeholder="Valor" style="width:90px">
          <input data-f="r" value="${esc(it.r || '')}" placeholder="ID detentor" style="width:165px">
          <input data-f="r2" value="${esc(it.r2 || '')}" placeholder="Sobre (opcional)" style="width:140px">
          <input data-f="x" value="${esc(it.x || '')}" placeholder="Detalhe / ano" style="flex:1;min-width:120px">
        </div>`).join('')}
      </div>`).join('')}
    </fieldset>`).join('')}
    <div class="ed-actions"><button type="submit" class="btn-small ed-btn-save">💾 Salvar recordes</button></div>
  </form>`;
}

function edNacoesHTML() {
  const codes = Object.keys(H.PAIS || {}).sort((a, b) => countryName(a).localeCompare(countryName(b), 'pt'));
  return `<form id="edForm" class="ed-form" novalidate data-kind="nacoes">
    <h4>Nações e bandeiras <button type="button" class="btn-small ghost" id="edAddNac">+ Nova nação</button></h4>
    <div class="table-wrap"><table class="datatable ed-tbl" id="edTblNac"><thead><tr><th>Código (3 letras)</th><th>Nome do país</th><th>ISO bandeira (2 letras)</th><th>Prévia</th><th></th></tr></thead><tbody>
      ${codes.map(c => `<tr><td><input data-f="code" value="${esc(c)}" style="width:76px;text-transform:uppercase"></td><td><input data-f="name" value="${esc(H.PAIS[c] || '')}"></td><td><input data-f="iso" value="${esc(H.ISO?.[c] || '')}" style="width:64px"></td><td class="c">${flg(H.ISO?.[c], c)}</td><td><button type="button" class="ed-x" title="Remover">✕</button></td></tr>`).join('')}
    </tbody></table></div>
    <div class="ed-actions"><button type="submit" class="btn-small ed-btn-save">💾 Salvar nações</button></div>
  </form>`;
}

function edArquivoHTML() {
  if (!D) return '<p class="empty">O arquivo <code>data/docs.json</code> não foi carregado. Importe-o no botão acima para editar o Arquivo.</p>';
  const sub = ED.arqSub || 'hist';
  const subBar = `<div class="modebar">
    <span>Seção do Arquivo:</span>
    <button type="button" class="btn-small ${sub === 'hist' ? '' : 'ghost'}" data-ed-arq="hist">História das temporadas</button>
    <button type="button" class="btn-small ${sub === 'fia' ? '' : 'ghost'}" data-ed-arq="fia">Corpo técnico da FIA</button>
  </div>`;
  if (sub === 'fia') {
    return subBar + `<form id="edForm" class="ed-form" novalidate data-kind="arq-fia">
      <h4>Corpo técnico da FIA <button type="button" class="btn-small ghost" id="edAddFia">+ Cargo</button></h4>
      <div class="table-wrap"><table class="datatable ed-tbl" id="edTblFia"><thead><tr><th>Cargo</th><th>Nome</th><th>Período</th><th></th></tr></thead><tbody>
        ${(D.fia || []).map(f => `<tr><td><input data-f="cargo" value="${esc(f.cargo || '')}"></td><td><input data-f="n" value="${esc(f.n || '')}"></td><td><input data-f="a" value="${esc(f.a || '')}" style="width:110px"></td><td><button type="button" class="ed-x">✕</button></td></tr>`).join('')}
      </tbody></table></div>
      <div class="ed-actions"><button type="submit" class="btn-small ed-btn-save">💾 Salvar FIA</button></div>
    </form>`;
  }
  const ys = Object.keys(D.hist || {}).map(Number).sort((a, b) => b - a);
  const cy = (ED.sel && D.hist?.[ED.sel]) ? +ED.sel : ys[0];
  if (cy) ED.sel = String(cy);
  const h = D.hist?.[cy] || {t: '', cal: []};
  return subBar + `<div class="ed-split">
    <aside class="ed-list"><div class="ed-items">${ys.map(y => `<button type="button" class="ed-item ${cy === y ? 'on' : ''}" data-ed-sel="${y}"><span><b>${y}</b></span><small>${D.hist[y]?.cal?.length || 0} GPs</small></button>`).join('')}</div></aside>
    <form id="edForm" class="ed-form" novalidate data-kind="arq-hist">
      <h4>História da temporada <b>${cy}</b></h4>
      <input type="hidden" name="ano" value="${cy}">
      <div class="ed-grid">
        <label class="full">Texto / Resumo da temporada<textarea name="t" rows="7">${esc(h.t || '')}</textarea></label>
        <label class="full">Calendário (um GP por linha)<textarea name="cal" rows="8">${esc((h.cal || []).join('\n'))}</textarea></label>
      </div>
      <div class="ed-actions"><button type="submit" class="btn-small ed-btn-save">💾 Salvar história ${cy}</button></div>
    </form>
  </div>`;
}

function edFontesHTML() {
  const list = H.meta?.fontes || [];
  return `<form id="edForm" class="ed-form" novalidate data-kind="fontes">
    <h4>Documentos e fontes do almanaque <button type="button" class="btn-small ghost" id="edAddFonte">+ Fonte</button></h4>
    <div class="table-wrap"><table class="datatable ed-tbl" id="edTblFontes"><thead><tr><th>Conteúdo</th><th>Arquivo</th><th>Referência</th><th></th></tr></thead><tbody>
      ${list.map(([a, b, c]) => `<tr><td><input data-f="a" value="${esc(a || '')}"></td><td><input data-f="b" value="${esc(b || '')}"></td><td><input data-f="c" value="${esc(c || '')}"></td><td><button type="button" class="ed-x">✕</button></td></tr>`).join('')}
    </tbody></table></div>
    <div class="ed-actions"><button type="submit" class="btn-small ed-btn-save">💾 Salvar fontes</button></div>
  </form>`;
}

function edJsonHTML() {
  const tgt = ED.jsonTarget === 'D' && D ? 'D' : 'H';
  const obj = tgt === 'D' ? D : H;
  return `<div class="modebar">
    <span>Base JSON:</span>
    <button type="button" class="btn-small ${tgt === 'H' ? '' : 'ghost'}" data-ed-json="H">historia.json</button>
    ${D ? `<button type="button" class="btn-small ${tgt === 'D' ? '' : 'ghost'}" data-ed-json="D">docs.json</button>` : ''}
    <span class="muted small">Edite qualquer campo diretamente em JSON válido e clique em Salvar.</span>
  </div>
  <form id="edForm" class="ed-form" novalidate data-kind="json">
    <input type="hidden" name="target" value="${tgt}">
    <textarea name="raw" class="ed-json" rows="20" spellcheck="false">${esc(JSON.stringify(obj, null, 2))}</textarea>
    <div class="ed-actions"><button type="submit" class="btn-small ed-btn-save">💾 Validar e salvar JSON</button></div>
  </form>`;
}

function saveEditorForm(form) {
  if (!form) return;
  try {
  const kind = form.dataset.kind;
  const fd = new FormData(form);
  if (kind === 'piloto') {
    const origId = fd.get('origId');
    const p = H.P.find(x => x.id === origId);
    if (!p) { edToast('Piloto não encontrado para salvar.', true); return; }
    const newId = slugify(fd.get('id') || `${fd.get('s')}-${fd.get('n')}`);
    if (origId && newId && origId !== newId && X.remapDriverId) X.remapDriverId(origId, newId);
    p.id = newId; p.n = String(fd.get('n') || '').trim(); p.s = String(fd.get('s') || '').trim().toUpperCase();
    p._edited = true;
    p.nac = String(fd.get('nac') || '').trim().toUpperCase(); p.iso = H.ISO?.[p.nac] || p.iso || '';
    const camp = String(fd.get('camp') || '');
    if (camp) p.camp = camp; else delete p.camp;
    for (const k of ['gp', 'v', 'p', 'pod', 'vn', 'pn', 'podn']) {
      const val = parseIntOr0(fd.get(k));
      if (val) p[k] = val; else delete p[k];
    }
    const tit = parseYrs(fd.get('tit')); if (tit.length) p.tit = tit; else delete p.tit;
    const vice = parseYrs(fd.get('vice')); if (vice.length) p.vice = vice; else delete p.vice;
    const av = String(fd.get('avatar') || ''); if (av) p.avatar = av; else delete p.avatar;
    const eqA = String(fd.get('eqAtual') || '').trim(); if (eqA) p.eqAtual = eqA; else delete p.eqAtual;
    const eqs = String(fd.get('equipes') || '').trim(); if (eqs) p.equipes = eqs; else delete p.equipes;
    if (fd.get('ativo') === 'on') p.ativo = true; else delete p.ativo;
    p.helmet = {
      base: String(fd.get('h_base') || '#176AC7'),
      stripe: String(fd.get('h_stripe') || '#ffffff'),
      visor: String(fd.get('h_visor') || '#111827'),
      style: String(fd.get('h_style') || 'classic'),
      num: String(fd.get('h_num') || '').trim(),
      img: String(fd.get('h_img') || '')
    };
    p.suit = {
      main: String(fd.get('s_main') || '#176AC7'),
      sec: String(fd.get('s_sec') || '#1e293b'),
      accent: String(fd.get('s_accent') || '#ffffff'),
      style: String(fd.get('s_style') || 'classic'),
      gloves: String(fd.get('s_gloves') || '#111827'),
      boots: String(fd.get('s_boots') || '#111827')
    };
    ED.sel = p.id;
    edPersist('H', `Piloto ${pRaw(p)} salvo!`);
    route();
  } else if (kind === 'construtor') {
    const c = H.C.find(x => x.id === fd.get('origId')); if (!c) return;
    c.id = slugify(fd.get('id') || fd.get('nome'));
    c.nome = String(fd.get('nome') || '').trim().toUpperCase();
    c.nac = String(fd.get('nac') || '').trim().toUpperCase(); c.iso = H.ISO?.[c.nac] || c.iso || '';
    const camp = String(fd.get('camp') || ''); if (camp) c.camp = camp; else delete c.camp;
    for (const k of ['v', 'p']) { const val = parseIntOr0(fd.get(k)); if (val) c[k] = val; else delete c[k]; }
    const tit = parseYrs(fd.get('tit')); if (tit.length) c.tit = tit; else delete c.tit;
    const vice = parseYrs(fd.get('vice')); if (vice.length) c.vice = vice; else delete c.vice;
    const lg = String(fd.get('logo') || ''); if (lg) { c.logo = lg; if (lg !== defaultTeamLogo(c)) c._logoEdited = true; } else { delete c.logo; delete c._logoEdited; }
    const cor = String(fd.get('cor') || ''); if (cor) c.cor = cor; else delete c.cor;
    const sede = String(fd.get('sede') || '').trim(); if (sede) c.sede = sede; else delete c.sede;
    const mAt = String(fd.get('motorAtual') || '').trim(); if (mAt) c.motorAtual = mAt; else delete c.motorAtual;
    const pAt = String(fd.get('pilotosAtuais') || '').trim(); if (pAt) c.pilotosAtuais = pAt; else delete c.pilotosAtuais;
    if (fd.get('ativo') === 'on') c.ativo = true; else delete c.ativo;
    const chLines = String(fd.get('chassisText') || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    const chParsed = chLines.map(ln => {
      const parts = ln.split(/[,\-–]/);
      const y = parseInt(parts[0], 10);
      const m = parts.length > 1 ? parts.slice(1).join('-').trim() : ln;
      return m ? {y: isNaN(y) ? 0 : y, m} : null;
    }).filter(Boolean);
    if (chParsed.length) c.chassis = chParsed; else delete c.chassis;
    ED.sel = c.id;
    edPersist('H', `Construtor ${c.nome} salvo!`);
    route();
  } else if (kind === 'temporada') {
    const ano = +fd.get('ano');
    const t = H.T.find(x => x.ano === ano); if (!t) return;
    t.cp = String(fd.get('cp') || '') || null;
    t.vp = String(fd.get('vp') || '') || null;
    t.cc = String(fd.get('cc') || '') || null;
    t.vc = String(fd.get('vc') || '') || null;
    t.mot = String(fd.get('mot') || '') || null;
    const z = (H.Z ??= {})[ano] ??= {src: 'corridas'};
    z.n = parseIntOr0(fd.get('n'));
    const obs = String(fd.get('obs') || '').trim(); if (obs) z.obs = obs; else delete z.obs;
    z.d = $$('#edTblD tbody tr').map(tr => {
      const id = tr.querySelector('[data-f="id"]').value.trim();
      const eq = tr.querySelector('[data-f="eq"]').value.trim();
      const ptsRaw = tr.querySelector('[data-f="pts"]').value.trim();
      return id ? [id, eq, ptsRaw === '' ? null : Number(ptsRaw)] : null;
    }).filter(Boolean);
    z.c = $$('#edTblC tbody tr').map(tr => {
      const nm = tr.querySelector('[data-f="nm"]').value.trim();
      const cid = tr.querySelector('[data-f="cid"]').value.trim() || null;
      const ptsRaw = tr.querySelector('[data-f="pts"]').value.trim();
      return nm ? [nm, cid, ptsRaw === '' ? null : Number(ptsRaw)] : null;
    }).filter(Boolean);
    z.r = $$('#edTblR tbody tr').map((tr, i) => {
      const gp = tr.querySelector('[data-f="gp"]').value.trim();
      if (!gp) return null;
      const rv = parseInt(tr.querySelector('[data-f="r"]').value, 10) || (i + 1);
      const pod = [1, 2, 3].map(k => {
        const p = tr.querySelector(`[data-f="p${k}"]`).value.trim();
        const e = tr.querySelector(`[data-f="e${k}"]`).value.trim();
        return p ? [p, e] : null;
      }).filter(Boolean);
      const pol = tr.querySelector('[data-f="pol"]').value.trim();
      const epol = tr.querySelector('[data-f="epol"]').value.trim();
      return {r: rv, gp, pod, pole: pol ? [pol, epol] : null};
    }).filter(Boolean);
    if (z.r.length) z.src = 'corridas';
    (H._v14Merged ??= {})[String(ano)] = true;
    edPersist('H', `Temporada ${ano} salva e índices recalculados!`);
    route();
  } else if (kind === 'gp') {
    const g = H.G.find(x => x.id === fd.get('origId')); if (!g) return;
    g.id = slugify(fd.get('id') || fd.get('nome'));
    g.nome = String(fd.get('nome') || '').trim();
    g.iso = String(fd.get('iso') || '').trim().toLowerCase();
    g.n = parseIntOr0(fd.get('n'));
    g.vit = parsePairs(fd.get('vit'));
    g.pol = parsePairs(fd.get('pol'));
    g.polc = parsePairs(fd.get('polc'));
    ED.sel = g.id;
    edPersist('H', `${g.nome} salvo!`);
    route();
  } else if (kind === 'motor') {
    const e = H.E.find(x => x.id === fd.get('origId')); if (!e) return;
    e.id = slugify(fd.get('id') || fd.get('nome'));
    e.nome = String(fd.get('nome') || '').trim().toUpperCase();
    e.nac = String(fd.get('nac') || '').trim().toUpperCase(); e.iso = H.ISO?.[e.nac] || e.iso || '';
    e.v = parseIntOr0(fd.get('v'));
    e.tit = parseYrs(fd.get('tit'));
    ED.sel = e.id;
    edPersist('H', `Motor ${e.nome} salvo!`);
    route();
  } else if (kind === 'recordes') {
    const list = fd.get('recKind') === 'RC' ? H.RC : H.RP;
    $$('.ed-recrow', form).forEach(row => {
      const it = list[+row.dataset.gi]?.[1]?.[+row.dataset.ci]?.[1]?.[+row.dataset.ii];
      if (!it) return;
      it.v = row.querySelector('[data-f="v"]').value.trim();
      it.r = row.querySelector('[data-f="r"]').value.trim();
      const r2 = row.querySelector('[data-f="r2"]').value.trim();
      const x = row.querySelector('[data-f="x"]').value.trim();
      if (r2) it.r2 = r2; else delete it.r2;
      if (x) it.x = x; else delete it.x;
    });
    edPersist('H', 'Recordes salvos!');
  } else if (kind === 'nacoes') {
    const pais = {}, iso = {};
    $$('#edTblNac tbody tr').forEach(tr => {
      const code = tr.querySelector('[data-f="code"]').value.trim().toUpperCase();
      const name = tr.querySelector('[data-f="name"]').value.trim();
      const ic = tr.querySelector('[data-f="iso"]').value.trim().toLowerCase();
      if (code && name) { pais[code] = name; if (ic) iso[code] = ic; }
    });
    H.PAIS = pais; H.ISO = iso;
    edPersist('H', 'Nações salvas!');
    route();
  } else if (kind === 'arq-hist' && D) {
    const ano = +fd.get('ano');
    (D.hist ??= {})[ano] = {
      t: String(fd.get('t') || '').trim(),
      cal: String(fd.get('cal') || '').split('\n').map(x => x.trim()).filter(Boolean)
    };
    edPersist('D', `História de ${ano} salva!`);
  } else if (kind === 'arq-fia' && D) {
    D.fia = $$('#edTblFia tbody tr').map(tr => {
      const cargo = tr.querySelector('[data-f="cargo"]').value.trim();
      const n = tr.querySelector('[data-f="n"]').value.trim();
      const a = tr.querySelector('[data-f="a"]').value.trim();
      return cargo || n ? {cargo, n, a} : null;
    }).filter(Boolean);
    edPersist('D', 'Corpo técnico da FIA salvo!');
  } else if (kind === 'fontes') {
    (H.meta ??= {}).fontes = $$('#edTblFontes tbody tr').map(tr => {
      const a = tr.querySelector('[data-f="a"]').value.trim();
      const b = tr.querySelector('[data-f="b"]').value.trim();
      const c = tr.querySelector('[data-f="c"]').value.trim();
      return a || b ? [a, b, c] : null;
    }).filter(Boolean);
    edPersist('H', 'Fontes salvas!');
  } else if (kind === 'json') {
    try {
      const parsed = JSON.parse(String(fd.get('raw') || ''));
      if (fd.get('target') === 'D') { D = parsed; edPersist('D', 'docs.json atualizado!'); }
      else { H = parsed; edPersist('H', 'historia.json atualizado!'); }
      route();
    } catch (err) {
      edToast('JSON inválido: ' + err.message, true);
    }
  }
  } catch (err) {
    edToast('Erro ao salvar: ' + err.message, true);
  }
}

function bindEditor() {
  const form = $('#edForm');
  if (form) form.addEventListener('submit', e => { e.preventDefault(); saveEditorForm(form); });
  $('#edSaveBtn')?.addEventListener('click', () => { if (form) saveEditorForm(form); else edPersist('H'); });
  $('#edDlH')?.addEventListener('click', () => edDownload(H, 'historia.json'));
  $('#edDlD')?.addEventListener('click', () => D && edDownload(D, 'docs.json'));
  $('#edImportFile')?.addEventListener('change', async e => {
    const f = e.target.files?.[0]; if (!f) return;
    try {
      const obj = JSON.parse(await f.text());
      if (obj.P && obj.C && obj.G && obj.T) { H = obj; edPersist('H', 'historia.json importado!'); route(); }
      else if (obj.hist || obj.fichas || obj.reg) { D = obj; edPersist('D', 'docs.json importado!'); route(); }
      else edToast('Formato JSON não reconhecido como historia.json ou docs.json.', true);
    } catch (err) { edToast('Erro ao ler JSON: ' + err.message, true); }
  });
  $('#edResetBtn')?.addEventListener('click', () => { const box = $('#edResetConfirm'); if (box) box.hidden = !box.hidden; });
  $('#edResetNo')?.addEventListener('click', () => { const box = $('#edResetConfirm'); if (box) box.hidden = true; });
  $('#edResetYes')?.addEventListener('click', () => {
    store.del('sff1.edit.H'); store.del('sff1.edit.D');
    X.dirtyH = false; X.dirtyD = false;
    if (X.origD) D = JSON.parse(X.origD);
    if (X.origH) index(JSON.parse(X.origH));
    edToast('Dados originais restaurados!');
    route();
  });

  $('#edSearch')?.addEventListener('input', e => { ED.q = e.target.value; route(); const inp = $('#edSearch'); if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); } });
  $$('[data-ed-sel]').forEach(b => b.addEventListener('click', () => { ED.sel = b.dataset.edSel; route(); }));
  $$('[data-ed-rec]').forEach(b => b.addEventListener('click', () => { ED.recKind = b.dataset.edRec; route(); }));
  $$('[data-ed-arq]').forEach(b => b.addEventListener('click', () => { ED.arqSub = b.dataset.edArq; ED.sel = null; route(); }));
  $$('[data-ed-json]').forEach(b => b.addEventListener('click', () => { ED.jsonTarget = b.dataset.edJson; route(); }));

  $('#edAddPiloto')?.addEventListener('click', () => {
    const id = 'novo-piloto-' + (H.P.length + 1);
    H.P.push({id, n: 'Novo', s: 'PILOTO', nac: 'BRA', iso: H.ISO?.BRA || 'br', gp: 0});
    index(H); ED.sel = id; ED.q = ''; route();
  });
  $('#edAddConstrutor')?.addEventListener('click', () => {
    const id = 'novo-construtor-' + (H.C.length + 1);
    H.C.push({id, nome: 'NOVO CONSTRUTOR', nac: 'ITA', iso: H.ISO?.ITA || 'it', v: 0, p: 0});
    index(H); ED.sel = id; ED.q = ''; route();
  });
  $('#edAddGP')?.addEventListener('click', () => {
    const id = 'novo-gp-' + (H.G.length + 1);
    H.G.push({id, nome: 'GP Novo', iso: 'br', n: 0, vit: [], pol: [], polc: []});
    index(H); ED.sel = id; ED.q = ''; route();
  });
  $('#edAddMotor')?.addEventListener('click', () => {
    const id = 'novo-motor-' + (H.E.length + 1);
    H.E.push({id, nome: 'NOVO MOTOR', nac: 'JAP', iso: H.ISO?.JAP || 'jp', v: 0, tit: []});
    index(H); ED.sel = id; route();
  });
  $('#edAddSeason')?.addEventListener('click', () => {
    const y = parseInt($('#edNewYear')?.value, 10) || (X.lastYear.ano + 1);
    if (!H.T.some(t => t.ano === y)) {
      H.T.push({ano: y, cp: null, vp: null, cc: null, vc: null, mot: null});
      H.T.sort((a, b) => a.ano - b.ano);
      (H.Z ??= {})[y] = {n: 0, src: 'corridas', d: [], c: [], r: [], vit: [], pol: [], pod: [], veq: [], peq: [], nac: []};
      index(H);
    }
    ED.sel = String(y); route();
  });

  // Deletar item com confirmação inline (sem confirm())
  $('#edDelItem')?.addEventListener('click', e => {
    const btn = e.currentTarget;
    if (!btn.dataset.armed) { btn.dataset.armed = '1'; btn.textContent = 'Clique de novo para confirmar exclusão'; return; }
    const kind = form.dataset.kind;
    const origId = form.querySelector('[name="origId"]')?.value;
    if (kind === 'piloto') H.P = H.P.filter(x => x.id !== origId);
    else if (kind === 'construtor') H.C = H.C.filter(x => x.id !== origId);
    else if (kind === 'gp') H.G = H.G.filter(x => x.id !== origId);
    else if (kind === 'motor') H.E = H.E.filter(x => x.id !== origId);
    ED.sel = null;
    edPersist('H', 'Registro excluído e salvo!');
    route();
  });

  // Botões de adicionar/remover linhas nas tabelas dinâmicas
  const wireRowDel = root => $$('.ed-x', root).forEach(b => { if (!b._w) { b._w = 1; b.addEventListener('click', () => b.closest('tr')?.remove()); } });
  wireRowDel($('#content'));
  const appendRow = (tblId, html) => {
    const tb = $(`#${tblId} tbody`); if (!tb) return;
    tb.insertAdjacentHTML('beforeend', html);
    wireRowDel(tb);
  };
  $('#edAddStandD')?.addEventListener('click', () => appendRow('edTblD', `<tr><td class="n">${$$('#edTblD tbody tr').length + 1}</td><td><input data-f="id" list="dlPilotos"></td><td><input data-f="eq" list="dlConstrutores"></td><td><input type="number" data-f="pts" style="width:70px"></td><td><button type="button" class="ed-x">✕</button></td></tr>`));
  $('#edAddStandC')?.addEventListener('click', () => appendRow('edTblC', `<tr><td class="n">${$$('#edTblC tbody tr').length + 1}</td><td><input data-f="nm"></td><td><input data-f="cid" list="dlConstrutores"></td><td><input type="number" data-f="pts" style="width:70px"></td><td><button type="button" class="ed-x">✕</button></td></tr>`));
  $('#edAddRace')?.addEventListener('click', () => {
    const n = $$('#edTblR tbody tr').length + 1;
    appendRow('edTblR', `<tr><td><input type="number" data-f="r" value="${n}" style="width:44px"></td><td><input data-f="gp" list="dlGPs" style="width:115px"></td><td><input data-f="p1" list="dlPilotos" style="width:115px"></td><td><input data-f="e1" list="dlConstrutores" style="width:88px"></td><td><input data-f="p2" list="dlPilotos" style="width:115px"></td><td><input data-f="e2" list="dlConstrutores" style="width:88px"></td><td><input data-f="p3" list="dlPilotos" style="width:115px"></td><td><input data-f="e3" list="dlConstrutores" style="width:88px"></td><td><input data-f="pol" list="dlPilotos" style="width:115px"></td><td><input data-f="epol" list="dlConstrutores" style="width:88px"></td><td><button type="button" class="ed-x">✕</button></td></tr>`);
  });
  $('#edAddNac')?.addEventListener('click', () => appendRow('edTblNac', `<tr><td><input data-f="code" style="width:76px;text-transform:uppercase"></td><td><input data-f="name"></td><td><input data-f="iso" style="width:64px"></td><td class="c">—</td><td><button type="button" class="ed-x">✕</button></td></tr>`));
  $('#edAddFia')?.addEventListener('click', () => appendRow('edTblFia', `<tr><td><input data-f="cargo"></td><td><input data-f="n"></td><td><input data-f="a" style="width:110px"></td><td><button type="button" class="ed-x">✕</button></td></tr>`));
  $('#edAddFonte')?.addEventListener('click', () => appendRow('edTblFontes', `<tr><td><input data-f="a"></td><td><input data-f="b"></td><td><input data-f="c"></td><td><button type="button" class="ed-x">✕</button></td></tr>`));
}

function notFound() { setChrome('Página não encontrada', null, null, ''); return `<div class="empty">Nada por aqui. <a href="#/">Voltar ao início</a></div>`; }

/* ---------------- ROTEADOR ---------------- */

/* =====================================================================
   CATEGORIAS DE BASE (F2/GP2, F3/GP3, F4 INTERNACIONAL, SELETIVAS),
   PATROCINADORES COM UPLOADER DE IMAGENS E JORNAL / SILLY SEASON
   ===================================================================== */
const BASE_ISO = {
  GBR:'gb', EUA:'us', USA:'us', FIN:'fi', ALE:'de', GER:'de', DIN:'dk', DEN:'dk',
  AUS:'au', JAP:'jp', JPN:'jp', ITA:'it', HUN:'hu', BRA:'br', URU:'uy', MEX:'mx',
  FRA:'fr', BEL:'be', AUT:'at', CAN:'ca', SUI:'ch', NOR:'no', ESP:'es', HOL:'nl',
  NED:'nl', KOR:'kr', COR:'kr', ARG:'ar', ROM:'ro', CAY:'ky', RUS:'ru', TCH:'cz',
  CZE:'cz', IND:'in', MAL:'my', MON:'mc', POL:'pl', POR:'pt', PAR:'py', ISR:'il',
  CHI:'cl', COL:'co', VEN:'ve', IRL:'ie', AFS:'za', RSA:'za', CHN:'cn', ARM:'am',
  JAM:'jm', SUE:'se', SWE:'se', AND:'ad', TUR:'tr', IVB:'vg', GRE:'gr', ESV:'sk',
  SVK:'sk', TAI:'th', THA:'th', IDN:'id', VAN:'vu', FIL:'ph', BHR:'bh', NZL:'nz',
  KSA:'sa', CIN:'sg', SGP:'sg', EGI:'eg', EGY:'eg', BUL:'bg', CRO:'hr', EST:'ee',
  SMA:'sm', LIE:'li', UCR:'ua', UKR:'ua', QUA:'qa', QAT:'qa', HKG:'hk', TWA:'tw',
  TWN:'tw', LUX:'lu'
};

const BASE_PAIS = {
  GBR:'Reino Unido', EUA:'Estados Unidos', FIN:'Finlândia', ALE:'Alemanha',
  DIN:'Dinamarca', AUS:'Austrália', JAP:'Japão', ITA:'Itália', HUN:'Hungria',
  BRA:'Brasil', URU:'Uruguai', MEX:'México', FRA:'França', BEL:'Bélgica',
  AUT:'Áustria', CAN:'Canadá', SUI:'Suíça', NOR:'Noruega', ESP:'Espanha',
  HOL:'Países Baixos', KOR:'Coreia do Sul', ARG:'Argentina', ROM:'Romênia',
  CAY:'Ilhas Cayman', RUS:'Rússia', TCH:'República Tcheca', IND:'Índia',
  MAL:'Malásia', MON:'Mônaco', POL:'Polônia', POR:'Portugal', PAR:'Paraguai',
  ISR:'Israel', CHI:'Chile', COL:'Colômbia', VEN:'Venezuela', IRL:'Irlanda',
  AFS:'África do Sul', CHN:'China', ARM:'Armênia', JAM:'Jamaica', SUE:'Suécia',
  AND:'Andorra', TUR:'Turquia', IVB:'Ilhas Virgens Britânicas', GRE:'Grécia',
  ESV:'Eslováquia', TAI:'Tailândia', IDN:'Indonésia', VAN:'Vanuatu',
  FIL:'Filipinas', BHR:'Bahrein', NZL:'Nova Zelândia', KSA:'Arábia Saudita',
  CIN:'Singapura', EGI:'Egito', BUL:'Bulgária', CRO:'Croácia', EST:'Estônia',
  SMA:'San Marino', LIE:'Liechtenstein', UCR:'Ucrânia', QUA:'Catar',
  HKG:'Hong Kong', TWA:'Taiwan', LUX:'Luxemburgo'
};

const DEFAULT_BASE_DATA = {
  f2: {
    campeoes: [
      {ano:1983, era:'Fórmula 2', p:'M. Brundle', nac:'GBR', eq:'ASTON MARTIN', pts:131, v:'D. Croft', vNac:'GBR', vEq:'ASTON MARTIN', vPts:126, cc:'ASTON MARTIN', ccNac:'GBR', ccPts:257, vcc:'MUGEN HONDA', vccNac:'JAP', vccPts:201},
      {ano:1984, era:'Fórmula 2', p:'L. Smith', nac:'EUA', eq:'NARTYIA GP', pts:181, v:'R. Todd', vNac:'NZL', vEq:'MARKEL', vPts:175, cc:'DAMS', ccNac:'FRA', ccPts:283, vcc:'EUROBRUN', vccNac:'FRA', vccPts:250},
      {ano:1985, era:'Fórmula 2', p:'V. Virtaanen', nac:'FIN', eq:'DAMS', pts:161, v:'K. Roberts', vNac:'AUS', vEq:'PREMA', vPts:156, cc:'PREMA', ccNac:'ITA', ccPts:268, vcc:'EUROBRUN', vccNac:'FRA', vccPts:263},
      {ano:1986, era:'Fórmula 2', p:'M. Wickelhock', nac:'ALE', eq:'ASTON MARTIN', pts:170, v:'T. Akahaki', vNac:'JAP', vEq:'MUGEN HONDA', vPts:169, cc:'MUGEN HONDA', ccNac:'JAP', ccPts:248, vcc:'ASTON MARTIN', vccNac:'GBR', vccPts:244},
      {ano:1987, era:'Fórmula 2', p:'M. Silessen', nac:'DIN', eq:'FORD', pts:154, v:'G. Caruzzi', vNac:'BRA', vEq:'PREMA', vPts:149, cc:'MUGEN HONDA', ccNac:'JAP', ccPts:268, vcc:'FORD', vccNac:'EUA', vccPts:252},
      {ano:1988, era:'Fórmula 2', p:'B. Thompson', nac:'AUS', eq:'LOTUS', pts:158, v:'M. Marchetti', vNac:'ITA', vEq:'MCLAREN JR TEAM', vPts:148, cc:'PREMA', ccNac:'ITA', ccPts:285, vcc:'LOTUS', vccNac:'GBR', vccPts:258},
      {ano:1989, era:'Fórmula 2', p:'Y. Tsunoda', nac:'JAP', eq:'MUGEN HONDA', pts:173, v:'J. Asten', vNac:'GBR', vEq:'ASTON MARTIN', vPts:148, cc:'MUGEN HONDA', ccNac:'JAP', ccPts:278, vcc:'ASTON MARTIN', vccNac:'GBR', vccPts:253},
      {ano:1990, era:'Fórmula 2', p:'M. Alboreto', nac:'ITA', eq:'ASTON MARTIN', pts:210, v:'I. Coleg', vNac:'DIN', vEq:'KOIRANEN GP', vPts:171, cc:'ASTON MARTIN', ccNac:'GBR', ccPts:286, vcc:'MCLAREN JR TEAM', vccNac:'GBR', vccPts:262},
      {ano:1991, era:'Fórmula 2', p:'Y. Mizonizis', nac:'HUN', eq:'SCUDERIA COLONI', pts:168, v:'A. Sommer', vNac:'LUX', vEq:'ART GP', vPts:142, cc:'SCUDERIA COLONI', ccNac:'ITA', ccPts:276, vcc:'ART', vccNac:'FRA', vccPts:259},
      {ano:1992, era:'Fórmula 2', p:'D. Cunninham', nac:'GBR', eq:'KOIRANEN GP', pts:162, v:'I. Stanon', vNac:'ALE', vEq:'ART', vPts:145, cc:'KOIRANEN GP', ccNac:'FIN', ccPts:296, vcc:'ART', vccNac:'FRA', vccPts:262},
      {ano:1993, era:'Fórmula 2', p:'F. Santanna', nac:'BRA', eq:'ART', pts:240, v:'L. Bayol', vNac:'FRA', vEq:'PREMA', vPts:204, cc:'ART', ccNac:'FRA', ccPts:372, vcc:'PREMA', vccNac:'ITA', vccPts:346},
      {ano:1994, era:'Fórmula 2', p:'L. Hasbauser', nac:'GBR', eq:'CAMPOS RACING', pts:176, v:'S. Wislet', vNac:'IRL', vEq:'MCLAREN JR TEAM', vPts:164, cc:'MCLAREN JR TEAM', ccNac:'GBR', ccPts:301, vcc:'LOTUS', vccNac:'GBR', vccPts:300},
      {ano:1995, era:'Fórmula 2', p:'F. Rejo', nac:'URU', eq:'PREMA', pts:185, v:'C. Andersson', vNac:'SUE', vEq:'CAMPOS RACING', vPts:172, cc:'PREMA', ccNac:'ITA', ccPts:354, vcc:'CAMPOS RACING', vccNac:'ESP', vccPts:318},
      {ano:1996, era:'Fórmula 2', p:'L. Sargeant', nac:'EUA', eq:'SCUDERIA COLONI', pts:180, v:'R. Nissany', vNac:'ISR', vEq:'SAUBER', vPts:174, cc:'SAUBER', ccNac:'SUI', ccPts:'281*', vcc:'CAMPOS RACING', vccNac:'ESP', vccPts:281, nota:'Construtores no desempate por vitórias'},
      {ano:1997, era:'Fórmula 2', p:'S. Perez', nac:'MEX', eq:'CAMPOS RACING', pts:179, v:'E. Soglu', vNac:'TUR', vEq:'CAMPOS RACING', vPts:177, cc:'CAMPOS RACING', ccNac:'ESP', ccPts:356, vcc:'REPCO', vccNac:'GBR', vccPts:276},
      {ano:1998, era:'Fórmula 2', p:'O. Ambruges', nac:'FRA', eq:'SCUDERIA COLONI', pts:151, v:'A. Hobbs', vNac:'GBR', vEq:'CAMPOS RACING', vPts:147, cc:'SCUDERIA COLONI', ccNac:'ITA', ccPts:277, vcc:'SAUBER', vccNac:'SUI', vccPts:270},
      {ano:1999, era:'Fórmula 2', p:'M. Laine', nac:'FIN', eq:'HRT', pts:176, v:'S. Tankian', vNac:'ARM', vEq:'ADDAX TEAM', vPts:154, cc:'HRT', ccNac:'ESP', ccPts:310, vcc:'ADDAX TEAM', vccNac:'ESP', vccPts:303},
      {ano:2000, era:'Fórmula 2', p:'V. Ghirelli', nac:'ITA', eq:'JENZER', pts:160, v:'C. Daly', vNac:'EUA', vEq:'PREMA', vPts:147, cc:'PREMA', ccNac:'ITA', ccPts:285, vcc:'JENZER', vccNac:'SUI', vccPts:283},
      {ano:2001, era:'Fórmula 2', p:'A. De Chaingy', nac:'BEL', eq:'PREMA', pts:178, v:'E. Zenturini', vNac:'BRA', vEq:'FOOTWORK', vPts:159, cc:'CAMPOS RACING', ccNac:'ESP', ccPts:284, vcc:'PREMA', vccNac:'ITA', vccPts:283},
      {ano:2002, era:'Fórmula 2', p:'M. Emmier', nac:'AUT', eq:'ART GP', pts:166, v:'S. Gomez', vNac:'COL', vEq:'SUPER YOKOHAMA', vPts:158, cc:'SUPER YOKOHAMA', ccNac:'JAP', ccPts:281, vcc:'ART GP', vccNac:'FRA', vccPts:273},
      {ano:2003, era:'Fórmula 2', p:'D. Honzier', nac:'CAN', eq:'ART', pts:167, v:'D. Defrancesco', vNac:'CAN', vEq:'JENZER', vPts:159, cc:'ART', ccNac:'FRA', ccPts:320, vcc:'JENZER', vccNac:'SUI', vccPts:270},
      {ano:2004, era:'Fórmula 2', p:'C. Menezes', nac:'BRA', eq:'HRT', pts:175, v:'M. Serrablian', vNac:'URU', vEq:'ARDEN', vPts:167, cc:'ARDEN', ccNac:'GBR', ccPts:308, vcc:'SUPER YOKOHAMA', vccNac:'JAP', vccPts:262},
      {ano:2005, era:'Fórmula 2', p:'A. Fontana', nac:'SUI', eq:'CAMPOS RACING', pts:179, v:'S. Laaksonen', vNac:'FIN', vEq:'ART GP', vPts:168, cc:'ART GP', ccNac:'FRA', ccPts:264, vcc:'CAMPOS RACING', vccNac:'ESP', vccPts:254},
      {ano:2006, era:'Fórmula 2', p:'E. Uzaki', nac:'JAP', eq:'SUPER YOKOHAMA', pts:165, v:'M. Elias', vNac:'BRA', vEq:'ART GP', vPts:161, cc:'SUPER YOKOHAMA', ccNac:'JAP', ccPts:312, vcc:'ART GP', vccNac:'FRA', vccPts:297},
      {ano:2007, era:'Fórmula 2', p:'D. Hauger', nac:'NOR', eq:'DAMS', pts:178, v:'E. Tuero', vNac:'ARG', vEq:'FOOTWORK', vPts:175, cc:'DAMS', ccNac:'FRA', ccPts:326, vcc:'YOUNG BULLS', vccNac:'AUT', vccPts:304},
      {ano:2008, era:'Fórmula 2', p:'P. Lahm', nac:'ALE', eq:'DAMS', pts:'161*', v:'T. Villagomez', vNac:'MEX', vEq:'ARDEN', vPts:161, cc:'RAPAX', ccNac:'ITA', ccPts:306, vcc:'DAMS', vccNac:'FRA', vccPts:296, nota:'Desempate por nº de vitórias'},
      {ano:2009, era:'Fórmula 2', p:'O. Wattson', nac:'AUS', eq:'CARLIN', pts:184, v:'M. Arturo', vNac:'ARG', vEq:'DAMS', vPts:183, cc:'CARLIN', ccNac:'GBR', ccPts:310, vcc:'TRIDENT', vccNac:'ITA', vccPts:304},
      {ano:2010, era:'Fórmula 2', p:'N. Kaase', nac:'FIN', eq:'ALPINE', pts:202, v:'D. Spidelberg', vNac:'AUT', vEq:'YOUNG BULLS', vPts:183, cc:'YOUNG BULLS', ccNac:'AUT', ccPts:321, vcc:'ASIATECH', vccNac:'MAL', vccPts:319},
      {ano:2011, era:'Fórmula 2', p:'Z. Mackenzie', nac:'EUA', eq:'ARDEN', pts:184, v:'K. Hirate', vNac:'JAP', vEq:'DAMS', vPts:179, cc:'ARDEN', ccNac:'GBR', ccPts:335, vcc:'RAPAX', vccNac:'ITA', vccPts:323},
      {ano:2012, era:'Fórmula 2', p:'G. Marchese', nac:'SUI', eq:'PREMA', pts:214, v:'T. Nakajima', vNac:'JAP', vEq:'CARLIN', vPts:212, cc:'PREMA', ccNac:'ITA', ccPts:394, vcc:'CARLIN', vccNac:'GBR', vccPts:385},
      {ano:2013, era:'Fórmula 2', p:'C. Melaise', nac:'AUS', eq:'ALPINE', pts:230, v:'G. Hartii', vNac:'FIN', vEq:'CARLIN', vPts:215, cc:'ALPINE', ccNac:'FRA', ccPts:390, vcc:'CARLIN', vccNac:'GBR', vccPts:368},
      {ano:2014, era:'Fórmula 2', p:'J. Mir', nac:'ESP', eq:'ALPINE', pts:204, v:'V. Bottas', vNac:'FIN', vEq:'DAMS', vPts:198, cc:'ALPINE', ccNac:'FRA', ccPts:376, vcc:'PREMA', vccNac:'ITA', vccPts:323},
      {ano:2015, era:'Fórmula 2', p:'R. Van Lotter', nac:'HOL', eq:'ARDEN', pts:208, v:'E. Melwaisser', vNac:'ALE', vEq:'PREMA', vPts:181, cc:'RUSSIAN TIME', ccNac:'RUS', ccPts:338, vcc:'ARDEN', vccNac:'GBR', vccPts:334},
      {ano:2016, era:'Fórmula 2', p:'L. Hirro', nac:'MEX', eq:'DAMS', pts:264, v:'K. Raikkonen', vNac:'FIN', vEq:'ALPINE', vPts:202, cc:'DAMS', ccNac:'FRA', ccPts:423, vcc:'ALPINE', vccNac:'FRA', vccPts:376},
      {ano:2017, era:'Fórmula 2', p:'P. Hwong', nac:'KOR', eq:'DAMS', pts:219, v:'H. Limazos', vNac:'CHI', vEq:'CARLIN', vPts:209, cc:'CHAROUZ R.S', ccNac:'TCH', ccPts:376, vcc:'DAMS', vccNac:'FRA', vccPts:371},
      {ano:2018, era:'GP2 Series', p:'P. Joebbes', nac:'BEL', eq:'DAMS', pts:225, v:'P. Blansen', vNac:'CAN', vEq:'CARLIN', vPts:221, cc:'DAMS', ccNac:'FRA', ccPts:404, vcc:'RUSSIAN TIME', vccNac:'RUS', vccPts:384},
      {ano:2019, era:'GP2 Series', p:'A. Sarran', nac:'ARG', eq:'YOUNG BULLS', pts:328, v:'B. Saami', vNac:'FIN', vEq:'RUSSIAN TIME', vPts:302, cc:'YOUNG BULLS', ccNac:'AUT', ccPts:508, vcc:'RUSSIAN TIME', vccNac:'RUS', vccPts:505},
      {ano:2020, era:'GP2 Series', p:'T. Becinu', nac:'ROM', eq:'YOUNG BULLS', pts:375, v:'A. Stones', vNac:'CAY', vEq:'YOUNG BULLS', vPts:365, cc:'YOUNG BULLS', ccNac:'AUT', ccPts:360, vcc:'CHAROUZ R.S', vccNac:'TCH', vccPts:303},
      {ano:2021, era:'GP2 Series', p:'A. Stones', nac:'CAY', eq:'YOUNG BULLS', pts:285, v:'M. Nelimos', vNac:'CHI', vEq:'DAMS', vPts:226, cc:'YOUNG BULLS', ccNac:'AUT', ccPts:497, vcc:'ART GRAND PRIX', vccNac:'FRA', vccPts:392},
      {ano:2022, era:'FIA F2', p:'T. Gerter', nac:'ALE', eq:'DAMS', pts:265, v:'H. Smith', vNac:'NZL', vEq:'CHAROUZ R.S', vPts:227, cc:'DAMS', ccNac:'FRA', ccPts:456, vcc:'CHAROUZ R.S', vccNac:'TCH', vccPts:393},
      {ano:2023, era:'FIA F2', p:'N. Braga', nac:'BRA', eq:'CAMPOS RACING', pts:240, v:'D. Hessels', vNac:'AUT', vEq:'GREEN WINGS', vPts:216, cc:'CAMPOS RACING', ccNac:'ESP', ccPts:434, vcc:'GREEN WINGS', vccNac:'GBR', vccPts:398},
      {ano:2024, era:'FIA F2', p:'Filippo Sampieri', nac:'ITA', eq:'DAMS', pts:65, v:'Mihail Rosenberg', vNac:'ISR', vEq:'CHAROUZ RC', vPts:55, cc:'', ccNac:'', nota:'Rookie'},
      {ano:2025, era:'FIA F2', emAndamento:true, p:'', nac:'', eq:'', pts:'', v:'', vNac:'', vEq:'', vPts:'', cc:'', ccNac:''}
    ],
    top2024: [
      {pos:1, p:'Filippo Sampieri', nac:'ITA', eq:'DAMS', pts:65, rookie:true},
      {pos:2, p:'Mihail Rosenberg', nac:'ISR', eq:'CHAROUZ RC', pts:55, rookie:true},
      {pos:3, p:'Morgan Dover', nac:'IVB', eq:'CHAROUZ RC', pts:55, rookie:false},
      {pos:4, p:'Simão Lemos', nac:'BRA', eq:'CAMPOS RACING', pts:54, rookie:false},
      {pos:5, p:'George Russell', nac:'GBR', eq:'ART GRAND PRIX', pts:53, rookie:true},
      {pos:6, p:'Brendon Avillano', nac:'MEX', eq:'VAN AMERSFOORT', pts:51, rookie:false},
      {pos:7, p:'Mikahil Dimitrev', nac:'RUS', eq:'GREEN WINGS', pts:46, rookie:true},
      {pos:8, p:'Thomas Neveu', nac:'CAN', eq:'PREMA', pts:45, rookie:false},
      {pos:9, p:'Pedro Ouestra', nac:'BRA', eq:'CAMPOS RACING', pts:40, rookie:true},
      {pos:10, p:'Edward Cicillian', nac:'CAN', eq:'MP MOTORSPORT', pts:37, rookie:false}
    ],
    construtoresTitulos: [
      {nome:'PREMA', nac:'ITA', t:5, anos:[1985,1988,1995,2000,2012]},
      {nome:'DAMS', nac:'FRA', t:5, anos:[1984,2007,2016,2018,2022]},
      {nome:'YOUNG BULLS', nac:'AUT', t:4, anos:[2010,2019,2020,2021]},
      {nome:'MUGEN HONDA', nac:'JAP', t:3, anos:[1986,1987,1989]},
      {nome:'ART', nac:'FRA', t:3, anos:[1993,2003,2005]},
      {nome:'CAMPOS RACING', nac:'ESP', t:3, anos:[1997,2001,2023]},
      {nome:'ASTON MARTIN', nac:'GBR', t:2, anos:[1983,1990]},
      {nome:'SCUDERIA COLONI', nac:'ITA', t:2, anos:[1991,1998]},
      {nome:'SUPER YOKOHAMA', nac:'JAP', t:2, anos:[2002,2006]},
      {nome:'ARDEN', nac:'GBR', t:2, anos:[2004,2011]},
      {nome:'ALPINE', nac:'FRA', t:2, anos:[2013,2014]},
      {nome:'KOIRANEN GP', nac:'FIN', t:1, anos:[1992]},
      {nome:'MCLAREN JR TEAM', nac:'GBR', t:1, anos:[1994]},
      {nome:'SAUBER', nac:'SUI', t:1, anos:[1996]},
      {nome:'HRT', nac:'ESP', t:1, anos:[1999]},
      {nome:'RAPAX', nac:'ITA', t:1, anos:[2008]},
      {nome:'CARLIN', nac:'GBR', t:1, anos:[2009]},
      {nome:'RUSSIAN TIME', nac:'RUS', t:1, anos:[2015]},
      {nome:'CHAROUZ R.S', nac:'TCH', t:1, anos:[2017]}
    ],
    construtoresStats: [
      {nome:'PREMA', nac:'ITA', t:5, v:44, p:46},
      {nome:'ART', nac:'FRA', t:3, v:44, p:36},
      {nome:'DAMS', nac:'FRA', t:5, v:41, p:45},
      {nome:'YOUNG BULLS', nac:'AUT', t:4, v:31, p:26},
      {nome:'CAMPOS RACING', nac:'ESP', t:3, v:27, p:24},
      {nome:'ARDEN', nac:'GBR', t:2, v:24, p:21},
      {nome:'ASTON MARTIN', nac:'GBR', t:2, v:20, p:26},
      {nome:'RUSSIAN TIME', nac:'RUS', t:1, v:16, p:20},
      {nome:'ALPINE', nac:'FRA', t:2, v:15, p:13},
      {nome:'SCUDERIA COLONI', nac:'ITA', t:2, v:14, p:15},
      {nome:'CARLIN', nac:'GBR', t:1, v:13, p:24},
      {nome:'FORD', nac:'EUA', t:0, v:13, p:13},
      {nome:'RAPAX', nac:'ITA', t:1, v:13, p:11},
      {nome:'KOIRANEN GP', nac:'FIN', t:1, v:11, p:7},
      {nome:'MCLAREN JR TEAM', nac:'GBR', t:1, v:10, p:16},
      {nome:'TRIDENT', nac:'ITA', t:0, v:10, p:14},
      {nome:'LOTUS', nac:'GBR', t:0, v:9, p:13},
      {nome:'SAUBER', nac:'SUI', t:1, v:9, p:4},
      {nome:'CHAROUZ R.S', nac:'TCH', t:1, v:8, p:10},
      {nome:'MUGEN HONDA', nac:'JAP', t:3, v:8, p:7},
      {nome:'FOOTWORK', nac:'GBR', t:0, v:7, p:14},
      {nome:'LANCASTER', nac:'EUA', t:0, v:7, p:10},
      {nome:'HRT', nac:'ESP', t:1, v:7, p:9},
      {nome:'SUPER YOKOHAMA', nac:'JAP', t:2, v:7, p:8},
      {nome:'ADDAX TEAM', nac:'ESP', t:0, v:7, p:7},
      {nome:'HWA RACING LAB', nac:'ALE', t:0, v:7, p:6},
      {nome:'MP MOTORSPORT', nac:'HOL', t:0, v:6, p:6},
      {nome:'REPCO', nac:'GBR', t:0, v:6, p:5},
      {nome:'MARKEL', nac:'AUT', t:0, v:5, p:6},
      {nome:'JENZER', nac:'SUI', t:0, v:5, p:3},
      {nome:'EUROBRUN', nac:'FRA', t:0, v:5, p:2},
      {nome:'ASIATECH', nac:'MAL', t:0, v:4, p:8},
      {nome:'LAMBORGHINI ACAD.', nac:'ITA', t:0, v:4, p:4},
      {nome:'COSWORTH GP', nac:'GBR', t:0, v:3, p:3},
      {nome:'AUDI', nac:'ALE', t:0, v:2, p:0},
      {nome:'NARTIYA GP', nac:'IND', t:0, v:1, p:4},
      {nome:'GREEN WINGS', nac:'GBR', t:0, v:1, p:1}
    ],
    pilotosVitorias: [
      {p:'B. Saami', nac:'FIN', n:6},
      {p:'A. Stones', nac:'GBR', n:6},
      {p:'A. Fontana', nac:'SUI', n:5},
      {p:'C. Pironi', nac:'MON', n:5},
      {p:'Esteban Tuero', nac:'ARG', n:5},
      {p:'C. Melaise', nac:'AUS', n:5},
      {p:'A. Duvreyat', nac:'ARM', n:5},
      {p:'A. Sarran', nac:'ARG', n:5},
      {p:'Alvaro Jara', nac:'MEX', n:5},
      {p:'Timo Gerter', nac:'ALE', n:5},
      {p:'M. Silessen', nac:'DIN', n:4},
      {p:'F. Santanna', nac:'BRA', n:4},
      {p:'F. Rejo', nac:'URU', n:4},
      {p:'A. Strachwitz', nac:'ALE', n:4},
      {p:'Louis Bianchi', nac:'BEL', n:4},
      {p:'R. De Beer', nac:'AFS', n:4},
      {p:'T. Villagomez', nac:'MEX', n:4},
      {p:'P. Lahm', nac:'ALE', n:4},
      {p:'M. Arturo', nac:'ARG', n:4},
      {p:'Edev Ogrodizak', nac:'BUL', n:4},
      {p:'D. Spidelberg', nac:'AUT', n:4},
      {p:'Amid Goslan', nac:'TUR', n:4},
      {p:'E. Melwaisser', nac:'ALE', n:4},
      {p:'H. Verrejas', nac:'MEX', n:4},
      {p:'S. Eksel', nac:'IVB', n:4},
      {p:'H. Limazos', nac:'CHI', n:4},
      {p:'Gustave Logevan', nac:'MON', n:4}
    ],
    pilotosPoles: [
      {p:'Artem Petrov', nac:'RUS', n:7},
      {p:'I. Giardini', nac:'ITA', n:7},
      {p:'Sebastian Stojnov', nac:'CRO', n:6},
      {p:'M. Alboreto', nac:'ITA', n:6},
      {p:'Edev Ogrodizak', nac:'BUL', n:6},
      {p:'Haide Sodderstrom', nac:'SUE', n:6},
      {p:'B. Saami', nac:'FIN', n:6},
      {p:'Hugo Prigoni', nac:'ARG', n:6},
      {p:'Juri Vips', nac:'EST', n:5},
      {p:'Darien Bocolacci', nac:'FRA', n:5},
      {p:'Esteban Tuero', nac:'ARG', n:5},
      {p:'Kaito Hirate', nac:'JAP', n:5},
      {p:'Lucas Emiliano', nac:'BRA', n:5},
      {p:'Arevalo Biasi', nac:'CHI', n:5},
      {p:'Daniel Bertrand', nac:'FRA', n:5},
      {p:'A. Sarran', nac:'ARG', n:5},
      {p:'C. Pironi', nac:'MON', n:5},
      {p:'Alvaro Jara', nac:'MEX', n:5}
    ],
    linhagens: [
      [{n:'DAMS', nac:'FRA', a1:1983, a2:1990}, {n:'SCUDERIA COLONI', nac:'ITA', a1:1991, a2:2002}, {n:'DAMS', nac:'FRA', a1:2003, a2:null}],
      [{n:'EUROBRUN', nac:'FRA', a1:1983, a2:1987}, {n:'MCLAREN JUNIOR TEAM', nac:'GBR', a1:1988, a2:1999}, {n:'TRIDENT', nac:'ITA', a1:2000, a2:2011}, {n:'LANCASTER', nac:'EUA', a1:2012, a2:2019}, {n:'CAMPOS RACING', nac:'ESP', a1:2020, a2:null}],
      [{n:'MUGEN HONDA', nac:'JAP', a1:1983, a2:1990}, {n:'LAMBORGHINI ACADEMIA', nac:'ITA', a1:1991, a2:1999}, {n:'JENZER MOTORSPORT', nac:'SUI', a1:2000, a2:2004}, {n:'RAPAX', nac:'ITA', a1:2005, a2:2016}, {n:'CHAROUZ RACING SYSTEM', nac:'TCH', a1:2017, a2:null}],
      [{n:'NARTYIA GP', nac:'IND', a1:1983, a2:1985}, {n:'KOIRANEN GP', nac:'FIN', a1:1986, a2:1995}, {n:'HRT', nac:'ESP', a1:1996, a2:2005}, {n:'YOUNG BULLS', nac:'AUT', a1:2006, a2:null}],
      [{n:'AUDI', nac:'ALE', a1:1983, a2:1984}, {n:'FORD', nac:'EUA', a1:1985, a2:1994}, {n:'SAUBER', nac:'SUI', a1:1995, a2:1999}, {n:'FOOTWORK', nac:'GBR', a1:2000, a2:2008}, {n:'CARLIN', nac:'GBR', a1:2009, a2:null}],
      [{n:'COSWORTH GP', nac:'GBR', a1:1983, a2:1986}, {n:'ART GRAND PRIX', nac:'FRA', a1:1987, a2:null}],
      [{n:'LOTUS', nac:'GBR', a1:1983, a2:1994}, {n:'REPCO INTERNATIONAL', nac:'GBR', a1:1995, a2:1999}, {n:'SUPER YOKOHAMA', nac:'JAP', a1:2000, a2:2007}, {n:'ASIATECH', nac:'MAL', a1:2008, a2:2013}, {n:'RUSSIAN TIME', nac:'RUS', a1:2014, a2:2022}, {n:'GREEN WINGS', nac:'GBR', a1:2023, a2:null}],
      [{n:'PREMA', nac:'ITA', a1:1983, a2:null}],
      [{n:'MARKEL', nac:'AUT', a1:1983, a2:1990}, {n:'CAMPOS RACING', nac:'ESP', a1:1991, a2:2009}, {n:'ALPINE', nac:'FRA', a1:2010, a2:2020}, {n:'MP MOTORSPORT', nac:'HOL', a1:2021, a2:null}],
      [{n:'ASTON MARTIN', nac:'GBR', a1:1983, a2:1997}, {n:'ADDAX TEAM', nac:'ESP', a1:1998, a2:2003}, {n:'ARDEN', nac:'GBR', a1:2004, a2:2016}, {n:'HWA RACING LAB', nac:'ALE', a1:2017, a2:null}]
    ],
    regulamentos: [
      {era:'1984–1995', chassi:'Dallara PTG 04', motor:'Padrão aspirado F2', desc:'Primeira geração padronizada de chassi Dallara na era clássica da Fórmula 2.'},
      {era:'1996–2003', chassi:'Mecachrome TT 05', motor:'Mecachrome', desc:'Transição para o pacote Mecachrome TT 05 durante a consolidação do campeonato.'},
      {era:'2004–2005', chassi:'Stekei E10', motor:'Asiatech V6', desc:'Ciclo transitório com chassi Stekei E10 equipado com motor Asiatech V6.'},
      {era:'2006–2008', chassi:'Rouen M09', motor:'Cosworth V6', desc:'Entrada da linha Rouen M09 combinada ao propulsor Cosworth V6.'},
      {era:'2009–2012', chassi:'Rouen T-109', motor:'Cosworth V6', desc:'Evolução aerodinâmica e estrutural da plataforma Rouen com o modelo T-109.'},
      {era:'2013', chassi:'Dallara E-M60', motor:'Cosworth V6.1', desc:'Retorno da Dallara como fornecedora de chassi em temporada ponte antes da era híbrida.'},
      {era:'2014–2016', chassi:'Dallara E-D40', motor:'Chromatec EQ-V1 Híbrido', desc:'Estreia da motorização híbrida na categoria com a unidade Chromatec EQ-V1.'},
      {era:'2017–2021', chassi:'Dallara F-D7', motor:'Chromatec Híbrido', desc:'Nova geração Dallara F-D7 acompanhando a modernização da F1.'},
      {era:'2022–', chassi:'Efeito Solo + Halo', motor:'Chromatec EQH-2', desc:'Introdução do efeito solo, proteção Halo obrigatória e unidade de potência Chromatec EQH-2.'}
    ]
  },

  f3: {
    temporadas: [
      {ano:1984, era:'Fórmula 3', p:'G. Caruzzi', nac:'BRA', eq:'PREMA', pts:155, v:'Marjin Salborsko', vNac:'BUL', vEq:'ARDEN', vPts:154},
      {ano:1985, era:'Fórmula 3', p:'Rene Giraud', nac:'FRA', eq:'EUROBRUN', pts:150, v:'Tom Calvin', vNac:'CAN', vEq:'PREMA', vPts:130},
      {ano:1986, era:'Fórmula 3', p:'E. Martin', nac:'AUT', eq:'FORD', pts:142, v:'Isaak Lowes', vNac:'ALE', vEq:'MARKEL', vPts:126},
      {ano:1987, era:'Fórmula 3', p:'Mike Jordan', nac:'GBR', eq:'ART', pts:130, v:'M. Marchetti', vNac:'ITA', vEq:'EUROBRUN', vPts:113},
      {ano:1988, era:'Fórmula 3', p:'Emiliano Sanchez', nac:'ESP', eq:'LOTUS', pts:134, v:'M. Autodit', vNac:'HOL', vEq:'MARKEL', vPts:111},
      {ano:1989, era:'Fórmula 3', p:'Owen Piastri', nac:'AUS', eq:'ART', pts:146, v:'Stefano Colleti', vNac:'MON', vEq:'PREMA', vPts:139},
      {ano:1990, era:'Fórmula 3', p:'A. Strachwitz', nac:'ALE', eq:'FORD', pts:147, v:'Guy Ashwood', vNac:'GBR', vEq:'DAMS', vPts:134},
      {ano:1991, era:'Fórmula 3', p:'Esteban Margea', nac:'ARG', eq:'COLONI', pts:120, v:'F. Rejo', vNac:'URU', vEq:'PREMA', vPts:119},
      {ano:1992, era:'Fórmula 3', p:'Ricard Charouz', nac:'MON', eq:'LOTUS', pts:133, v:'Louis Bianchi', vNac:'BEL', vEq:'FORD', vPts:123},
      {ano:1993, era:'Fórmula 3', p:'Fabian Cerran', nac:'FRA', eq:'COLONI', pts:142, v:'G. Majila', vNac:'SUE', vEq:'ART', vPts:136},
      {ano:1994, era:'Fórmula 3', p:'E. Irvine', nac:'GBR', eq:'MCLAREN JR TEAM', pts:127, v:'Sergei Sirotkin', vNac:'RUS', vEq:'ART GP', vPts:122},
      {ano:1995, era:'Fórmula 3', p:'Oswald Herbert', nac:'GBR', eq:'MCLAREN JR TEAM', pts:131, v:'Thomas Webb', vNac:'ALE', vEq:'LAMBORGHINI ACADEMIA', vPts:130},
      {ano:1996, era:'Fórmula 3', p:'Nico Muller', nac:'ALE', eq:'MCLAREN JR TEAM', pts:140, v:'Bruno Andler', vNac:'DIN', vEq:'LAMBORGHINI ACADEMIA', vPts:130},
      {ano:1997, era:'Fórmula 3', p:'V. Ghirelli', nac:'ITA', eq:'LAMBORGHINI ACADEMIA', pts:147, v:'O. Ambruges', vNac:'FRA', vEq:'COLONI', vPts:131},
      {ano:1998, era:'Fórmula 3', p:'Andre Janozs', nac:'POL', eq:'PREMA', pts:'129*', v:'S. Tankian', vNac:'ARM', vEq:'HRT', vPts:129, nota:'Desempate por nº de vitórias'},
      {ano:1999, era:'Fórmula 3', p:'Leonardo Piani', nac:'BRA', eq:'MCLAREN JR TEAM', pts:141, v:'C. Daly', vNac:'EUA', vEq:'PREMA', vPts:140},
      {ano:2000, era:'Fórmula 3', p:'M. Emmier', nac:'AUT', eq:'ART', pts:147, v:'Damian Bocolacci', vNac:'FRA', vEq:'PREMA', vPts:139},
      {ano:2001, era:'Fórmula 3', p:'Armando Telli', nac:'ITA', eq:'JENZER', pts:127, v:'A. Fontana', vNac:'SUI', vEq:'CAMPOS RACING', vPts:124},
      {ano:2002, era:'Fórmula 3', p:'Michel Chevalier', nac:'FRA', eq:'PREMA', pts:126, v:'Jack Doohan', vNac:'GBR', vEq:'COLONI', vPts:112},
      {ano:2003, era:'Fórmula 3', p:'M. Elias', nac:'BRA', eq:'ART', pts:124, v:'Oliver Askey', vNac:'EUA', vEq:'HRT', vPts:122},
      {ano:2004, era:'Fórmula 3', p:'Silvio Mile', nac:'ITA', eq:'TRIDENT', pts:141, v:'C. Williams', vNac:'AUS', vEq:'PREMA', vPts:124},
      {ano:2005, era:'Fórmula 3', p:'Filip Ugran', nac:'ROM', eq:'TRIDENT', pts:144, v:'Gunther Etan', vNac:'SUI', vEq:'RAPAX', vPts:115},
      {ano:2006, era:'Fórmula 3', p:'Danilo Pedrosa', nac:'POR', eq:'PREMA', pts:125, v:'Guillermo Vallejo', vNac:'ESP', vEq:'PREMA', vPts:118},
      {ano:2007, era:'Fórmula 3', p:'Ilvaro Vargas', nac:'PAR', eq:'ART', pts:145, v:'Fiel Olthwein', vNac:'LIE', vEq:'SUPER YOKOHAMA', vPts:128},
      {ano:2008, era:'Fórmula 3', p:'T. Prenn', nac:'AUT', eq:'PREMA', pts:153, v:'O. Wattson', vNac:'AUS', vEq:'FOOTWORK', vPts:109},
      {ano:2009, era:'Fórmula 3', p:'T. Nakajima', nac:'JAP', eq:'ASIATECH', pts:130, v:'Simman Gunther', vNac:'AUT', vEq:'RAPAX', vPts:118},
      {ano:2010, era:'Fórmula 3', p:'A. Petrunio', nac:'BRA', eq:'YOUNG BULLS', pts:132, v:'Sasuki Yoshira', vNac:'JAP', vEq:'TRIDENT', vPts:120},
      {ano:2011, era:'Fórmula 3', p:'A. Minnord', nac:'GBR', eq:'ARDEN', pts:135, v:'Keiran Illandy', vNac:'AFS', vEq:'ASIATECH', vPts:118},
      {ano:2012, era:'Fórmula 3', p:'D. Ricciardo', nac:'AUS', eq:'YOUNG BULLS', pts:176, v:'Gary Cadmin', vNac:'AUS', vEq:'LANCASTER', vPts:142},
      {ano:2013, era:'Fórmula 3', p:'H. Verrejas', nac:'MEX', eq:'CARLIN', pts:174, v:'Alvaro Biasi', vNac:'CHI', vEq:'ASIATECH', vPts:138},
      {ano:2014, era:'Fórmula 3', p:'K. Raikkonen', nac:'FIN', eq:'ALPINE', pts:144, v:'Joseph Newgarden', vNac:'EUA', vEq:'LANCASTER', vPts:131},
      {ano:2015, era:'Fórmula 3', p:'M. Heinzer', nac:'SUI', eq:'LANCASTER', pts:128, v:'Alex Jara', vNac:'MEX', vEq:'CARLIN', vPts:125},
      {ano:2016, era:'Fórmula 3', p:'B. Saami', nac:'FIN', eq:'YOUNG BULLS', pts:130, v:'P. Joebbes', vNac:'BEL', vEq:'DAMS', vPts:126},
      {ano:2017, era:'GP3 Series', p:'Paul Blansen', nac:'CAN', eq:'CARLIN BY INDIA', pts:141, v:'Gustave Bertonni', vNac:'CAN', vEq:'LENDER MOTORSPORT', vPts:135, cc:'CARLIN BY INDIA', ccNac:'IND', ccPts:235, vcc:'RBR ACADEMY', vccNac:'AUT', vccPts:217},
      {ano:2018, era:'GP3 Series', p:'Michel Zimri', nac:'ISR', eq:'PERTAMINA', pts:175, v:'Merlao Ladesysan', vNac:'IDN', vEq:'PERTAMINA', vPts:163, cc:'PERTAMINA', ccNac:'MAL', ccPts:338, vcc:'HITECH ACER', vccNac:'CHN', vccPts:245},
      {ano:2019, era:'GP3 Series', p:'Manuel Nelimos', nac:'CHI', eq:'DAMS', pts:213, v:'Mike Long', vNac:'HKG', vEq:'PERTAMINA', vPts:187, cc:'PERTAMINA', ccNac:'MAL', ccPts:353, vcc:'DAMS F3', vccNac:'FRA', vccPts:310},
      {ano:2020, era:'GP3 Series', p:'Ryan Nedddinton', nac:'AUS', eq:'CARLIN BY INDIA', pts:121, v:'M. Verstappen', vNac:'HOL', vEq:'RBR ACADEMY', vPts:118, cc:'CARLIN BY INDIA', ccNac:'IND', ccPts:203, vcc:'LENDER MOTORSPORT', vccNac:'GBR', vccPts:200},
      {ano:2021, era:'GP3 Series', p:'Markko Amiken', nac:'FIN', eq:'LENDER MOTORSPORT', pts:150, v:'Pelan Martono', vNac:'IDN', vEq:'CAMPOS RACING', vPts:148, cc:'LENDER MOTORSPORT', ccNac:'GBR', ccPts:281, vcc:'ART GRAND PRIX', vccNac:'FRA', vccPts:238},
      {ano:2022, era:'Fórmula 3', p:'H. Vincel', nac:'GBR', eq:'ART GP', pts:182, v:'Thomas Neveu', vNac:'CAN', vEq:'PREMA F3', vPts:167, cc:'ART GRAND PRIX', ccNac:'FRA', ccPts:335, vcc:'RBR ACADEMY', vccNac:'AUT', vccPts:263},
      {ano:2023, era:'Fórmula 3', p:'Mikahil Rosenberg', nac:'ISR', eq:'PULSE F3', pts:150, v:'Filippo Sampieri', vNac:'ITA', vEq:'EUROPE F3', vPts:145, cc:'PULSE F3', ccNac:'GBR', ccPts:264, vcc:'DOUNEL F3', vccNac:'SUI', vccPts:263},
      {ano:2024, era:'Fórmula 3', p:'Will Pedersen', nac:'EUA', eq:'PHM RACING', pts:115, v:'Arvi Surya', vNac:'IND', vEq:'PULSE F3', vPts:88, cc:'PULSE F3', ccNac:'GBR', ccPts:151, vcc:'PHM RACING', vccNac:'GBR', vccPts:135},
      {ano:2025, era:'Fórmula 3', emAndamento:true, p:'', nac:'', eq:'', pts:'', v:'', vNac:'', vEq:'', vPts:'', cc:'', ccNac:'', ccPts:'', vcc:'', vccNac:'', vccPts:''}
    ],
    top2024: [],
    construtoresTitulos: [
      {nome:'PERTAMINA', nac:'MAL', t:2, anos:[2018,2019]},
      {nome:'CARLIN BY INDIA', nac:'IND', t:2, anos:[2017,2020]},
      {nome:'PULSE F3', nac:'GBR', t:2, anos:[2023,2024]},
      {nome:'LENDER MOTORSPORT', nac:'GBR', t:1, anos:[2021]},
      {nome:'ART GRAND PRIX', nac:'FRA', t:1, anos:[2022]}
    ],
    linhagens: [
      [{n:'DAMS F3', nac:'FRA', a1:2017, a2:2019}, {n:'ART GRAND PRIX', nac:'FRA', a1:2020, a2:null}],
      [{n:'VAN AMERSFOORT', nac:'HOL', a1:2017, a2:null}],
      [{n:'PREMA F3', nac:'ITA', a1:2017, a2:null}],
      [{n:'RENAULT ACADEMY', nac:'FRA', a1:2017, a2:2019}, {n:'HWA RACING LAB', nac:'ALE', a1:2020, a2:null}],
      [{n:'RBR ACADEMY', nac:'AUT', a1:2017, a2:2022}, {n:'PHM RACING', nac:'GBR', a1:2023, a2:null}],
      [{n:'HITECH ACER', nac:'TWA', a1:2017, a2:2022}, {n:'PULSE F3', nac:'GBR', a1:2023, a2:null}],
      [{n:'LENDER MOTORSPORT', nac:'GBR', a1:2017, a2:2022}, {n:'EUROPA F3', nac:'ITA', a1:2023, a2:null}],
      [{n:'PERTAMINA', nac:'MAL', a1:2017, a2:2021}, {n:'DOUNEL', nac:'SUI', a1:2022, a2:null}],
      [{n:'CARLIN BY INDIA', nac:'IND', a1:2017, a2:2021}, {n:'CARLIN F3', nac:'GBR', a1:2022, a2:null}],
      [{n:'LANCASTER F3', nac:'EUA', a1:2017, a2:2019}, {n:'CAMPOS RACING', nac:'ESP', a1:2020, a2:null}]
    ]
  },

  f4i: {
    temporadas: [
      {ano:2005, p:'Fabian Monet', nac:'FRA', eq:'ART GP', pts:79, v:'Xellan Singer', vNac:'SUI', vEq:'RAPAX', vPts:78},
      {ano:2006, p:'Fabian Reguerza', nac:'URU', eq:'FOOTWORK', pts:106, v:'Diego Ilmonez', vNac:'COL', vEq:'CAMPOS RACING', vPts:89},
      {ano:2007, p:'M. Arturo', nac:'ARG', eq:'DAMS', pts:94, v:'Jose Maria Lopez', vNac:'ARG', vEq:'TRIDENT', vPts:93},
      {ano:2008, p:'Ives Van Niven', nac:'HOL', eq:'PREMA', pts:85, v:'Sasuki Yoshira', vNac:'JAP', vEq:'TRIDENT', vPts:81},
      {ano:2009, p:'Irvin Vinzee', nac:'IRL', eq:'CAMPOS RACING', pts:110, v:'Christian Borgerund', vNac:'DIN', vEq:'ASIATECH', vPts:87},
      {ano:2010, p:'Michel Troyant', nac:'CAN', eq:'ALPINE', pts:'72*', v:'Joseph Newgarden', vNac:'EUA', vEq:'PREMA', vPts:72, nota:'Desempate'},
      {ano:2011, p:'Giise Hartii', nac:'FIN', eq:'CARLIN', pts:98, v:'Nahuel Filanez', vNac:'CHI', vEq:'PREMA', vPts:90},
      {ano:2012, p:'A. Marsh', nac:'GBR', eq:'YOUNG BULLS', pts:82, v:'P. Luther', vNac:'AFS', vEq:'PREMA', vPts:81},
      {ano:2013, p:'A. Duvreyat', nac:'ARM', eq:'PREMA', pts:89, v:'Oliver Xiang', vNac:'CHN', vEq:'ASIATECH', vPts:87},
      {ano:2014, p:'Michel Zimri', nac:'ISR', eq:'ART', pts:102, v:'Owen Middert', vNac:'AFS', vEq:'CARLIN', vPts:80},
      {ano:2015, p:'Eduardo Truelzes', nac:'PAR', eq:'CARLIN', pts:86, v:'A. Sarran', vNac:'ARG', vEq:'YOUNG BULLS', vPts:85},
      {ano:2016, p:'Bernardo Ginhanez', nac:'URU', eq:'DAMS', pts:'82*', v:'Mitchell Helder', vNac:'CAN', vEq:'LANCASTER', vPts:82, nota:'Desempate'},
      {ano:2017, p:'Ian McOllen', nac:'GBR', eq:'LANCASTER F4', pts:106, v:'M. Schiavincho', vNac:'ITA', vEq:'PREMA F4', vPts:86},
      {ano:2018, p:'Ron Loganis', nac:'CAN', eq:'DAMS', pts:120, v:'Paul Damies', vNac:'JAM', vEq:'VAN AMERSFOORT', vPts:104},
      {ano:2019, p:'M. Verstappen', nac:'HOL', eq:'RBR ACADEMY', pts:125, v:'Edward Cicillian', vNac:'CAN', vEq:'RENAULT ACADEMY', vPts:124},
      {ano:2020, p:'Hol Ericsson', nac:'SUE', eq:'CARLIN BY INDIA', pts:102, v:'Bruno Avillano', vNac:'MEX', vEq:'VAN AMERSFOORT', vPts:96},
      {ano:2021, p:'Pol Lopez', nac:'AND', eq:'JENZER MOTORSPORT', pts:102, v:'Juan Perotti', vNac:'COL', vEq:'VAN AMERSFOORT', vPts:95},
      {ano:2022, p:'Roone Jasmenen', nac:'FIN', eq:'NITROFIN', pts:93, v:'Aliad Hajur', vNac:'TUR', vEq:'HITECH ACER', vPts:85},
      {ano:2023, p:'Will Pedersen', nac:'EUA', eq:'VC BRITSH', pts:106, v:'Remi Allende', vNac:'ESP', vEq:'AC RACING F4', vPts:105}
    ],
    linhagens: [
      [{n:'VAN AMERSFOORT', nac:'HOL', a1:2017, a2:null}],
      [{n:'PREMA', nac:'ITA', a1:2017, a2:null}],
      [{n:'RENAULT ACADEMY', nac:'FRA', a1:2017, a2:2019}, {n:'JENZER MOTORSPORT', nac:'SUI', a1:2020, a2:2023}, {n:'BETA RACING', nac:'GBR', a1:2024, a2:null}],
      [{n:'HITECH ACER', nac:'TWA', a1:2017, a2:2023}, {n:'AMERICAN RACING ENG.', nac:'EUA', a1:2024, a2:null}],
      [{n:'PERTAMINA', nac:'MAL', a1:2017, a2:2021}, {n:'VC BRITSH', nac:'GBR', a1:2022, a2:null}],
      [{n:'CARLIN BY INDIA', nac:'GBR', a1:2017, a2:2021}, {n:'NITROFIN', nac:'FIN', a1:2022, a2:null}],
      [{n:'LANCASTER F4', nac:'EUA', a1:2017, a2:2019}, {n:'AC RACING F4', nac:'ESP', a1:2020, a2:null}]
    ]
  },

  sel: {
    americas: [
      {ano:2005, p:'Federico Reguerza', nac:'URU', pts:78, v:'Mario Rossini', vNac:'BRA', vPts:67},
      {ano:2006, p:'B. Di Grassi', nac:'BRA', pts:56, v:'Esteban Reina', vNac:'PAR', vPts:54},
      {ano:2007, p:'Z. Mackenzie', nac:'EUA', pts:72, v:'Dellan Tullan', vNac:'CHI', vPts:70},
      {ano:2008, p:'A. Petrunio', nac:'BRA', pts:63, v:'Tim Filingham', vNac:'CAN', vPts:50},
      {ano:2009, p:'Leonor Herrera', nac:'COL', pts:84, v:'Joseph Newgarden', vNac:'EUA', vPts:78},
      {ano:2010, p:'Felipe Massa', nac:'BRA', pts:54, v:'Lauro Diemelo', vNac:'CHI', vPts:49},
      {ano:2011, p:'Edmundo Pestellis', nac:'CHI', pts:66, v:'Fabrizio Blizios', vNac:'URU', vPts:59},
      {ano:2012, p:'S. Eksel', nac:'IVB', pts:56, v:'Gabriel Villenueve', vNac:'CAN', vPts:54},
      {ano:2013, p:'H. Limazos', nac:'CHI', pts:78, v:'L. Hirro', vNac:'MEX', vPts:58},
      {ano:2014, p:'Agustin Martir', nac:'VEN', pts:75, v:'A. Sarran', vNac:'ARG', vPts:60},
      {ano:2015, p:'Aksel Lescimos', nac:'MEX', pts:'59*', v:'Blanco Mezos', vNac:'CHI', vPts:59, nota:'Desempate'},
      {ano:2016, p:'Lucas Gomes', nac:'BRA', pts:55, v:'Lucas Mitre', vNac:'BRA', vPts:52},
      {ano:2017, p:'Paul Damies', nac:'JAM', pts:61, v:'Manuel Nelimos', vNac:'CHI', vPts:52},
      {ano:2018, p:'Julian Blanco', nac:'MEX', pts:61, v:'Edward Cicillian', vNac:'CAN', vPts:54},
      {ano:2019, p:'Brendon Avillano', nac:'MEX', pts:70, v:'Rod Demers', vNac:'CAN', vPts:68},
      {ano:2020, p:'Nick Persing', nac:'EUA', pts:75, v:'William Myers', vNac:'JAM', vPts:66},
      {ano:2021, p:'Fernando Moralez', nac:'ARG', pts:62, v:'Hernan Metizo', vNac:'PAR', vPts:50},
      {ano:2022, p:'Paul Leguizaman', nac:'ARG', pts:62, v:'Irving Lammers', vNac:'EUA', vPts:51},
      {ano:2023, p:'Kenan Westing', nac:'EUA', pts:58, v:'Pedro Luna', vNac:'ARG', vPts:53},
      {ano:2024, p:'Samuel Martins', nac:'', pts:'', v:'Allen Berg', vNac:'', vPts:''},
      {ano:2025, p:'Pastor Maldonado', nac:'', pts:'', v:'Tico Luna', vNac:'', vPts:''}
    ],
    europa: [
      {ano:2005, p:'Iaaso Taseeike', nac:'FIN', pts:76, v:'Benoit Loucette', vNac:'FRA', vPts:69},
      {ano:2006, p:'Sander Guinther', nac:'AUT', pts:68, v:'Ikevy Dubronik', vNac:'TCH', vPts:58},
      {ano:2007, p:'Hert Sodderstrom', nac:'SUE', pts:59, v:'Ives Van Niven', vNac:'HOL', vPts:55},
      {ano:2008, p:'Carlos Garcia', nac:'ESP', pts:60, v:'Iyn Vinzee', vNac:'IRL', vPts:55},
      {ano:2009, p:'V. Bottas', nac:'FIN', pts:80, v:'Joaquim Algarve', vNac:'POR', vPts:79},
      {ano:2010, p:'Gertii Hartii', nac:'FIN', pts:75, v:'Damiano Nideri', vNac:'ITA', vPts:74},
      {ano:2011, p:'K. Raikkonen', nac:'FIN', pts:56, v:'Syllo Gyrniz', vNac:'POL', vPts:52},
      {ano:2012, p:'Pietro Merata', nac:'ITA', pts:63, v:'Diego Bertrand', vNac:'FRA', vPts:62},
      {ano:2013, p:'M. Kerts', nac:'ALE', pts:64, v:'Victorio Reggi', vNac:'ITA', vPts:60},
      {ano:2014, p:'Aavo Nuurmi', nac:'FIN', pts:67, v:'Gustav Mullest', vNac:'SUE', vPts:60},
      {ano:2015, p:'Ton Lazlo', nac:'HUN', pts:82, v:'Markko Amiken', vNac:'FIN', vPts:50},
      {ano:2016, p:'Thomas Lefbreve', nac:'FRA', pts:60, v:'Heidl Tielemen', vNac:'SUI', vPts:50},
      {ano:2017, p:'Timo Gerter', nac:'ALE', pts:66, v:'Alex Quinn', vNac:'GBR', vPts:61},
      {ano:2018, p:'Teodoros Pedrokos', nac:'GRE', pts:80, v:'James Lester', vNac:'GBR', vPts:51},
      {ano:2020, p:'Collin Stevenson', nac:'GBR', pts:59, v:'Lucien Richer', vNac:'FRA', vPts:48},
      {ano:2021, p:'Brandon Badoer', nac:'ITA', pts:74, v:'Diego Maciá', vNac:'ESP', vPts:60},
      {ano:2022, p:'Paolo Lazzaro', nac:'ITA', pts:56, v:'Bruno Aubin', vNac:'BEL', vPts:51},
      {ano:2023, p:'Gin Hodza', nac:'ESV', pts:61, v:'Ethan Ischler', vNac:'SUI', vPts:60},
      {ano:2024, p:'Adam Fitzgerald', nac:'', pts:'', v:'Ewler Klauster', vNac:'', vPts:''},
      {ano:2025, p:'Thomas Koeman', nac:'', pts:'', v:'Kevin Swenton', vNac:'', vPts:''}
    ],
    afasoc: [
      {ano:2005, p:'O. Wattson', nac:'AUS', pts:86, v:'W. Komarakul', vNac:'TAI', vPts:84},
      {ano:2006, p:'Edulian Prituan', nac:'IDN', pts:'68*', v:'Hugh Collinson', vNac:'AUS', vPts:68, nota:'Desempate'},
      {ano:2007, p:'Irvinson Idkeyan', nac:'VAN', pts:56, v:'Tang Cebraim', vNac:'TAI', vPts:52},
      {ano:2008, p:'C. Melaise', nac:'AUS', pts:70, v:'Kenan Fernando', vNac:'FIL', vPts:58},
      {ano:2009, p:'Doksam Al Thamsi', nac:'BHR', pts:84, v:'Olij Naylentad', vNac:'ARM', vPts:67},
      {ano:2010, p:'Devon Loyer', nac:'AUS', pts:63, v:'Oliver Carswell', vNac:'NZL', vPts:47},
      {ano:2011, p:'P. Luther', nac:'AFS', pts:55, v:'Lin Yang', vNac:'KOR', vPts:53},
      {ano:2012, p:'Mohamed Al Khassi', nac:'KSA', pts:66, v:'Son Yang Feewek', vNac:'TAI', vPts:59},
      {ano:2013, p:'Leonard Perhee', nac:'CIN', pts:71, v:'Huang Zhang', vNac:'CHN', vPts:59},
      {ano:2014, p:'Fuj Ninjeman', nac:'IND', pts:77, v:'Martin Hyman', vNac:'AFS', vPts:63},
      {ano:2015, p:'Liam Lawson', nac:'NZL', pts:52, v:'Demeirko Kemalyan', vNac:'ARM', vPts:48},
      {ano:2016, p:'Tom Fredd', nac:'AFS', pts:60, v:'Nayib Razak', vNac:'MAL', vPts:56},
      {ano:2017, p:'Isuki Nahari', nac:'JAP', pts:64, v:'Tomir Fekir', vNac:'TUR', vPts:46},
      {ano:2018, p:'Perian Martono', nac:'IDN', pts:62, v:'Rime Komikado', vNac:'JAP', vPts:58},
      {ano:2019, p:'Labyad Tawfiki', nac:'EGI', pts:73, v:'Isaac Harare', vNac:'ISR', vPts:68},
      {ano:2020, p:'Emir Sonmez', nac:'TUR', pts:64, v:'Won Hashim', vNac:'CIN', vPts:55},
      {ano:2021, p:'Maharat Mahaveer', nac:'IND', pts:51, v:'Ibd Jamali', vNac:'KSA', vPts:44},
      {ano:2022, p:'Zhang Yahzu', nac:'CHN', pts:59, v:'Allen Eldever', vNac:'AFS', vPts:49},
      {ano:2023, p:'Nick Sharpen', nac:'AUS', pts:'52*', v:'Medame Sesaru', vNac:'TUR', vPts:52, nota:'Desempate'},
      {ano:2024, p:'Ian Geistel', nac:'', pts:'', v:'Samuel Naidoo', vNac:'', vPts:''},
      {ano:2025, p:'Medame Tahinci', nac:'', pts:'', v:'Benson Kollymen', vNac:'', vPts:''}
    ]
  }
};

const DEFAULT_SPONSORS = [
  {id:'aramco', nome:'ARAMCO', cat:'Patrocinador Global', anos:'2022–', desc:'Parceira global de energia e patrocinadora oficial dos circuitos da Fórmula 1 Fantasy.', img:''},
  {id:'aws', nome:'AWS', cat:'Parceiro Tecnológico', anos:'2023–', desc:'Computação em nuvem e telemetria oficial das transmissões.', img:''},
  {id:'qatar', nome:'QATAR AIRWAYS', cat:'Patrocinador Global', anos:'2023–', desc:'Companhia aérea oficial da categoria e patrocinadora de Grandes Prêmios.', img:''},
  {id:'emirates', nome:'EMIRATES', cat:'Patrocinador Global', anos:'2022–', desc:'Parceira global de aviação presente nas placas de pista e boxes.', img:''},
  {id:'heineken', nome:'HEINEKEN', cat:'Patrocinador Global', anos:'2022–', desc:'Parceira global de bebidas e patrocinadora de provas europeias.', img:''},
  {id:'pirelli', nome:'PIRELLI P ZERO', cat:'Fornecedora Oficial', anos:'2022–', desc:'Fornecedora oficial de pneus e marca presente nas curvas dos circuitos.', img:''},
  {id:'msc', nome:'MSC CRUISES', cat:'Patrocinador Global', anos:'2022–', desc:'Parceira oficial de cruzeiros com destaque em placas e boxes.', img:''},
  {id:'lenovo', nome:'LENOVO', cat:'Parceiro Tecnológico', anos:'2023–', desc:'Infraestrutura de hardware e tecnologia oficial do paddock.', img:''},
  {id:'salesforce', nome:'SALESFORCE', cat:'Parceiro Tecnológico', anos:'2023–', desc:'Plataforma oficial de dados e engajamento de fãs.', img:''},
  {id:'crypto', nome:'CRYPTO.COM', cat:'Patrocinador Global', anos:'2022–', desc:'Patrocinadora oficial presente nos circuitos e eventos Sprint.', img:''}
];

const DEFAULT_JORNAL = {
  edicao: 'Temporada 2025 · Mercado de Pilotos',
  sillySeason: [
    {id:'ferrari', nome:'FERRARI', cor:'#DC0000', nac:'ITA', vagas:[
      {p:'M. Arturo', status:'confirmado', nota:'Titular confirmado para 2025'},
      {p:'F. Alonso', status:'confirmado', nota:'Titular confirmado para 2025'}
    ], notas:'Dupla mantida com foco na disputa pelo título de 2025.'},
    {id:'aston-martin', nome:'ASTON MARTIN', cor:'#006F62', nac:'GBR', vagas:[
      {p:'D. Hessels', status:'confirmado', nota:'Titular confirmado para 2025'},
      {p:'M. Verstappen', status:'confirmado', nota:'Titular confirmado para 2025'}
    ], notas:'Formação forte com Verstappen e Hessels liderando o projeto britânico.'},
    {id:'haas', nome:'HAAS', cor:'#787878', nac:'EUA', vagas:[
      {p:'M. Schiavincho', status:'confirmado', nota:'Titular confirmado para 2025'},
      {p:'M. Kerts', status:'confirmado', nota:'Titular confirmado para 2025'}
    ], notas:'Equipe americana aposta na consistência de Kerts e Schiavincho.'},
    {id:'toyota', nome:'TOYOTA', cor:'#CC0000', nac:'JAP', vagas:[
      {p:'R. Van Lotter', status:'confirmado', nota:'Titular confirmado para 2025'},
      {p:'V. Bottas', status:'confirmado', nota:'Titular confirmado para 2025'}
    ], notas:'Experiência de Bottas ao lado de Van Lotter na equipe japonesa.'},
    {id:'red-bull', nome:'RED BULL', cor:'#1E41FF', nac:'AUT', vagas:[
      {p:'I. Korilev', status:'confirmado', nota:'Titular confirmado para 2025'},
      {p:'A. Sarran', status:'confirmado', nota:'Titular confirmado para 2025'}
    ], notas:'Dupla confirmada para a campanha de 2025 em Milton Keynes.'},
    {id:'sauber', nome:'SAUBER', cor:'#D62828', nac:'SUI', vagas:[
      {p:'Bennoit Figguler', status:'confirmado', nota:'Titular confirmado para 2025'},
      {p:'Filippo Sampieri', status:'confirmado', nota:'Campeão da F2 2024 promovido à F1'}
    ], notas:'Chegada do campeão da F2 2024, Filippo Sampieri, ao lado de Figguler.'},
    {id:'alpine', nome:'ALPINE', cor:'#0090FF', nac:'FRA', vagas:[
      {p:'Hugh Vincel', status:'confirmado', nota:'Titular confirmado para 2025'},
      {p:'Hyan Smith', status:'confirmado', nota:'Titular confirmado para 2025'}
    ], notas:'Juventude vinda das categorias de base assumindo o projeto da Alpine.'},
    {id:'alphatauri', nome:'ALPHATAURI', cor:'#4E7C9B', nac:'ITA', vagas:[
      {p:'T. Becinu', status:'confirmado', nota:'Titular confirmado para 2025'},
      {p:'I. Giardini', status:'confirmado', nota:'Titular confirmado para 2025'}
    ], notas:'Becinu e Giardini formam a dupla italiana para 2025.'},
    {id:'williams', nome:'WILLIAMS', cor:'#002B5C', nac:'GBR', vagas:[
      {p:'C. Melaise', status:'confirmado', nota:'Titular confirmado para 2025'},
      {p:'D. Valsecchi', status:'confirmado', nota:'Titular confirmado para 2025'}
    ], notas:'Williams confirma Melaise e Valsecchi para a temporada 2025.'},
    {id:'mclaren', nome:'MCLAREN', cor:'#FF8700', nac:'GBR', vagas:[
      {p:'P. Joebbes', status:'confirmado', nota:'Titular confirmado para 2025'},
      {p:'K. Raikkonen', status:'confirmado', nota:'Titular confirmado para 2025'}
    ], notas:'McLaren mantém a dupla Joebbes e Raikkonen no grid de 2025.'}
  ],
  noticias: [
    {id:'n1', data:'2025', tag:'SILLY SEASON', titulo:'Grid completo confirmado para a temporada 2025 da Fórmula 1 Fantasy', texto:'Todas as 10 equipes confirmaram suas duplas no boletim oficial do Fantasy F1 News, com destaque para a promoção do campeão da F2 2024, SAMPIERI Filippo, para a SAUBER.'}
  ]
};

let BDATA = null;
function getBaseData() {
  if (BDATA) return BDATA;
  const saved = store.get('sff1.edit.B', null);
  const def = JSON.parse(JSON.stringify(DEFAULT_BASE_DATA));
  BDATA = saved || def;
  // Garante subestruturas obrigatórias (evita erro na aba F3 se salvo em versão anterior)
  for (const cat of ['f2', 'f3', 'f4i', 'sel']) {
    if (!BDATA[cat]) BDATA[cat] = def[cat];
    else for (const k of Object.keys(def[cat])) if (!BDATA[cat][k]) BDATA[cat][k] = def[cat][k];
  }
  if (!BDATA._v17Fixed) {
    const f2Fix = {"E. Tuero": "Esteban Tuero", "A. Jara": "Alvaro Jara", "T. Gerter": "Timo Gerter", "L. Bianchi": "Louis Bianchi", "E. Ogrodizak": "Edev Ogrodizak", "A. Goslan": "Amid Goslan", "G. Logevan": "Gustave Logevan", "A. Petrov": "Artem Petrov", "S. Stojnov": "Sebastian Stojnov", "H. Sodderstrom": "Haide Sodderstrom", "H. Prigoni": "Hugo Prigoni", "J. Vips": "Juri Vips", "D. Bocolacci": "Darien Bocolacci", "K. Hirate": "Kaito Hirate", "L. Emiliano": "Lucas Emiliano", "A. Biasi": "Arevalo Biasi", "D. Bertrand": "Daniel Bertrand"};
    const f4Fix = {"W. Pedersen": "Will Pedersen", "R. Allende": "Remi Allende", "R. Jasmenen": "Roone Jasmenen", "A. Hajur": "Aliad Hajur", "P. Lopez": "Pol Lopez", "J. Perotti": "Juan Perotti", "H. Ericsson": "Hol Ericsson", "B. Avillano": "Bruno Avillano", "E. Cicillian": "Edward Cicillian", "R. Loganis": "Ron Loganis", "P. Damies": "Paul Damies", "I. McOllen": "Ian McOllen", "B. Ginhanez": "Bernardo Ginhanez", "M. Helder": "Mitchell Helder", "E. Truelzes": "Eduardo Truelzes", "M. Zimri": "Michel Zimri", "O. Middert": "Owen Middert", "O. Xiang": "Oliver Xiang", "G. Hartii": "Giise Hartii", "N. Filanez": "Nahuel Filanez", "M. Troyant": "Michel Troyant", "J. Newgarden": "Joseph Newgarden", "I. Vinzee": "Irvin Vinzee", "C. Borgerund": "Christian Borgerund", "I. Van Niven": "Ives Van Niven", "S. Yoshira": "Sasuki Yoshira", "J. Maria Lopez": "Jose Maria Lopez", "F. Reguerza": "Fabian Reguerza", "D. Ilmonez": "Diego Ilmonez", "F. Monet": "Fabian Monet", "X. Singer": "Xellan Singer"};
    for (const arr of [BDATA.f2?.pilotosVitorias, BDATA.f2?.pilotosPoles]) {
      for (const r of arr || []) if (f2Fix[r.p]) r.p = f2Fix[r.p];
    }
    for (const r of BDATA.f4i?.temporadas || []) {
      if (f4Fix[r.p]) r.p = f4Fix[r.p];
      if (f4Fix[r.v]) r.v = f4Fix[r.v];
    }
    BDATA._v17Fixed = true;
  }
  if (!BDATA._v20F3Fixed && BDATA.f3) {
    const f3FixMap = new Map((DEFAULT_BASE_DATA.f3.temporadas || []).map(t => [t.ano, t]));
    BDATA.f3.top2024 = [];
    for (const r of BDATA.f3.temporadas || []) {
      const def = f3FixMap.get(r.ano);
      if (!def) continue;
      if (def.p) r.p = def.p;
      if (def.v) r.v = def.v;
      if (r.ano === 2024 && !r.cc && def.cc) {
        r.cc = def.cc; r.ccNac = def.ccNac; r.ccPts = def.ccPts;
        r.vcc = def.vcc; r.vccNac = def.vccNac; r.vccPts = def.vccPts;
      }
    }
    if (!(BDATA.f3.temporadas || []).some(t => t.ano === 2025)) {
      BDATA.f3.temporadas.push(JSON.parse(JSON.stringify(f3FixMap.get(2025))));
    }
    BDATA.f3.construtoresTitulos = JSON.parse(JSON.stringify(DEFAULT_BASE_DATA.f3.construtoresTitulos));
    BDATA._v20F3Fixed = true;
  }
  if (!BDATA._v22F4RegFixed && BDATA.sel) {
    for (const reg of ['americas', 'europa', 'afasoc']) {
      const defRows = DEFAULT_BASE_DATA.sel[reg] || [];
      const curRows = BDATA.sel[reg] || [];
      const byAno = new Map(curRows.map(r => [r.ano, r]));
      for (const dr of defRows) {
        const ex = byAno.get(dr.ano);
        if (ex) {
          ex.p = dr.p;
          ex.v = dr.v;
        } else {
          curRows.push(JSON.parse(JSON.stringify(dr)));
        }
      }
      BDATA.sel[reg] = curRows;
    }
    BDATA._v22F4RegFixed = true;
  }
  return BDATA;
}
function getSponsors() {
  return store.get('sff1.sponsors', null) || JSON.parse(JSON.stringify(DEFAULT_SPONSORS));
}
function getJornal() {
  const saved = store.get('sff1.jornal', null);
  if (!saved) return JSON.parse(JSON.stringify(DEFAULT_JORNAL));
  for (const eq of saved.sillySeason || []) {
    for (const v of eq.vagas || []) {
      if (v && typeof v.p === 'string' && /fillipo\s+sampieri/i.test(v.p)) {
        v.p = v.p.replace(/fillipo/ig, 'Filippo');
      }
    }
  }
  return saved;
}

function baseCountryName(code) {
  return (H && H.PAIS && H.PAIS[code]) || BASE_PAIS[code] || code || '';
}
function baseIso(code) {
  return (H && H.ISO && H.ISO[code]) || BASE_ISO[code] || '';
}
function baseFlg(code) {
  const iso = baseIso(code);
  return iso ? `<img class="flg" src="https://flagcdn.com/w40/${esc(iso)}.png" alt="" width="20" height="14" loading="lazy" title="${esc(baseCountryName(code))}">` : '';
}
function baseNat(code) {
  if (!code) return '';
  const iso = baseIso(code);
  if (X && X.N && X.N[code]) return nat(iso, code);
  return `${baseFlg(code)}<span class="natcode" title="${esc(baseCountryName(code))}">${esc(code)}</span>`;
}

/* Formata qualquer nome da base no padrão SOBRENOME Nome (caixa alta no sobrenome) */
function formatBaseName(name) {
  if (!name) return '—';
  const s = String(name).trim().replace(/\s+/g, ' ');
  // Caso "M. Brundle" ou "A. De Chaingy" ou "J. Maria Lopez"
  const mInit = s.match(/^([A-ZÀ-ÿ]\.)\s+(.+)$/);
  if (mInit) return `${mInit[2].toUpperCase()} ${mInit[1]}`;
  // Caso "Filippo Sampieri" -> "SAMPIERI Filippo"
  const parts = s.split(' ');
  if (parts.length >= 2) {
    const first = parts[0];
    const rest = parts.slice(1).join(' ');
    return `${rest.toUpperCase()} ${first}`;
  }
  return s.toUpperCase();
}

/* Faz o cruzamento automático de pilotos da base que correram na Fórmula 1 */
function normBaseNac(code) {
  const c = String(code || '').trim().toUpperCase();
  const map = {USA:'EUA', GER:'ALE', DEU:'ALE', NLD:'HOL', NED:'HOL', JPN:'JAP', CHE:'SUI', SWE:'SUE', DNK:'DIN', DEN:'DIN', MCO:'MON', ZAF:'AFS', RSA:'AFS', CZE:'TCH', UKR:'UCR', ROU:'ROM', GBR:'GBR'};
  return map[c] || c;
}
function fuzzyKey(s) {
  return norm(s || '').replace(/[^a-z0-9]/g, '').replace(/([a-z])\1+/g, '$1');
}
function matchF1Driver(name, nac) {
  if (!H || !H.P || !name) return null;
  if (!X._basePIdx) {
    X._basePIdx = {full: new Map(), initSur: new Map(), fuzzyInitSur: new Map(), sur: new Map()};
    const addMap = (mp, k, p) => {
      if (!k) return;
      if (!mp.has(k)) mp.set(k, []);
      mp.get(k).push(p);
    };
    for (const p of H.P) {
      const fn = norm(p.n || '').replace(/\./g, '').trim();
      const sn = norm(p.s || '').replace(/\s+/g, ' ').trim();
      const full = `${fn} ${sn}`.trim();
      const rev = `${sn} ${fn}`.trim();
      const init = fn[0] || '';
      if (full) X._basePIdx.full.set(full, p);
      if (rev) X._basePIdx.full.set(rev, p);
      if (init && sn) {
        addMap(X._basePIdx.initSur, `${init}.${sn}`, p);
        addMap(X._basePIdx.fuzzyInitSur, `${init}.${fuzzyKey(sn)}`, p);
        const lastW = sn.split(' ').pop();
        if (lastW && lastW !== sn) {
          addMap(X._basePIdx.initSur, `${init}.${lastW}`, p);
          addMap(X._basePIdx.fuzzyInitSur, `${init}.${fuzzyKey(lastW)}`, p);
        }
      }
      if (sn) addMap(X._basePIdx.sur, sn, p);
    }
  }
  const n = norm(name).replace(/\s+/g, ' ').trim();
  if (!n) return null;
  if (X._basePIdx.full.has(n)) return X._basePIdx.full.get(n);

  const nacNorm = normBaseNac(nac);
  const pickCand = (cands, firstWord) => {
    if (!cands || !cands.length) return null;
    if (cands.length === 1) return cands[0];
    if (firstWord && firstWord.length > 1) {
      const byFn = cands.filter(c => {
        const cn = norm(c.n || '').replace(/\./g, '').trim();
        return cn === firstWord || (cn.length > 1 && (cn.startsWith(firstWord) || firstWord.startsWith(cn) || fuzzyKey(cn) === fuzzyKey(firstWord)));
      });
      if (byFn.length === 1) return byFn[0];
      if (byFn.length > 1 && nacNorm) {
        const byFnNac = byFn.find(c => normBaseNac(c.nac) === nacNorm);
        if (byFnNac) return byFnNac;
      }
    }
    if (nacNorm) {
      const byNac = cands.filter(c => normBaseNac(c.nac) === nacNorm);
      if (byNac.length === 1) return byNac[0];
    }
    return null;
  };

  // Suporta tanto "M. Verstappen" quanto "Max Verstappen" e nomes compostos ("J. Maria Lopez", "Ives Van Niven")
  const parts = n.split(' ').filter(Boolean);
  if (parts.length >= 2) {
    const firstWord = parts[0].replace(/\./g, '');
    const init = firstWord[0];
    const sur = parts.slice(1).join(' ');
    const lastW = parts[parts.length - 1];
    // 1. Inicial + sobrenome exato
    let hit = pickCand(X._basePIdx.initSur.get(`${init}.${sur}`), firstWord);
    if (hit) return hit;
    // 2. Inicial + sobrenome fuzzy (ignora letras dobradas / pequenas variações ortográficas)
    hit = pickCand(X._basePIdx.fuzzyInitSur.get(`${init}.${fuzzyKey(sur)}`), firstWord);
    if (hit) return hit;
    // 3. Inicial + última palavra do sobrenome
    if (lastW !== sur) {
      hit = pickCand(X._basePIdx.initSur.get(`${init}.${lastW}`), firstWord) || pickCand(X._basePIdx.fuzzyInitSur.get(`${init}.${fuzzyKey(lastW)}`), firstWord);
      if (hit) return hit;
    }
    // 4. Sobrenome exato com mesma nacionalidade (caso o primeiro nome seja distinto mas único no país)
    const surCands = X._basePIdx.sur.get(sur);
    if (surCands && nacNorm) {
      const sameNac = surCands.filter(c => normBaseNac(c.nac) === nacNorm && (!c.n || norm(c.n)[0] === init));
      if (sameNac.length === 1) return sameNac[0];
    }
  } else {
    const bySur = X._basePIdx.sur.get(n);
    if (bySur && bySur.length === 1) return bySur[0];
  }
  return null;
}

function baseDriver(name, nac) {
  if (!name) return '<span class="muted">—</span>';
  const f1 = matchF1Driver(name, nac);
  if (f1) {
    const f1First = String(f1.n || '').replace(/\./g, '').trim();
    const baseParts = String(name).trim().split(/\s+/);
    const baseFirst = (baseParts[0] || '').replace(/\./g, '').trim();
    // Mantém o nome completo da Base se a ficha da F1 tiver apenas inicial
    const disp = (f1First.length <= 1 && baseFirst.length > 1) ? esc(formatBaseName(name)) : pName(f1);
    return `${flg(f1.iso || baseIso(nac), f1.nac || nac)}<a href="#/piloto/${f1.id}" class="${champCls(f1)}" title="Ver ficha na Fórmula 1">${disp}</a> <span class="f1-tag" title="Disputou a Fórmula 1">F1</span>`;
  }
  return `${baseFlg(nac)}<span>${esc(formatBaseName(name))}</span>`;
}

function baseTabs(cur) {
  const cats = [
    ['f2', 'Fórmula 2 / GP2'],
    ['f3', 'Fórmula 3 / GP3'],
    ['f4-internacional', 'F4 Internacional'],
    ['seletivas', 'Seletivas (F4 Regionais)']
  ];
  return `<div class="contenttab base-catbar">${cats.map(([k, l]) => k === cur ? `<span class="on">${l}</span>` : `<a href="#/${k}">${l}</a>`).join('')}</div>`;
}

function baseSubTabs(basePath, items, cur) {
  return `<div class="alpha base-subtabs">${items.map(([k, l]) => `<a href="#/${basePath}${k ? '/' + k : ''}" class="${k === cur ? 'Fav' : ''}">${l}</a>`).join('')}</div>`;
}

function baseNationAgg(rows) {
  const m = new Map();
  for (const r of rows) {
    if (!r.nac || r.emAndamento) continue;
    if (!m.has(r.nac)) m.set(r.nac, {nac: r.nac, t: 0, list: []});
    const o = m.get(r.nac);
    o.t++;
    o.list.push(`${r.ano} ${formatBaseName(r.p)}`);
  }
  return [...m.values()].sort((a, b) => b.t - a.t || baseCountryName(a.nac).localeCompare(baseCountryName(b.nac), 'pt'));
}

function renderBaseLineages(slots, label) {
  const names = new Set(slots.flat().map(e => norm(e.n))).size;
  const card = (L, k) => `<div class="lincard"><h5>Vaga <b>${k + 1}</b> <span class="muted">· ${L.length} nome(s)</span></h5><ol class="linlist">${L.map(e => `<li>${baseFlg(e.nac)}<span><b>${esc(String(e.n || '').toUpperCase())}</b></span><span class="mono small muted">${span(e.a1, e.a2)}</span></li>`).join('')}</ol></div>`;
  return `<p class="subtitle">Sucessão das ${slots.length} vagas do grid da ${esc(label)} (${names} identidades registradas nos documentos).</p><div class="lingrid">${slots.map(card).join('')}</div>`;
}

/* ==================== PÁGINA FÓRMULA 2 / GP2 ==================== */
function pageF2(sub = '') {
  const B = getBaseData().f2;
  const subs = [
    ['', 'Campeões (1983–2025)'],
    ['construtores', 'Construtores'],
    ['pilotos', 'Pilotos (Vitórias & Poles)'],
    ['linhagens', 'Linhagens (10 vagas)'],
    ['nacoes', 'Nações'],
    ['regulamentos', 'Regulamentos & Chassis']
  ];
  const cur = subs.some(s => s[0] === sub) ? sub : '';
  setChrome('Fórmula 2 / GP2', {href:'#/seletivas', text:'Seletivas'}, {href:'#/f3', text:'Fórmula 3 / GP3'}, 'base');

  let body = '';
  if (cur === '') {
    const camps = B.campeoes.slice().sort((a, b) => b.ano - a.ano);
    const done = camps.filter(c => !c.emAndamento && c.p);
    const nNacs = new Set(done.map(c => c.nac)).size;
    const f1Grads = done.filter(c => matchF1Driver(c.p, c.nac)).length;
    body = `
    <div class="base-kpis">
      <div class="bkpi"><b>${done.length}</b><span>Temporadas concluídas (1983–2024)</span></div>
      <div class="bkpi"><b>${B.construtoresTitulos.length}</b><span>Construtores campeões</span></div>
      <div class="bkpi"><b>${nNacs}</b><span>Nações campeãs</span></div>
      <div class="bkpi"><b>${f1Grads}</b><span>Campeões que chegaram à F1</span></div>
    </div>
    <p class="subtitle">Cronologia completa da Fórmula 2 / GP2 (1983–2025) com pontos de campeões, vice-campeões e construtores (extraídos de <i>História F2/GP2</i> e Classificação Final 2024). ${champLegend()}</p>
    ${tblw('<th>Ano</th><th>Era</th><th>Campeão (Equipe · Pts)</th><th>Vice-Campeão (Equipe · Pts)</th><th>Construtor Campeão</th>', camps.map(r => {
      if (r.emAndamento) {
        return `<tr class="season-live"><td class="mono"><b>${r.ano}</b></td><td><span class="era-tag">${esc(r.era || 'FIA F2')}</span></td><td colspan="3"><span class="era-tag">Em andamento</span> <span class="muted small">Temporada 2025 em disputa · <a href="#/editor/base">Atualizar no Editor »</a></span></td></tr>`;
      }
      return `<tr>
        <td class="mono"><b>${r.ano}</b></td>
        <td><span class="era-tag ${r.era==='GP2 Series'?'gp3':''}">${esc(r.era || 'Fórmula 2')}</span></td>
        <td>${baseDriver(r.p, r.nac)}<div class="small muted">${r.eq ? `<b>${esc(r.eq.toUpperCase())}</b> · ` : ''}${r.pts ? `<b>${esc(r.pts)} pts</b>` : ''}${r.nota ? ` · ${esc(r.nota)}` : ''}</div></td>
        <td>${r.v ? `${baseDriver(r.v, r.vNac)}<div class="small muted">${r.vEq ? `${esc(r.vEq.toUpperCase())} · ` : ''}${r.vPts ? `${esc(r.vPts)} pts` : ''}</div>` : '<span class="muted">—</span>'}</td>
        <td>${r.cc ? `${baseFlg(r.ccNac)}<b>${esc(r.cc.toUpperCase())}</b>${r.ccPts ? ` <span class="small muted">(${esc(r.ccPts)} pts)</span>` : ''}${r.vcc ? `<div class="small muted">Vice: ${esc(r.vcc.toUpperCase())}${r.vccPts ? ` (${r.vccPts})` : ''}</div>` : ''}` : '<span class="muted">—</span>'}</td>
      </tr>`;
    }).join(''))}`;
  } else if (cur === 'construtores') {
    body = `
    <div class="two-col">
      <div>
        <h4>Títulos de <b>Construtores</b> (1983–2023)</h4>
        ${tblw('<th>Pos</th><th>Construtor</th><th class="num">Títulos</th><th>Temporadas</th>', B.construtoresTitulos.map((c, i) => `<tr>
          <td class="pos ${i===0?'p1':i===1?'p2':i===2?'p3':''}">${i + 1}º</td>
          <td>${baseFlg(c.nac)}<b>${esc(c.nome.toUpperCase())}</b></td>
          <td class="num"><b>${c.t}</b></td>
          <td class="small muted">${c.anos.join(', ')}</td>
        </tr>`).join(''))}
      </div>
      <div>
        <h4>Vitórias e Poles — <b>Todos os Construtores</b> (${B.construtoresStats.length})</h4>
        ${tblw('<th>#</th><th>Construtor</th><th class="num">Tít</th><th class="num">Vit</th><th class="num">Poles</th>', B.construtoresStats.map((c, i) => `<tr>
          <td class="pos">${i + 1}</td>
          <td>${baseFlg(c.nac)}<b>${esc(c.nome.toUpperCase())}</b></td>
          <td class="num">${c.t || '<span class="muted">—</span>'}</td>
          <td class="num"><b>${c.v}</b></td>
          <td class="num">${c.p}</td>
        </tr>`).join(''))}
      </div>
    </div>`;
  } else if (cur === 'pilotos') {
    body = `
    <p class="subtitle">Maiores vencedores (4+ vitórias) e recordistas de pole positions (5+ poles) na história da Fórmula 2 / GP2 (documentos até 2023).</p>
    <div class="two-col">
      <div>
        <h4>Mais <b>Vitórias</b></h4>
        ${tblw('<th>Pos</th><th>Piloto</th><th>País</th><th class="num">Vitórias</th>', B.pilotosVitorias.map((r, i) => `<tr>
          <td class="pos ${i===0?'p1':i===1?'p2':i===2?'p3':''}">${i + 1}º</td>
          <td>${baseDriver(r.p, r.nac)}</td>
          <td>${baseNat(r.nac)}</td>
          <td class="num"><b>${r.n}</b></td>
        </tr>`).join(''))}
      </div>
      <div>
        <h4>Mais <b>Pole Positions</b></h4>
        ${tblw('<th>Pos</th><th>Piloto</th><th>País</th><th class="num">Poles</th>', B.pilotosPoles.map((r, i) => `<tr>
          <td class="pos ${i===0?'p1':i===1?'p2':i===2?'p3':''}">${i + 1}º</td>
          <td>${baseDriver(r.p, r.nac)}</td>
          <td>${baseNat(r.nac)}</td>
          <td class="num"><b>${r.n}</b></td>
        </tr>`).join(''))}
      </div>
    </div>`;
  } else if (cur === 'linhagens') {
    body = renderBaseLineages(B.linhagens, 'Fórmula 2 / GP2 (desde 1983)');
  } else if (cur === 'nacoes') {
    const agg = baseNationAgg(B.campeoes);
    body = `<p class="subtitle">Títulos de pilotos da Fórmula 2 / GP2 agrupados por nacionalidade (${agg.length} países, 1983–2024).</p>
    ${tblw('<th>Pos</th><th>Nação</th><th class="num">Títulos</th><th>Campeões</th>', agg.map((n, i) => `<tr>
      <td class="pos ${i===0?'p1':i===1?'p2':i===2?'p3':''}">${i + 1}º</td>
      <td>${baseFlg(n.nac)}<b>${esc(baseCountryName(n.nac))}</b> <span class="muted small">(${esc(n.nac)})</span></td>
      <td class="num"><b>${n.t}</b></td>
      <td class="small">${esc(n.list.join(' · '))}</td>
    </tr>`).join(''))}`;
  } else if (cur === 'regulamentos') {
    body = `<p class="subtitle">Evolução técnica de chassis, motores e regulamentos da Fórmula 2 / GP2 desde 1984.</p>
    <div class="lingrid">${B.regulamentos.map(r => `<div class="lincard base-reg-card">
      <h5><span class="era-tag">${esc(r.era)}</span> <b>${esc(r.chassi)}</b></h5>
      <p class="small"><b>Motor:</b> ${esc(r.motor)}</p>
      <p class="small muted" style="margin-top:4px">${esc(r.desc)}</p>
    </div>`).join('')}</div>`;
  }

  return baseTabs('f2') + baseSubTabs('f2', subs, cur) + body;
}

/* ==================== PÁGINA FÓRMULA 3 / GP3 ==================== */
function pageF3(sub = '') {
  const B = getBaseData().f3;
  const subs = [
    ['', 'Temporadas (1984–2025)'],
    ['construtores', 'Construtores (2017–2025)'],
    ['linhagens', 'Linhagens (10 vagas)'],
    ['nacoes', 'Nações']
  ];
  const cur = subs.some(s => s[0] === sub) ? sub : '';
  setChrome('Fórmula 3 / GP3 Series', {href:'#/f2', text:'Fórmula 2 / GP2'}, {href:'#/f4-internacional', text:'F4 Internacional'}, 'base');

  let body = '';
  if (cur === '') {
    const temps = B.temporadas.slice().sort((a, b) => b.ano - a.ano);
    const closed = B.temporadas.filter(t => !t.emAndamento && t.p);
    const nNacs = new Set(closed.map(t => t.nac).filter(Boolean)).size;
    const f1Grads = closed.filter(t => matchF1Driver(t.p, t.nac)).length;
    body = `
    <div class="base-kpis">
      <div class="bkpi"><b>${closed.length}</b><span>Temporadas concluídas (1984–2024)</span></div>
      <div class="bkpi"><b>3 eras</b><span>F3 (84–16) · GP3 (17–21) · F3 (22–)</span></div>
      <div class="bkpi"><b>${nNacs}</b><span>Nações campeãs</span></div>
      <div class="bkpi"><b>${f1Grads}</b><span>Campeões na F1</span></div>
    </div>
    <p class="subtitle">Histórico completo temporada a temporada da Fórmula 3 (1984–2016, 2022–2025) e GP3 Series (2017–2021). O campeonato de construtores passou a ser disputado em 2017.</p>
    ${tblw('<th>Ano</th><th>Era</th><th>Campeão (Equipe · Pts)</th><th>Vice-Campeão (Equipe · Pts)</th><th>Construtor Campeão</th>', temps.map(r => `<tr>
      <td class="mono"><b>${r.ano}</b></td>
      <td><span class="era-tag ${r.era==='GP3 Series'?'gp3':''}">${esc(r.era || 'Fórmula 3')}</span></td>
      <td>${r.emAndamento && !r.p ? '<span class="muted"><i>Em andamento</i></span>' : `${baseDriver(r.p, r.nac)}<div class="small muted">${r.eq ? `<b>${esc(String(r.eq).toUpperCase())}</b>` : ''}${r.eq && r.pts != null && r.pts !== '' ? ' · ' : ''}${r.pts != null && r.pts !== '' ? `<b>${esc(r.pts)} pts</b>` : ''}${r.nota ? ` (${esc(r.nota)})` : ''}</div>`}</td>
      <td>${r.v ? `${baseDriver(r.v, r.vNac)}<div class="small muted">${r.vEq ? `<b>${esc(String(r.vEq).toUpperCase())}</b>` : ''}${r.vEq && r.vPts != null && r.vPts !== '' ? ' · ' : ''}${r.vPts != null && r.vPts !== '' ? `${esc(r.vPts)} pts` : ''}</div>` : '<span class="muted">—</span>'}</td>
      <td>${r.cc ? `${baseFlg(r.ccNac)}<b>${esc(String(r.cc).toUpperCase())}</b>${r.ccPts != null && r.ccPts !== '' ? ` <span class="muted small">(${esc(r.ccPts)} pts)</span>` : ''}${r.vcc ? `<div class="small muted">Vice: ${baseFlg(r.vccNac)}${esc(String(r.vcc).toUpperCase())}${r.vccPts != null && r.vccPts !== '' ? ` (${esc(r.vccPts)})` : ''}</div>` : ''}` : (r.ano >= 2017 ? '<span class="muted small"><i>Em andamento</i></span>' : '<span class="muted small">Não disputado</span>')}</td>
    </tr>`).join(''))}`;
  } else if (cur === 'construtores') {
    const ccSeasons = (B.temporadas || []).filter(t => t.cc).sort((a, b) => b.ano - a.ano);
    body = `
    <div class="two-col">
      <div>
        <h4>Títulos de <b>Construtores</b> (desde 2017)</h4>
        ${tblw('<th>Pos</th><th>Construtor</th><th class="num">Títulos</th><th>Temporadas</th>', (B.construtoresTitulos || []).map((c, i) => `<tr>
          <td class="pos ${i===0?'p1':i===1?'p2':i===2?'p3':''}">${i + 1}º</td>
          <td>${baseFlg(c.nac)}<b>${esc(String(c.nome || '').toUpperCase())}</b></td>
          <td class="num"><b>${c.t}</b></td>
          <td class="small muted">${(c.anos || []).join(', ')}</td>
        </tr>`).join(''))}
      </div>
      <div>
        <h4>Disputa de <b>Construtores por Ano</b></h4>
        ${tblw('<th>Ano</th><th>Campeão</th><th class="num">Pts</th><th>Vice-Campeão</th><th class="num">Pts</th>', ccSeasons.map(r => `<tr>
          <td class="mono"><b>${r.ano}</b></td>
          <td>${baseFlg(r.ccNac)}<b>${esc(String(r.cc || '').toUpperCase())}</b></td>
          <td class="num"><b>${esc(r.ccPts ?? '—')}</b></td>
          <td>${r.vcc ? `${baseFlg(r.vccNac)}<b>${esc(String(r.vcc).toUpperCase())}</b>` : '<span class="muted">—</span>'}</td>
          <td class="num">${esc(r.vccPts ?? '—')}</td>
        </tr>`).join(''))}
      </div>
    </div>`;
  } else if (cur === 'linhagens') {
    body = renderBaseLineages(B.linhagens, 'Fórmula 3 / GP3 Series (desde 2017)');
  } else if (cur === 'nacoes') {
    const agg = baseNationAgg(B.temporadas);
    body = `<p class="subtitle">Títulos de pilotos da Fórmula 3 / GP3 por nacionalidade (${agg.length} países, 1984–2024).</p>
    ${tblw('<th>Pos</th><th>Nação</th><th class="num">Títulos</th><th>Campeões</th>', agg.map((n, i) => `<tr>
      <td class="pos ${i===0?'p1':i===1?'p2':i===2?'p3':''}">${i + 1}º</td>
      <td>${baseFlg(n.nac)}<b>${esc(baseCountryName(n.nac))}</b> <span class="muted small">(${esc(n.nac)})</span></td>
      <td class="num"><b>${n.t}</b></td>
      <td class="small">${esc(n.list.join(' · '))}</td>
    </tr>`).join(''))}`;
  }

  return baseTabs('f3') + baseSubTabs('f3', subs, cur) + body;
}

/* ==================== PÁGINA FÓRMULA 4 INTERNACIONAL ==================== */
function pageF4Int(sub = '') {
  const B = getBaseData().f4i;
  const subs = [
    ['', 'Temporadas (2005–2023)'],
    ['linhagens', 'Linhagens (7 vagas)'],
    ['nacoes', 'Nações']
  ];
  const cur = subs.some(s => s[0] === sub) ? sub : '';
  setChrome('Fórmula 4 Internacional', {href:'#/f3', text:'Fórmula 3 / GP3'}, {href:'#/seletivas', text:'Seletivas'}, 'base');

  let body = '';
  if (cur === '') {
    const temps = B.temporadas.slice().sort((a, b) => b.ano - a.ano);
    const nNacs = new Set(B.temporadas.map(t => t.nac)).size;
    body = `
    <div class="base-kpis">
      <div class="bkpi"><b>${B.temporadas.length}</b><span>Temporadas (2005–2023)</span></div>
      <div class="bkpi"><b>${nNacs}</b><span>Nações campeãs</span></div>
      <div class="bkpi"><b>${B.linhagens.length}</b><span>Vagas oficiais (desde 2017)</span></div>
      <div class="bkpi"><b>2</b><span>Decisões no desempate (2010, 2016)</span></div>
    </div>
    <p class="subtitle">Campeões e vice-campeões da Fórmula 4 Internacional desde a criação da categoria em 2005. Asterisco (*) indica título decidido nos critérios de desempate.</p>
    ${tblw('<th>Ano</th><th>Campeão</th><th>Equipe</th><th class="num">Pts</th><th>Vice-Campeão</th><th>Equipe</th><th class="num">Pts</th>', temps.map(r => `<tr>
      <td class="mono"><b>${r.ano}</b></td>
      <td>${baseDriver(r.p, r.nac)}</td>
      <td class="small"><b>${esc(String(r.eq || '').toUpperCase())}</b></td>
      <td class="num"><b>${esc(r.pts)}</b></td>
      <td>${baseDriver(r.v, r.vNac)}</td>
      <td class="small">${esc(String(r.vEq || '').toUpperCase())}</td>
      <td class="num">${esc(r.vPts)}</td>
    </tr>`).join(''))}`;
  } else if (cur === 'linhagens') {
    body = renderBaseLineages(B.linhagens, 'Fórmula 4 Internacional (desde 2017)');
  } else if (cur === 'nacoes') {
    const agg = baseNationAgg(B.temporadas);
    body = `<p class="subtitle">Títulos da Fórmula 4 Internacional por nacionalidade (${agg.length} países, 2005–2025).</p>
    ${tblw('<th>Pos</th><th>Nação</th><th class="num">Títulos</th><th>Campeões</th>', agg.map((n, i) => `<tr>
      <td class="pos ${i===0?'p1':i===1?'p2':i===2?'p3':''}">${i + 1}º</td>
      <td>${baseFlg(n.nac)}<b>${esc(baseCountryName(n.nac))}</b> <span class="muted small">(${esc(n.nac)})</span></td>
      <td class="num"><b>${n.t}</b></td>
      <td class="small">${esc(n.list.join(' · '))}</td>
    </tr>`).join(''))}`;
  }

  return baseTabs('f4-internacional') + baseSubTabs('f4-internacional', subs, cur) + body;
}

/* ==================== PÁGINA SELETIVAS (F4 REGIONAIS) ==================== */
function pageSeletivas(sub = '') {
  const S = getBaseData().sel;
  const subs = [
    ['', 'Visão Geral (3 Regionais)'],
    ['americas', 'Regional Américas'],
    ['europa', 'Regional Europa'],
    ['af-as-oc', 'Ásia-África-Oceania'],
    ['nacoes', 'Nações (Consolidado)']
  ];
  const cur = subs.some(s => s[0] === sub) ? sub : '';
  setChrome('Seletivas — F4 Regionais', {href:'#/f4-internacional', text:'F4 Internacional'}, {href:'#/f2', text:'Fórmula 2 / GP2'}, 'base');

  const renderRegion = (rows, title, note = '') => {
    const sorted = rows.slice().sort((a, b) => b.ano - a.ano);
    const agg = baseNationAgg(rows);
    return `
    <p class="subtitle">${esc(title)} (${rows.length} temporadas).${note ? ' ' + esc(note) : ''}</p>
    <div class="two-col">
      <div>
        <h4>Campeões e <b>Vice-Campeões</b></h4>
        ${tblw('<th>Ano</th><th>Campeão</th><th class="num">Pts</th><th>Vice-Campeão</th><th class="num">Pts</th>', sorted.map(r => `<tr>
          <td class="mono"><b>${r.ano}</b></td>
          <td>${baseDriver(r.p, r.nac)}</td>
          <td class="num"><b>${r.pts !== '' && r.pts != null ? esc(r.pts) : '<span class="muted">—</span>'}</b></td>
          <td>${baseDriver(r.v, r.vNac)}</td>
          <td class="num">${r.vPts !== '' && r.vPts != null ? esc(r.vPts) : '<span class="muted">—</span>'}</td>
        </tr>`).join(''))}
      </div>
      <div>
        <h4>Títulos por <b>Nação</b></h4>
        ${tblw('<th>Pos</th><th>Nação</th><th class="num">Tít</th><th>Anos</th>', agg.map((n, i) => `<tr>
          <td class="pos ${i===0?'p1':i===1?'p2':i===2?'p3':''}">${i + 1}º</td>
          <td>${baseFlg(n.nac)}<b>${esc(baseCountryName(n.nac))}</b></td>
          <td class="num"><b>${n.t}</b></td>
          <td class="small muted">${n.list.map(s => s.slice(0, 4)).join(', ')}</td>
        </tr>`).join(''))}
      </div>
    </div>`;
  };

  let body = '';
  if (cur === '') {
    const years = [...new Set([...S.americas, ...S.europa, ...S.afasoc].map(r => r.ano))].sort((a, b) => b - a);
    const byY = (arr, y) => arr.find(r => r.ano === y);
    const cell = r => r ? `${baseDriver(r.p, r.nac)}${r.pts !== '' && r.pts != null ? ` <span class="small muted">(${esc(r.pts)} pts)</span>` : ''}` : '<span class="muted">Não disputada</span>';
    body = `
    <div class="base-kpis">
      <div class="bkpi"><b>${S.americas.length}</b><span>Regional Américas (2005–2025)</span></div>
      <div class="bkpi"><b>${S.europa.length}</b><span>Regional Europa (2005–2025*)</span></div>
      <div class="bkpi"><b>${S.afasoc.length}</b><span>Ásia-África-Oceania (2005–2025)</span></div>
      <div class="bkpi"><b>${S.americas.length + S.europa.length + S.afasoc.length}</b><span>Títulos regionais no total</span></div>
    </div>
    <p class="subtitle">Quadro comparativo anual das três seletivas regionais da Fórmula 4. (*Regional Europa não teve edição em 2019.)</p>
    ${tblw('<th>Ano</th><th>Regional Américas</th><th>Regional Europa</th><th>Ásia-África-Oceania</th>', years.map(y => `<tr>
      <td class="mono"><b>${y}</b></td>
      <td>${cell(byY(S.americas, y))}</td>
      <td>${cell(byY(S.europa, y))}</td>
      <td>${cell(byY(S.afasoc, y))}</td>
    </tr>`).join(''))}`;
  } else if (cur === 'americas') {
    body = renderRegion(S.americas, 'FIA F4 Regional Américas — 2005 a 2025');
  } else if (cur === 'europa') {
    body = renderRegion(S.europa, 'FIA F4 Regional Europa — 2005 a 2025', 'A edição de 2019 não consta nos registros.');
  } else if (cur === 'af-as-oc') {
    body = renderRegion(S.afasoc, 'FIA F4 Regional Ásia-África-Oceania — 2005 a 2025');
  } else if (cur === 'nacoes') {
    const map = new Map();
    const add = (arr, key) => {
      for (const r of arr) {
        if (!r.nac) continue;
        if (!map.has(r.nac)) map.set(r.nac, {nac: r.nac, am: 0, eu: 0, af: 0, tot: 0});
        const o = map.get(r.nac); o[key]++; o.tot++;
      }
    };
    add(S.americas, 'am'); add(S.europa, 'eu'); add(S.afasoc, 'af');
    const rows = [...map.values()].sort((a, b) => b.tot - a.tot || baseCountryName(a.nac).localeCompare(baseCountryName(b.nac), 'pt'));
    body = `<p class="subtitle">Ranking consolidado de títulos nas três Seletivas Regionais F4 (${rows.length} nações, 2005–2025).</p>
    ${tblw('<th>Pos</th><th>Nação</th><th class="num">Total</th><th class="num">Américas</th><th class="num">Europa</th><th class="num">AF-AS-OC</th>', rows.map((r, i) => `<tr>
      <td class="pos ${i===0?'p1':i===1?'p2':i===2?'p3':''}">${i + 1}º</td>
      <td>${baseFlg(r.nac)}<b>${esc(baseCountryName(r.nac))}</b> <span class="muted small">(${esc(r.nac)})</span></td>
      <td class="num"><b>${r.tot}</b></td>
      <td class="num">${r.am || '<span class="muted">—</span>'}</td>
      <td class="num">${r.eu || '<span class="muted">—</span>'}</td>
      <td class="num">${r.af || '<span class="muted">—</span>'}</td>
    </tr>`).join(''))}`;
  }

  return baseTabs('seletivas') + baseSubTabs('seletivas', subs, cur) + body;
}

/* ==================== PÁGINA PATROCINADORES + UPLOADER DE IMAGENS ==================== */
function pagePatrocinadores() {
  setChrome('Patrocinadores da Fórmula 1', {href:'#/arquivo', text:'Arquivo'}, {href:'#/jornal', text:'Jornal'}, 'arquivo');
  const list = getSponsors();
  return arqTabs('patrocinadores') + `
  <p class="subtitle">Patrocinadores oficiais e parceiros de circuitos da Fórmula 1 Fantasy. Envie logos em PNG/JPG/WebP diretamente pelo uploader abaixo (salvos no navegador e exportáveis em JSON).</p>
  <div class="ed-card sp-uploader">
    <h4>Adicionar patrocinador ou enviar imagem</h4>
    <form id="spForm" class="ed-grid">
      <label>Nome do patrocinador<input name="nome" type="text" placeholder="Ex: ROLEX" required></label>
      <label>Categoria<select name="cat"><option>Patrocinador Global</option><option>Parceiro Tecnológico</option><option>Fornecedora Oficial</option><option>Patrocinador de Equipe</option><option>Circuito / GP</option></select></label>
      <label>Período<input name="anos" type="text" placeholder="Ex: 2023–2025"></label>
      <label>Logo / Imagem (PNG, JPG, WebP)<input id="spFile" type="file" accept="image/*"></label>
      <label style="grid-column:1/-1">Descrição<input name="desc" type="text" placeholder="Breve nota sobre a parceria..."></label>
      <div style="grid-column:1/-1;display:flex;gap:8px;flex-wrap:wrap;align-items:center">
        <button type="submit" class="btn-small ed-btn-save">+ Salvar patrocinador</button>
        <button type="button" id="spExport" class="btn-small">⬇ Exportar patrocinadores.json</button>
        <label class="btn-small ghost ed-import-lbl">⬆ Importar JSON<input id="spImport" type="file" accept=".json,application/json" hidden></label>
        <button type="button" id="spReset" class="btn-small ghost">↺ Restaurar padrão</button>
      </div>
    </form>
  </div>
  <div class="sp-grid">${list.map((s, idx) => `<div class="sp-card">
    <div class="sp-logo-box">
      ${s.img ? `<img src="${s.img}" alt="${esc(s.nome)}">` : `<span class="sp-placeholder">${esc(s.nome)}</span>`}
    </div>
    <div class="sp-body">
      <div class="sp-top"><b>${esc(s.nome.toUpperCase())}</b><span class="era-tag">${esc(s.cat)}</span></div>
      <div class="small muted">${esc(s.anos || '')}</div>
      <p class="small" style="margin-top:4px">${esc(s.desc || '')}</p>
      <div class="sp-actions">
        <label class="btn-small ghost sp-up-lbl">📷 Enviar logo<input type="file" class="sp-card-file" data-idx="${idx}" accept="image/*" hidden></label>
        <button type="button" class="btn-small ghost sp-del" data-idx="${idx}">Remover</button>
      </div>
    </div>
  </div>`).join('')}</div>`;
}

/* ==================== PÁGINA JORNAL & SILLY SEASON INTERATIVO ==================== */
function pageJornal(teamId = '') {
  const J = getJornal();
  setChrome('Fantasy F1 News · Silly Season', null, {href:'#/temporadas', text:'Temporadas'}, 'jornal');
  const selTeam = J.sillySeason.find(t => t.id === teamId) || J.sillySeason[0];
  const stMeta = {
    confirmado: {lbl:'Confirmado', cls:'st-ok'},
    provavel: {lbl:'Indefinido ou provável', cls:'st-mid'},
    pouco: {lbl:'Pouco provável', cls:'st-low'},
    improvavel: {lbl:'Improvável', cls:'st-no'}
  };
  const dot = st => `<span class="ss-dot ${(stMeta[st] || stMeta.provavel).cls}" title="${(stMeta[st] || stMeta.provavel).lbl}"></span>`;

  return `
  <div class="jn-masthead">
    <div>
      <div class="jn-kicker">FANTASY F1 <b>NEWS</b></div>
      <div class="small muted">${esc(J.edicao)}</div>
    </div>
    <div class="ss-legend">
      <span><i class="ss-dot st-ok"></i> Confirmado</span>
      <span><i class="ss-dot st-mid"></i> Indefinido / provável</span>
      <span><i class="ss-dot st-low"></i> Pouco provável</span>
      <span><i class="ss-dot st-no"></i> Improvável</span>
    </div>
  </div>

  <h4 style="margin-bottom:8px">Silly Season — <b>Menu Interativo de Equipes</b></h4>
  <div class="ss-menu">${J.sillySeason.map(t => `
    <a href="#/jornal/${esc(t.id)}" class="ss-team-btn ${t.id === selTeam.id ? 'on' : ''}" style="--tc:${esc(t.cor)}">
      <div class="ss-tb-hd">${baseFlg(t.nac)}<b>${esc(t.nome.toUpperCase())}</b></div>
      <div class="ss-tb-drivers">${t.vagas.map(v => `<span>${dot(v.status)} ${esc(formatBaseName(v.p))}</span>`).join('')}</div>
    </a>`).join('')}
  </div>

  <div class="ed-card ss-detail" style="border-top:4px solid ${esc(selTeam.cor)}">
    <div class="ss-det-hd">
      <h4>${baseFlg(selTeam.nac)} <b>${esc(selTeam.nome.toUpperCase())}</b> — Situação das vagas</h4>
      <span class="small muted">${esc(selTeam.notas || '')}</span>
    </div>
    <div class="two-col" style="margin-top:8px">
      ${selTeam.vagas.map((v, vi) => {
        const sm = stMeta[v.status] || stMeta.provavel;
        return `<div class="ss-seat">
          <div class="ss-seat-top"><span class="ss-pill ${sm.cls}">${sm.lbl}</span><span class="muted small">Assento ${vi + 1}</span></div>
          <div class="ss-seat-drv">${baseDriver(v.p, '')}</div>
          <p class="small muted" style="margin:4px 0 8px">${esc(v.nota || '')}</p>
          <form class="ss-edit-form" data-tid="${esc(selTeam.id)}" data-vi="${vi}">
            <input name="p" type="text" value="${esc(v.p)}" placeholder="Piloto">
            <select name="status">
              <option value="confirmado" ${v.status==='confirmado'?'selected':''}>Confirmado</option>
              <option value="provavel" ${v.status==='provavel'?'selected':''}>Indefinido / provável</option>
              <option value="pouco" ${v.status==='pouco'?'selected':''}>Pouco provável</option>
              <option value="improvavel" ${v.status==='improvavel'?'selected':''}>Improvável</option>
            </select>
            <input name="nota" type="text" value="${esc(v.nota || '')}" placeholder="Nota / rumor">
            <button type="submit" class="btn-small ed-btn-save">Salvar</button>
          </form>
        </div>`;
      }).join('')}
    </div>
  </div>

  <div class="separator"></div>
  <div class="two-col">
    <div>
      <h4>Últimas <b>Manchetes</b></h4>
      <div class="jn-news">${J.noticias.map((n, idx) => `<article class="jn-article">
        <div class="jn-art-meta"><span class="era-tag">${esc(n.tag || 'NEWS')}</span> <span class="small muted">${esc(n.data || '')}</span></div>
        <h5>${esc(n.titulo)}</h5>
        <p class="small">${esc(n.texto)}</p>
        <button type="button" class="btn-small ghost jn-del-news" data-idx="${idx}" style="margin-top:6px">Remover</button>
      </article>`).join('')}</div>
    </div>
    <div>
      <h4>Publicar <b>Breaking News / Rumor</b></h4>
      <form id="jnNewsForm" class="ed-card ed-grid">
        <label>Tag<input name="tag" type="text" value="BREAKING NEWS" required></label>
        <label>Data / Temporada<input name="data" type="text" value="2025"></label>
        <label style="grid-column:1/-1">Manchete<input name="titulo" type="text" placeholder="Ex: RUMOR — PILOTO negocia com EQUIPE" required></label>
        <label style="grid-column:1/-1">Texto<textarea name="texto" rows="3" placeholder="Detalhes da notícia ou rumor do paddock..." required></textarea></label>
        <div style="grid-column:1/-1;display:flex;gap:8px">
          <button type="submit" class="btn-small ed-btn-save">Publicar no Jornal</button>
          <button type="button" id="jnReset" class="btn-small ghost">↺ Restaurar Silly Season 2025</button>
        </div>
      </form>
    </div>
  </div>`;
}

/* ==================== EDITOR: ABA BASE (F2/F3/F4/SELETIVAS) ==================== */
function edBaseHTML(editYear = null) {
  const B = getBaseData();
  const cat = ED.baseCat || 'f2';
  const cats = [
    ['f2', 'F2 / GP2'],
    ['f3', 'F3 / GP3'],
    ['f4i', 'F4 Internacional'],
    ['sel_am', 'Seletiva Américas'],
    ['sel_eu', 'Seletiva Europa'],
    ['sel_af', 'Seletiva AF-AS-OC']
  ];
  const getArr = c => c === 'f2' ? B.f2.campeoes : c === 'f3' ? B.f3.temporadas : c === 'f4i' ? B.f4i.temporadas : c === 'sel_am' ? B.sel.americas : c === 'sel_eu' ? B.sel.europa : B.sel.afasoc;
  const arr = getArr(cat).slice().sort((a, b) => b.ano - a.ano);
  const yrNum = editYear ? Number(editYear) : null;
  const cur = yrNum ? arr.find(r => r.ano === yrNum) : null;
  const catLbl = cats.find(x => x[0] === cat)?.[1] || cat;
  const isF2F3 = cat === 'f2' || cat === 'f3';

  return `
  <div class="alpha" style="margin-bottom:10px">${cats.map(([k, l]) => `<a href="#/editor/base/${k}" class="${k === cat ? 'Fav' : ''}">${l}</a>`).join('')}</div>
  <div class="ed-card">
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:8px">
      <h4 style="margin:0">${cur ? `Editando temporada <b>${cur.ano}</b> — ${esc(catLbl)}` : `Adicionar nova temporada em <b>${esc(catLbl)}</b>`}</h4>
      ${cur ? `<a href="#/editor/base/${esc(cat)}" class="btn-small ghost">+ Limpar / Nova temporada</a>` : `<span class="small muted">Clique em qualquer ano na tabela abaixo para editar os dados existentes</span>`}
    </div>
    <form id="edBaseForm" class="ed-grid" data-cat="${esc(cat)}" data-orig-ano="${cur ? cur.ano : ''}">
      <label>Ano<input name="ano" type="number" value="${cur ? cur.ano : 2025}" required></label>
      <label>Campeão<input name="p" type="text" value="${esc(cur?.p || '')}" placeholder="Ex: F. Sampieri"></label>
      <label>País Campeão<input name="nac" type="text" value="${esc(cur?.nac || '')}" placeholder="Ex: BRA" maxlength="4"></label>
      <label>Equipe Campeão<input name="eq" type="text" value="${esc(cur?.eq || '')}" placeholder="Ex: PREMA"></label>
      <label>Pontos Campeão<input name="pts" type="text" value="${esc(cur?.pts ?? '')}" placeholder="Ex: 185"></label>
      <label>Vice-Campeão<input name="v" type="text" value="${esc(cur?.v || '')}" placeholder="Opcional"></label>
      <label>País Vice<input name="vNac" type="text" value="${esc(cur?.vNac || '')}" placeholder="Ex: ITA" maxlength="4"></label>
      <label>Equipe Vice<input name="vEq" type="text" value="${esc(cur?.vEq || '')}" placeholder="Opcional"></label>
      <label>Pontos Vice<input name="vPts" type="text" value="${esc(cur?.vPts ?? '')}" placeholder="Opcional"></label>
      ${isF2F3 ? `
      <label>Construtor Campeão<input name="cc" type="text" value="${esc(cur?.cc || '')}" placeholder="Ex: DAMS"></label>
      <label>País Construtor<input name="ccNac" type="text" value="${esc(cur?.ccNac || '')}" placeholder="Ex: FRA" maxlength="4"></label>
      <label>Pontos Construtor<input name="ccPts" type="text" value="${esc(cur?.ccPts ?? '')}" placeholder="Ex: 320"></label>
      <label>Vice Construtor<input name="vcc" type="text" value="${esc(cur?.vcc || '')}" placeholder="Opcional"></label>
      <label>Pontos Vice Constr.<input name="vccPts" type="text" value="${esc(cur?.vccPts ?? '')}" placeholder="Opcional"></label>
      ` : ''}
      <label>Nota / Observação<input name="nota" type="text" value="${esc(cur?.nota || '')}" placeholder="Ex: Desempate / Rookie"></label>
      <label style="flex-direction:row;align-items:center;gap:6px;padding-top:16px"><input name="emAndamento" type="checkbox" ${cur?.emAndamento ? 'checked' : ''} style="width:auto"> Temporada em andamento</label>
      <div style="grid-column:1/-1;display:flex;gap:8px;margin-top:4px;flex-wrap:wrap">
        <button type="submit" class="btn-small ed-btn-save">${cur ? `💾 Atualizar ${cur.ano}` : '+ Adicionar temporada'}</button>
        <button type="button" id="edBaseReset" class="btn-small ghost">↺ Restaurar dados originais da Base</button>
      </div>
    </form>
  </div>
  <p class="subtitle" style="margin-top:12px">Clique no <b>ano</b> ou em <b>✎ Editar</b> para carregar os dados da temporada no formulário acima.</p>
  <div class="table-wrap"><table class="datatable">
    <thead><tr><th>Ano</th><th>Campeão</th><th>País</th><th>Equipe / Construtor</th><th class="num">Pts</th><th>Vice</th><th>Ações</th></tr></thead>
    <tbody>${arr.map(r => `<tr class="${cur && cur.ano === r.ano ? 'season-live' : ''}">
      <td class="mono"><a href="#/editor/base/${esc(cat)}/${r.ano}" title="Clique para editar ${r.ano}"><b>${r.ano}</b></a></td>
      <td>${r.emAndamento ? '<span class="muted">Em andamento</span>' : esc(formatBaseName(r.p))}</td>
      <td>${baseNat(r.nac)}</td>
      <td class="small"><b>${esc((r.eq || r.cc || '—').toUpperCase())}</b></td>
      <td class="num">${esc(r.pts ?? '—')}</td>
      <td class="small muted">${r.v ? esc(formatBaseName(r.v)) : '—'}</td>
      <td style="white-space:nowrap">
        <a href="#/editor/base/${esc(cat)}/${r.ano}" class="btn-small ghost">✎ Editar</a>
        <button type="button" class="btn-small ghost ed-base-del" data-cat="${esc(cat)}" data-ano="${r.ano}">Remover</button>
      </td>
    </tr>`).join('')}</tbody>
  </table></div>`;
}

/* ==================== EDITOR: ABA SUPERLICENÇA ==================== */
function edSuperlicencaHTML(editIdx = null) {
  if (!D || !D.sl) return `<div class="empty">Dados da Superlicença (<code>docs.json</code>) não carregados.</div>`;
  const S = D.sl;
  const reg = S.reg || [];
  const idxNum = editIdx !== null && editIdx !== undefined && editIdx !== '' ? Number(editIdx) : -1;
  const cur = idxNum >= 0 && idxNum < reg.length ? reg[idxNum] : null;
  const sorted = reg.map((r, i) => ({n: r[0], v: Number(r[1]) || 0, p: r[2] || '', i})).sort((a, b) => b.v - a.v);

  return `
  <div class="ed-card" style="margin-bottom:12px">
    <h4>Configuração da <b>Superlicença FIA</b></h4>
    <form id="edSlMinForm" style="display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap">
      <label style="display:flex;flex-direction:column;gap:4px;font-size:12px">Pontos mínimos para estar apto<input name="min" type="number" value="${S.min}" min="1" max="200" style="width:110px;padding:5px 7px;border:1px solid var(--soft-rule);background:var(--paper);color:var(--text)"></label>
      <button type="submit" class="btn-small ed-btn-save">Salvar mínimo</button>
      <a href="#/superlicenca" class="btn-small ghost">Ver página Superlicença »</a>
    </form>
  </div>
  <div class="ed-card">
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:8px">
      <h4 style="margin:0">${cur ? `Editando piloto: <b>${esc(cur[0])}</b>` : 'Adicionar piloto na lista de pontos da Superlicença'}</h4>
      ${cur ? `<a href="#/editor/superlicenca" class="btn-small ghost">+ Novo piloto</a>` : ''}
    </div>
    <form id="edSlForm" class="ed-grid" data-idx="${idxNum}">
      <label>Nome do piloto<input name="nome" type="text" value="${esc(cur ? cur[0] : '')}" placeholder="Ex: Filippo Sampieri" required></label>
      <label>Pontos acumulados<input name="pts" type="number" value="${cur ? cur[1] : 0}" min="0" required></label>
      <label>ID na F1 (opcional)<input name="pid" type="text" value="${esc(cur ? (cur[2] || '') : '')}" placeholder="Ex: sampieri"></label>
      <div style="grid-column:1/-1;display:flex;gap:8px;margin-top:4px">
        <button type="submit" class="btn-small ed-btn-save">${cur ? '💾 Atualizar piloto' : '+ Adicionar piloto'}</button>
      </div>
    </form>
  </div>
  <div class="table-wrap" style="margin-top:12px"><table class="datatable">
    <thead><tr><th class="n">#</th><th>Piloto</th><th class="n">Pontos</th><th>Status</th><th>Ações</th></tr></thead>
    <tbody>${sorted.map((r, k) => `<tr class="${r.i === idxNum ? 'season-live' : ''}">
      <td class="n">${k + 1}</td>
      <td>${slFormatDriver(r.n, r.p)}</td>
      <td class="n"><b>${r.v}</b></td>
      <td>${r.v >= S.min ? '<span class="up">Apto</span>' : `<span class="muted">Não apto (-${S.min - r.v})</span>`}</td>
      <td style="white-space:nowrap">
        <a href="#/editor/superlicenca/${r.i}" class="btn-small ghost">✎ Editar</a>
        <button type="button" class="btn-small ghost ed-sl-del" data-idx="${r.i}">Remover</button>
      </td>
    </tr>`).join('')}</tbody>
  </table></div>`;
}


/* ==================== CENTRAL COMPLETA DA TEMPORADA 2025 ==================== */
const DEFAULT_S25 = {
  ano: 2025,
  ptsScale: [25, 18, 15, 12, 10, 8, 6, 4, 2, 1],
  flBonus: true,
  teams: [
    {id:'ferrari', nome:'FERRARI', motor:'Ferrari', cor:'#DC0000', nac:'ITA'},
    {id:'aston-martin', nome:'ASTON MARTIN', motor:'Aston Martin', cor:'#006F62', nac:'GBR'},
    {id:'haas', nome:'HAAS', motor:'Ferrari', cor:'#787878', nac:'EUA'},
    {id:'toyota', nome:'TOYOTA', motor:'Toyota', cor:'#CC0000', nac:'JAP'},
    {id:'red-bull', nome:'RED BULL', motor:'RBPT', cor:'#1E41FF', nac:'AUT'},
    {id:'sauber', nome:'SAUBER', motor:'Aston Martin', cor:'#D62828', nac:'SUI'},
    {id:'alpine', nome:'ALPINE', motor:'Renault', cor:'#0090FF', nac:'FRA'},
    {id:'alphatauri', nome:'ALPHATAURI', motor:'RBPT', cor:'#4E7C9B', nac:'ITA'},
    {id:'williams', nome:'WILLIAMS', motor:'Toyota', cor:'#002B5C', nac:'GBR'},
    {id:'mclaren', nome:'MCLAREN', motor:'Renault', cor:'#FF8700', nac:'GBR'}
  ],
  drivers: [
    {id:'arturo', nome:'M. Arturo', nac:'ARG', team:'ferrari'},
    {id:'alonso', nome:'F. Alonso', nac:'ESP', team:'ferrari'},
    {id:'hessels', nome:'D. Hessels', nac:'AUT', team:'aston-martin'},
    {id:'verstappen', nome:'M. Verstappen', nac:'HOL', team:'aston-martin'},
    {id:'schiavincho', nome:'M. Schiavincho', nac:'ITA', team:'haas'},
    {id:'kerts', nome:'M. Kerts', nac:'ALE', team:'haas'},
    {id:'van-lotter', nome:'R. Van Lotter', nac:'HOL', team:'toyota'},
    {id:'bottas', nome:'V. Bottas', nac:'FIN', team:'toyota'},
    {id:'korilev', nome:'I. Korilev', nac:'UCR', team:'red-bull'},
    {id:'sarran', nome:'A. Sarran', nac:'ARG', team:'red-bull'},
    {id:'figguler', nome:'Bennoit Figguler', nac:'FRA', team:'sauber'},
    {id:'sampieri', nome:'Filippo Sampieri', nac:'ITA', team:'sauber'},
    {id:'vincel', nome:'Hugh Vincel', nac:'GBR', team:'alpine'},
    {id:'hyan-smith', nome:'Hyan Smith', nac:'NZL', team:'alpine'},
    {id:'becinu', nome:'T. Becinu', nac:'ROM', team:'alphatauri'},
    {id:'giardini', nome:'I. Giardini', nac:'ITA', team:'alphatauri'},
    {id:'melaise', nome:'C. Melaise', nac:'AUS', team:'williams'},
    {id:'valsecchi', nome:'D. Valsecchi', nac:'ITA', team:'williams'},
    {id:'joebbes', nome:'P. Joebbes', nac:'BEL', team:'mclaren'},
    {id:'raikkonen', nome:'K. Raikkonen', nac:'FIN', team:'mclaren'}
  ],
  races: []
};

function getS25() {
  const saved = store.get('sff1.season2025', null);
  if (saved) {
    const defTeams = new Map(DEFAULT_S25.teams.map(t => [t.id, t]));
    for (const t of saved.teams || []) {
      const dt = defTeams.get(t.id);
      if (dt) {
        if (!t.motor && dt.motor) t.motor = dt.motor;
        if (!saved._v20MotorsFixed && (t.id === 'sauber' || t.id === 'red-bull' || t.id === 'alphatauri')) {
          t.motor = dt.motor;
        }
        if (t.nome) t.nome = fmtConsName(t.nome);
      }
    }
    saved._v20MotorsFixed = true;
    for (const d of saved.drivers || []) {
      if (d && (d.id === 'sampieri' || /fillipo\s+sampieri/i.test(d.nome || ''))) {
        d.nome = 'Filippo Sampieri';
      }
    }
    return saved;
  }
  const s = JSON.parse(JSON.stringify(DEFAULT_S25));
  const cal = (D && D.hist && D.hist[2025] && D.hist[2025].cal && D.hist[2025].cal.length)
    ? D.hist[2025].cal
    : ['GP da Austrália','GP da China','GP do Japão','GP do Bahrein','GP da Arábia Saudita','GP de Miami','GP da Emília-Romanha','GP de Mônaco','GP da Espanha','GP do Canadá','GP da Áustria','GP da Grã-Bretanha','GP da Bélgica','GP da Hungria','GP dos Países Baixos','GP da Itália','GP do Azerbaijão','GP de Singapura','GP dos Estados Unidos','GP do México','GP de São Paulo','GP de Las Vegas','GP do Catar','GP de Abu Dhabi'];
  s.races = cal.map((gp, i) => ({
    etapa: i + 1,
    gp: typeof gp === 'string' ? gp : (gp.nome || gp.gp || `Etapa ${i + 1}`),
    data: '',
    done: false,
    top10: [],
    pole: '',
    fl: '',
    dnfs: [],
    sprint: [],
    notas: ''
  }));
  return s;
}

function calcS25(S) {
  const dMap = new Map(S.drivers.map(d => [d.id, {...d, pts:0, v:0, pod:0, p:0, fl:0, dnf:0, inPts:0, res:{}}]));
  const tMap = new Map(S.teams.map(t => [t.id, {...t, pts:0, v:0, pod:0, p:0, fl:0, dnf:0}]));
  const scale = S.ptsScale || [25,18,15,12,10,8,6,4,2,1];
  const spScale = [8,7,6,5,4,3,2,1];
  let doneCount = 0;
  for (const r of S.races) {
    if (!r.done) continue;
    doneCount++;
    const top10 = r.top10 || [];
    top10.forEach((did, idx) => {
      if (!did || !dMap.has(did)) return;
      const d = dMap.get(did), t = tMap.get(d.team);
      const pts = scale[idx] || 0;
      d.pts += pts; d.inPts++;
      if (idx === 0) { d.v++; if (t) t.v++; }
      if (idx < 3) { d.pod++; if (t) t.pod++; }
      if (t) t.pts += pts;
      d.res[r.etapa] = {pos: idx + 1, pts, pole: r.pole === did, fl: r.fl === did};
    });
    if (r.pole && dMap.has(r.pole)) {
      const d = dMap.get(r.pole), t = tMap.get(d.team);
      d.p++; if (t) t.p++;
      if (!d.res[r.etapa]) d.res[r.etapa] = {pos: null, pts: 0, pole: true, fl: r.fl === r.pole};
    }
    if (r.fl && dMap.has(r.fl)) {
      const d = dMap.get(r.fl), t = tMap.get(d.team);
      d.fl++; if (t) t.fl++;
      if (S.flBonus && top10.includes(r.fl)) {
        d.pts += 1; if (t) t.pts += 1;
        if (d.res[r.etapa]) d.res[r.etapa].pts += 1;
      }
    }
    (r.sprint || []).forEach((did, idx) => {
      if (!did || !dMap.has(did)) return;
      const pts = spScale[idx] || 0;
      const d = dMap.get(did), t = tMap.get(d.team);
      d.pts += pts; if (t) t.pts += pts;
    });
    (r.dnfs || []).forEach(did => {
      if (!did || !dMap.has(did)) return;
      const d = dMap.get(did), t = tMap.get(d.team);
      d.dnf++; if (t) t.dnf++;
      d.res[r.etapa] = {pos: 'DNF', pts: 0, pole: r.pole === did, fl: r.fl === did};
    });
  }
  const drivers = [...dMap.values()].sort((a, b) => b.pts - a.pts || b.v - a.v || b.pod - a.pod || a.nome.localeCompare(b.nome));
  const teams = [...tMap.values()].sort((a, b) => b.pts - a.pts || b.v - a.v || b.pod - a.pod || a.nome.localeCompare(b.nome));
  return {drivers, teams, dMap, tMap, doneCount};
}

function pageTemporada2025(sub = '', param = null) {
  const S = getS25();
  const C = calcS25(S);
  const subs = [
    ['', 'Classificação'],
    ['corridas', `Corridas (${C.doneCount}/${S.races.length})`],
    ['matriz', 'Tabela Cruzada'],
    ['estatisticas', 'Estatísticas 2025'],
    ['grid', 'Grid & Config']
  ];
  const cur = subs.some(x => x[0] === sub) ? sub : '';
  setChrome('Temporada 2025 · Central do Campeonato', {href:'#/temporada/2024', text:'2024'}, {href:'#/jornal', text:'Jornal'}, 'temporadas');

  const drvLabel = d => {
    const f1 = matchF1Driver(d.nome, d.nac);
    if (f1) return `${flg(f1.iso || baseIso(d.nac), f1.nac || d.nac)} <a href="#/piloto/${f1.id}" class="${champCls(f1)}">${pName(f1)}</a>`;
    return `${baseFlg(d.nac)} <span>${esc(formatBaseName(d.nome))}</span>`;
  };
  const teamBadge = tid => {
    const t = C.tMap.get(tid);
    if (!t) return '—';
    const raw = t.motor ? `${t.nome} ${t.motor}` : (X.C?.[t.id]?.motorAtual ? `${t.nome} ${X.C[t.id].motorAtual}` : t.nome);
    return `<span class="s25-tbar" style="--tc:${esc(t.cor)}">${teamEngineHTML(raw, t.id, {flag: false, year: 2025})}</span>`;
  };
  const engBadge = t => {
    if (!t) return '—';
    const mName = t.motor || X.seasonTeamEngine?.[2025]?.[t.id] || X.C?.[t.id]?.motorAtual || '';
    if (!mName) return '<span class="muted">—</span>';
    const eid = resolveEid(mName);
    const label = eid && X.E?.[eid] ? fmtEngName(X.E[eid].nome) : fmtEngName(mName);
    return eid && X.E?.[eid]
      ? `<a href="#/motor/${eid}" class="eng-link">${esc(label)}</a>`
      : `<span class="eng-link">${esc(label)}</span>`;
  };
  const teamLabelTxt = t => {
    if (!t) return '';
    const m = t.motor || X.seasonTeamEngine?.[2025]?.[t.id] || '';
    return m && norm(m) !== norm(t.nome) ? `${t.nome} ${fmtEngName(m)}` : t.nome;
  };
  const topTabs = seasonTabs('temporada-2025') + `<div class="alpha" style="margin-bottom:12px">${subs.map(([k, l]) => `<a href="#/temporada-2025${k ? '/' + k : ''}" class="${k === cur ? 'Fav' : ''}">${l}</a>`).join('')}</div>`;

  let body = '';
  if (cur === '') {
    const leadD = C.drivers[0], leadT = C.teams[0];
    const topW = C.drivers.slice().sort((a, b) => b.v - a.v || b.pts - a.pts)[0];
    body = `
    <div class="base-kpis">
      <div class="bkpi"><b>${C.doneCount} / ${S.races.length}</b><span>Etapas disputadas</span></div>
      <div class="bkpi"><b>${leadD && leadD.pts ? esc(formatBaseName(leadD.nome)) : '—'}</b><span>Líder de Pilotos (${leadD?.pts || 0} pts)</span></div>
      <div class="bkpi"><b>${leadT && leadT.pts ? esc(leadT.nome) : '—'}</b><span>Líder Construtores (${leadT?.pts || 0} pts)</span></div>
      <div class="bkpi"><b>${topW && topW.v ? `${esc(formatBaseName(topW.nome))} (${topW.v})` : '0 vitórias'}</b><span>Mais vitórias em 2025</span></div>
    </div>
    <div class="two-col">
      <div>
        <h4>Campeonato de <b>Pilotos 2025</b></h4>
        ${tblw('<th>#</th><th>Piloto</th><th>Equipe</th><th class="n">V</th><th class="n">Pód</th><th class="n">Pts</th><th class="n">Dif</th>', C.drivers.map((d, i) => `<tr>
          <td class="pos ${i===0?'p1':i===1?'p2':i===2?'p3':''}">${i + 1}º</td>
          <td>${drvLabel(d)}</td>
          <td class="small">${teamBadge(d.team)}</td>
          <td class="n">${d.v || ''}</td>
          <td class="n">${d.pod || ''}</td>
          <td class="n"><b>${d.pts}</b></td>
          <td class="n muted small">${i === 0 || !leadD.pts ? '—' : `-${leadD.pts - d.pts}`}</td>
        </tr>`).join(''))}
      </div>
      <div>
        <h4>Campeonato de <b>Construtores 2025</b></h4>
        ${tblw('<th>#</th><th>Equipe</th><th>Motor</th><th class="n">V</th><th class="n">Pód</th><th class="n">Pol</th><th class="n">Pts</th><th class="n">Dif</th>', C.teams.map((t, i) => `<tr>
          <td class="pos ${i===0?'p1':i===1?'p2':i===2?'p3':''}">${i + 1}º</td>
          <td>${baseFlg(t.nac)} ${teamBadge(t.id)}</td>
          <td class="small">${engBadge(t)}</td>
          <td class="n">${t.v || ''}</td>
          <td class="n">${t.pod || ''}</td>
          <td class="n">${t.p || ''}</td>
          <td class="n"><b>${t.pts}</b></td>
          <td class="n muted small">${i === 0 || !leadT.pts ? '—' : `-${leadT.pts - t.pts}`}</td>
        </tr>`).join(''))}
        <p class="small muted" style="margin-top:8px">Registre os resultados de cada GP na sub-aba <a href="#/temporada-2025/corridas"><b>Corridas</b></a> para atualizar automaticamente as tabelas, a matriz cruzada e as estatísticas.</p>
      </div>
    </div>`;
  } else if (cur === 'corridas') {
    const editEt = param ? Number(param) : null;
    const editR = editEt ? S.races.find(r => r.etapa === editEt) : null;
    const drvOpts = sel => `<option value="">— Selecionar —</option>` + S.drivers.map(d => `<option value="${esc(d.id)}" ${d.id === sel ? 'selected' : ''}>${esc(formatBaseName(d.nome))} (${esc(teamLabelTxt(C.tMap.get(d.team)))})</option>`).join('');
    const editForm = editR ? `
    <div class="ed-card" style="margin-bottom:14px;border-left:4px solid var(--blue)">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:8px">
        <h4 style="margin:0">Etapa ${editR.etapa} — <b>${esc(editR.gp)}</b></h4>
        <a href="#/temporada-2025/corridas" class="btn-small ghost">✕ Fechar editor</a>
      </div>
      <form id="s25RaceForm" data-etapa="${editR.etapa}">
        <div class="ed-grid">
          <label>Nome do GP<input name="gp" value="${esc(editR.gp)}" required></label>
          <label>Data<input name="data" value="${esc(editR.data || '')}" placeholder="Ex: 16/03/2025"></label>
          <label>Pole Position<select name="pole">${drvOpts(editR.pole)}</select></label>
          <label>Volta Mais Rápida ${S.flBonus ? '(+1 pt Top 10)' : ''}<select name="fl">${drvOpts(editR.fl)}</select></label>
          <label style="flex-direction:row;align-items:center;gap:6px"><input type="checkbox" name="done" ${editR.done ? 'checked' : ''} style="width:auto"> Corrida concluída (contar pontos)</label>
        </div>
        ${(editR.grid && editR.grid.some(Boolean)) ? `
        <h5 style="margin:10px 0 6px">Visualização do <b>Grid de Largada</b></h5>
        <div class="s25-startgrid">${editR.grid.map((did, gi) => {
          const dr = did && C.dMap.get(did);
          const tm = dr && C.tMap.get(dr.team);
          const finIdx = (editR.top10 || []).indexOf(did);
          const delta = (editR.done && did && finIdx >= 0) ? (gi - finIdx) : null;
          const dBadge = delta == null ? '' : delta > 0 ? `<span class="up small">+${delta}</span>` : delta < 0 ? `<span class="down small">${delta}</span>` : `<span class="muted small">=</span>`;
          return `<div class="s25-slot ${gi % 2 === 1 ? 'odd' : ''}" style="--tc:${esc(tm?.cor || '#3593DA')}">
            <span class="s25-pos">P${gi + 1}</span>
            <span class="s25-who">${dr ? drvLabel(dr) : '<span class="muted">—</span>'}</span>
            <span class="s25-meta">${tm ? `<small class="muted">${esc(tm.nome)}</small>` : ''} ${dBadge}</span>
          </div>`;
        }).join('')}</div>` : ''}
        <details style="margin-top:8px" ${(!editR.done || (editR.grid && editR.grid.some(Boolean))) ? 'open' : ''}>
          <summary class="small" style="cursor:pointer;font-weight:700;color:var(--link)">🏁 Personalizar Grid de Largada (P1 a P20)</summary>
          <div style="display:flex;gap:6px;margin:6px 0;flex-wrap:wrap">
            <button type="button" id="s25FillGrid" class="btn-small ghost">Preencher com grid padrão (20 pilotos)</button>
            <button type="button" id="s25ClearGrid" class="btn-small ghost">Limpar grid</button>
          </div>
          <div class="ed-grid">
            ${Array.from({length: 20}, (_, gi) => `<label>Grid P${gi + 1}${gi === 0 ? ' (Pole)' : ''}<select name="g${gi}">${drvOpts(editR.grid?.[gi] || (gi === 0 ? editR.pole : ''))}</select></label>`).join('')}
          </div>
        </details>
        <h5 style="margin:10px 0 6px">Classificação da Corrida (Top 10)</h5>
        <div class="ed-grid">
          ${[0,1,2,3,4,5,6,7,8,9].map(idx => `<label>${idx + 1}º lugar (${S.ptsScale[idx] || 0} pts)<select name="p${idx}">${drvOpts(editR.top10?.[idx] || '')}</select></label>`).join('')}
        </div>
        <details style="margin-top:8px"><summary class="small" style="cursor:pointer;font-weight:700;color:var(--link)">+ Sprint (Top 8 opcional) e Abandonos (DNFs)</summary>
          <div class="ed-grid" style="margin-top:8px">
            ${[0,1,2,3,4,5,6,7].map(idx => `<label>Sprint ${idx + 1}º (${8 - idx} pts)<select name="sp${idx}">${drvOpts(editR.sprint?.[idx] || '')}</select></label>`).join('')}
          </div>
          <div style="margin-top:8px"><div class="small muted" style="margin-bottom:4px">Abandonos (DNFs):</div>
            <div class="s25-dnf-grid">${S.drivers.map(d => `<label><input type="checkbox" name="dnf" value="${esc(d.id)}" ${(editR.dnfs || []).includes(d.id) ? 'checked' : ''}> ${esc(formatBaseName(d.nome))}</label>`).join('')}</div>
          </div>
        </details>
        <label style="display:block;margin-top:8px;font-size:12px">Notas / Resumo da prova<input name="notas" value="${esc(editR.notas || '')}" style="width:100%;padding:5px;border:1px solid var(--soft-rule);background:var(--paper);color:var(--text)" placeholder="Ex: Chuva na volta 30, safety car..."></label>
        <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">
          <button type="submit" class="btn-small ed-btn-save">💾 Salvar resultado da Etapa ${editR.etapa}</button>
          <button type="button" id="s25DelRace" data-etapa="${editR.etapa}" class="btn-small ghost">Remover GP do calendário</button>
        </div>
      </form>
    </div>` : '';

    body = editForm + `
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px">
      <p class="subtitle" style="margin:0">Calendário completo de 2025 (${S.races.length} etapas · ${C.doneCount} concluídas). Clique em qualquer etapa para registrar ou editar o resultado.</p>
      <button type="button" id="s25AddRace" class="btn-small">+ Adicionar GP</button>
    </div>
    ${tblw('<th class="n">#</th><th>Grande Prêmio</th><th>Status</th><th>Vencedor</th><th>Equipe</th><th>Pole</th><th>Volta Rápida</th><th>Ação</th>', S.races.map(r => {
      const w = r.top10?.[0] && C.dMap.get(r.top10[0]);
      const po = r.pole && C.dMap.get(r.pole);
      const fl = r.fl && C.dMap.get(r.fl);
      return `<tr class="${r.etapa === editEt ? 'season-live' : ''}">
        <td class="n mono"><b>${r.etapa}</b></td>
        <td><b>${esc(r.gp)}</b>${r.data ? `<div class="small muted">${esc(r.data)}</div>` : ''}</td>
        <td>${r.done ? '<span class="up">Concluída</span>' : '<span class="muted">Agendada</span>'}</td>
        <td>${w ? drvLabel(w) : '<span class="muted">—</span>'}</td>
        <td class="small">${w ? teamBadge(w.team) : '<span class="muted">—</span>'}</td>
        <td class="small">${po ? esc(formatBaseName(po.nome)) : '<span class="muted">—</span>'}</td>
        <td class="small">${fl ? esc(formatBaseName(fl.nome)) : '<span class="muted">—</span>'}</td>
        <td><a href="#/temporada-2025/corridas/${r.etapa}" class="btn-small ghost">✎ ${r.done ? 'Editar' : 'Registrar'}</a></td>
      </tr>`;
    }).join(''))}`;
  } else if (cur === 'matriz') {
    const doneRaces = S.races.filter(r => r.done);
    if (!doneRaces.length) {
      body = `<div class="empty">Nenhuma corrida concluída em 2025 ainda. <a href="#/temporada-2025/corridas">Registrar a 1ª etapa »</a></div>`;
    } else {
      const hdr = '<th>#</th><th>Piloto</th>' + doneRaces.map(r => `<th class="c small" title="${esc(r.gp)}">E${r.etapa}</th>`).join('') + '<th class="n">Pts</th>';
      const rows = C.drivers.map((d, i) => `<tr>
        <td class="pos">${i + 1}º</td>
        <td style="white-space:nowrap">${drvLabel(d)}</td>
        ${doneRaces.map(r => {
          const x = d.res[r.etapa];
          if (!x) return '<td class="c muted">—</td>';
          const cls = x.pos === 1 ? 'mx-1' : x.pos === 2 ? 'mx-2' : x.pos === 3 ? 'mx-3' : x.pos === 'DNF' ? 'mx-dnf' : x.pts > 0 ? 'mx-pts' : '';
          const txt = x.pos === 'DNF' ? 'DNF' : (x.pos ? `${x.pos}º` : '—');
          return `<td class="c ${cls}">${x.pole ? '<b>' : ''}${txt}${x.pole ? '</b>' : ''}${x.fl ? '<i>*</i>' : ''}</td>`;
        }).join('')}
        <td class="n"><b>${d.pts}</b></td>
      </tr>`).join('');
      body = `<p class="subtitle">Tabela cruzada Piloto × Etapa de 2025. <b>Negrito</b> = Pole Position · <i>*</i> = Volta Mais Rápida · Vermelho = DNF.</p>${tblw(hdr, rows)}`;
    }
  } else if (cur === 'estatisticas') {
    const statBlk = (title, fn, unit) => {
      const rows = C.drivers.filter(d => fn(d) > 0).sort((a, b) => fn(b) - fn(a) || b.pts - a.pts).slice(0, 10);
      return `<div><h5>${title}</h5>${rows.length ? tblw('<th>#</th><th>Piloto</th><th class="n">Total</th>', rows.map((d, i) => `<tr><td class="pos">${i + 1}º</td><td>${drvLabel(d)}</td><td class="n"><b>${fn(d)}</b> ${unit}</td></tr>`).join('')) : '<div class="empty">Sem registros ainda.</div>'}</div>`;
    };
    body = `<p class="subtitle">Estatísticas acumuladas da temporada 2025 (${C.doneCount} etapas disputadas).</p>
    <div class="leaders">
      ${statBlk('Mais <b>vitórias</b> em 2025', d => d.v, '')}
      ${statBlk('Mais <b>poles</b> em 2025', d => d.p, '')}
      ${statBlk('Mais <b>pódios</b> em 2025', d => d.pod, '')}
      ${statBlk('Mais <b>voltas rápidas</b> em 2025', d => d.fl, '')}
      ${statBlk('Mais chegadas nos <b>pontos</b>', d => d.inPts, '')}
      ${statBlk('Mais <b>abandonos (DNFs)</b>', d => d.dnf, '')}
    </div>`;
  } else if (cur === 'grid') {
    body = `
    <div class="ed-card" style="margin-bottom:12px">
      <h4>Configurações & Backup da Temporada 2025</h4>
      <form id="s25CfgForm" style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-bottom:10px">
        <label style="display:flex;align-items:center;gap:6px;font-size:12.5px"><input type="checkbox" name="flBonus" ${S.flBonus ? 'checked' : ''}> Ponto extra para Volta Mais Rápida (Top 10)</label>
        <button type="submit" class="btn-small ed-btn-save">Salvar regra</button>
      </form>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" id="s25Export" class="btn-small">⬇ Exportar temporada_2025.json</button>
        <label class="btn-small ghost ed-import-lbl">⬆ Importar JSON<input type="file" id="s25Import" accept=".json,application/json" hidden></label>
        <button type="button" id="s25Reset" class="btn-small ghost">↺ Restaurar 2025 padrão</button>
      </div>
    </div>
    <h4>Grid 2025 (20 pilotos · 10 equipes)</h4>
    <p class="subtitle">Os nomes e equipes vêm sincronizados com o Silly Season 2025. Você pode adicionar um novo piloto substituto abaixo.</p>
    <form id="s25AddDrvForm" class="ed-card ed-grid" style="margin-bottom:12px">
      <label>Nome do piloto<input name="nome" placeholder="Ex: L. Lawson" required></label>
      <label>País (sigla)<input name="nac" placeholder="Ex: NZL" maxlength="4" required></label>
      <label>Equipe<select name="team">${S.teams.map(t => `<option value="${esc(t.id)}">${esc(teamLabelTxt(t))}</option>`).join('')}</select></label>
      <div style="display:flex;align-items:flex-end"><button type="submit" class="btn-small ed-btn-save">+ Adicionar piloto ao grid</button></div>
    </form>
    ${tblw('<th>Piloto</th><th>País</th><th>Equipe</th><th>Motor</th><th class="n">Pts</th><th>Ação</th>', S.drivers.map((d, idx) => `<tr>
      <td>${drvLabel(d)}</td>
      <td>${baseNat(d.nac)}</td>
      <td>${teamBadge(d.team)}</td>
      <td class="small">${engBadge(C.tMap.get(d.team))}</td>
      <td class="n"><b>${C.dMap.get(d.id)?.pts || 0}</b></td>
      <td><button type="button" class="btn-small ghost s25-del-drv" data-idx="${idx}">Remover</button></td>
    </tr>`).join(''))}`;
  }

  return topTabs + body;
}

function route() {
  const _nav = $('#mainTabs')?.parentElement;
  if (_nav && _nav.classList.contains('open')) {
    _nav.classList.remove('open');
    $('#mobMenu')?.setAttribute('aria-expanded', 'false');
  }
  const parts = (location.hash.replace(/^#\/?/, '') || '').split('/').filter(Boolean).map(decodeURIComponent);
  const [p, a, b, d] = parts;
  let html;
  switch (p) {
    case undefined: html = pageHome(); break;
    case 'estatisticas': html = pageEstatisticas(a); break;
    case 'recordes': html = pageRecordes(a); break;
    case 'temporadas': html = pageTemporadas(a); break;
    case 'temporada': html = a === '2025' ? pageTemporada2025(b, d) : ((H.Z?.[a] || !D?.hist[a]) ? pageTemporada(a) : pageTemporadaDoc(a)); break;
    case 'temporada-2025': html = pageTemporada2025(a, b); break;
    case 'corrida': html = pageCorrida(a, b); break;
    case 'editor': html = pageEditor(a, b, d); break;
    case 'campeoes': html = pageCampeoes(); break;
    case 'recordes-temporada': html = pageRecordesTemporada(); break;
    case 'gps': html = pageGPs(a); break;
    case 'paises-temporada': html = pagePaisesTemporada(a, b); break;
    case 'gp': html = pageGP(a, b); break;
    case 'pilotos': html = pagePilotos(a); break;
    case 'piloto': html = pagePiloto(a); break;
    case 'construtores': html = pageConstrutores(a); break;
    case 'construtor': html = pageConstrutor(a); break;
    case 'motores': html = pageMotores(); break;
    case 'motor': html = pageMotor(a); break;
    case 'nacoes': html = pageNacoes(); break;
    case 'nacao': html = pageNacao(a); break;
    case 'fontes': html = pageFontes(); break;
    case 'arquivo': html = pageArquivo(); break;
    case 'fichas': html = pageFichas(a); break;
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
    case 'superlicenca': html = pageSuperlicenca(a); break;
    case 'nacoes-documentos': html = pageNacoesDocs(); break;
    case 'base': html = pageF2(a); break;
    case 'f2': html = pageF2(a); break;
    case 'f3': html = pageF3(a); break;
    case 'f4-internacional': html = pageF4Int(a); break;
    case 'seletivas': html = pageSeletivas(a); break;
    case 'patrocinadores': html = pagePatrocinadores(); break;
    case 'jornal': html = pageJornal(a); break;
    default: html = notFound();
  }
  const c = $('#content'); c.innerHTML = html;
  sortableTables(c); bindPage();
  $('#mainTabs').parentElement.classList.remove('open'); $('#mobMenu').setAttribute('aria-expanded', 'false');
  window.scrollTo(0, 0);
}

function bindPage() {
  const ffi = $('#fichaFilterInput');
  if (ffi) ffi.addEventListener('input', () => {
    const q = norm(ffi.value.trim());
    $$('#fichaGrid .fichacard').forEach(el => { el.style.display = (!q || (el.dataset.name || '').includes(q)) ? '' : 'none'; });
  });
  const sb = $('#searchBox'); if (sb) bindSearch(sb, $('#searchResults'));
  $$('[data-nat-mode]').forEach(btn => btn.addEventListener('click', () => {
    store.set('sff1.natMode', btn.dataset.natMode);
    route();
  }));
  if ($('#edSaveBtn')) bindEditor();
  const edBF = $('#edBaseForm');
  if (edBF) {
    edBF.addEventListener('submit', e => {
      e.preventDefault();
      const fd = new FormData(edBF);
      const cat = edBF.dataset.cat;
      const origAno = edBF.dataset.origAno ? Number(edBF.dataset.origAno) : null;
      const B = getBaseData();
      const pVal = String(fd.get('p') || '').trim();
      const emAnd = fd.get('emAndamento') === 'on' && !pVal;
      const rec = {
        ano: Number(fd.get('ano')),
        p: pVal,
        nac: String(fd.get('nac') || '').trim().toUpperCase(),
        eq: String(fd.get('eq') || '').trim().toUpperCase(),
        pts: String(fd.get('pts') || '').trim(),
        v: String(fd.get('v') || '').trim(),
        vNac: String(fd.get('vNac') || '').trim().toUpperCase(),
        vEq: String(fd.get('vEq') || '').trim().toUpperCase(),
        vPts: String(fd.get('vPts') || '').trim(),
        nota: String(fd.get('nota') || '').trim(),
        emAndamento: emAnd
      };
      if (cat === 'f2' || cat === 'f3') {
        rec.cc = String(fd.get('cc') || '').trim().toUpperCase();
        rec.ccNac = String(fd.get('ccNac') || '').trim().toUpperCase();
        rec.ccPts = String(fd.get('ccPts') || '').trim();
        rec.vcc = String(fd.get('vcc') || '').trim().toUpperCase();
        rec.vccPts = String(fd.get('vccPts') || '').trim();
      }
      if (cat === 'f2') rec.era = rec.ano >= 2022 ? 'FIA F2' : (rec.ano >= 2018 ? 'GP2 Series' : 'Fórmula 2');
      if (cat === 'f3') rec.era = rec.ano >= 2022 ? 'Fórmula 3' : (rec.ano >= 2017 ? 'GP3 Series' : 'Fórmula 3');
      const target = cat === 'f2' ? B.f2.campeoes : cat === 'f3' ? B.f3.temporadas : cat === 'f4i' ? B.f4i.temporadas : cat === 'sel_am' ? B.sel.americas : cat === 'sel_eu' ? B.sel.europa : B.sel.afasoc;
      const ex = target.findIndex(x => x.ano === (origAno || rec.ano));
      if (ex >= 0) target[ex] = Object.assign({}, target[ex], rec); else target.push(rec);
      store.set('sff1.edit.B', B);
      edToast(`Temporada ${rec.ano} salva na Base!`);
      location.hash = `#/editor/base/${cat}/${rec.ano}`;
      route();
    });
    const rst = $('#edBaseReset');
    if (rst) rst.addEventListener('click', () => {
      store.del('sff1.edit.B');
      BDATA = null;
      edToast('Dados originais da Base restaurados!');
      route();
    });
    $$('.ed-base-del').forEach(btn => btn.addEventListener('click', () => {
      const cat = btn.dataset.cat, ano = Number(btn.dataset.ano);
      const B = getBaseData();
      const target = cat === 'f2' ? B.f2.campeoes : cat === 'f3' ? B.f3.temporadas : cat === 'f4i' ? B.f4i.temporadas : cat === 'sel_am' ? B.sel.americas : cat === 'sel_eu' ? B.sel.europa : B.sel.afasoc;
      const idx = target.findIndex(x => x.ano === ano);
      if (idx >= 0) target.splice(idx, 1);
      store.set('sff1.edit.B', B);
      edToast(`Temporada ${ano} removida.`);
      route();
    }));
  }
  const edSlMin = $('#edSlMinForm');
  if (edSlMin && D && D.sl) {
    edSlMin.addEventListener('submit', e => {
      e.preventDefault();
      const fd = new FormData(edSlMin);
      D.sl.min = Math.max(1, Number(fd.get('min')) || 40);
      edPersist('D', `Mínimo da Superlicença atualizado para ${D.sl.min} pontos!`);
      route();
    });
  }
  const edSlF = $('#edSlForm');
  if (edSlF && D && D.sl) {
    edSlF.addEventListener('submit', e => {
      e.preventDefault();
      const fd = new FormData(edSlF);
      const idx = Number(edSlF.dataset.idx);
      const nome = String(fd.get('nome') || '').trim();
      const pts = Number(fd.get('pts')) || 0;
      const pid = String(fd.get('pid') || '').trim();
      const row = pid ? [nome, pts, pid] : [nome, pts];
      if (!D.sl.reg) D.sl.reg = [];
      if (idx >= 0 && idx < D.sl.reg.length) D.sl.reg[idx] = row;
      else D.sl.reg.push(row);
      edPersist('D', 'Registro da Superlicença salvo!');
      location.hash = '#/editor/superlicenca';
      route();
    });
    $$('.ed-sl-del').forEach(btn => btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.idx);
      if (D.sl.reg && idx >= 0 && idx < D.sl.reg.length) {
        D.sl.reg.splice(idx, 1);
        edPersist('D', 'Piloto removido da Superlicença.');
        location.hash = '#/editor/superlicenca';
        route();
      }
    }));
  }
  // Uploader de imagens & CRUD de Patrocinadores
  const readImgDataUrl = (file, cb) => {
    if (!file) return cb('');
    const fr = new FileReader();
    fr.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 360, maxH = 180;
        let w = img.width, h = img.height;
        const r = Math.min(1, maxW / w, maxH / h);
        w = Math.round(w * r); h = Math.round(h * r);
        const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        cv.getContext('2d').drawImage(img, 0, 0, w, h);
        cb(cv.toDataURL('image/png'));
      };
      img.onerror = () => cb(fr.result);
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  };
  const spForm = $('#spForm');
  if (spForm) {
    spForm.addEventListener('submit', e => {
      e.preventDefault();
      const fd = new FormData(spForm);
      const file = $('#spFile')?.files?.[0];
      readImgDataUrl(file, dataUrl => {
        const list = getSponsors();
        list.unshift({
          id: 'sp_' + Date.now(),
          nome: String(fd.get('nome') || '').trim().toUpperCase(),
          cat: String(fd.get('cat') || 'Patrocinador Global'),
          anos: String(fd.get('anos') || '').trim(),
          desc: String(fd.get('desc') || '').trim(),
          img: dataUrl
        });
        store.set('sff1.sponsors', list);
        edToast('Patrocinador salvo!');
        route();
      });
    });
    $$('.sp-card-file').forEach(inp => inp.addEventListener('change', () => {
      const idx = Number(inp.dataset.idx), file = inp.files?.[0];
      if (!file) return;
      readImgDataUrl(file, dataUrl => {
        const list = getSponsors();
        if (list[idx]) list[idx].img = dataUrl;
        store.set('sff1.sponsors', list);
        edToast('Imagem atualizada!');
        route();
      });
    }));
    $$('.sp-del').forEach(btn => btn.addEventListener('click', () => {
      const list = getSponsors();
      list.splice(Number(btn.dataset.idx), 1);
      store.set('sff1.sponsors', list);
      edToast('Patrocinador removido.');
      route();
    }));
    $('#spExport')?.addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(getSponsors(), null, 2)], {type:'application/json'});
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'patrocinadores.json'; a.click();
    });
    $('#spImport')?.addEventListener('change', e => {
      const f = e.target.files?.[0]; if (!f) return;
      const fr = new FileReader();
      fr.onload = () => { try { const arr = JSON.parse(fr.result); if (Array.isArray(arr)) { store.set('sff1.sponsors', arr); edToast('Patrocinadores importados!'); route(); } } catch (err) { edToast('JSON inválido', true); } };
      fr.readAsText(f);
    });
    $('#spReset')?.addEventListener('click', () => { store.del('sff1.sponsors'); edToast('Patrocinadores restaurados!'); route(); });
  }
  // Jornal / Silly Season Interativo
  $$('.ss-edit-form').forEach(fm => fm.addEventListener('submit', e => {
    e.preventDefault();
    const fd = new FormData(fm);
    const J = getJornal();
    const tm = J.sillySeason.find(t => t.id === fm.dataset.tid);
    const vi = Number(fm.dataset.vi);
    if (tm && tm.vagas[vi]) {
      tm.vagas[vi].p = String(fd.get('p') || '').trim();
      tm.vagas[vi].status = String(fd.get('status') || 'provavel');
      tm.vagas[vi].nota = String(fd.get('nota') || '').trim();
      store.set('sff1.jornal', J);
      edToast('Vaga atualizada no Silly Season!');
      route();
    }
  }));
  const jnForm = $('#jnNewsForm');
  if (jnForm) {
    jnForm.addEventListener('submit', e => {
      e.preventDefault();
      const fd = new FormData(jnForm);
      const J = getJornal();
      J.noticias.unshift({
        id: 'n_' + Date.now(),
        tag: String(fd.get('tag') || 'NEWS').trim().toUpperCase(),
        data: String(fd.get('data') || '2025').trim(),
        titulo: String(fd.get('titulo') || '').trim(),
        texto: String(fd.get('texto') || '').trim()
      });
      store.set('sff1.jornal', J);
      edToast('Notícia publicada no Jornal!');
      route();
    });
    $$('.jn-del-news').forEach(btn => btn.addEventListener('click', () => {
      const J = getJornal();
      J.noticias.splice(Number(btn.dataset.idx), 1);
      store.set('sff1.jornal', J);
      edToast('Notícia removida.');
      route();
    }));
    $('#jnReset')?.addEventListener('click', () => { store.del('sff1.jornal'); edToast('Silly Season restaurado!'); route(); });
  }
  // Editor de Piloto: Avatar & Capacete (upload + preview ao vivo)
  const avFile = $('#edAvatarFile');
  if (avFile) {
    avFile.addEventListener('change', () => {
      const f = avFile.files?.[0]; if (!f) return;
      readImgDataUrl(f, url => {
        $('#edAvatarVal').value = url;
        $('#edAvatarPrev').innerHTML = `<span class="badge badge-photo"><img src="${url}"></span>`;
      });
    });
    $('#edAvatarClear')?.addEventListener('click', () => { $('#edAvatarVal').value = ''; $('#edAvatarPrev').innerHTML = '<span class="muted small">Padrão (iniciais)</span>'; });
    const hImgFile = $('#edHelmetImgFile');
    hImgFile?.addEventListener('change', () => {
      const f = hImgFile.files?.[0]; if (!f) return;
      readImgDataUrl(f, url => {
        $('#edHelmetImgVal').value = url;
        $('#edHelmetPrev').innerHTML = helmetSVG({img: url}, 74);
      });
    });
    const updHelmet = () => {
      const fm = $('#edForm'); if (!fm) return;
      const fd = new FormData(fm);
      const hObj = {base: fd.get('h_base'), stripe: fd.get('h_stripe'), visor: fd.get('h_visor'), style: fd.get('h_style'), num: fd.get('h_num')};
      const sObj = {main: fd.get('s_main'), sec: fd.get('s_sec'), accent: fd.get('s_accent'), style: fd.get('s_style'), gloves: fd.get('s_gloves'), boots: fd.get('s_boots')};
      $('#edHelmetImgVal').value = '';
      $('#edHelmetPrev').innerHTML = helmetSVG(hObj, 74);
      const bp = $('#edBodyPrev'); if (bp) bp.innerHTML = driverBodySVG(hObj, sObj, 156);
    };
    $('#edHelmetImgClear')?.addEventListener('click', updHelmet);
    $$('#edForm [name^="h_"], #edForm [name^="s_"]').forEach(el => { if (el.name !== 'h_img') el.addEventListener('input', updHelmet); });
  }
  // Editor de Construtor: Logo upload
  const lgFile = $('#edLogoFile');
  if (lgFile) {
    lgFile.addEventListener('change', () => {
      const f = lgFile.files?.[0]; if (!f) return;
      readImgDataUrl(f, url => {
        $('#edLogoVal').value = url;
        $('#edLogoPrev').innerHTML = `<span class="badge badge-photo" style="border-radius:8px"><img src="${url}"></span>`;
      });
    });
    $('#edLogoClear')?.addEventListener('click', () => { $('#edLogoVal').value = ''; $('#edLogoPrev').innerHTML = '<span class="muted small">Padrão (sigla)</span>'; });
  }
  // Central da Temporada 2025 bindings
  const s25RF = $('#s25RaceForm');
  if (s25RF) {
    s25RF.addEventListener('submit', e => {
      e.preventDefault();
      const fd = new FormData(s25RF);
      const et = Number(s25RF.dataset.etapa);
      const S = getS25();
      const r = S.races.find(x => x.etapa === et);
      if (r) {
        r.gp = String(fd.get('gp') || r.gp).trim();
        r.data = String(fd.get('data') || '').trim();
        r.grid = Array.from({length: 20}, (_, i) => String(fd.get('g' + i) || ''));
        r.pole = String(fd.get('pole') || '') || r.grid[0] || '';
        if (r.pole && !r.grid[0]) r.grid[0] = r.pole;
        r.fl = String(fd.get('fl') || '');
        r.top10 = [0,1,2,3,4,5,6,7,8,9].map(i => String(fd.get('p' + i) || ''));
        r.sprint = [0,1,2,3,4,5,6,7].map(i => String(fd.get('sp' + i) || '')).filter(Boolean);
        r.dnfs = fd.getAll('dnf').map(String);
        r.notas = String(fd.get('notas') || '').trim();
        r.done = fd.get('done') === 'on' || r.top10.some(Boolean);
        store.set('sff1.season2025', S);
        edToast(`Etapa ${et} (${r.gp}) salva!`);
        location.hash = '#/temporada-2025/corridas';
        route();
      }
    });
    $('#s25FillGrid')?.addEventListener('click', () => {
      const S = getS25();
      S.drivers.slice(0, 20).forEach((d, i) => {
        const sel = s25RF.querySelector(`[name="g${i}"]`);
        if (sel) sel.value = d.id;
      });
      const pSel = s25RF.querySelector('[name="pole"]');
      if (pSel && S.drivers[0] && !pSel.value) pSel.value = S.drivers[0].id;
    });
    $('#s25ClearGrid')?.addEventListener('click', () => {
      for (let i = 0; i < 20; i++) {
        const sel = s25RF.querySelector(`[name="g${i}"]`);
        if (sel) sel.value = '';
      }
    });
    $('#s25DelRace')?.addEventListener('click', () => {
      const et = Number($('#s25DelRace').dataset.etapa);
      const S = getS25();
      S.races = S.races.filter(x => x.etapa !== et).map((x, i) => ({...x, etapa: i + 1}));
      store.set('sff1.season2025', S);
      edToast('GP removido do calendário 2025.');
      location.hash = '#/temporada-2025/corridas';
      route();
    });
  }
  $('#s25AddRace')?.addEventListener('click', () => {
    const S = getS25();
    const n = S.races.length + 1;
    S.races.push({etapa: n, gp: `GP Etapa ${n}`, data: '', done: false, top10: [], pole: '', fl: '', dnfs: [], sprint: [], notas: ''});
    store.set('sff1.season2025', S);
    location.hash = `#/temporada-2025/corridas/${n}`;
    route();
  });
  $('#s25CfgForm')?.addEventListener('submit', e => {
    e.preventDefault();
    const S = getS25();
    S.flBonus = new FormData(e.target).get('flBonus') === 'on';
    store.set('sff1.season2025', S);
    edToast('Configuração da temporada 2025 salva!');
    route();
  });
  $('#s25AddDrvForm')?.addEventListener('submit', e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const S = getS25();
    const nome = String(fd.get('nome') || '').trim();
    S.drivers.push({id: slugify(nome) + '_' + Date.now().toString(36).slice(-3), nome, nac: String(fd.get('nac') || '').trim().toUpperCase(), team: String(fd.get('team') || S.teams[0].id)});
    store.set('sff1.season2025', S);
    edToast('Piloto adicionado ao grid 2025!');
    route();
  });
  $$('.s25-del-drv').forEach(btn => btn.addEventListener('click', () => {
    const S = getS25();
    S.drivers.splice(Number(btn.dataset.idx), 1);
    store.set('sff1.season2025', S);
    edToast('Piloto removido do grid 2025.');
    route();
  }));
  $('#s25Export')?.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(getS25(), null, 2)], {type:'application/json'});
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'temporada_2025.json'; a.click();
  });
  $('#s25Import')?.addEventListener('change', e => {
    const f = e.target.files?.[0]; if (!f) return;
    const fr = new FileReader();
    fr.onload = () => { try { const obj = JSON.parse(fr.result); if (obj.races && obj.drivers) { store.set('sff1.season2025', obj); edToast('Temporada 2025 importada!'); route(); } } catch (err) { edToast('JSON inválido', true); } };
    fr.readAsText(f);
  });
  $('#s25Reset')?.addEventListener('click', () => { store.del('sff1.season2025'); edToast('Temporada 2025 restaurada!'); route(); });
  const sel = $('#natCountrySel');
  if (sel) sel.addEventListener('change', () => {
    location.hash = sel.value ? `#/paises-temporada/pais/${encodeURIComponent(sel.value)}` : '#/paises-temporada';
  });
}

function bindSearch(input, out) {
  const idx = [
    ...H.P.map(p => ({cat: 'Pilotos', label: `${pRaw(p)} (${p.nac})`, href: `#/piloto/${p.id}`})),
    ...H.C.map(c => ({cat: 'Construtores', label: c.nome, href: `#/construtor/${c.id}`})),
    ...H.E.map(e => ({cat: 'Motores', label: e.nome, href: `#/motor/${e.id}`})),
    ...H.G.map(g => ({cat: 'Grandes Prêmios', label: g.nome, href: `#/gp/${g.id}`})),
    ...Object.keys(X.N).map(c => ({cat: 'Nações', label: `${countryName(c)} (${c})`, href: `#/nacao/${c}`})),
    {cat: 'Base', label: 'Fórmula 2 / GP2 (1983–2024)', href: '#/f2'},
    {cat: 'Base', label: 'Fórmula 3 / GP3 Series (1984–2024)', href: '#/f3'},
    {cat: 'Base', label: 'Fórmula 4 Internacional (2005–2023)', href: '#/f4-internacional'},
    {cat: 'Base', label: 'Seletivas — F4 Regionais (Américas, Europa, AF-AS-OC)', href: '#/seletivas'},
    {cat: 'Arquivo', label: 'Patrocinadores da F1 (com uploader)', href: '#/patrocinadores'},
    {cat: 'Jornal', label: 'Fantasy F1 News · Silly Season 2025', href: '#/jornal'}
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
    const hRaw = await r.json();
    X.origH = JSON.stringify(hRaw);
    let dRaw = null;
    try { if (rd && rd.ok) dRaw = await rd.json(); } catch (e) { dRaw = null; }
    X.origD = dRaw ? JSON.stringify(dRaw) : null;
    const savedH = store.get('sff1.edit.H', null);
    const savedD = store.get('sff1.edit.D', null);
    D = savedD || dRaw;
    X.dirtyH = Boolean(savedH);
    X.dirtyD = Boolean(savedD);
    index(savedH || hRaw);
    $('#leagueSeason').textContent = `1950–${X.lastYear.ano}`;
    $('#leagueUpdated').textContent = `${H.P.length} pilotos · ${H.G.length} GPs`;
    route();
  } catch (e) { $('#content').innerHTML = `<div class="empty">Não foi possível carregar data/historia.json.<br><small>${esc(e.message)}</small></div>`; }
});
})();
