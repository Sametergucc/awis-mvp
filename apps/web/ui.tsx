import { useState } from 'react';
import type { MouseEvent } from 'react';
import { LiquidGlassDefs } from './LiquidGlass';

export type AppView = 'landing' | 'usdt' | 'testnet' | 'local';

export function handleSpotlight(e: MouseEvent<HTMLElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
  e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
}

export function shortHex(value: string, lead = 6, tail = 4) {
  if (!value || value.length <= lead + tail + 3) return value;
  return `${value.slice(0, lead)}…${value.slice(-tail)}`;
}

export function AmbientBackdrop() {
  return (
    <>
      <LiquidGlassDefs />
      <div className="ambient-light" aria-hidden="true">
        <div className="ambient-orb ambient-orb-1" />
        <div className="ambient-orb ambient-orb-2" />
        <div className="ambient-orb ambient-orb-3" />
      </div>
    </>
  );
}

export function BrandMark({ size = 30 }: { size?: number }) {
  return (
    <span
      className="awis-square-mark"
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.28) }}
      aria-hidden="true"
    >
      <svg width={Math.round(size * 0.68)} height={Math.round(size * 0.68)} viewBox="0 0 64 64" fill="none">
        <path
          d="M11 50L28.2 13H35.8L53 50H44.2L39.4 39.4H24.6L19.8 50H11ZM27.8 32.4H36.2L32 22.6L27.8 32.4Z"
          fill="#060709"
        />
        <path
          d="M15 36.8C22.5 31.2 41.5 31.2 49 36.8"
          stroke="#E84142"
          strokeWidth="3.4"
          strokeLinecap="round"
        />
        <circle cx="49" cy="36.8" r="3" fill="#E84142" />
      </svg>
    </span>
  );
}

export function ArrowUpRightIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M4.5 11.5L11.5 4.5M11.5 4.5H5.5M11.5 4.5V10.5"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CopyButton({ value, label = 'Kopyala' }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  function copy() {
    navigator.clipboard
      ?.writeText(value)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1400);
      })
      .catch(() => {});
  }
  return (
    <button
      type="button"
      className={`micro-btn${copied ? ' copied' : ''}`}
      onClick={copy}
      aria-label="Kopyala"
    >
      {copied ? 'Kopyalandı ✓' : label}
    </button>
  );
}

const SHORT_STEPS = ['Hazır', 'Gidişte', 'Teslim', 'Havuz', 'Dönüşte', 'Kasada'];

