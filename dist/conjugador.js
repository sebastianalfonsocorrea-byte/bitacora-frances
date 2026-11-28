// Conjugador de francés: genera todas las formas a partir de un modelo (plantilla por terminación)
// y unos pocos datos del verbo (content/verbos/verbos.json). Sin DOM: se usa en la app, en los
// scripts de construcción y en los tests.

export const PERSONAS = ['je', 'tu', 'il', 'nous', 'vous', 'ils'];
export const PERSONA_LABEL = ['je', 'tu', 'il / elle / on', 'nous', 'vous', 'ils / elles'];
export const TIEMPOS = [
  { id: 'present', label: 'Présent', es: 'Presente', nivel: 'A1' },
  { id: 'passe_compose', label: 'Passé composé', es: 'Pretérito perfecto / indefinido', nivel: 'A1' },
  { id: 'futur_proche', label: 'Futur proche', es: 'Futuro próximo (ir a + infinitivo)', nivel: 'A1' },
  { id: 'passe_recent', label: 'Passé récent', es: 'Pasado reciente (acabar de + infinitivo)', nivel: 'A1' },
  { id: 'imparfait', label: 'Imparfait', es: 'Pretérito imperfecto', nivel: 'A2' },
  { id: 'futur_simple', label: 'Futur simple', es: 'Futuro simple', nivel: 'A2' },
  { id: 'imperatif', label: 'Impératif', es: 'Imperativo', nivel: 'A2' },
  { id: 'conditionnel', label: 'Conditionnel présent', es: 'Condicional simple', nivel: 'A2' },
  { id: 'plus_que_parfait', label: 'Plus-que-parfait', es: 'Pluscuamperfecto', nivel: 'B1' },
  { id: 'subjonctif', label: 'Subjonctif présent', es: 'Presente de subjuntivo', nivel: 'B1' },
  { id: 'gerondif', label: 'Gérondif', es: 'Gerundio (en + -ant)', nivel: 'B1' }
];
export const TIEMPO = Object.fromEntries(TIEMPOS.map(t => [t.id, t]));
export const IMPERATIVO_PERSONAS = [1, 3, 4];

const END_IMPARFAIT = ['ais', 'ais', 'ait', 'ions', 'iez', 'aient'];
const END_FUTUR = ['ai', 'as', 'a', 'ons', 'ez', 'ont'];
const END_SUBJ = ['e', 'es', 'e', 'ions', 'iez', 'ent'];
const MUTE = [0, 1, 2, 5]; // personas con terminación muda en presente y subjuntivo

const VOWEL = /^[aeiouyàâäéèêëîïôöûùüœæh]/i;
const startsVowel = (w, verb) => VOWEL.test(w) && !(verb?.hAspire && /^h/i.test(w));
const strip = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '');

// ---------- utilidades para los modelos ----------
const er = r => [r + 'e', r + 'es', r + 'e', r + 'ons', r + 'ez', r + 'ent'];
const cap6 = (a, b, c, d, e, f) => [a, b, c, d, e, f];

// e muda → è (acheter, lever) o é → è (préférer) en la última sílaba de la raíz
const graveLast = root => root.replace(/[eé]([^aeiouyéèê]+)$/, 'è$1');
// doble consonante final (appeler → appell, jeter → jett)
const doubleLast = root => root + root.slice(-1);
// y → i (payer, employer, essuyer)
const yToI = root => root.replace(/y$/, 'i');

function mutePresent(root, mute) {
  const f = er(root);
  return f.map((x, i) => (MUTE.includes(i) ? mute + x.slice(root.length) : x));
}

