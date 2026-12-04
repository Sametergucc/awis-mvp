import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, MouseEvent } from 'react';
import { BrandMark } from '../../ui';

/**
 * Tessera Vista Hero — unified for AWIS Avalanche Treasury
 * Full-width WebGL2 live mosaic-tile panoramic band that resolves from coarse to fine on load,
 * reveals the crisp fine-art panorama under a soft optical pointer loupe, and shimmers gently
 * across moonlit glacial water highlights.
 */

export type NavItem = {
  label: string;
  href: string;
  onClick?: (e: MouseEvent<HTMLAnchorElement>) => void;
};

export type TesseraVistaHeroProps = {
  brand?: string;
  brandSub?: string;
  links?: NavItem[];
  title?: [string, string];
  body?: string;
  primary?: NavItem;
  secondary?: NavItem;
  navCta?: NavItem;
  navSecondary?: NavItem;
  clients?: string[];
  painting?: string;
  seaMask?: string;
  paintingAlt?: string;
  focus?: [number, number];
  tile?: number;
  height?: string | number;
  showNav?: boolean;
  asSectionHeading?: boolean;
  proofs?: { label: string; value: string }[];
  className?: string;
};

const CSS =
  '.tv-root{--tv-page:#06070a;--tv-ink:#ffffff;--tv-muted:#c4cede;--tv-soft:rgba(255,255,255,0.075);--tv-line:rgba(255,255,255,0.11);--tv-logo:#9aa5ba;position:relative;width:100%;overflow:hidden;container-type:size;display:grid;grid-template-rows:auto minmax(0,1fr) auto auto;background:var(--tv-page);color:var(--tv-ink);font-family:"Plus Jakarta Sans",ui-sans-serif,system-ui,sans-serif;isolation:isolate;--tv-g:clamp(18px,3.6cqw,56px)}' +
  '.tv-root.tv-nonav{grid-template-rows:minmax(0,1fr) auto auto}' +
  '.tv-root *{box-sizing:border-box}' +
  '.tv-root img{max-width:none;display:block}' +
  '.tv-root :where(a,button){color:inherit;font:inherit;text-decoration:none;background:none;border:0;margin:0;padding:0;cursor:pointer}' +
  '.tv-nav{position:relative;z-index:6;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;height:clamp(56px,8cqh,72px);padding:0 var(--tv-g)}' +
  '.tv-brand{display:inline-flex;align-items:center;gap:10px;font-weight:700;font-size:15.5px;letter-spacing:-0.025em;justify-self:start}' +
  '.tv-brand b{font-weight:700}.tv-brand i{font-style:italic;font-family:"Instrument Serif",Georgia,serif;font-weight:400;font-size:1.18em;color:var(--tv-muted);margin-left:2px}' +
  '.tv-links{display:flex;gap:clamp(18px,2.4cqw,34px);font-size:13.5px;font-weight:500}' +
  '.tv-links a{color:var(--tv-muted);transition:color .22s}' +
  '.tv-links a:hover,.tv-links a:focus-visible{color:var(--tv-ink)}' +
  '.tv-nav-right{justify-self:end;display:inline-flex;align-items:center;gap:10px}' +
  '.tv-nav-sub{display:inline-flex;align-items:center;height:36px;padding:0 14px;border-radius:999px;font-size:13px;font-weight:500;color:var(--tv-muted);transition:color .2s,background .2s}' +
  '.tv-nav-sub:hover{color:var(--tv-ink);background:rgba(255,255,255,0.06)}' +
  '.tv-ghost{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 18px;border-radius:999px;background:var(--tv-ink);color:var(--tv-page);font-size:13px;font-weight:600;box-shadow:0 8px 24px -10px rgba(255,255,255,.35);transition:opacity .25s,transform .35s cubic-bezier(.2,.7,.2,1),box-shadow .3s}' +
  '.tv-ghost:hover{transform:translateY(-1px);opacity:.94;box-shadow:0 12px 28px -8px rgba(255,255,255,.45)}' +
  '.tv-menu-btn{display:none;justify-self:end;width:38px;height:38px;border-radius:999px;background:var(--tv-soft);border:1px solid var(--tv-line);align-items:center;justify-content:center}' +
  '.tv-menu-btn span{position:relative;display:block;width:15px;height:1.5px;background:var(--tv-ink);transition:background .3s}' +
  '.tv-menu-btn span::before,.tv-menu-btn span::after{content:"";position:absolute;left:0;width:15px;height:1.5px;background:var(--tv-ink);transition:transform .35s cubic-bezier(.2,.7,.2,1)}' +
  '.tv-menu-btn span::before{top:-5px}.tv-menu-btn span::after{top:5px}' +
  '.tv-menu-btn[aria-expanded=true] span{background:transparent}' +
  '.tv-menu-btn[aria-expanded=true] span::before{transform:translateY(5px) rotate(45deg)}' +
  '.tv-menu-btn[aria-expanded=true] span::after{transform:translateY(-5px) rotate(-45deg)}' +
  '.tv-sheet{position:absolute;z-index:7;left:var(--tv-g);right:var(--tv-g);top:calc(clamp(56px,8cqh,72px) - 2px);padding:10px;border-radius:20px;background:rgba(12,13,17,0.92);backdrop-filter:blur(30px) saturate(160%);-webkit-backdrop-filter:blur(30px) saturate(160%);box-shadow:0 1px 0 rgba(255,255,255,.18) inset,0 0 0 1px var(--tv-line),0 28px 56px -20px rgba(0,0,0,.85);opacity:0;transform:translateY(-8px);pointer-events:none;transition:opacity .32s ease,transform .42s cubic-bezier(.2,.7,.2,1)}' +
  '.tv-sheet[data-open=true]{opacity:1;transform:translateY(0);pointer-events:auto}' +
  '.tv-sheet ul{list-style:none;margin:0;padding:0;display:grid}' +
  '.tv-sheet li a{display:flex;align-items:center;justify-content:space-between;padding:11px 12px;border-radius:12px;font-size:15px;transition:background .22s}' +
  '.tv-sheet li a:hover,.tv-sheet li a:focus-visible{background:var(--tv-soft)}' +
  '.tv-band{position:relative;min-height:0;overflow:hidden;background:#040508;touch-action:pan-y;border-top:1px solid var(--tv-line);border-bottom:1px solid var(--tv-line)}' +
  '.tv-band::after{content:"";position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse 64% 58% at 84% 24%,rgba(232,65,66,.2),transparent 62%),radial-gradient(ellipse 56% 52% at 18% 72%,rgba(120,164,232,.14),transparent 60%);box-shadow:inset 0 24px 48px -28px rgba(6,7,10,.76),inset 0 -24px 48px -28px rgba(6,7,10,.9)}' +
  '.tv-band canvas,.tv-band img{position:absolute;inset:0;width:100%;height:100%}' +
  '.tv-band img{object-fit:cover;opacity:0;transition:opacity 1s ease}' +
  '.tv-band[data-fallback=true] img{opacity:1}' +
  '.tv-hero{display:grid;grid-template-columns:minmax(0,1fr) clamp(310px,34cqw,460px);column-gap:clamp(24px,4cqw,64px);align-items:center;padding:clamp(20px,4.8cqh,48px) var(--tv-g);--tv-fs:min(4.7cqw,8.1cqh,86px)}' +
  '.tv-h1{margin:0;font-family:"Instrument Serif",ui-serif,Georgia,serif;font-weight:400;font-size:var(--tv-fs);line-height:.96;letter-spacing:-.022em}' +
  '.tv-l{display:block;white-space:nowrap}' +
  '.tv-l-muted{color:#ff9b9c;font-style:italic}' +
  '.tv-aside{display:grid;gap:clamp(14px,2.4cqh,20px);justify-items:start}' +
  '.tv-aside p{margin:0;max-width:42ch;font-size:clamp(13.5px,1.8cqh,15px);line-height:1.58;color:var(--tv-muted)}' +
  '.tv-proofs{display:flex;flex-wrap:wrap;gap:8px;width:100%}' +
  '.tv-proof{display:inline-flex;align-items:center;gap:8px;padding:7px 12px;border-radius:999px;background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.12);font-family:"JetBrains Mono",ui-monospace,monospace;font-size:11.5px;color:#e6ecf5}' +
  '.tv-proof b{color:#ff8a8b;font-weight:600}' +
  '.tv-ctas{display:flex;flex-wrap:wrap;gap:10px}' +
  '.tv-cta{display:inline-flex;align-items:center;gap:8px;height:clamp(38px,5.2cqh,44px);padding:0 clamp(16px,1.6cqw,20px);border-radius:999px;font-size:13.5px;font-weight:600;white-space:nowrap;transition:transform .32s cubic-bezier(.2,.7,.2,1),box-shadow .32s,background .25s,border-color .25s}' +
  '.tv-cta svg{width:14px;height:14px;flex:none;transition:transform .55s cubic-bezier(.2,.7,.2,1)}' +
  '.tv-fill{background:var(--tv-ink);color:var(--tv-page);box-shadow:0 10px 28px -12px rgba(255,255,255,.38)}' +
  '.tv-soft{background:linear-gradient(180deg,rgba(255,255,255,.1) 0%,rgba(255,255,255,.03) 100%);border:1px solid rgba(255,255,255,.14);box-shadow:inset 0 1px 0 rgba(255,255,255,.22);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px)}' +
  '.tv-cta:hover{transform:translateY(-2px)}' +
  '.tv-fill:hover{box-shadow:0 14px 32px -10px rgba(255,255,255,.5)}' +
  '.tv-fill:hover svg{transform:rotate(90deg)}' +
  '.tv-soft:hover{border-color:rgba(255,255,255,.28);background:linear-gradient(180deg,rgba(255,255,255,.15) 0%,rgba(255,255,255,.05) 100%)}' +
  '.tv-strip{position:relative;border-top:1px solid var(--tv-line);border-bottom:1px solid var(--tv-line);height:clamp(48px,7.6cqh,64px);overflow:hidden;-webkit-mask-image:linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent);mask-image:linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent)}' +
  '.tv-track{display:flex;width:max-content;height:100%;animation:tv-marquee 52s linear infinite}' +
  '.tv-strip:hover .tv-track{animation-play-state:paused}' +
  '.tv-set{display:flex;align-items:center;height:100%}' +
  '.tv-logo{display:inline-flex;align-items:center;gap:8px;padding:0 clamp(24px,3.2cqw,48px);color:var(--tv-logo);font-size:clamp(13.5px,1.28cqw,16.5px);white-space:nowrap;transition:color .28s}' +
  '.tv-logo:hover{color:var(--tv-ink)}' +
  '.tv-logo svg{width:0.95em;height:0.95em;flex:none;opacity:.8}' +
  '.tv-s0{font-family:"Instrument Serif",Georgia,serif;font-size:1.28em}' +
  '.tv-s1{font-weight:600;letter-spacing:-.035em}' +
  '.tv-s2{font-family:"JetBrains Mono",ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.78em;letter-spacing:.12em;text-transform:uppercase}' +
  '.tv-s3{font-family:"Instrument Serif",Georgia,serif;font-style:italic;font-size:1.28em}' +
  '.tv-s4{font-family:"JetBrains Mono",ui-monospace,SFMono-Regular,Menlo,monospace;font-weight:500;letter-spacing:.14em;text-transform:uppercase;font-size:.74em}' +
  '.tv-s5{font-weight:500;letter-spacing:-.02em}' +
  '.tv-in{animation:tv-rise .95s cubic-bezier(.2,.7,.2,1) both;animation-delay:var(--d,0s)}' +
  '@keyframes tv-rise{from{opacity:0;transform:translateY(16px);filter:blur(6px)}to{opacity:1;transform:translateY(0);filter:blur(0)}}' +
  '@keyframes tv-marquee{from{transform:translateX(0)}to{transform:translateX(-50%)}}' +
  '@container (max-width:767px){' +
  '.tv-links,.tv-nav-right{display:none}' +
  '.tv-menu-btn{display:inline-flex;grid-column:3}' +
  '.tv-brand{grid-column:1 / span 2;justify-self:start}' +
  '.tv-hero{grid-template-columns:minmax(0,1fr);row-gap:clamp(12px,2.4cqh,20px);--tv-fs:min(10cqw,7cqh,56px)}' +
  '}' +
  '@container (max-height:600px){.tv-aside p{display:none}}' +
  '@container (max-height:500px){.tv-strip{display:none}}' +
  '@media (prefers-reduced-motion:reduce){.tv-in{animation:none}.tv-track{animation:none!important}.tv-cta,.tv-cta svg,.tv-sheet{transition:none}}';