export function PhaseStepper({ phase, preview = false }: { phase: number; preview?: boolean }) {
  const clamped = preview ? -1 : Math.min(Math.max(phase, 0), 6);
  return (
    <div className={`phase-stepper${preview ? ' preview' : ''}`} aria-label="Pozisyon yaşam döngüsü">
      {SHORT_STEPS.map((label, idx) => {
        const isDone = !preview && (clamped > idx || clamped === 6);
        const isCurrent = !preview && clamped === idx && clamped < 6;
        const isTransit = isCurrent && (idx === 1 || idx === 4);
        const cls = isTransit
          ? 'phase-step transit'
          : isCurrent
            ? 'phase-step current'
            : isDone
              ? 'phase-step done'
              : 'phase-step';
        return (
          <div key={label} className={cls}>
            <div className="phase-bar" />
            <span>
              <em>0{idx + 1}</em> {label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function RouteCorridorVisual({
  fromTitle,
  fromSub,
  toTitle,
  toSub,
  badge,
  active = false,
}: {
  fromTitle: string;
  fromSub: string;
  toTitle: string;
  toSub: string;
  badge: string;
  active?: boolean;
}) {
  return (
    <div className="corridor-card" aria-label="Zincir köprü hattı">
      <div className="corridor-endpoint">
        <span className="corridor-chain-tag">Kaynak</span>
        <strong>{fromTitle}</strong>
        <small>{fromSub}</small>
      </div>

      <div className={`corridor-bridge${active ? ' active' : ''}`}>
        <span className="corridor-badge">{badge}</span>
        <div className="corridor-track" aria-hidden="true">
          <i className="corridor-beam" />
        </div>
      </div>

      <div className="corridor-endpoint right">
        <span className="corridor-chain-tag">Hedef</span>
        <strong>{toTitle}</strong>
        <small>{toSub}</small>
      </div>
    </div>
  );
}

export function statusTone(text: string): 'ok' | 'warn' | 'err' | '' {
  if (!text) return '';
  if (/onaylandı|bağlı\.|okundu/i.test(text)) return 'ok';
  if (/reddedildi|aşıyor|uyuşmuyor|doldu|bulunamadı|gerekli|eksik|erişilemedi|okunamadı|seçin/i.test(text)) {
    return 'err';
  }
  if (/bekleniyor|yanlış ağ|salt okunur|güncel değil|çalıştırın/i.test(text)) return 'warn';
  return '';
}

export function AppHeader({
  mode,
  onNavigate,
}: {
  mode: 'usdt' | 'testnet' | 'local';
  onNavigate: (view: AppView) => void;
}) {
  const nav = (view: AppView) => (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    onNavigate(view);
  };

  return (
    <div className="nav-dock-wrap">
      <header className="nav-dock nav-dock-wide">
        <a href="/" className="brand-btn" onClick={nav('landing')}>
          <BrandMark size={30} />
          <span className="brand-wordmark">
            AWIS <em>treasury</em>
          </span>
        </a>

        <nav className="ios-segment" aria-label="Çalışma ortamı">
          <a
            href="?usdt"
            className={`ios-segment-btn${mode === 'usdt' ? ' active' : ''}`}
            aria-current={mode === 'usdt' ? 'page' : undefined}
            onClick={nav('usdt')}
          >
            Canlı USDT
          </a>
          <a
            href="?testnet"
            className={`ios-segment-btn${mode === 'testnet' ? ' active' : ''}`}
            aria-current={mode === 'testnet' ? 'page' : undefined}
            onClick={nav('testnet')}
          >
            Fuji ↔ Dispatch
          </a>
          <a
            href="?app"
            className={`ios-segment-btn${mode === 'local' ? ' active' : ''}`}
            aria-current={mode === 'local' ? 'page' : undefined}
            onClick={nav('local')}
          >
            Yerel 31337
          </a>
        </nav>

        <div className="dock-actions">
          <a href="/" className="btn btn-ghost btn-sm" onClick={nav('landing')}>
            Ana Sayfa
          </a>
        </div>
      </header>
    </div>
  );
}

export function WorkspaceFooter({
  mode,
  onNavigate,
}: {
  mode: 'usdt' | 'testnet' | 'local';
  onNavigate: (view: AppView) => void;
}) {
  const nav = (view: AppView) => (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    onNavigate(view);
  };

  const meta =
    mode === 'usdt'
      ? 'Avalanche C-Chain (43114) · Aave V3 & BENQI · Chainlink Salt Okunur'
      : mode === 'testnet'
        ? 'Avalanche ICM · Fuji 43113 ↔ Dispatch 779672 · AsyncRoute.sol'
        : 'Yerel EVM · Anvil 31337 · decide.ts + ERC-4626';

  return (
    <footer className="ws-footer">
      <div className="ws-footer-inner">
        <a href="/" className="brand-btn" onClick={nav('landing')}>
          <BrandMark size={26} />
          <span className="brand-wordmark">
            AWIS <em>treasury</em>
          </span>
        </a>

        <span className="ws-footer-meta">{meta}</span>

        <nav className="ws-footer-links" aria-label="Sayfa bağlantıları">
          <a href="/" onClick={nav('landing')}>
            Ana Sayfa
          </a>
          <a href="?usdt" className={mode === 'usdt' ? 'active' : undefined} onClick={nav('usdt')}>
            Canlı USDT
          </a>
          <a href="?testnet" className={mode === 'testnet' ? 'active' : undefined} onClick={nav('testnet')}>
            Fuji ↔ Dispatch
          </a>
          <a href="?app" className={mode === 'local' ? 'active' : undefined} onClick={nav('local')}>
            Yerel Sandbox
          </a>
        </nav>
      </div>
    </footer>
  );
}
