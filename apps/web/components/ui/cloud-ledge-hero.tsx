import * as React from 'react';

/**
 * Alpine Horizon Opening Hero for AWIS Avalanche Treasury
 * Multi-layer pointer-parallax nocturnal Alpine scene using local assets:
 * starry moonlit sea of clouds (/alpine-sky.jpg) behind a giant interactive italic Fraunces word,
 * with a transparent-sky obsidian granite Alpine peak cutout (/alpine-ridge.png) rising in front
 * for genuine 3D depth separation. Letters lift, tilt, soften, and catch cool moonlight on hover.
 */

export interface CloudLedgeHeroProps {
  eyebrow?: string;
  word?: string;
  blurb?: string;
  ctaLabel?: string;
  ctaHref?: string;
  onCtaClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  noteHref?: string;
  onNoteClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  name?: string;
  note?: string;
  services?: string[];
  height?: string;
  asSectionHeading?: boolean;
  immediate?: boolean;
  id?: string;
  className?: string;
}

const PAL = {
  card: '#050608',
  ink: '#f2f4f8',
  soft: 'rgba(232,237,245,0.72)',
  bright: 'rgba(232,237,245,0.88)',
};

const INK_RGB = [226, 232, 242];
const LIGHT_RGB = [255, 255, 255];

export const ART_W = 1536;
export const ART_H = 1024;
export const BLEED = 28;

/** Exact 48-column topmost opaque rock y-coordinates measured from /alpine-ridge.png (1536x1024). */
export const LAND = [
  503, 497, 487, 464, 451, 399, 395, 386, 386, 393, 404, 419, 422, 446, 470, 522, 537, 556, 537, 544, 564, 561, 574,
  601, 623, 639, 644, 659, 670, 678, 705, 727, 739, 782, 787, 817, 827, 835, 815, 768, 753, 752, 751, 751, 754, 752,
  731, 728,
];