const MARKS = [
  'M3 3h6v6H3zM11 3h6v6h-6zM3 11h6v6H3z',
  'M10 2l8 8-8 8-8-8z',
  'M2 10a8 8 0 0 1 16 0z M2 12h16v6H2z',
  'M3 3h14v4H3zM3 9h9v4H3zM3 15h14v3H3z',
  'M10 2a8 8 0 1 0 0 16a8 8 0 1 0 0-16zm0 4a4 4 0 1 1 0 8a4 4 0 1 1 0-8z',
  'M2 17L10 3l8 14z',
];

const VERT = `#version 300 es
in vec2 a;
void main(){gl_Position=vec4(a,0.,1.);}`;

const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform sampler2D uSea;
uniform vec2 uRes;
uniform vec4 uRect;
uniform float uCell;
uniform float uTime;
uniform float uIntro;
uniform vec3 uLens;
uniform float uTexel;
out vec4 o;
float h(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453);}
vec2 uvOf(vec2 p){return uRect.xy+p/uRes*uRect.zw;}
vec3 cellCol(vec2 p,float s){vec2 c=(floor(p/s)+.5)*s;return textureLod(uTex,uvOf(c),max(0.,log2(s*uTexel))).rgb;}
float stitchA(vec2 p,float s){vec2 q=mod(p,s);float g=max(1.,floor(s*.12));float ga=s<2.5?.84:s<3.5?.7:.58;return mix(ga,1.,step(q.x,s-g)*step(q.y,s-g));}
float weave(vec2 p,float s){float g=max(1.,floor(s*.12));vec2 q=mod(p,s)/(s-g);float x=min(abs(q.x-q.y),abs(q.x+q.y-1.));return (.5-smoothstep(0.,.42,x))*smoothstep(3.,6.,s);}
void main(){
  vec2 p=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);
  float c8=uCell*16.;
  vec2 id8=floor(p/c8);
  float delay=.22+(id8.x*c8/uRes.x)*1.1+(id8.y*c8/uRes.y)*.25+h(id8)*.38;
  float lvl=4.-clamp((uIntro-delay)*2.4,0.,4.);
  float d=length(p-uLens.xy);
  float R=uLens.z;
  float on=step(.5,R);
  lvl+=on*smoothstep(R*.5,R*.74,d)*(1.-smoothstep(R*.74,R,d));
  float tw=on*(1.-smoothstep(R*.44,R*.6,d));
  float L0=floor(lvl);
  float f=smoothstep(0.,1.,lvl-L0);
  float s0=uCell*exp2(L0);
  float s1=s0*2.;
  vec3 col=mix(cellCol(p,s0),cellCol(p,s1),f);
  float a=mix(stitchA(p,s0),stitchA(p,s1),f);
  float wv=mix(weave(p,s0),weave(p,s1),f);
  vec2 id0=floor(p/s0);
  float j=(h(id0)-.5)*.065*(1.-f);
  vec2 uv=uvOf((id0+.5)*s0);
  float m=texture(uSea,uv).r;
  float ph=h(id0+7.31)*6.2831;
  float w=sin(uTime*.45+uv.x*16.-uv.y*44.+ph*.6);
  float sp=pow(max(0.,sin(uTime*.38+ph*11.)),84.);
  col*=1.+wv*.09+j;
  col+=m*(w*.045+sp*.16)*vec3(.88,.92,.98);
  vec3 tc=textureLod(uTex,uvOf(p),max(0.,log2(uTexel))).rgb;
  col=mix(col,tc,tw);
  a=mix(a,1.,tw);
  a*=smoothstep(0.,.55,uIntro-h(id8)*.25);
  o=vec4(clamp(col,0.,1.)*a,a);
}`;

type Gl = WebGL2RenderingContext;

export default function TesseraVistaHero({
  brand = 'AWIS',
  brandSub = 'treasury',
  links = [
    { label: 'Mimari', href: '#mimari' },
    { label: 'Karar Motoru', href: '#akis' },
    { label: 'Sözleşmeler', href: '#sozlesmeler' },
  ],
  title = ['Rezerv cüzdanda,', 'atıl hazine zincirde.'],
  body = 'Avalanche hazineleri için ödeme rezervi kilitli, 4 bacaklı maliyeti ve 300 saniyelik veri tazeliğini zincirde doğrulayan deterministik getiri yönlendirme protokolü.',
  primary = { label: 'Launch App', href: '?testnet' },
  secondary = { label: 'Yerel Sandbox', href: '?app' },
  navCta = { label: 'Launch App', href: '?testnet' },
  navSecondary = { label: 'Sandbox', href: '?app' },
  clients = [
    'Avalanche ICM',
    'Fuji 43113',
    'Dispatch 779672',
    'ERC-4626',
    'Solidity 0.8.30',
    'OpenZeppelin 5.4',
    'Keccak-256 Quotes',
    'viem v2',
  ],
  painting = '/awis-panorama.jpg',
  seaMask,
  paintingAlt = 'Ay ışığında karlı dağ zirveleri ve dingin buzul körfezi, siyah-beyaz panoramik mozaik görünüm',
  focus = [0.5, 0.52],
  tile = 1.65,
  height = 'min(100svh, 900px)',
  showNav = true,
  asSectionHeading = false,
  proofs,
  className = '',
}: TesseraVistaHeroProps) {
  const bandRef = useRef<HTMLDivElement | null>(null);
  const menuBtnRef = useRef<HTMLButtonElement | null>(null);
  const [fallback, setFallback] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        menuBtnRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  useEffect(() => {
    const band = bandRef.current;
    if (!band) return;

    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    band.appendChild(canvas);

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const gl = canvas.getContext('webgl2', {
      premultipliedAlpha: true,
      antialias: false,
      alpha: true,
    }) as Gl | null;

    if (!gl) {
      canvas.remove();
      setFallback(true);
      return;
    }

    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };

    const prog = gl.createProgram()!;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);

    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      canvas.remove();
      setFallback(true);
      return;
    }

    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'a');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const U = (n: string) => gl.getUniformLocation(prog, n);
    const u = {
      res: U('uRes'),
      rect: U('uRect'),
      cell: U('uCell'),
      time: U('uTime'),
      intro: U('uIntro'),
      lens: U('uLens'),
      texel: U('uTexel'),
    };
    gl.uniform1i(U('uTex'), 0);
    gl.uniform1i(U('uSea'), 1);

    const TW = 2048;
    const TH = 1024;
    let imgAspect = 16 / 9;
    let ready = false;
    let t0 = 0;
    let raf = 0;
    let alive = true;
    let visible = true;
    let W = 1;
    let H = 1;
    let dpr = 1;
    let cell = 4;
    const lens = { x: 0, y: 0, r: 0, tx: 0, ty: 0, tr: 0, user: false };

    const bindTex = (unit: number, source: TexImageSource, mip: boolean) => {
      const tex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      if (mip) {
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      } else {
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      }
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    };

    const loadImg = (src: string) =>
      new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.decoding = 'async';
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
      });

    const buildLuminanceMask = (img: HTMLImageElement) => {
      const mc = document.createElement('canvas');
      mc.width = 512;
      mc.height = 256;
      const mcx = mc.getContext('2d')!;
      mcx.drawImage(img, 0, 0, mc.width, mc.height);
      const imgData = mcx.getImageData(0, 0, mc.width, mc.height);
      const data = imgData.data;
      for (let y = 0; y < mc.height; y++) {
        const yWeight = y > mc.height * 0.56 ? 1.0 : 0.4;
        for (let x = 0; x < mc.width; x++) {
          const i = (y * mc.width + x) * 4;
          const lum = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114) / 255;
          const val = Math.max(0, Math.min(255, Math.round(Math.pow(lum, 1.35) * yWeight * 255)));
          data[i] = val;
          data[i + 1] = val;
          data[i + 2] = val;
          data[i + 3] = 255;
        }
      }
      mcx.putImageData(imgData, 0, 0);
      return mc;
    };

    const size = () => {
      const r = band.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = Math.max(1, Math.round(r.width * dpr));
      H = Math.max(1, Math.round(r.height * dpr));
      if (canvas.width !== W || canvas.height !== H) {
        canvas.width = W;
        canvas.height = H;
      }
      cell = Math.max(2, Math.round(tile * dpr));
      draw();
    };

    const draw = () => {
      if (!ready) return;
      const A = W / H;
      let sx = 1;
      let sy = 1;
      if (A > imgAspect) sy = imgAspect / A;
      else sx = A / imgAspect;
      const x0 = Math.min(Math.max(focus[0] - sx / 2, 0), 1 - sx);
      const y0 = Math.min(Math.max(focus[1] - sy / 2, 0), 1 - sy);
      gl.viewport(0, 0, W, H);
      gl.uniform2f(u.res, W, H);
      gl.uniform4f(u.rect, x0, y0, sx, sy);
      gl.uniform1f(u.cell, cell);
      gl.uniform1f(u.texel, Math.max((TW * sx) / W, (TH * sy) / H));
      const now = performance.now();
      gl.uniform1f(u.time, reduced ? 0 : now / 1000);
      gl.uniform1f(u.intro, reduced ? 99 : (now - t0) / 1000);
      gl.uniform3f(u.lens, lens.x * dpr, lens.y * dpr, lens.r * dpr);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const lensR = () => {
      const r = band.getBoundingClientRect();
      return Math.min(180, Math.max(84, r.height * 0.36));
    };

    let last = performance.now();
    const loop = () => {
      raf = 0;
      if (!alive) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = (now - t0) / 1000;

      if (!lens.user && !reduced) {
        const k = (t - 2.6) / 3.4;
        if (k > 0 && k < 1) {
          const r = band.getBoundingClientRect();
          lens.tx = r.width * (0.18 + 0.42 * k);
          lens.ty = r.height * (0.52 - 0.08 * Math.sin(k * Math.PI));
          lens.tr = k < 0.82 ? lensR() : 0;
          if (lens.r < 1) {
            lens.x = lens.tx;
            lens.y = lens.ty;
          }
        } else {
          lens.tr = 0;
        }
      }

      const e = reduced ? 1 : 1 - Math.exp(-dt * 7);
      lens.x += (lens.tx - lens.x) * e;
      lens.y += (lens.ty - lens.y) * e;
      lens.r += (lens.tr - lens.r) * (reduced ? 1 : 1 - Math.exp(-dt * 5));
      draw();
      if (visible && !reduced) raf = requestAnimationFrame(loop);
    };

    const kick = () => {
      if (!raf && alive) raf = requestAnimationFrame(loop);
    };

    const onMove = (e: PointerEvent) => {
      const r = band.getBoundingClientRect();
      lens.user = true;
      lens.tx = e.clientX - r.left;
      lens.ty = e.clientY - r.top;
      if (lens.r < 1) {
        lens.x = lens.tx;
        lens.y = lens.ty;
      }
      lens.tr = lensR();
      kick();
    };
    const onLeave = () => {
      lens.tr = 0;
      kick();
    };
    const onUp = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') onLeave();
    };

    band.addEventListener('pointermove', onMove);
    band.addEventListener('pointerdown', onMove);
    band.addEventListener('pointerleave', onLeave);
    band.addEventListener('pointerup', onUp);
    band.addEventListener('pointercancel', onLeave);

    const ro = new ResizeObserver(size);
    ro.observe(band);
    const io = new IntersectionObserver(([en]) => {
      visible = en.isIntersecting;
      if (visible) kick();
    });
    io.observe(band);
    size();

    (async () => {
      try {
        const mainImg = await loadImg(painting);
        if (!alive) return;
        imgAspect = mainImg.naturalWidth / mainImg.naturalHeight;
        const c = document.createElement('canvas');
        c.width = TW;
        c.height = TH;
        const cx = c.getContext('2d')!;
        cx.imageSmoothingQuality = 'high';
        cx.drawImage(mainImg, 0, 0, TW, TH);
        bindTex(0, c, true);

        if (seaMask) {
          const maskImg = await loadImg(seaMask);
          if (!alive) return;
          bindTex(1, maskImg, false);
        } else {
          bindTex(1, buildLuminanceMask(mainImg), false);
        }

        ready = true;
        t0 = performance.now();
        last = t0;
        size();
        kick();
      } catch {
        if (!alive) return;
        canvas.remove();
        setFallback(true);
      }
    })();

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      band.removeEventListener('pointermove', onMove);
      band.removeEventListener('pointerdown', onMove);
      band.removeEventListener('pointerleave', onLeave);
      band.removeEventListener('pointerup', onUp);
      band.removeEventListener('pointercancel', onLeave);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      canvas.remove();
    };
  }, [painting, seaMask, tile, focus[0], focus[1]]);

  const d = (s: number) => ({ ['--d' as string]: s + 's' }) as CSSProperties;

  const logos = clients.map((c, i) => (
    <span key={i} className={'tv-logo tv-s' + (i % 6)}>
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path d={MARKS[i % MARKS.length]} fill="currentColor" fillRule="evenodd" />
      </svg>
      {c}
    </span>
  ));

  const HeadingTag = asSectionHeading ? 'h2' : 'h1';

  return (
    <div
      id={showNav ? 'top' : undefined}
      className={`tv-root${showNav ? '' : ' tv-nonav'}${className ? ` ${className}` : ''}`}
      style={{ height }}
    >
      <style>{CSS}</style>

      {showNav && (
        <>
          <nav className="tv-nav tv-in" style={d(0.08)} aria-label="Ana gezinme">
            <a className="tv-brand" href="#top" aria-label={brand + ' Ana Sayfa'}>
              <BrandMark size={28} />
              <span>
                <b>{brand}</b>
                <i>{brandSub}</i>
              </span>
            </a>

            <div className="tv-links">
              {links.map((l) => (
                <a key={l.label} href={l.href} onClick={l.onClick}>
                  {l.label}
                </a>
              ))}
            </div>

            <div className="tv-nav-right">
              {navSecondary && (
                <a className="tv-nav-sub" href={navSecondary.href} onClick={navSecondary.onClick}>
                  {navSecondary.label}
                </a>
              )}
              <a className="tv-ghost" href={navCta.href} onClick={navCta.onClick}>
                {navCta.label}
              </a>
            </div>

            <button
              ref={menuBtnRef}
              type="button"
              className="tv-menu-btn"
              aria-label={open ? 'Menüyü kapat' : 'Menüyü aç'}
              aria-expanded={open}
              aria-controls="tv-sheet"
              onClick={() => setOpen((o) => !o)}
            >
              <span />
            </button>
          </nav>

          <div className="tv-sheet" id="tv-sheet" data-open={open} aria-hidden={!open}>
            <ul>
              {[...links, ...(navSecondary ? [navSecondary] : []), navCta].map((l) => (
                <li key={l.label}>
                  <a
                    href={l.href}
                    tabIndex={open ? 0 : -1}
                    onClick={(e) => {
                      setOpen(false);
                      l.onClick?.(e);
                    }}
                  >
                    {l.label}
                    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                      <path
                        d="M3 7h8M7.5 3.5L11 7l-3.5 3.5"
                        stroke="currentColor"
                        strokeWidth="1.4"
                        fill="none"
                        strokeLinecap="round"
                      />
                    </svg>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}

      <div className="tv-band" ref={bandRef} data-fallback={fallback} role="img" aria-label={paintingAlt}>
        <img src={painting} alt="" aria-hidden="true" crossOrigin="anonymous" draggable={false} />
      </div>

      <section className="tv-hero">
        <HeadingTag className="tv-h1">
          <span className="tv-l tv-in" style={d(0.3)}>
            {title[0]}
          </span>{' '}
          <span className="tv-l tv-l-muted tv-in" style={d(0.48)}>
            {title[1]}
          </span>
        </HeadingTag>
        <div className="tv-aside">
          <p className="tv-in" style={d(0.84)}>
            {body}
          </p>
          {proofs && proofs.length > 0 ? (
            <div className="tv-proofs tv-in" style={d(1.02)}>
              {proofs.map((item) => (
                <span key={item.label} className="tv-proof">
                  <b>{item.value}</b>
                  <span>{item.label}</span>
                </span>
              ))}
            </div>
          ) : (
            <div className="tv-ctas tv-in" style={d(1.02)}>
              <a className="tv-cta tv-fill" href={primary.href} onClick={primary.onClick}>
                <svg viewBox="0 0 14 14" aria-hidden="true">
                  <rect x="1" y="1" width="5" height="5" rx="1" fill="currentColor" />
                  <rect x="8" y="1" width="5" height="5" rx="1" fill="currentColor" opacity=".55" />
                  <rect x="1" y="8" width="5" height="5" rx="1" fill="currentColor" opacity=".55" />
                  <rect x="8" y="8" width="5" height="5" rx="1" fill="currentColor" />
                </svg>
                {primary.label}
              </a>
              <a className="tv-cta tv-soft" href={secondary.href} onClick={secondary.onClick}>
                {secondary.label}
              </a>
            </div>
          )}
        </div>
      </section>

      <div className="tv-strip tv-in" style={d(1.25)} aria-label="Protokol altyapısı" lang="en">
        <div className="tv-track">
          <div className="tv-set">{logos}</div>
          <div className="tv-set" aria-hidden="true">
            {logos}
          </div>
        </div>
      </div>
    </div>
  );
}
