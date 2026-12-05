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
const TESTNET_RECEIPTS = [
  { label: 'Gönderim', chain: fuji, block: 62088955, hash: '0x242be6e3697c9307d4cbaba958cd007d90816a0d64c3dbe20eaaadf301f883ab' },
  { label: 'Token teslimi', chain: dispatch, block: 34962, hash: '0x77f564d3150ad0f4ff2ae6b6a582ca35a73b5f12b830bb8613afdd6847f22c40' },
  { label: 'ICM komutu', chain: dispatch, block: 34963, hash: '0xcd9d5a6a1bf163ce230d321157af62463651d2a430458716bd279c1f74ef2faf' },
  { label: 'Havuz girişi', chain: dispatch, block: 34964, hash: '0x4c0462358e61c72a450516724c3dc1d15d1addaacecb2f582e2634c3f88fb42c' },
  { label: 'Havuz çıkışı ve dönüş', chain: dispatch, block: 34965, hash: '0x76c1874687bb6375d18857c43074a18aa2ccf34d67fc54d7bd042a5688f610ef' },
  { label: 'Dönüş teslimatı', chain: fuji, block: 62089234, hash: '0x34408de781c48cbf99e792526cce90101046528a316c3c92b7b434cc3acd42b2' },
  { label: 'Hazineye çekim', chain: fuji, block: 62089342, hash: '0x93a1f16931bd0a9ba49642a8c658873cef5fa537f5928c0f9576c3949f61f765' },
] as const;

const AAVE_FUJI_RECEIPTS = [
  { label: 'USDC harcama izni', chain: fuji, block: 62107558, hash: '0x6457863d8c05785833ce37e5957af536146b75901c56563e616f2d18126aa14a' },
  { label: 'Aave V3 havuzuna yatırma', chain: fuji, block: 62107629, hash: '0x86e9c839cb3a8e24e1e0f810cbf89ad8ce5ed6a660e86f55b97273fed24af6e5' },
  { label: 'Aave V3 havuzundan hazineye çekim', chain: fuji, block: 62107662, hash: '0xd3331a2c95512613ceff136ad6562c8172b46fc500b99a7fd4e5c3c6af108a17' },
] as const;

