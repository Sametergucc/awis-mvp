import { useEffect, useMemo, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { formatUnits } from 'viem';
import { decide } from '../../services/decision';
import { fuji, dispatch, pool, owner } from './live-route';
import TesseraVistaHero from './components/ui/tessera-vista-hero';
import CloudLedgeHero from './components/ui/cloud-ledge-hero';
import FinalCtaBanner from './components/ui/final-cta-banner';
import { LiquidGlass } from './LiquidGlass';
import { AmbientBackdrop, ArrowUpRightIcon, BrandMark, CopyButton, handleSpotlight } from './ui';
import type { AppView } from './ui';

const FIXED_NOW = 1_764_880_000n;
const TOTAL_TREASURY = 1000;
const PRESET_AMOUNTS = [200, 400, 700] as const;
const PRESET_DAYS = [7, 30, 90] as const;

const FLOW_STEPS = [
  {
    num: '01',
    name: 'Kaynak Teklifi',
    fn: 'startQuoted()',
    chain: 'Fuji · 43113',
    detail:
      'Tek kullanımlık Keccak-256 teklif kimliği doğrulanır; çekim sonrası cüzdan bakiyesi ödeme rezervinin altındaysa işlem atomik olarak geri alınır.',
  },
  {
    num: '02',
    name: 'ICM & ICTT Gönderim',
    fn: 'sendAndCall()',
    chain: 'Avalanche Teleporter',
    detail:
      'Token köprüsü ve hedef talimatı aynı pozisyon kimliğiyle iletilir; transfer yoldayken çift gönderim zincir seviyesinde kilitlenir.',
  },
  {
    num: '03',
    name: 'Hedef Teslimat',
    fn: 'receiveTokens()',
    chain: 'Dispatch · 779672',
    detail:
      'Yalnızca sabit kaynak köprüsü ve eşlenmiş kasa adresinden gelen fonlar hedef kasada Delivered durumuna geçer.',
  },
  {
    num: '04',
    name: 'Havuz & Teyit',
    fn: 'invest() + confirm',
    chain: 'Dispatch ERC-4626',
    detail:
      'Asgari pay sınırı kontrol edilerek havuza yatırılır; ilk başarılı yatırım ICM mesajıyla kaynak kasaya teyit edilir.',
  },
  {
    num: '05',
    name: 'Çıkış & Dönüş',
    fn: 'returnFunds()',
    chain: 'Dispatch → Fuji',
    detail:
      'ERC-4626 payları asgari varlık korumasıyla bozdurulur ve aynı köprü hattından kaynak kasaya geri yönlendirilir.',
  },
  {
    num: '06',
    name: 'Hazineye Çekim',
    fn: 'withdraw()',
    chain: 'Fuji · 43113',
    detail:
      'Kaynak kasaya dönen bakiye açık anaparayı düşürür ve yalnızca hazine sahibi tarafından ana cüzdana çekilebilir.',
  },
];

const CONTRACTS = [
  {
    network: 'Fuji · 43113',
    role: 'Kaynak Kasa (AsyncRoute)',
    address: fuji.addr,
    explorer: `${fuji.explorer}/address/${fuji.addr}`,
  },
  {
    network: 'Dispatch · 779672',
    role: 'Hedef Kasa (AsyncRoute)',
    address: dispatch.addr,
    explorer: `${dispatch.explorer}/address/${dispatch.addr}`,
  },
  {
    network: 'Dispatch · 779672',
    role: 'ERC-4626 Test Havuzu',
    address: pool,
    explorer: `${dispatch.explorer}/address/${pool}`,
  },
  {
    network: 'Fuji · 43113',
    role: 'Hazine Sahibi (Test Hesabı)',
    address: owner,
    explorer: `${fuji.explorer}/address/${owner}`,
  },
];

function shortAddr(addr: string) {
  return `${addr.slice(0, 8)}…${addr.slice(-6)}`;
}

function formatBreakEven(seconds: bigint | null) {
  if (seconds === null) return 'Yok';
  const s = Number(seconds);
  if (s < 3600) return `${Math.ceil(s / 60)} dk`;
  if (s < 86400) return `${(s / 3600).toFixed(1)} sa`;
  return `${(s / 86400).toFixed(1)} gün`;
}

function KeyEmblem() {
  return (
    <svg width="42" height="42" viewBox="0 0 48 48" fill="none" aria-hidden="true" className="vault-key-svg">
      <defs>
        <linearGradient id="keyMetal" x1="8" y1="8" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="50%" stopColor="#B8C0CE" />
          <stop offset="100%" stopColor="#5D6472" />
        </linearGradient>
      </defs>
      <circle cx="18" cy="30" r="7.4" stroke="url(#keyMetal)" strokeWidth="4" />
      <path
        d="M23.5 24.5L36.5 11.5M32.2 15.8L36.2 19.8M36.5 11.5L40 15"
        stroke="url(#keyMetal)"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function useInView<T extends HTMLElement>(threshold = 0.14) {
  const ref = useRef<T | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || visible) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { threshold }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold, visible]);

  return { ref, visible };
}