// Cada modelo recibe la raíz (infinitivo sin la terminación `ending`) y devuelve:
// pres[6], pp, fut (raíz del futuro), y opcionalmente imp (raíz del imperfecto), subj[6] o subjStems [s1, s2],
// imper[3], ppres, persons (personas válidas, p. ej. verbos impersonales).
export const MODELOS = {
  // ----- 1.er grupo -----
  aimer: { ending: 'er', grupo: 1, nota: 'Regular en -er', build: r => ({ pres: er(r), pp: r + 'é', fut: r + 'er' }) },
  manger: { ending: 'ger', grupo: 1, nota: '-ger: nous mangeons (la g conserva el sonido suave ante a/o)', build: r => { const s = r + 'g'; const p = er(s); p[3] = s + 'eons'; return { pres: p, pp: s + 'é', fut: s + 'er' }; } },
  commencer: { ending: 'cer', grupo: 1, nota: '-cer: nous commençons (ç ante a/o)', build: r => { const p = er(r + 'c'); p[3] = r + 'çons'; return { pres: p, pp: r + 'cé', fut: r + 'cer' }; } },
  appeler: { ending: 'er', grupo: 1, nota: 'Dobla la consonante ante e muda: j\'appelle, nous appelons', build: r => ({ pres: mutePresent(r, doubleLast(r)), pp: r + 'é', fut: doubleLast(r) + 'er' }) },
  acheter: { ending: 'er', grupo: 1, nota: 'e → è ante e muda: j\'achète, nous achetons', build: r => ({ pres: mutePresent(r, graveLast(r)), pp: r + 'é', fut: graveLast(r) + 'er' }) },
  preferer: { ending: 'er', grupo: 1, nota: 'é → è ante e muda: je préfère, nous préférons', build: r => ({ pres: mutePresent(r, graveLast(r)), pp: r + 'é', fut: r + 'er' }) },
  payer: { ending: 'yer', grupo: 1, nota: 'y → i ante e muda: je paie, nous payons', build: r => ({ pres: mutePresent(r + 'y', yToI(r + 'y')), pp: r + 'yé', fut: r + 'ier' }) },
  envoyer: { ending: 'voyer', grupo: 1, nota: 'Como payer, pero futuro irregular: j\'enverrai', build: r => ({ pres: mutePresent(r + 'voy', r + 'voi'), pp: r + 'voyé', fut: r + 'verr' }) },
  aller: { ending: 'aller', grupo: 3, nota: 'Irregular (único verbo en -er irregular)', build: () => ({ pres: cap6('vais', 'vas', 'va', 'allons', 'allez', 'vont'), pp: 'allé', fut: 'ir', subjStems: ['aill', 'all'] }) },
  // ----- 2.º grupo -----
  finir: { ending: 'ir', grupo: 2, nota: 'Regular en -ir (2.º grupo): nous finissons', build: r => ({ pres: cap6(r + 'is', r + 'is', r + 'it', r + 'issons', r + 'issez', r + 'issent'), pp: r + 'i', fut: r + 'ir' }) },
  // ----- 3.er grupo -----
  vendre: { ending: 're', grupo: 3, nota: 'Regular en -re: il vend (sin t), vendu', build: r => ({ pres: cap6(r + 's', r + 's', r, r + 'ons', r + 'ez', r + 'ent'), pp: r + 'u', fut: r + 'r' }) },
  prendre: { ending: 'prendre', grupo: 3, nota: 'Como prendre: nous prenons, ils prennent, pris', build: r => ({ pres: cap6(r + 'prends', r + 'prends', r + 'prend', r + 'prenons', r + 'prenez', r + 'prennent'), pp: r + 'pris', fut: r + 'prendr' }) },
  mettre: { ending: 'mettre', grupo: 3, nota: 'Como mettre: je mets, mis', build: r => ({ pres: cap6(r + 'mets', r + 'mets', r + 'met', r + 'mettons', r + 'mettez', r + 'mettent'), pp: r + 'mis', fut: r + 'mettr' }) },
  battre: { ending: 'battre', grupo: 3, nota: 'Como battre: je bats, battu', build: r => ({ pres: cap6(r + 'bats', r + 'bats', r + 'bat', r + 'battons', r + 'battez', r + 'battent'), pp: r + 'battu', fut: r + 'battr' }) },
  // partir, sortir, sentir, mentir, dormir, servir: raíz + consonante + ir; pierden la consonante en singular
  partir: { ending: 'ir', grupo: 3, nota: 'Como partir: pierde la consonante en singular (je pars, nous partons)', build: r => { const c = r.slice(-1), b = r.slice(0, -1); return { pres: cap6(b + 's', b + 's', b + 't', r + 'ons', r + 'ez', r + 'ent'), pp: r + 'i', fut: r + 'ir' }; } },
  ouvrir: { ending: 'rir', grupo: 3, nota: 'Como ouvrir: se conjuga como un verbo en -er en presente; participio en -ert', build: r => ({ pres: er(r + 'r'), pp: r + 'ert', fut: r + 'rir' }) },
  venir: { ending: 'enir', grupo: 3, nota: 'Como venir / tenir: je viens, ils viennent, futuro viendr-', build: r => ({ pres: cap6(r + 'iens', r + 'iens', r + 'ient', r + 'enons', r + 'enez', r + 'iennent'), pp: r + 'enu', fut: r + 'iendr' }) },
  connaitre: { ending: 'aître', grupo: 3, nota: 'Como connaître: il connaît, nous connaissons, connu', build: r => ({ pres: cap6(r + 'ais', r + 'ais', r + 'aît', r + 'aissons', r + 'aissez', r + 'aissent'), pp: r + 'u', fut: r + 'aîtr' }) },
  naitre: { ending: 'naître', grupo: 3, nota: 'Irregular: participio né', build: r => ({ pres: cap6(r + 'nais', r + 'nais', r + 'naît', r + 'naissons', r + 'naissez', r + 'naissent'), pp: r + 'né', fut: r + 'naîtr' }) },
  conduire: { ending: 'uire', grupo: 3, nota: 'Como conduire: nous conduisons, conduit', build: r => ({ pres: cap6(r + 'uis', r + 'uis', r + 'uit', r + 'uisons', r + 'uisez', r + 'uisent'), pp: r + 'uit', fut: r + 'uir' }) },
  craindre: { ending: 'ndre', grupo: 3, nota: 'Verbos en -aindre/-eindre/-oindre: nous craignons, craint', build: r => ({ pres: cap6(r + 'ns', r + 'ns', r + 'nt', r + 'gnons', r + 'gnez', r + 'gnent'), pp: r + 'nt', fut: r + 'ndr' }) },
  recevoir: { ending: 'cevoir', grupo: 3, nota: 'Como recevoir: je reçois, ils reçoivent, reçu', build: r => ({ pres: cap6(r + 'çois', r + 'çois', r + 'çoit', r + 'cevons', r + 'cevez', r + 'çoivent'), pp: r + 'çu', fut: r + 'cevr' }) },
  ecrire: { ending: 'crire', grupo: 3, nota: 'Como écrire: nous écrivons, écrit', build: r => ({ pres: cap6(r + 'cris', r + 'cris', r + 'crit', r + 'crivons', r + 'crivez', r + 'crivent'), pp: r + 'crit', fut: r + 'crir' }) },
  rire: { ending: 'rire', grupo: 3, nota: 'Como rire: nous rions, ri', build: r => ({ pres: cap6(r + 'ris', r + 'ris', r + 'rit', r + 'rions', r + 'riez', r + 'rient'), pp: r + 'ri', fut: r + 'rir' }) },
  suivre: { ending: 'suivre', grupo: 3, nota: 'Irregular: je suis (igual que être), suivi', build: r => ({ pres: cap6(r + 'suis', r + 'suis', r + 'suit', r + 'suivons', r + 'suivez', r + 'suivent'), pp: r + 'suivi', fut: r + 'suivr' }) },
  vivre: { ending: 'vivre', grupo: 3, nota: 'Irregular: je vis, vécu', build: r => ({ pres: cap6(r + 'vis', r + 'vis', r + 'vit', r + 'vivons', r + 'vivez', r + 'vivent'), pp: r + 'vécu', fut: r + 'vivr' }) },
  lire: { ending: 'lire', grupo: 3, nota: 'Irregular: nous lisons, lu', build: r => ({ pres: cap6(r + 'lis', r + 'lis', r + 'lit', r + 'lisons', r + 'lisez', r + 'lisent'), pp: r + 'lu', fut: r + 'lir' }) },
  dire: { ending: 'dire', grupo: 3, nota: 'Irregular: vous dites, dit', build: r => ({ pres: cap6(r + 'dis', r + 'dis', r + 'dit', r + 'disons', r + 'dites', r + 'disent'), pp: r + 'dit', fut: r + 'dir' }) },
  plaire: { ending: 'plaire', grupo: 3, nota: 'Irregular: il plaît, plu', build: r => ({ pres: cap6(r + 'plais', r + 'plais', r + 'plaît', r + 'plaisons', r + 'plaisez', r + 'plaisent'), pp: r + 'plu', fut: r + 'plair' }) },
  croire: { ending: 'croire', grupo: 3, nota: 'Irregular: nous croyons, cru', build: r => ({ pres: cap6(r + 'crois', r + 'crois', r + 'croit', r + 'croyons', r + 'croyez', r + 'croient'), pp: r + 'cru', fut: r + 'croir' }) },
  voir: { ending: 'voir', grupo: 3, nota: 'Irregular: nous voyons, vu, futuro verr-', build: r => ({ pres: cap6(r + 'vois', r + 'vois', r + 'voit', r + 'voyons', r + 'voyez', r + 'voient'), pp: r + 'vu', fut: r + 'verr' }) },
  boire: { ending: 'boire', grupo: 3, nota: 'Irregular: nous buvons, ils boivent, bu', build: r => ({ pres: cap6(r + 'bois', r + 'bois', r + 'boit', r + 'buvons', r + 'buvez', r + 'boivent'), pp: r + 'bu', fut: r + 'boir' }) },
  courir: { ending: 'courir', grupo: 3, nota: 'Irregular: je cours, couru, futuro courr-', build: r => ({ pres: cap6(r + 'cours', r + 'cours', r + 'court', r + 'courons', r + 'courez', r + 'courent'), pp: r + 'couru', fut: r + 'courr' }) },
  mourir: { ending: 'mourir', grupo: 3, nota: 'Irregular: je meurs, mort, futuro mourr-', build: r => ({ pres: cap6(r + 'meurs', r + 'meurs', r + 'meurt', r + 'mourons', r + 'mourez', r + 'meurent'), pp: r + 'mort', fut: r + 'mourr' }) },
  faire: { ending: 'faire', grupo: 3, nota: 'Irregular: vous faites, ils font, fait, futuro fer-', build: r => ({ pres: cap6(r + 'fais', r + 'fais', r + 'fait', r + 'faisons', r + 'faites', r + 'font'), pp: r + 'fait', fut: r + 'fer', subjStems: [r + 'fass', r + 'fass'] }) },
  devoir: { ending: 'devoir', grupo: 3, nota: 'Irregular: je dois, dû, futuro devr-', build: r => ({ pres: cap6(r + 'dois', r + 'dois', r + 'doit', r + 'devons', r + 'devez', r + 'doivent'), pp: r + 'dû', fut: r + 'devr' }) },
  pouvoir: { ending: 'pouvoir', grupo: 3, nota: 'Irregular: je peux, pu, futuro pourr-, subjuntivo puiss-', build: r => ({ pres: cap6(r + 'peux', r + 'peux', r + 'peut', r + 'pouvons', r + 'pouvez', r + 'peuvent'), pp: r + 'pu', fut: r + 'pourr', subjStems: [r + 'puiss', r + 'puiss'], imper: null }) },
  vouloir: { ending: 'vouloir', grupo: 3, nota: 'Irregular: je veux, voulu, futuro voudr-, subjuntivo veuill-', build: r => ({ pres: cap6(r + 'veux', r + 'veux', r + 'veut', r + 'voulons', r + 'voulez', r + 'veulent'), pp: r + 'voulu', fut: r + 'voudr', subjStems: [r + 'veuill', r + 'voul'], imper: [r + 'veuille', r + 'veuillons', r + 'veuillez'] }) },
  savoir: { ending: 'savoir', grupo: 3, nota: 'Irregular: je sais, su, futuro saur-, subjuntivo sach-', build: r => ({ pres: cap6(r + 'sais', r + 'sais', r + 'sait', r + 'savons', r + 'savez', r + 'savent'), pp: r + 'su', fut: r + 'saur', subjStems: [r + 'sach', r + 'sach'], imper: [r + 'sache', r + 'sachons', r + 'sachez'], ppres: r + 'sachant' }) },
  valoir: { ending: 'valoir', grupo: 3, nota: 'Irregular: il vaut, valu, futuro vaudr-', build: r => ({ pres: cap6(r + 'vaux', r + 'vaux', r + 'vaut', r + 'valons', r + 'valez', r + 'valent'), pp: r + 'valu', fut: r + 'vaudr', subjStems: [r + 'vaill', r + 'val'] }) },
  asseoir: { ending: 'asseoir', grupo: 3, nota: 'Irregular: je m\'assieds, nous nous asseyons, assis', build: r => ({ pres: cap6(r + 'assieds', r + 'assieds', r + 'assied', r + 'asseyons', r + 'asseyez', r + 'asseyent'), pp: r + 'assis', fut: r + 'assiér' }) },
  falloir: { ending: 'falloir', grupo: 3, nota: 'Impersonal: il faut, fallu', build: () => ({ pres: cap6(null, null, 'faut', null, null, null), pp: 'fallu', fut: 'faudr', imp: 'fall', subj: cap6(null, null, 'faille', null, null, null), imper: null, ppres: null, persons: [2] }) },
  pleuvoir: { ending: 'pleuvoir', grupo: 3, nota: 'Impersonal: il pleut, plu', build: () => ({ pres: cap6(null, null, 'pleut', null, null, null), pp: 'plu', fut: 'pleuvr', imp: 'pleuv', subj: cap6(null, null, 'pleuve', null, null, null), imper: null, ppres: 'pleuvant', persons: [2] }) },
  etre: { ending: 'être', grupo: 3, nota: 'Irregular (auxiliar)', build: () => ({ pres: cap6('suis', 'es', 'est', 'sommes', 'êtes', 'sont'), pp: 'été', fut: 'ser', imp: 'ét', subj: cap6('sois', 'sois', 'soit', 'soyons', 'soyez', 'soient'), imper: ['sois', 'soyons', 'soyez'], ppres: 'étant' }) },
  avoir: { ending: 'avoir', grupo: 3, nota: 'Irregular (auxiliar)', build: () => ({ pres: cap6('ai', 'as', 'a', 'avons', 'avez', 'ont'), pp: 'eu', fut: 'aur', subj: cap6('aie', 'aies', 'ait', 'ayons', 'ayez', 'aient'), imper: ['aie', 'ayons', 'ayez'], ppres: 'ayant' }) }
};