/** Main left Alpine peak columns allowed to rise slightly over the lower baseline of the giant word. */
export const PEAK_COLS = [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
export const MOON = { x: 1110, y: 318 };
export const TEXT_GAP = 14;

export interface TextRect {
  l: number;
  r: number;
  t: number;
  b: number;
}

export function mode(w: number) {
  return w < 600 ? 'phone' : w < 760 ? 'compact' : 'wide';
}

export function artBox(w: number, h: number, text: TextRect[] = [], footLine = h) {
  const cover = Math.max((w + 2 * BLEED) / ART_W, (h + 2 * BLEED) / ART_H);
  const col = ART_W / LAND.length;
  let drop = 0;
  let s = cover;
  let x = 0;
  let y = 0;
  const place = () => {
    s = Math.max(cover, (h + 2 * BLEED + drop) / ART_H);
    y = h + BLEED + drop - ART_H * s;
    x = mode(w) === 'phone' ? w * 0.32 - 360 * s : (w - ART_W * s) / 2;
    x = Math.min(-BLEED, Math.max(w + BLEED - ART_W * s, x));
  };
  place();
  for (let pass = 0; pass < 60; pass++) {
    let need = 0;
    text.forEach((t, k) => {
      const i0 = Math.max(0, Math.floor((t.l - x) / s / col));
      const i1 = Math.min(LAND.length - 1, Math.floor((t.r - x) / s / col));
      for (let i = i0; i <= i1; i++) {
        // Allow the tallest granite peak silhouette to overlap the bottom ~26% of the word for crisp readability + 3D depth
        const floor = k === 0 && PEAK_COLS.indexOf(i) >= 0 ? t.t + (t.b - t.t) * 0.74 : t.b + TEXT_GAP;
        need = Math.max(need, floor - (y + LAND[i] * s));
      }
    });
    if (need < 0.5) break;
    drop += need;
    place();
  }
  const maxDrop = drop - Math.max(0, y + 840 * s - footLine);
  if (maxDrop < drop) {
    drop = Math.max(0, maxDrop);
    place();
  }
  return { s, x, y, w: ART_W * s, h: ART_H * s, drop };
}

export function wordSize(w: number, h: number) {
  const m = mode(w);
  if (m === 'phone') return Math.min(0.195 * w, 0.28 * h);
  if (m === 'compact') return Math.min(0.15 * w, 0.28 * h);
  return Math.min(0.172 * w, 0.33 * h, (0.33 * h * 2.1 * h) / w);
}

export function lift(d: number) {
  return Math.exp(-d * d * 1.6);
}

export function easeFor(dt: number, k: number) {
  return 1 - Math.pow(1 - k, Math.min(dt, 64) / 16.67);
}

const GRAIN =
  'url("data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' width=\'180\' height=\'180\'><filter id=\'n\'><feTurbulence type=\'fractalNoise\' baseFrequency=\'.85\' numOctaves=\'2\' stitchTiles=\'stitch\'/><feColorMatrix values=\'0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .5 0\'/></filter><rect width=\'100%25\' height=\'100%25\' filter=\'url(%23n)\'/></svg>")';

const EASE = 'cubic-bezier(.22,.61,.36,1)';

const CSS = [
  '.cle-root{container-type:size;position:relative;overflow:hidden;font-family:"Plus Jakarta Sans",ui-sans-serif,system-ui,sans-serif;-webkit-font-smoothing:antialiased}',
  '.cle-root *{box-sizing:border-box}',
  '.cle-root img{max-width:none}',
  '.cle-card{position:absolute;inset:0;overflow:hidden;container-type:size;isolation:isolate}',
  '.cle-l{position:absolute;left:0;top:0;will-change:transform}',
  '.cle-l img{position:absolute;left:0;top:0;display:block;user-select:none;-webkit-user-drag:none}',
  '.cle-sky-img{filter:contrast(1.12) brightness(.94) saturate(1.08)}',
  '.cle-ridge-img{filter:contrast(1.16) brightness(.96) drop-shadow(0 -18px 36px rgba(0,0,0,.72))}',
  '.cle-drift{position:absolute;inset:0}',
  '.cle-mist{position:absolute;inset:0;pointer-events:none;mix-blend-mode:screen}',
  '.cle-mist i{position:absolute;display:block;border-radius:50%;width:72cqw;height:28cqh;left:36cqw;top:50cqh;background:radial-gradient(closest-side,rgba(232,65,66,.16),rgba(232,65,66,0))}',
  '.cle-mist i+i{width:54cqw;height:22cqh;left:54cqw;top:64cqh;background:radial-gradient(closest-side,rgba(166,196,245,.15),rgba(166,196,245,0))}',
  '.cle-moon-glow{position:absolute;border-radius:50%;pointer-events:none;mix-blend-mode:screen}',
  '.cle-moon-glow i{position:absolute;inset:0;display:block;border-radius:50%;background:radial-gradient(closest-side,rgba(255,220,220,.42),rgba(232,65,66,.16) 44%,rgba(120,158,224,0) 78%)}',
  '.cle-topo{position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible;pointer-events:none;opacity:.34}',
  '.cle-topo path{fill:none;stroke:rgba(255,255,255,.32);stroke-width:1px;vector-effect:non-scaling-stroke;stroke-dasharray:4 6}',
  '.cle-grain{position:absolute;inset:-60px;pointer-events:none;opacity:.14;mix-blend-mode:overlay;background-image:' + GRAIN + '}',
  '.cle-vig{position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse 68% 48% at 76% 24%,rgba(232,65,66,.12),transparent 62%),linear-gradient(to bottom,#06070a 0%,rgba(6,7,10,.56) 8%,rgba(6,7,10,0) 20%),linear-gradient(to top,rgba(6,7,10,.96) 0%,rgba(6,7,10,.68) clamp(44px,10cqh,96px),rgba(6,7,10,0) clamp(120px,24cqh,240px))}',
  '.cle-grid{position:absolute;inset:0;display:grid;padding:max(96px,6.8cqw) clamp(20px,3.6cqw,60px) clamp(18px,2.8cqw,38px);grid-template-columns:minmax(0,1fr) auto;grid-template-rows:auto auto minmax(0,1fr) auto;grid-template-areas:\'head side\' \'head side\' \'. .\' \'foot foot\';column-gap:clamp(20px,4cqw,72px);pointer-events:none;color:' + PAL.ink + '}',
  '.cle-ghost{visibility:hidden}',
  '.cle-head{grid-area:head;align-self:start;justify-self:start;min-width:0}',
  '.cle-eyebrow{display:inline-flex;align-items:center;gap:8px;margin:0 0 .55em;font-family:"JetBrains Mono",ui-monospace,monospace;font-size:clamp(10.5px,0.92cqw,12.5px);font-weight:600;letter-spacing:.14em;line-height:1.3;color:#ff9b9c;text-shadow:0 2px 14px rgba(0,0,0,.85)}',
  '.cle-eyebrow::before{content:"";width:7px;height:7px;border-radius:50%;background:#e84142;box-shadow:0 0 12px rgba(232,65,66,.85);flex-shrink:0}',
  '.cle-word{margin:0;font-family:Fraunces,"Instrument Serif",Georgia,serif;font-style:italic;font-weight:340;font-size:var(--cle-ws,min(17.2cqw,33cqh));line-height:.9;letter-spacing:-.025em;white-space:nowrap;font-variation-settings:\'opsz\' 144,\'SOFT\' 0,\'WONK\' 1;color:' + PAL.ink + ';text-shadow:0 16px 48px rgba(0,0,0,.6)}',
  '.cle-ch{display:inline-block}',
  '.cle-ci{display:inline-block;will-change:transform}',
  '.cle-side{grid-area:side;justify-self:end;align-self:end;display:flex;flex-direction:column;align-items:flex-start;gap:clamp(14px,1.4cqw,20px);max-width:min(34ch,31cqw);padding-bottom:6px}',
  '.cle-blurb{margin:0;font-size:clamp(13px,1.1cqw,15px);line-height:1.58;color:rgba(244,246,251,.92);text-shadow:0 2px 20px rgba(0,0,0,.88)}',
  '.cle-cta{pointer-events:auto;display:inline-flex;align-items:center;gap:.65em;padding:.9em 1.25em .9em 1.45em;border-radius:999px;background:#ffffff;color:#050608;font-size:clamp(13px,1.02cqw,14.5px);font-weight:600;letter-spacing:-.01em;text-decoration:none;line-height:1;box-shadow:0 12px 32px -10px rgba(255,255,255,.38);transition:background-color .35s ' + EASE + ',box-shadow .35s ' + EASE + ',transform .3s ' + EASE + '}',
  '.cle-cta svg{width:1.05em;height:1.05em;transition:transform .35s ' + EASE + '}',
  '.cle-cta:hover{background:#eef2f8;transform:translateY(-2px);box-shadow:0 0 0 6px rgba(255,255,255,.12),0 16px 36px -10px rgba(255,255,255,.52)}',
  '.cle-cta:hover svg{transform:translateX(3px)}',
  '.cle-cta:focus-visible{outline:2px solid #ffffff;outline-offset:3px}',
  '.cle-foot{grid-area:foot;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;column-gap:16px;padding-top:16px;border-top:1px solid rgba(255,255,255,.09);font-size:clamp(12px,0.98cqw,13.5px);line-height:1.2}',
  '.cle-brand{display:inline-flex;align-items:center;gap:10px;justify-self:start;font-weight:700;letter-spacing:-.02em;color:' + PAL.ink + '}',
  '.cle-brand em{font-family:"Instrument Serif",Georgia,serif;font-style:italic;font-weight:400;font-size:1.18em;color:rgba(232,237,245,.66);margin-left:1px}',
  '.cle-note{pointer-events:auto;justify-self:center;font-family:"JetBrains Mono",ui-monospace,monospace;font-size:.86em;letter-spacing:.03em;color:' + PAL.bright + ';transition:opacity .2s}',
  '.cle-note:hover{opacity:.72;text-decoration:underline}',
  '.cle-svc{justify-self:end;display:inline-flex;align-items:center;gap:.65em;font-family:"JetBrains Mono",ui-monospace,monospace;font-size:.84em;letter-spacing:.06em;text-transform:uppercase;color:rgba(232,237,245,.68);white-space:nowrap}',
  '.cle-svc i{width:3px;height:3px;border-radius:50%;background:currentColor;opacity:.75}',
  '@container (max-width:759px){.cle-note{display:none}.cle-svc{grid-column:2;justify-self:center}.cle-side{max-width:min(28ch,34cqw)}.cle-blurb{font-size:12.5px;line-height:1.48}}',
  '@container (max-width:599px){.cle-grid{grid-template-rows:auto auto minmax(0,1fr) auto;grid-template-areas:\'head head\' \'side side\' \'. .\' \'foot foot\'}.cle-side{justify-self:start;align-self:start;margin-top:18px;max-width:34ch}.cle-blurb{font-size:13.5px}.cle-svc{grid-column:3;justify-self:end}.cle-foot{grid-template-columns:auto 1fr auto}}',
  '.cle-root:not([data-ready=true]) .cle-in{opacity:0}',
  '@keyframes cle-fade{from{opacity:0}to{opacity:1}}',
  '@keyframes cle-up{from{opacity:0;transform:translateY(var(--rise,14px))}to{opacity:1;transform:translateY(0)}}',
  '@keyframes cle-drift{from{transform:translateX(-14px)}to{transform:translateX(14px)}}',
  '@keyframes cle-mist{from{transform:translateX(-5cqw)}to{transform:translateX(5cqw)}}',
  '@keyframes cle-breath{from{opacity:.52}to{opacity:1}}',
  '@keyframes cle-grain{0%{transform:translate(0,0)}25%{transform:translate(-23px,17px)}50%{transform:translate(19px,-29px)}75%{transform:translate(-11px,-13px)}100%{transform:translate(0,0)}}',
  '.cle-root[data-ready=true] .cle-in{animation:cle-up 1.05s ' + EASE + ' var(--d,0s) both}',
  '.cle-root[data-ready=true] .cle-fade{animation-name:cle-fade;animation-duration:1.3s}',
  '.cle-root[data-ready=true] .cle-drift{animation:cle-drift 26s ease-in-out -13s infinite alternate}',
  '.cle-root[data-ready=true] .cle-mist i{animation:cle-mist 19s ease-in-out infinite alternate}',
  '.cle-root[data-ready=true] .cle-mist i+i{animation-duration:27s;animation-direction:alternate-reverse}',
  '.cle-root[data-ready=true] .cle-moon-glow i{animation:cle-breath 4.4s ease-in-out 1.4s infinite alternate both}',
  '.cle-root[data-ready=true] .cle-grain{animation:cle-grain 1.2s steps(4) infinite}',
  '@media (prefers-reduced-motion:reduce){.cle-root .cle-in,.cle-root .cle-drift,.cle-root .cle-mist i,.cle-root .cle-moon-glow i,.cle-root .cle-grain{animation:none!important;opacity:1!important;transform:none!important}.cle-cta,.cle-cta svg{transition:none}}',
].join('\n');

const BEAT = { sky: 0, land: 0.25, eyebrow: 0.5, word: 0.72, glow: 0.95, blurb: 1.15, cta: 1.38, chrome: 1.55 };
const LETTER_STEP = 0.055;

function delay(s: number, rise?: string): React.CSSProperties {
  const st: Record<string, string> = { '--d': s.toFixed(2) + 's' };
  if (rise) st['--rise'] = rise;
  return st as React.CSSProperties;
}

function mix(t: number) {
  const c = INK_RGB.map((v, i) => Math.round(v + (LIGHT_RGB[i] - v) * t));
  return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
}

function Arrow() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M3 8h9.5M8.5 3.8 12.7 8l-4.2 4.2"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function CloudLedgeHero({
  eyebrow = 'AVALANCHE FUJİ · DİSPATCH ÜZERİNDE',
  word = 'hazine',
  blurb = 'Ödeme rezervini koruyan, net getiri farkı kanıtlanmadan fon taşımayan deterministik Web3 hazine yönlendirmesi.',
  ctaLabel = 'Launch App',
  ctaHref = '?testnet',
  onCtaClick,
  noteHref = '?app',
  onNoteClick,
  name = 'AWIS',
  note = 'Yerel EVM · 31337 Sandbox',
  services = ['rezerv', 'köprü', 'otomasyon'],
  height = 'min(100svh, 900px)',
  asSectionHeading = false,
  immediate = true,
  id,
  className = '',
}: CloudLedgeHeroProps) {
  const cardRef = React.useRef<HTMLDivElement | null>(null);
  const skyRef = React.useRef<HTMLDivElement | null>(null);
  const wordRef = React.useRef<HTMLDivElement | null>(null);
  const landRef = React.useRef<HTMLDivElement | null>(null);
  const lettersRef = React.useRef<(HTMLSpanElement | null)[]>([]);
  const pointer = React.useRef({ x: 0, y: 0, tx: 0, ty: 0, inside: false, last: -1e9 });

  const ghostRef = React.useRef<HTMLDivElement | null>(null);
  const sideRef = React.useRef<HTMLDivElement | null>(null);
  const footRef = React.useRef<HTMLDivElement | null>(null);

  const [size, setSize] = React.useState({ w: 0, h: 0, text: [] as TextRect[], foot: 0 });
  const [fontsReady, setFontsReady] = React.useState(false);
  const [loaded, setLoaded] = React.useState(0);
  const [imgTimeout, setImgTimeout] = React.useState(false);
  const [seen, setSeen] = React.useState(immediate);

  const letters = React.useMemo(() => Array.from(word), [word]);
  const box = size.w > 0 && size.text.length ? artBox(size.w, size.h, size.text, size.foot) : null;
  const ready = seen && fontsReady && (loaded >= 2 || imgTimeout) && box !== null;

  React.useEffect(() => {
    const el = cardRef.current;
    if (!el || seen) return;
    if (typeof IntersectionObserver === 'undefined') {
      setSeen(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.12 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [seen]);

  React.useEffect(() => {
    let done = false;
    const finish = () => {
      if (!done) {
        done = true;
        setFontsReady(true);
      }
    };
    const timer = window.setTimeout(finish, 1200);
    if (document.fonts && document.fonts.load) {
      Promise.all([
        document.fonts.load('italic 340 80px Fraunces', word),
        document.fonts.load('500 16px "Plus Jakarta Sans"', eyebrow),
      ]).then(finish, finish);
    } else {
      finish();
    }
    return () => {
      done = true;
      window.clearTimeout(timer);
    };
  }, [word, eyebrow]);

  React.useEffect(() => {
    const t = window.setTimeout(() => setImgTimeout(true), 2800);
    return () => window.clearTimeout(t);
  }, []);

  React.useEffect(() => {
    const el = cardRef.current;
    if (!el || !fontsReady) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--cle-ws', wordSize(r.width, r.height).toFixed(2) + 'px');
      const rel = (n: Element | null | undefined): TextRect => {
        const b = n ? n.getBoundingClientRect() : r;
        return { l: b.left - r.left, r: b.right - r.left, t: b.top - r.top, b: b.bottom - r.top };
      };
      const g = ghostRef.current;
      const text = [
        rel(g && g.querySelector('.cle-word')),
        rel(g && g.querySelector('.cle-eyebrow')),
        rel(sideRef.current),
      ];
      const fb = footRef.current ? footRef.current.getBoundingClientRect() : null;
      const foot = fb ? (fb.top + fb.bottom) / 2 - r.top : r.height;
      setSize((s) => {
        const same =
          Math.abs(s.w - r.width) < 0.5 &&
          Math.abs(s.h - r.height) < 0.5 &&
          Math.abs(s.foot - foot) < 0.5 &&
          s.text.length === text.length &&
          s.text.every(
            (t, i) => Math.abs(t.b - text[i].b) < 0.5 && Math.abs(t.l - text[i].l) < 0.5 && Math.abs(t.r - text[i].r) < 0.5
          );
        return same ? s : { w: r.width, h: r.height, text, foot };
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    if (sideRef.current) ro.observe(sideRef.current);
    return () => ro.disconnect();
  }, [fontsReady]);

  React.useEffect(() => {
    const card = cardRef.current;
    if (!card || !ready) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;
    const p = pointer.current;
    let visible = true;
    const io = new IntersectionObserver((e) => (visible = e[0].isIntersecting));
    io.observe(card);
    const k = lettersRef.current.map(() => 0);
    let centres: number[] = [];
    let wordBox = { l: 0, r: 0, cy: 0, h: 1 };
    let measuredAt = -1;
    const measureLetters = () => {
      const cr = card.getBoundingClientRect();
      const ls = lettersRef.current;
      centres = ls.map((el) => {
        if (!el) return -1e9;
        const r = el.getBoundingClientRect();
        return r.left + r.width / 2 - cr.left;
      });
      const first = ls[0];
      const last = ls[ls.length - 1];
      if (first && last) {
        const a = first.getBoundingClientRect();
        const b = last.getBoundingClientRect();
        wordBox = { l: a.left - cr.left, r: b.right - cr.left, cy: (a.top + a.bottom) / 2 - cr.top, h: a.height };
      }
    };
    const start = performance.now();
    let prev = start;
    let raf = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = now - prev;
      prev = now;
      if (!visible || document.hidden) return;
      if (now - start > 1800 && measuredAt < 0) {
        measureLetters();
        measuredAt = now;
      }
      const e = easeFor(dt, 0.07);
      p.x += (p.tx - p.x) * e;
      p.y += (p.ty - p.y) * e;
      const w = card.clientWidth || 1;
      const h = card.clientHeight || 1;
      const nx = (p.x / w) * 2 - 1;
      const ny = (p.y / h) * 2 - 1;
      const ax = p.inside ? nx : 0;
      const ay = p.inside ? ny : 0;
      if (skyRef.current)
        skyRef.current.style.transform = 'translate3d(' + (-ax * 6).toFixed(2) + 'px,' + (-ay * 4).toFixed(2) + 'px,0)';
      if (wordRef.current)
        wordRef.current.style.transform = 'translate3d(' + (-ax * 12).toFixed(2) + 'px,' + (-ay * 6).toFixed(2) + 'px,0)';
      if (landRef.current)
        landRef.current.style.transform = 'translate3d(' + (-ax * 22).toFixed(2) + 'px,' + (-ay * 11).toFixed(2) + 'px,0)';
      if (measuredAt < 0) return;
      let lx = -1e9;
      let strength = 0;
      if (p.inside && now - p.last < 3000) {
        lx = p.x;
        const dy = Math.abs(p.y - wordBox.cy) / (wordBox.h * 1.6);
        strength = Math.max(0, 1 - dy * dy);
      } else {
        const period = 8200;
        const t = ((now - start - 1800) % period) / 3400;
        if (t >= 0 && t <= 1) {
          const s = t * t * (3 - 2 * t);
          const span = wordBox.r - wordBox.l;
          lx = wordBox.l - span * 0.15 + s * span * 1.3;
          strength = 0.88 * Math.sin(Math.PI * t);
        }
      }
      const ls = lettersRef.current;
      const ke = easeFor(dt, 0.09);
      for (let i = 0; i < ls.length; i++) {
        const el = ls[i];
        if (!el) continue;
        const d = (centres[i] - lx) / (wordBox.h * 0.9);
        const target = lx < -1e8 ? 0 : lift(d) * strength;
        k[i] += (target - k[i]) * ke;
        const v = k[i] < 0.002 ? 0 : k[i];
        const dir = d > 0 ? 1 : -1;
        el.style.transform = v
          ? 'translateY(' + (-v * 0.075).toFixed(4) + 'em) rotate(' + (dir * v * 3.1).toFixed(3) + 'deg)'
          : '';
        el.style.color = v ? mix(v) : '';
        el.style.textShadow = v
          ? `0 16px 48px rgba(0,0,0,0.6), 0 0 ${(v * 28).toFixed(1)}px rgba(230,238,255,${(v * 0.42).toFixed(2)})`
          : '';
        el.style.fontVariationSettings = v ? "'opsz' 144,'SOFT' " + (v * 100).toFixed(1) + ",'WONK' 1" : '';
      }
    };
    raf = requestAnimationFrame(tick);
    const onResize = () => {
      if (measuredAt > 0) measureLetters();
    };
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener('resize', onResize);
    };
  }, [ready, size.w, size.h]);

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    const r = e.currentTarget.getBoundingClientRect();
    const p = pointer.current;
    if (!p.inside) {
      p.x = r.width / 2;
      p.y = r.height / 2;
    }
    p.tx = e.clientX - r.left;
    p.ty = e.clientY - r.top;
    p.inside = true;
    p.last = performance.now();
  };

  const onLeave = () => {
    const p = pointer.current;
    p.inside = false;
    p.tx = p.x;
    p.ty = p.y;
  };

  const onImg = () => setLoaded((n) => n + 1);

  const boxStyle: React.CSSProperties | undefined = box
    ? { left: box.x, top: box.y, width: box.w, height: box.h }
    : { visibility: 'hidden' };
  const imgW = box ? Math.round(box.w) : ART_W;
  const imgH = box ? Math.round(box.h) : ART_H;
  const glowD = box ? 560 * box.s : 0;
  const WordTag = asSectionHeading ? 'h2' : 'h1';

  const head = (real: boolean) => (
    <div
      ref={real ? undefined : ghostRef}
      className={'cle-head' + (real ? '' : ' cle-ghost')}
      aria-hidden={real ? undefined : true}
    >
      <p className="cle-eyebrow cle-in" style={delay(BEAT.eyebrow)}>
        {eyebrow}
      </p>
      {real ? (
        <WordTag className="cle-word" aria-label={eyebrow + ' ' + word}>
          {letters.map((ch, i) => (
            <span
              key={i}
              className="cle-ch cle-in"
              aria-hidden="true"
              style={delay(BEAT.word + i * LETTER_STEP, '0.32em')}
            >
              <span
                className="cle-ci"
                ref={(el) => {
                  lettersRef.current[i] = el;
                }}
              >
                {ch === ' ' ? '\u00a0' : ch}
              </span>
            </span>
          ))}
        </WordTag>
      ) : (
        <p className="cle-word">{word}</p>
      )}
    </div>
  );

  return (
    <section
      id={id}
      className={'cle-root ' + className}
      data-ready={ready ? 'true' : 'false'}
      style={{ height, width: '100%', background: PAL.card, color: PAL.ink }}
    >
      <style>{CSS}</style>
      <div
        ref={cardRef}
        className="cle-card"
        style={{ background: PAL.card }}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
      >
        {/* LAYER 1: Moonlit Cloud Sea Sky */}
        <div ref={skyRef} className="cle-l" style={boxStyle} aria-hidden="true">
          <div className="cle-drift">
            <img
              className="cle-in cle-fade cle-sky-img"
              style={{ ...delay(BEAT.sky), width: imgW, height: imgH, maxWidth: 'none' }}
              src="/alpine-sky.jpg"
              width={imgW}
              height={imgH}
              alt=""
              draggable={false}
              decoding="async"
              onLoad={onImg}
              onError={onImg}
            />
          </div>
          {box ? (
            <div
              className="cle-moon-glow cle-in cle-fade"
              style={{
                ...delay(BEAT.glow),
                left: MOON.x * box.s - glowD / 2,
                top: MOON.y * box.s - glowD / 2,
                width: glowD,
                height: glowD,
              }}
            >
              <i />
            </div>
          ) : null}
        </div>

        <div className="cle-mist cle-in cle-fade" aria-hidden="true" style={delay(BEAT.sky + 0.4)}>
          <i />
          <i />
        </div>

        {/* LAYER 2: Giant Interactive Word Sandwiched Between Sky & Alpine Peak */}
        <div ref={wordRef} className="cle-grid cle-wordlayer">
          {head(true)}
        </div>

        {/* LAYER 3: Transparent-Sky Monochrome Obsidian Alpine Peak Foreground */}
        <div ref={landRef} className="cle-l" style={boxStyle} aria-hidden="true">
          <div className="cle-in" style={{ ...delay(BEAT.land, '42px'), position: 'absolute', inset: 0 }}>
            <img
              className="cle-ridge-img"
              style={{ width: imgW, height: imgH, maxWidth: 'none' }}
              src="/alpine-ridge.png"
              width={imgW}
              height={imgH}
              alt=""
              draggable={false}
              decoding="async"
              onLoad={onImg}
              onError={onImg}
            />
            <svg className="cle-topo" viewBox={'0 0 ' + ART_W + ' ' + ART_H} preserveAspectRatio="none">
              <path d="M-20 690 Q 340 570, 740 720 T 1560 760" />
              <path d="M-20 790 Q 420 680, 860 820 T 1560 850" />
            </svg>
          </div>
        </div>

        <div className="cle-grain" aria-hidden="true" />
        <div className="cle-vig" aria-hidden="true" />

        {/* LAYER 4: Foreground Institutional UI & Unified Footer */}
        <div className="cle-grid cle-ui">
          {head(false)}
          <div ref={sideRef} className="cle-side">
            <p className="cle-blurb cle-in" style={delay(BEAT.blurb)}>
              {blurb}
            </p>
            <a className="cle-cta cle-in" href={ctaHref} onClick={onCtaClick} style={delay(BEAT.cta)}>
              {ctaLabel}
              <Arrow />
            </a>
          </div>
          <div ref={footRef} className="cle-foot">
            <span className="cle-brand cle-in" style={delay(BEAT.chrome + 0.08)}>
              <span style={{ fontFamily: '"JetBrains Mono", ui-monospace, monospace', fontSize: '0.84em', fontWeight: 500, letterSpacing: '0.08em', color: 'rgba(232,237,245,0.78)' }}>
                {name}
              </span>
            </span>
            <a className="cle-note cle-in" href={noteHref} onClick={onNoteClick} style={delay(BEAT.chrome + 0.16)}>
              {note}
            </a>
            <span className="cle-svc cle-in" style={delay(BEAT.chrome + 0.24)}>
              {services.map((s, i) => (
                <React.Fragment key={s}>
                  {i ? <i aria-hidden="true" /> : null}
                  {s}
                </React.Fragment>
              ))}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