export function LandingPage({ onNavigate }: { onNavigate: (view: AppView) => void }) {
  const [routeAmount, setRouteAmount] = useState<number>(400);
  const [days, setDays] = useState<number>(30);
  const [activeStep, setActiveStep] = useState<number>(0);

  const showcaseView = useInView<HTMLElement>(0.14);
  const engineView = useInView<HTMLElement>(0.14);
  const contractsView = useInView<HTMLElement>(0.14);

  const reserveAmount = TOTAL_TREASURY - routeAmount;

  const sim = useMemo(() => {
    const amountUnits = BigInt(routeAmount) * 1_000_000n;
    const fee = {
      units: 10_000n,
      asset: 'USDC',
      numerator: 1n,
      denominator: 1n,
      source: 'Örnek senaryo',
      observed: FIXED_NOW,
    };
    return decide({
      sourceChain: 43113,
      targetChain: 779672,
      vault: fuji.addr,
      token: '0x5425890298aed601595a70AB815c96711a31Bc65',
      pool,
      amount: amountUnits,
      minShares: amountUnits - amountUnits / 100n,
      now: FIXED_NOW,
      due: FIXED_NOW + BigInt(days) * 86400n,
      expires: FIXED_NOW + 300n,
      observed: FIXED_NOW,
      maxAge: 300n,
      rateSource: 'Simülasyon (%8 hedef / %0 kaynak)',
      sourceBps: 0n,
      targetBps: 800n,
      outboundSeconds: 30n,
      inboundSeconds: 30n,
      idleSeconds: 0n,
      fees: { outbound: fee, entry: fee, exit: fee, inbound: fee },
    });
  }, [routeAmount, days]);

  const netText =
    sim.net !== null
      ? `${sim.net > 0n ? '+' : ''}${Number(formatUnits(sim.net, 6)).toFixed(4)} USDC`
      : '—';
  const isMove = sim.decision === 'taşıma öner';
  const currentStep = FLOW_STEPS[activeStep];

  const openTestnet = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    onNavigate('testnet');
  };

  const openLocal = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    onNavigate('local');
  };

  return (
    <div className="lilix-page">
      <AmbientBackdrop />

      {/* UNIFIED FLOATING LIQUID GLASS CAPSULE NAVBAR (VISIBLE FROM FRAME 1) */}
      <div className="scroll-dock-wrap visible">
        <nav className="nav-dock" aria-label="Ana gezinme">
          <button
            type="button"
            className="brand-btn"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          >
            <BrandMark size={28} />
            <span className="brand-wordmark">
              AWIS <em>treasury</em>
            </span>
          </button>

          <div className="dock-links">
            <a href="#mimari">Mimari</a>
            <a href="#akis">Karar Motoru</a>
            <a href="#sozlesmeler">Sözleşmeler</a>
            <a href="?usdt">USDT getirileri</a>
          </div>

          <div className="dock-actions">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => onNavigate('local')}
            >
              Sandbox
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onNavigate('testnet')}
            >
              Launch App
            </button>
          </div>
        </nav>
      </div>

      {/* ====================================================================
          ACT 1: AWIS ALPINE HORIZON OPENING HERO (100svh PARALLAX)
          ==================================================================== */}
      <CloudLedgeHero
        id="top"
        height="min(100svh, 900px)"
        eyebrow="AVALANCHE FUJİ · DİSPATCH ÜZERİNDE"
        word="hazine"
        blurb="Ödeme rezervini koruyan, net getiri farkı kanıtlanmadan fon taşımayan deterministik Web3 hazine yönlendirmesi."
        ctaLabel="Launch App"
        ctaHref="?testnet"
        onCtaClick={openTestnet}
        name="AWIS"
        note="Yerel EVM · 31337 Sandbox"
        noteHref="?app"
        onNoteClick={openLocal}
        services={['rezerv', 'köprü', 'otomasyon']}
        asSectionHeading={false}
        immediate
      />

      {/* ====================================================================
          ACT 2: ARCHITECTURAL CAPABILITIES (LILIX 3D CHOREOGRAPHY + SPOTLIGHT)
          ==================================================================== */}
      <section
        id="mimari"
        ref={showcaseView.ref}
        className={`lilix-showcase${showcaseView.visible ? ' in-view' : ''}`}
      >
        <div className="lilix-dot-field" aria-hidden="true" />

        <div className="lilix-showcase-inner">
          <div className="section-center-head">
            <span className="section-kicker">01 / MİMARİ STANDART</span>
            <h2 className="editorial-h2 lilix-section-h2">
              <span>Kurumsal hazine</span>
              <em>standardı.</em>
            </h2>
          </div>

          <div className="lilix-cards-3">
            <article className="lilix-feature-card card-seq-1" onMouseMove={handleSpotlight}>
              <div className="lilix-card-visual">
                <span className="lilix-float-pill">Zincir üstü koruma</span>
                <div className="vault-sonar" aria-hidden="true">
                  <span className="sonar-ring r1" />
                  <span className="sonar-ring r2" />
                </div>
                <div className="vault-key-tile">
                  <div className="vault-key-inner">
                    <KeyEmblem />
                  </div>
                </div>
              </div>
              <div className="lilix-card-copy">
                <h3>Atomik Rezerv</h3>
                <p>Ödeme rezervin cüzdanda kalır. Fonlama anında sınır aşılırsa işlem atomik olarak geri alınır.</p>
              </div>
            </article>

            <article className="lilix-feature-card card-seq-2" onMouseMove={handleSpotlight}>
              <div className="lilix-card-visual lilix-globe-visual">
                <img src="/globe-dark.jpg" alt="" className="lilix-globe-img" aria-hidden="true" />
                <svg className="lilix-globe-arc" viewBox="0 0 280 120" fill="none" aria-hidden="true">
                  <defs>
                    <linearGradient id="arcGlow" x1="48" y1="76" x2="232" y2="56" gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stopColor="rgba(255,255,255,0.2)" />
                      <stop offset="50%" stopColor="#FFFFFF" />
                      <stop offset="100%" stopColor="rgba(255,255,255,0.25)" />
                    </linearGradient>
                    <filter id="orbGlow" x="-50%" y="-50%" width="200%" height="200%">
                      <feGaussianBlur stdDeviation="2.5" result="blur" />
                      <feMerge>
                        <feMergeNode in="blur" />
                        <feMergeNode in="SourceGraphic" />
                      </feMerge>
                    </filter>
                  </defs>
                  <path d="M48 76 C102 22, 178 22, 232 56" stroke="rgba(255,255,255,0.18)" strokeWidth="1.4" />
                  <path
                    d="M48 76 C102 22, 178 22, 232 56"
                    stroke="url(#arcGlow)"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    className="globe-arc-beam"
                  />
                  <circle cx="48" cy="76" r="3.2" fill="#FFFFFF" />
                  <circle cx="232" cy="56" r="3.2" fill="#FFFFFF" />
                  <circle r="3.6" fill="#FFFFFF" filter="url(#orbGlow)">
                    <animateMotion dur="3.4s" repeatCount="indefinite" path="M48 76 C102 22, 178 22, 232 56" />
                  </circle>
                </svg>
                <span className="globe-pin globe-pin-left">Fuji 43113</span>
                <span className="globe-pin globe-pin-right">Dispatch 779672</span>
              </div>
              <div className="lilix-card-copy">
                <h3>Zincirler Arası Akış</h3>
                <p>Fuji ve Dispatch arasında Avalanche ICM ve ICTT ile doğrulanmış köprü ve ERC-4626 havuz transferi.</p>
              </div>
            </article>

            <article className="lilix-feature-card card-seq-3" onMouseMove={handleSpotlight}>
              <div className="lilix-card-visual">
                <span className="lilix-float-pill">%8 Hedef · 300 sn Tazelik</span>
                <div className="mini-spin-scene" aria-hidden="true">
                  <div className="mini-spin-3d">
                    <div className="metal-card-face metal-card-front">
                      <div className="metal-card-sheen" />
                      <div className="metal-card-header">
                        <span className="metal-card-emblem">AWIS</span>
                      </div>
                      <div className="metal-card-bottom">
                        <div className="metal-chip-lines">
                          <span />
                          <span />
                          <span />
                        </div>
                        <span className="metal-card-meta">FUJI · DISPATCH</span>
                      </div>
                    </div>
                    <div className="metal-card-edge edge-1" />
                    <div className="metal-card-edge edge-2" />
                    <div className="metal-card-face metal-card-back">
                      <div className="metal-card-sheen" />
                      <div className="metal-card-magstripe" />
                      <div className="metal-card-back-foot">
                        <span>ASYNCROUTE.SOL</span>
                        <span>ERC-4626 · ICM</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="lilix-card-copy">
                <h3>Otomatik Politika</h3>
                <p>Versiyonlu anapara limiti, asgari net fark ve yetki süresiyle operatör tahsisini denetle.</p>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* ====================================================================
          ACT 3: LIQUID GLASS LIVE DECIDE() ENGINE + 6-STAGE RAIL + CONTRACTS
          ==================================================================== */}
      <main className="landing-main">
        <section
          id="akis"
          ref={engineView.ref}
          className={`editorial-section reveal-block${engineView.visible ? ' in-view' : ''}`}
        >
          <div className="section-header-split">
            <div>
              <span className="section-kicker">02 / KARAR MOTORU &amp; DURUM MAKİNESİ</span>
              <h2 className="editorial-h2">
                Canlı karar motoru <em>ve 6 aşamalı akış.</em>
              </h2>
            </div>
            <p className="section-note">
              Gerçek <code>decide.ts</code> BigInt matematiğini anlık test et, <code>AsyncRoute.sol</code>{' '}
              yaşam döngüsünü adım adım incele.
            </p>
          </div>

          <div className="engine-split">
            <LiquidGlass className="sim-panel" elevated>
              <div className="card-head" style={{ marginBottom: 14 }}>
                <div className="card-title-group">
                  <span className="card-idx">A</span>
                  <h2>Teklif Simülatörü</h2>
                </div>
                <span className="card-meta">decide.ts · 1.000 USDC</span>
              </div>

              <div className="ios-alloc-track" aria-hidden="true">
                <div
                  className="ios-alloc-reserve"
                  style={{ width: `${(reserveAmount / TOTAL_TREASURY) * 100}%` }}
                />
                <div
                  className="ios-alloc-routed"
                  style={{ width: `${(routeAmount / TOTAL_TREASURY) * 100}%` }}
                />
              </div>

              <div className="ios-balance-sub" style={{ marginBottom: 16 }}>
                <span>Kilitli Rezerv: {reserveAmount} USDC</span>
                <span style={{ color: '#ffffff' }}>Rota: {routeAmount} USDC</span>
              </div>

              <div className="ios-picker-row">
                <span className="ios-picker-label">Strateji Tutarı</span>
                <div className="ios-segment">
                  {PRESET_AMOUNTS.map((val) => (
                    <button
                      key={val}
                      type="button"
                      className={`ios-segment-btn${routeAmount === val ? ' active' : ''}`}
                      style={{ padding: '5px 12px', fontSize: 12 }}
                      onClick={() => setRouteAmount(val)}
                    >
                      {val} USDC
                    </button>
                  ))}
                </div>
              </div>

              <div className="ios-picker-row" style={{ marginBottom: 18 }}>
                <span className="ios-picker-label">Ödeme Vadesi</span>
                <div className="ios-segment">
                  {PRESET_DAYS.map((d) => (
                    <button
                      key={d}
                      type="button"
                      className={`ios-segment-btn${days === d ? ' active' : ''}`}
                      style={{ padding: '5px 12px', fontSize: 12 }}
                      onClick={() => setDays(d)}
                    >
                      {d} Gün
                    </button>
                  ))}
                </div>
              </div>

              <div className="ios-kv-list" style={{ paddingTop: 14, borderTop: '1px solid var(--hairline)' }}>
                <div className="ios-kv-row">
                  <span>Karar</span>
                  <strong className={isMove ? 'pos' : ''}>{sim.decision}</strong>
                </div>
                <div className="ios-kv-row">
                  <span>4 Bacaklı Maliyet</span>
                  <strong>0.0400 USDC</strong>
                </div>
                <div className="ios-kv-row">
                  <span>Tahmini Net Fark</span>
                  <strong className={isMove ? 'pos' : ''}>{netText}</strong>
                </div>
                <div className="ios-kv-row">
                  <span>Başa Baş Süresi</span>
                  <strong>{formatBreakEven(sim.breakEvenSeconds)}</strong>
                </div>
                <div className="ios-kv-row">
                  <span>Keccak-256 Teklif Kimliği</span>
                  <strong style={{ color: 'var(--ink-secondary)' }}>{shortAddr(sim.id)}</strong>
                </div>
              </div>
            </LiquidGlass>

            <LiquidGlass className="rail-glass" elevated>
              <div className="card-head" style={{ marginBottom: 14 }}>
                <div className="card-title-group">
                  <span className="card-idx">B</span>
                  <h2>AsyncRoute Durum Makinesi</h2>
                </div>
                <span className="card-meta">Aşama {activeStep + 1} / 6</span>
              </div>

              <div className="rail-steps" role="tablist" aria-label="Durum makinesi adımları">
                {FLOW_STEPS.map((s, idx) => (
                  <button
                    key={s.num}
                    type="button"
                    role="tab"
                    aria-selected={activeStep === idx}
                    className={`rail-step-btn${activeStep === idx ? ' active' : ''}`}
                    onClick={() => setActiveStep(idx)}
                  >
                    <span className="rail-step-idx">{s.num}</span>
                    <span className="rail-step-name">{s.name}</span>
                    <span className="rail-step-fn">{s.fn}</span>
                  </button>
                ))}
              </div>

              <div key={currentStep.num} className="rail-detail">
                <div className="rail-detail-main">
                  <strong>
                    {currentStep.num} · {currentStep.name} ({currentStep.fn})
                  </strong>
                  <p>{currentStep.detail}</p>
                </div>
                <span className="rail-detail-chain">{currentStep.chain}</span>
              </div>

              <div className="rail-foot">
                <span className="card-meta">Her geçiş zincir olaylarıyla doğrulanır ve tekrar gönderim kilitlidir.</span>
                <button
                  type="button"
                  className="btn btn-glass btn-sm"
                  onClick={() => onNavigate('testnet')}
                >
                  Test Ağında İncele <ArrowUpRightIcon />
                </button>
              </div>
            </LiquidGlass>
          </div>
        </section>

        <section
          id="sozlesmeler"
          ref={contractsView.ref}
          className={`editorial-section reveal-block${contractsView.visible ? ' in-view' : ''}`}
        >
          <div className="section-header-split">
            <div>
              <span className="section-kicker">03 / DOĞRULANMIŞ SÖZLEŞMELER</span>
              <h2 className="editorial-h2">
                Fuji ve Dispatch <em>dağıtım kayıtları.</em>
              </h2>
            </div>
            <p className="section-note">
              Avalanche Fuji ve Dispatch üzerinde tamamlanmış gidiş-dönüşlerde kullanılan gerçek sözleşme adresleri.
            </p>
          </div>

          <LiquidGlass className="contracts-shell">
            <div className="contracts-list">
              {CONTRACTS.map((item) => (
                <div key={item.network + item.role} className="contract-row">
                  <span className="contract-net">{item.network}</span>
                  <span className="contract-role">{item.role}</span>
                  <span className="contract-addr" title={item.address}>
                    {shortAddr(item.address)}
                  </span>
                  <div className="contract-actions">
                    <CopyButton value={item.address} />
                    <a href={item.explorer} target="_blank" rel="noreferrer" className="micro-btn">
                      Explorer ↗
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </LiquidGlass>
        </section>
      </main>

      {/* ====================================================================
          ACT 4: TESSERA VISTA WEBGL2 LIVE MOSAIC GALLERY + MARQUEE
          ==================================================================== */}
      <TesseraVistaHero
        showNav={false}
        asSectionHeading
        height="min(82svh, 740px)"
        title={['Rezerv cüzdanda,', 'atıl hazine zincirde.']}
        body="Avalanche hazineleri için ödeme rezervi kilitli, 4 bacaklı maliyeti ve 300 saniyelik veri tazeliğini zincirde doğrulayan deterministik getiri yönlendirme protokolü."
        primary={{ label: 'Launch App', href: '?testnet', onClick: openTestnet }}
        secondary={{ label: 'Yerel Sandbox', href: '?app', onClick: openLocal }}
        painting="/awis-panorama.jpg"
        focus={[0.5, 0.5]}
        tile={1.65}
      />

      {/* ====================================================================
          ACT 5: INTERACTIVE WEBGL2 OPTICAL BLINDS FINAL CTA BANNER
          ==================================================================== */}
      <FinalCtaBanner
        eyebrow="AVALANCHE FUJİ · DİSPATCH HAZİNESİ"
        heading="Rezervini koru, atıl hazineyi zincirde çalıştır."
        body="Ödeme rezervini cüzdanda kilitleyip doğrulanmış 4 bacaklı maliyet hesabı ile zincirler arası getiri rotasını hemen test et."
        primaryLabel="Launch App"
        primaryHref="?testnet"
        onPrimaryClick={openTestnet}
        secondaryLabel="Yerel Sandbox’ı aç"
        secondaryHref="?app"
        onSecondaryClick={openLocal}
      />

      <footer className="landing-foot">
        <div className="landing-foot-inner">
          <button
            type="button"
            className="brand-btn"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          >
            <BrandMark size={24} />
            <span className="brand-wordmark">
              AWIS <em>treasury</em>
            </span>
          </button>
          <span className="ws-footer-meta">Avalanche ICM · Fuji 43113 ↔ Dispatch 779672 · AsyncRoute.sol</span>
          <div className="ws-footer-links">
            <a href="?testnet" onClick={openTestnet}>
              Test Ağı
            </a>
            <a href="?usdt">
              USDT getiri demosu
            </a>
            <a href="?app" onClick={openLocal}>
              Yerel Sandbox
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