// ---------- verbo ----------
export function parseInf(inf) {
  const m = /^(se |s')(.+)$/.exec(inf);
  return m ? { base: m[2], pron: true } : { base: inf, pron: false };
}
export function slug(inf) {
  return strip(inf).toLowerCase().replace(/'/g, '-').replace(/\s+/g, '-');
}

const cache = new Map();
export function stems(verb) {
  const key = verb.inf + '|' + verb.modelo;
  if (cache.has(key)) return cache.get(key);
  const model = MODELOS[verb.modelo];
  if (!model) throw Error(`Modelo desconocido «${verb.modelo}» en ${verb.inf}`);
  const { base } = parseInf(verb.inf);
  if (!base.endsWith(model.ending)) throw Error(`${verb.inf} no termina en «${model.ending}» (modelo ${verb.modelo})`);
  const s = model.build(base.slice(0, base.length - model.ending.length));
  const out = { ...s, ...(verb.override || {}) };
  out.persons = out.persons || [0, 1, 2, 3, 4, 5];
  if (!out.imp) out.imp = out.pres[3].slice(0, -3); // nous -ons → raíz del imperfecto
  if (!out.subj) {
    const [s1, s2] = out.subjStems || [out.pres[5].slice(0, -3), out.pres[3].slice(0, -3)];
    out.subj = END_SUBJ.map((e, i) => join(i === 3 || i === 4 ? s2 : s1, e));
  }
  if (out.imper === undefined) {
    const tu = out.pres[1];
    // -er (y ouvrir, aller…): tu sin -s
    out.imper = [/es$/.test(tu) || tu === 'vas' ? tu.slice(0, -1) : tu, out.pres[3], out.pres[4]];
  }
  if (out.ppres === undefined) out.ppres = out.imp + 'ant';
  cache.set(key, out);
  return out;
}

// ---------- ortografía y elisión ----------
// Ajusta la raíz ante la terminación: mange+ions → mangions, commenç+iez → commenciez
function join(stem, ending) {
  if (/^[ie]/.test(ending)) {
    if (stem.endsWith('ge')) return stem.slice(0, -1) + ending;
    if (stem.endsWith('ç')) return stem.slice(0, -1) + 'c' + ending;
  }
  return stem + ending;
}
const REFLEX = ['me', 'te', 'se', 'nous', 'vous', 'se'];
const AUX = {
  avoir: { pres: ['ai', 'as', 'a', 'avons', 'avez', 'ont'], imp: ['avais', 'avais', 'avait', 'avions', 'aviez', 'avaient'] },
  etre: { pres: ['suis', 'es', 'est', 'sommes', 'êtes', 'sont'], imp: ['étais', 'étais', 'était', 'étions', 'étiez', 'étaient'] }
};
const ALLER = ['vais', 'vas', 'va', 'allons', 'allez', 'vont'];
const VENIR = ['viens', 'viens', 'vient', 'venons', 'venez', 'viennent'];
function withReflex(p, words, verb) {
  const r = REFLEX[p];
  if ((r === 'me' || r === 'te' || r === 'se') && startsVowel(words, verb)) return r[0] + "'" + words;
  return r + ' ' + words;
}
function subjectFor(p, form, verb, que = false) {
  let s = PERSONAS[p];
  if (p === 0 && startsVowel(form, verb)) s = "j'";
  if (que) s = (/^[ie]/.test(s) ? "qu'" : 'que ') + s;
  return s;
}
export const full = e => (e.subj ? (e.subj.endsWith("'") ? e.subj + e.form : e.subj + ' ' + e.form) : e.form);

// Participio concordado: variantes aceptables según persona (masculino/femenino, singular/plural)
function ppVariants(pp, p) {
  const fem = pp + 'e';
  const plural = w => (w.endsWith('s') ? w : w + 's');
  if (p === 4) return [pp, fem, plural(pp), plural(fem)]; // vous (de cortesía o plural)
  if (p >= 3) return [plural(pp), plural(fem)];
  return [pp, fem];
}

export function auxOf(verb) {
  const { pron } = parseInf(verb.inf);
  if (pron) return 'etre';
  return verb.aux === 'ambos' ? 'etre' : verb.aux;
}

// Formas de un tiempo: array de 6 entradas (null si la persona no existe) con
// {subj, form, alt:[formas alternativas aceptables]}. El gérondif devuelve una sola entrada.
const conjCache = new Map();
export function conjugate(verb, tiempo) {
  const ck = verb.inf + '|' + verb.modelo + '|' + verb.aux + '|' + tiempo;
  if (!conjCache.has(ck)) conjCache.set(ck, conjugateRaw(verb, tiempo));
  return conjCache.get(ck);
}
function conjugateRaw(verb, tiempo) {
  const st = stems(verb);
  const { base, pron } = parseInf(verb.inf);
  const out = [null, null, null, null, null, null];
  const has = p => st.persons.includes(p);
  // -ayer (payer, essayer) admite también la forma regular: je paye / je paie
  const altVerb = verb.modelo === 'payer' && /ayer$/.test(base) ? { ...verb, modelo: 'aimer' } : null;
  const simple = (forms, que = false) => {
    const alts = altVerb ? conjugate(altVerb, tiempo) : null;
    for (let p = 0; p < 6; p++) {
      if (!has(p) || forms[p] == null) continue;
      const form = pron ? withReflex(p, forms[p], verb) : forms[p];
      const alt = alts?.[p] && alts[p].form !== form ? [alts[p].form] : [];
      out[p] = { subj: subjectFor(p, form, verb, que), form, alt };
    }
    return out;
  };
  const compound = auxForms => {
    const aux = auxOf(verb);
    for (let p = 0; p < 6; p++) {
      if (!has(p)) continue;
      const a = AUX[aux][auxForms][p];
      const variants = aux === 'etre' ? ppVariants(st.pp, p) : [st.pp];
      const make = pp => (pron ? withReflex(p, a + ' ' + pp, verb) : a + ' ' + pp);
      const forms = variants.map(make);
      // verbos con auxiliar doble (passer, monter, sortir…): también se acepta avoir
      if (verb.aux === 'ambos' && !pron) forms.push(AUX.avoir[auxForms][p] + ' ' + st.pp);
      out[p] = { subj: subjectFor(p, forms[0], verb), form: forms[0], alt: forms.slice(1) };
    }
    return out;
  };
  const periphrasis = (helper, link) => {
    for (let p = 0; p < 6; p++) {
      if (!has(p)) continue;
      let inf = pron ? withReflex(p, base, verb) : base;
      if (link) inf = startsVowel(inf, verb) ? "d'" + inf : 'de ' + inf;
      const form = helper[p] + ' ' + inf;
      out[p] = { subj: subjectFor(p, form, verb), form, alt: [] };
    }
    return out;
  };
  switch (tiempo) {
    case 'present': return simple(st.pres);
    case 'imparfait': return simple(END_IMPARFAIT.map(e => join(st.imp, e)));
    case 'futur_simple': return simple(END_FUTUR.map(e => st.fut + e));
    case 'conditionnel': return simple(END_IMPARFAIT.map(e => st.fut + e));
    case 'subjonctif': return simple(st.subj, true);
    case 'passe_compose': return compound('pres');
    case 'plus_que_parfait': return compound('imp');
    case 'futur_proche': return periphrasis(ALLER, false);
    case 'passe_recent': return periphrasis(VENIR, true);
    case 'imperatif': {
      if (!st.imper) return out;
      const tonic = ['toi', 'nous', 'vous'];
      IMPERATIVO_PERSONAS.forEach((p, i) => {
        let form = st.imper[i];
        if (pron) form = form + '-' + tonic[i];
        out[p] = { subj: '', form, alt: [] };
      });
      return out;
    }
    case 'gerondif': {
      if (!st.ppres) return out;
      const pr = pron ? withReflex(3, st.ppres, verb).replace(/^nous /, 'se ').replace(/^se ([aeiouyéèêh])/i, "s'$1") : st.ppres;
      out[0] = { subj: '', form: 'en ' + pr, alt: [] };
      return out;
    }
    default: throw Error('Tiempo desconocido: ' + tiempo);
  }
}

export function participes(verb) {
  const st = stems(verb);
  return { pp: st.pp, ppres: st.ppres };
}

export function conjugateAll(verb) {
  return Object.fromEntries(TIEMPOS.map(t => [t.id, conjugate(verb, t.id)]));
}

// Elementos practicables: verbo|tiempo|persona (para la repetición espaciada)
export const itemKey = (inf, tiempo, p) => `${inf}|${tiempo}|${p}`;
export function items(verb, tiempos = TIEMPOS.map(t => t.id)) {
  const list = [];
  for (const t of tiempos) conjugate(verb, t).forEach((e, p) => { if (e) list.push(itemKey(verb.inf, t, p)); });
  return list;
}

// ---------- corrección de respuestas escritas ----------
export function normalize(s) {
  return String(s ?? '').toLowerCase().replace(/[’`´]/g, "'").replace(/\s+/g, ' ').replace(/\s*'\s*/g, "'").replace(/\s*-\s*/g, '-').trim();
}
// Devuelve 'ok' (exacta), 'casi' (solo fallan acentos) o 'mal'.
export function grade(entry, answer) {
  const accepted = [entry.form, ...entry.alt].map(normalize);
  let a = normalize(answer);
  // si escribe también el sujeto («je mange», «que je fasse»), se quita
  const subj = normalize(entry.subj);
  if (subj && (a.startsWith(subj + ' ') || (subj.endsWith("'") && a.startsWith(subj)))) a = a.slice(subj.length).trim();
  if (!a) return 'mal';
  if (accepted.includes(a)) return 'ok';
  if (accepted.map(strip).includes(strip(a))) return 'casi';
  return 'mal';
}