function ReceiptList({ receipts }: { receipts: ReadonlyArray<{
  label: string; chain: typeof fuji; block: number; hash: string;
}> }) {
  return <ul className="contracts-list proof-receipts">
    {receipts.map(({ label, chain, block, hash }) => (
      <li key={hash} className="contract-row">
        <span className="contract-net">{chain.name}</span>
        <span className="contract-role">{label}</span>
        <span className="contract-addr">Blok {block.toLocaleString('tr-TR')}</span>
        <a href={`${chain.explorer}/tx/${hash}`} target="_blank" rel="noreferrer"
          className="micro-btn" aria-label={`${chain.name} · ${label} makbuzu`}>Makbuzu aç ↗</a>
      </li>
    ))}
  </ul>;
}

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
      'Token köprüsü ve hedef talimatı aynı pozisyon kimliğiyle iletilir. Sözleşme her teklif kimliğini bir kez kabul eder.',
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
          <stop offset="52%" stopColor="#F5A3A4" />
          <stop offset="100%" stopColor="#E84142" />
        </linearGradient>
      </defs>
      <circle cx="18" cy="30" r="7.4" stroke="url(#keyMetal)" strokeWidth="4" />
      <circle cx="18" cy="30" r="2.2" fill="#E84142" />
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

  const openUsdt = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    onNavigate('usdt');
  };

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
            <a href="#kanit">Zincir kanıtları</a>
            <a href="?usdt" onClick={openUsdt}>
              Canlı USDT
            </a>
          </div>

          <div className="dock-actions">
            <a href="?testnet" className="btn btn-ghost btn-sm" onClick={openTestnet}>
              Test ağı
            </a>
            <a href="#akis" className="btn btn-primary btn-sm">
              Demoyu dene
            </a>
          </div>
        </nav>
      </div>

      {/* ACT 1: ALPINE HORIZON OPENING HERO */}
      <CloudLedgeHero
        id="top"
        height="min(100svh, 900px)"
        eyebrow="AVALANCHE FUJI · DISPATCH ÜZERİNDE"
        word="awis"
        blurb="Ödeme rezervi cüzdanında kalsın. Kalan bakiyeyi taşımaya değip değmeyeceğini cüzdan bağlamadan dene."
        ctaLabel="Demoyu dene"
        ctaHref="#akis"
        name="AVALANCHE ICM · ICTT"
        note="Tamamlanan turu göster"
        noteHref="#kanit"
        services={['rezerv', 'köprü', 'otomasyon']}
        asSectionHeading={false}
        immediate
      />

      {/* ACT 2: CORE ARCHITECTURE CARDS */}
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
                      <stop offset="0%" stopColor="#E84142" />
                      <stop offset="52%" stopColor="#FFD2D2" />
                      <stop offset="100%" stopColor="#34D399" />
                    </linearGradient>
                    <filter id="orbGlow" x="-50%" y="-50%" width="200%" height="200%">
                      <feGaussianBlur stdDeviation="2.8" result="blur" />
                      <feMerge>
                        <feMergeNode in="blur" />
                        <feMergeNode in="SourceGraphic" />
                      </feMerge>
                    </filter>
                  </defs>
                  <path d="M48 76 C102 22, 178 22, 232 56" stroke="rgba(232,65,66,0.28)" strokeWidth="1.5" />
                  <path
                    d="M48 76 C102 22, 178 22, 232 56"
                    stroke="url(#arcGlow)"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    className="globe-arc-beam"
                  />
                  <circle cx="48" cy="76" r="3.6" fill="#E84142" />
                  <circle cx="232" cy="56" r="3.6" fill="#34D399" />
                  <circle r="3.8" fill="#FFFFFF" filter="url(#orbGlow)">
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
                <span className="lilix-float-pill">Örnek hedef APR %8 · Simülasyon</span>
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
                Cüzdansız demo <em>ve 6 aşamalı akış.</em>
              </h2>
            </div>
            <p className="section-note">
              Örnek hazine için strateji tutarını ve vadeyi seç. Karar motoru, varsayılan getiri ve masraflarla iki seçeneği karşılaştırsın.
            </p>
          </div>

          <div className="engine-split">
            <LiquidGlass className="sim-panel" elevated>
              <div className="card-head" style={{ marginBottom: 14 }}>
                <div className="card-title-group">
                  <span className="card-idx">A</span>
                  <h2>Teklif Simülatörü</h2>
                </div>
                <span className="card-meta">Örnek bakiye · 1.000 USDC</span>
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
                <span>Cüzdanda kalacak rezerv: {reserveAmount} USDC</span>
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

              <div className="ios-picker-row">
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

              <div className="sim-assumption-grid">
                <div className="sim-assumption-cell">
                  <span>Varsayılan APR · Kaynak → Hedef</span>
                  <strong>%0 → %8</strong>
                </div>
                <div className="sim-assumption-cell">
                  <span>Veri Tazelik Sınırı</span>
                  <strong>≤ 300 sn</strong>
                </div>
              </div>

              <div className="ios-kv-list" style={{ paddingTop: 14, borderTop: '1px solid var(--hairline)' }}>
                <div className="ios-kv-row">
                  <span>Karar</span>
                  <strong className={isMove ? 'pos' : ''}>{sim.decision}</strong>
                </div>
                <div className="ios-kv-row">
                  <span>Varsayılan toplam masraf</span>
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
                <span className="card-meta">Tamamlanan test turunun adımlarını makbuzlardan incele.</span>
                <a href="#kanit" className="btn btn-glass btn-sm">
                  Turun sonucunu gör <ArrowUpRightIcon />
                </a>
              </div>
            </LiquidGlass>
          </div>
        </section>

        <section id="kanit" className="editorial-section" aria-labelledby="proof-heading">
          <div className="section-header-split">
            <div>
              <span className="section-kicker">4–5 ARALIK 2026 · TEST AĞI KAYITLARI</span>
              <h2 id="proof-heading" className="editorial-h2">Para hazineye döndü.</h2>
            </div>
            <p className="section-note">
              Hazine 20 test USDC’nin 19,9’unu cüzdanında tuttu. Kalan 0,1 test USDC
              Dispatch’e gitti, test havuzuna yatırıldı ve 8 dakika 43 saniye sonra Fuji’deki cüzdana geri çekildi.
            </p>
          </div>
          <LiquidGlass className="contracts-shell">
            <article className="proof-run">
              <h3>Fuji → Dispatch test havuzu → Fuji</h3>
              <p>Tur sonunda cüzdanda 20 test USDC vardı. Açık anapara ve gerçekleşen havuz getirisi 0 test USDC oldu. Ağ ücretleri AVAX ve DIS ile ödendi.</p>
              <details open><summary>Gidişten çekime 7 işlem makbuzu</summary>
                <ReceiptList receipts={TESTNET_RECEIPTS} />
              </details>
            </article>
            <article className="proof-run">
              <h3>Kaynak ağda kalma seçeneği · Aave V3 Fuji</h3>
              <p>Hazine ayrı bir işlemde 0,1 test USDC’yi doğrudan Aave’ye yatırdı.
                55 saniye sonra 0,1 test USDC çekti. Cüzdan bakiyesi 20 test USDC’ye, aToken bakiyesi sıfıra döndü.</p>
              <details><summary>Aave için izin, yatırma ve çekim makbuzları</summary>
                <ReceiptList receipts={AAVE_FUJI_RECEIPTS} />
              </details>
            </article>
            <article className="proof-run">
              <h3>Aave adaptörü · Yerel Fuji fork testi</h3>
              <p>Fuji’nin 62.142.508 numaralı bloktaki durumuyla çalışan testte kasa, Aave ERC-4626 paylarını aldı,
                bozdurdu ve açık anaparayı sıfırladı. Bu testte zincirler arası teslimatı yerel test sözleşmesi sağladı.</p>
            </article>
          </LiquidGlass>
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

      {/* ACT 4: LIVE VERIFIED TESTNET PROOF GALLERY */}
      <TesseraVistaHero
        showNav={false}
        asSectionHeading
        height="min(78svh, 700px)"
        title={['Zincirde doğrulanmış,', 'ölçülebilir akış.']}
        body="Fuji ve Dispatch test ağlarında tamamlanan gerçek ICM/ICTT gidiş-dönüşleri, şifreli operatör iptal turları ve Aave V3 Fuji kaynak havuzu mutabakatı."
        proofs={[
          { value: '3 sn', label: 'Fuji → Dispatch ICTT' },
          { value: '20 → 20 test USDC', label: 'Tarihsel hazine bakiyesi' },
          { value: '8 dk 43 sn', label: 'Manuel turda cüzdana dönüş' },
        ]}
        painting="/awis-panorama.jpg"
        focus={[0.5, 0.5]}
        tile={1.65}
      />

      {/* ACT 5: INTERACTIVE OPTICAL BLINDS FINAL CTA */}
      <FinalCtaBanner
        eyebrow="AVALANCHE FUJI · DISPATCH HAZİNESİ"
        heading="Rezervini koru, atıl hazineyi zincirde çalıştır."
        body="Örnek bütçeyle getiri karşılaştırmasını dene ve tamamlanan test ağı turunun makbuzlarını aç."
        primaryLabel="Demoyu dene"
        primaryHref="#akis"
        secondaryLabel="Zincir kanıtlarını gör"
        secondaryHref="#kanit"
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
          <nav className="ws-footer-links" aria-label="Sayfa bağlantıları">
            <a href="#top">Ana Sayfa</a>
            <a href="?usdt" onClick={openUsdt}>
              Canlı USDT
            </a>
            <a href="?testnet" onClick={openTestnet}>
              Fuji ↔ Dispatch
            </a>
            <a href="?app" onClick={openLocal}>
              Yerel Sandbox
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
