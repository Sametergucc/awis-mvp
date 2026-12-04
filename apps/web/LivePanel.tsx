import { useEffect, useRef, useState } from 'react';
import { formatUnits, parseUnits, toHex } from 'viem';
import type { EIP1193Provider, Hex } from 'viem';
import { owner, fuji, dispatch, token, wrapped, pool, amount, tracker, prepare, client } from './live-route';
import type { Snapshot, Step } from './live-route';
import { evaluateObservedRoute } from '../../services/decision';
import { isRecentRouteBlock } from '../../services/economic-route';
import { labels } from './panel-chain';
import { NetworkPolicy } from './NetworkPolicy';
import {
  AmbientBackdrop,
  AppHeader,
  CopyButton,
  PhaseStepper,
  RouteCorridorVisual,
  WorkspaceFooter,
  handleSpotlight,
  shortHex,
  statusTone,
} from './ui';
import type { AppView } from './ui';

const val = (n: bigint) => formatUnits(n, 6);
const pendingKey = 'awis-testnet-pending:' + fuji.addr;

export function LivePanel({ onNavigate }: { onNavigate?: (view: AppView) => void }) {
  const [s, setSnapshot] = useState<Snapshot>();
  const [error, setError] = useState('');
  const [syncError, setSyncError] = useState('');
  const [stale, setStale] = useState(true);
  const [acct, setAcct] = useState('');
  const [reserve, setReserve] = useState('0');
  const [tech, setTech] = useState(false);
  const [step, setStep] = useState<Step>();
  const [busy, setBusy] = useState(false);
  const [clock, setClock] = useState(Date.now());
  const [tab, setTab] = useState<'policy' | 'logs'>('policy');
  const wallet = useRef<EIP1193Provider | undefined>(undefined);
  const lock = useRef(false);

  const go =
    onNavigate ??
    ((v: AppView) => {
      window.location.search = v === 'testnet' ? '?testnet' : v === 'local' ? '?app' : '';
    });

  useEffect(() => {
    let active = true;
    const load = tracker();
    let timer: ReturnType<typeof setTimeout>;

    const update = async () => {
      try {
        const data = await load();
        if (active) {
          setSnapshot(data);
          setStale(false);
          setSyncError('');
        }
      } catch {
        if (active) {
          setStale(true);
          setSyncError('Zincir bağlantısı kesildi. Okuma tekrar deneniyor.');
        }
      } finally {
        if (active) timer = setTimeout(update, 6000);
      }
    };

    void update();
    const time = setInterval(() => setClock(Date.now()), 1000);
    const detect = (event: Event) => {
      const d = (event as CustomEvent).detail;
      if (d.info.rdns === 'io.metamask') wallet.current = d.provider;
    };
    window.addEventListener('eip6963:announceProvider', detect);
    window.dispatchEvent(new Event('eip6963:requestProvider'));

    return () => {
      active = false;
      clearTimeout(timer);
      clearInterval(time);
      window.removeEventListener('eip6963:announceProvider', detect);
    };
  }, []);

  const provider = () => wallet.current ?? (window as Window & { ethereum?: EIP1193Provider }).ethereum;

  function fail(e: unknown) {
    const err = e as { code?: number; message?: string };
    setError(err.code === 4001 ? 'Cüzdanda imza reddedildi.' : err.message || 'İstek tamamlanamadı.');
  }

  async function connect() {
    try {
      const p = provider();
      if (!p) throw Error('MetaMask veya Core bulunan tarayıcıyı açın.');
      const [a] = await p.request({ method: 'eth_requestAccounts' });
      setAcct(a);
      setError(
        a.toLowerCase() === owner.toLowerCase()
          ? 'Hazine hesabı bağlı.'
          : 'Bu hesap için salt okunur görünüm.'
      );
    } catch (e) {
      fail(e);
    }
  }

  function review(pos?: Snapshot['positions'][number]) {
    try {
      if (!s || !tech || stale || !s.sourceHistoryComplete || !s.sourceFresh) return;
      if ((!s.targetFresh || !s.historyComplete) && pos?.phase !== 5) return;
      if (!/^\d+(\.\d{1,6})?$/.test(reserve)) throw Error('Rezerv için pozitif sayı veya sıfır girin.');
      setStep(prepare(s, parseUnits(reserve, 6), pos));
      setError('');
    } catch (e) {
      fail(e);
    }
  }

  async function sign() {
    if (!step || !tech || lock.current || stale || !s?.sourceHistoryComplete || !s.sourceFresh) return;
    const needsDispatch = step.n.id === dispatch.id || step.requiresTarget;
    if (needsDispatch && (!s.targetFresh || !s.historyComplete)) return;
    lock.current = true;
    setBusy(true);
    try {
      const p = provider();
      if (!p) throw Error('Cüzdan bağlantısı gerekli.');
      const old = localStorage.getItem(pendingKey);
      if (old) {
        const { id, hash } = JSON.parse(old);
        const r = await client(id === fuji.id ? fuji : dispatch).getTransactionReceipt({ hash });
        localStorage.removeItem(pendingKey);
        setStep(undefined);
        setError(
          r.status === 'success'
            ? 'Önceki işlem onaylandı. Pozisyonu yeniden inceleyin.'
            : 'Önceki işlem geri alındı.'
        );
        return;
      }
      if (Date.now() / 1000 >= step.expiry) throw Error('Teklif süresi doldu. Yeniden inceleyin.');
      const [account] = await p.request({ method: 'eth_accounts' });
      if (account?.toLowerCase() !== owner.toLowerCase()) throw Error('Hazine hesabını seçin.');
      if ((await p.request({ method: 'eth_chainId' })) !== toHex(step.n.id)) {
        setError('Yanlış ağ. ' + step.n.name + ' ağına geçişi cüzdanda onaylayın.');
        await p.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: toHex(step.n.id) }] });
      }
      if ((await p.request({ method: 'eth_chainId' })) !== toHex(step.n.id)) {
        throw Error('Yanlış ağ: ' + step.n.name + ' gerekli.');
      }
      const heads = await Promise.all((needsDispatch ? [fuji, dispatch] : [fuji]).map(n => client(n).getBlock()));
      const wall = BigInt(Math.floor(Date.now() / 1000));
      if (heads.some(head => !isRecentRouteBlock(head.timestamp, wall)))
        throw Error('Ağın son bloğu eski. İmza isteği durduruldu.');
      await client(step.n).call({ account, to: step.to, data: step.data });
      if (Date.now() / 1000 >= step.expiry) throw Error('Teklif süresi doldu.');
      const hash = (await p.request({
        method: 'eth_sendTransaction',
        params: [{ from: account, to: step.to, data: step.data, value: '0x0' }],
      })) as Hex;
      localStorage.setItem(pendingKey, JSON.stringify({ id: step.n.id, hash }));
      setError('Zincir onayı bekleniyor: ' + hash);
      const receipt = await client(step.n).waitForTransactionReceipt({ hash, timeout: 90000 });
      localStorage.removeItem(pendingKey);
      setStep(undefined);
      setError(
        receipt.status === 'success'
          ? 'İşlem onaylandı. Zincir olayları güncelleniyor.'
          : 'İşlem geri alındı.'
      );
    } catch (e) {
      fail(e);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  const economic = evaluateObservedRoute(
    {
      sourceChain: 43113,
      targetChain: 779672,
      token,
      pool,
      vault: fuji.addr,
      sourceBps: 0n,
      amount,
      minShares: s?.shares,
    },
    s?.liquidity ?? null
  );

  const networkNotice = syncError || (s && !s.sourceFresh
    ? `Fuji son blok ${s.sourceBlock} eski. İmza adımları beklemede.`
    : s && s.targetBlock === undefined ? 'Dispatch verisi şu an alınamıyor. Fuji kayıtları gösteriliyor.'
    : s && !s.targetFresh
      ? `Dispatch son blok ${s.targetBlock} eski. Yeni transferler beklemede.`
      : s && !s.historyComplete ? 'Zincir geçmişi yükleniyor.' : '');
  const statusMessage = [networkNotice, error].filter(Boolean).join(' ');
  const tone = statusTone(statusMessage);
  const isOwner = acct.toLowerCase() === owner.toLowerCase();

  return (
    <div className="awis-shell">
      <AmbientBackdrop />
      <div className="ws-dot-aura" aria-hidden="true" />
      <AppHeader mode="testnet" onNavigate={go} />

      <main className="app-main">
        {/* COCKPIT HEADER */}
        <header className="ws-header">
          <div className="ws-header-left">
            <div className="ws-status-line">
              <span className={`sync-dot${stale || !s?.sourceFresh || !s.targetFresh ? ' loading' : ' live'}`} aria-hidden="true" />
              <span>
                Avalanche Testnet · {stale ? 'RPC bağlantısı yenileniyor' : !s?.targetFresh ? 'Dispatch blok bekleniyor' : s.bound ? 'ICM eşlemesi aktif' : 'Eşleme bekleniyor'}
              </span>
            </div>
            <h1 className="editorial-h1">
              Test ağı <em>hazinesi.</em>
            </h1>
            <p className="ws-subtitle">
              Fuji ve Dispatch hazine bakiyelerini izleyin, rezerv sınırını kilitleyin ve zincirler arası pozisyonları yönetin.
            </p>
          </div>

          <div className="ws-header-right">
            {acct ? (
              <div className="ws-wallet-pill">
                <span className={`sync-dot${isOwner ? ' live' : ''}`} aria-hidden="true" />
                <code title={acct}>{shortHex(acct, 8, 5)}</code>
                <span className={`role-chip${isOwner ? ' owner' : ''}`}>
                  {isOwner ? 'Hazine Sahibi' : 'Salt Okunur'}
                </span>
                <CopyButton value={acct} />
              </div>
            ) : (
              <button type="button" className="btn btn-primary btn-lg" onClick={connect}>
                Cüzdan bağla
              </button>
            )}
          </div>
        </header>

        <p role="status" className={`status-banner${tone ? ` tone-${tone}` : ''}`}>
          {statusMessage}
        </p>

        {/* HERO TREASURY STAGE (ASYMMETRIC BENTO + LIVE CORRIDOR) */}
        <div className="metrics metrics-hero-4">
          <section className="metric-featured" onMouseMove={handleSpotlight}>
            <div className="metric-featured-top">
              <div>
                <small>Fuji · 43113 · Ana Hazine</small>
                <h3>Hazine bakiyesi</h3>
              </div>
              <span className="ws-tag">Test USDC</span>
            </div>
            <b className={!s ? 'metric-loading' : ''}>{s ? `${val(s.balance)} USDC` : '…'}</b>
            <RouteCorridorVisual
              fromTitle="Fuji"
              fromSub="43113 · Kaynak"
              toTitle="Dispatch"
              toSub="779672 · Havuz"
              badge={s?.bound ? 'ICM Bağlı' : 'Teleporter'}
              active={!stale}
            />
          </section>

          <div className="metrics-subgrid">
            <section onMouseMove={handleSpotlight}>
              <small>Fuji · Harcama İzni</small>
              <h3>Kasa izni</h3>
              <b className={!s ? 'metric-loading' : ''}>{s ? `${val(s.allowance)} USDC` : '…'}</b>
            </section>
            <section onMouseMove={handleSpotlight}>
              <small>Dispatch · 779672</small>
              <h3>Çekilebilir likidite</h3>
              <b className={s?.liquidity === undefined ? 'metric-loading' : ''}>{s?.liquidity === undefined ? '…' : `${val(s.liquidity)} USDC`}</b>
            </section>
            <section onMouseMove={handleSpotlight}>
              <small>ICM Eşlemesi</small>
              <h3>Kasa bağlantısı</h3>
              <b className={!s ? 'metric-loading' : ''}>{s ? (s.bound ? 'Bağlı' : 'Bekliyor') : '…'}</b>
            </section>
          </div>
        </div>

        {/* PRIMARY 2-COLUMN WORKSPACE */}
        <div className="ws-grid">
          {/* LEFT: TRANSFER & SIGNATURE COCKPIT */}
          <section className="ws-card ws-card-primary">
            <div className="ws-card-head">
              <div>
                <h2>Transfer ve Onay</h2>
                <p className="ws-card-sub">Ödeme rezervini koruyarak 0,1 test USDC teknik transferini yürütün.</p>
              </div>
              <span className="ws-tag">0,1 test USDC</span>
            </div>

            <div className="ws-notice">
              <div className="ws-notice-top">
                <span className="ws-notice-label">Ekonomik teklif durumu</span>
                <strong className="decision-tag warn">{economic.decision}</strong>
              </div>
              <p>{economic.reason}</p>
              <a href="?usdt">Canlı USDT getiri karşılaştırmasını aç</a>
            </div>

            <label className="glass-checkbox">
              <input
                type="checkbox"
                checked={tech}
                onChange={(e) => {
                  setTech(e.target.checked);
                  setStep(undefined);
                }}
              />
              <span>0,1 test USDC ile teknik test transferini seçiyorum</span>
            </label>

            <label className="field-label">
              Cüzdanda kalacak asgari rezerv
              <div className="input-shell">
                <input
                  className="field-input"
                  value={reserve}
                  onChange={(e) => {
                    setReserve(e.target.value);
                    setStep(undefined);
                  }}
                />
                <span className="input-unit">test USDC</span>
              </div>
            </label>

            <p className="ws-helper">
              Hedefte havuza giriş ve çıkış işlemleri Dispatch ağında ayrı cüzdan imzası gerektirir.
            </p>

            {tech && s && (!s.bound || !s.positions.length) && !step && (
              <button
                type="button"
                className="btn btn-primary btn-lg btn-full"
                disabled={stale || busy || !s.historyComplete || !s.sourceFresh || !s.targetFresh}
                onClick={() => review()}
              >
                Sonraki işlemi incele
              </button>
            )}

            {step && (
              <div className="ws-review-box">
                <div className="ws-review-head">
                  <strong>{step.name}</strong>
                  <span className="ws-tag">
                    {step.n.name} ({step.n.id})
                  </span>
                </div>

                <dl className="ws-kv">
                  <div>
                    <dt>İşlem tutarı</dt>
                    <dd>{val(step.units)} test USDC</dd>
                  </div>
                  <div>
                    <dt>Ödeme rezervi</dt>
                    <dd>{reserve} test USDC</dd>
                  </div>
                  <div>
                    <dt>Asgari çıktı</dt>
                    <dd>{step.minimum}</dd>
                  </div>
                  <div>
                    <dt>Gas birimi</dt>
                    <dd>{step.n.gas}</dd>
                  </div>
                </dl>

                <details className="ws-details">
                  <summary>Sözleşme ve token adreslerini göster</summary>
                  <dl className="ws-kv ws-kv-compact">
                    <div>
                      <dt>Çağrılan sözleşme</dt>
                      <dd title={step.to}>{shortHex(step.to, 10, 6)}</dd>
                    </div>
                    <div>
                      <dt>Token</dt>
                      <dd title={step.n.id === 43113 ? token : wrapped}>
                        {shortHex(step.n.id === 43113 ? token : wrapped, 10, 6)}
                      </dd>
                    </div>
                    <div>
                      <dt>Dispatch havuzu</dt>
                      <dd title={pool}>{shortHex(pool, 10, 6)}</dd>
                    </div>
                    <div>
                      <dt>Mevcut Fuji izni</dt>
                      <dd>{val(s?.allowance ?? 0n)} test USDC</dd>
                    </div>
                  </dl>
                </details>

                {clock / 1000 >= step.expiry ? (
                  <strong className="caution-note" style={{ display: 'block', marginTop: 14 }}>
                    Teklif süresi doldu. Yeniden inceleyin.
                  </strong>
                ) : (
                  <div className="btn-row" style={{ marginTop: 16 }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-lg btn-full"
                      disabled={busy || stale || !isOwner || !s?.sourceHistoryComplete || !s.sourceFresh || ((step.n.id === dispatch.id || step.requiresTarget) && (!s.targetFresh || !s.historyComplete))}
                      onClick={sign}
                    >
                      MetaMask’ta incele ve imzala
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* RIGHT: ACTIVE POSITIONS & PIPELINE */}
          <section className="ws-card">
            <div className="ws-card-head">
              <div>
                <h2>Aktif Pozisyonlar</h2>
                <p className="ws-card-sub">Fuji ↔ Dispatch arası 6 aşamalı köprü ve ERC-4626 havuz takibi.</p>
              </div>
              <span className="ws-tag">{s ? `${s.positions.length} pozisyon` : 'Okunuyor'}</span>
            </div>

            {!s ? (
              <div className="ws-empty">
                <PhaseStepper phase={0} preview />
                <strong>İki zincirin olayları okunuyor…</strong>
                <p>Fuji (43113) ve Dispatch (779672) sözleşme kayıtları senkronize ediliyor.</p>
              </div>
            ) : s.positions.length === 0 ? (
              <div className="ws-empty">
                <PhaseStepper phase={0} preview />
                <strong>Açılmış pozisyon yok.</strong>
                <p>Sol panelden 0,1 test USDC teknik transferini seçerek 6 aşamalı akışı başlatabilirsiniz.</p>
              </div>
            ) : (
              <div className="ws-stack">
                {s.positions.map((pos) => (
                  <article key={pos.id} className="position-card">
                    <div className="position-top">
                      <strong className="position-title">
                        {labels[pos.phase]} · {val(pos.amount)} test USDC
                      </strong>
                      <span className="ws-tag">{pos.network}</span>
                    </div>
                    <div className="position-meta-row">
                      <code className="position-id" title={pos.id}>
                        {shortHex(pos.id, 14, 10)}
                      </code>
                      <CopyButton value={pos.id} />
                    </div>
                    <PhaseStepper phase={pos.phase} />
                    {[1, 4].includes(pos.phase) ? (
                      <p className="caution-note">Teslimat bekleniyor. Aynı transferi yeniden başlatmayın.</p>
                    ) : (
                      tech &&
                      [2, 3, 5].includes(pos.phase) && (
                        <button
                          type="button"
                          className="btn btn-primary"
                          disabled={busy || stale || !s.sourceHistoryComplete || !s.sourceFresh || (pos.phase !== 5 && (!s.targetFresh || !s.historyComplete))}
                          onClick={() => review(pos)}
                        >
                          Pozisyon işlemini incele
                        </button>
                      )
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* CLEAN SECONDARY WORKSPACE TABS */}
        <section className="ws-secondary">
          <div className="ws-tabbar" role="tablist" aria-label="Gelişmiş kayıtlar">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'policy'}
              className={`ws-tab${tab === 'policy' ? ' active' : ''}`}
              onClick={() => setTab('policy')}
            >
              Operatör Politikası
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'logs'}
              className={`ws-tab${tab === 'logs' ? ' active' : ''}`}
              onClick={() => setTab('logs')}
            >
              Zincir Kayıtları ({s?.rows.length ?? 0})
            </button>
          </div>

          {tab === 'policy' ? (
            <NetworkPolicy
              snapshot={s}
              reserve={reserve}
              review={(next) => {
                setTech(true);
                setStep(next);
              }}
            />
          ) : (
            <section className="ws-card">
              <div className="ws-card-head">
                <div>
                  <h2>Zincir Kayıtları</h2>
                  <p className="ws-card-sub">Fuji ve Dispatch üzerinde doğrulanmış tüm işlem geçişleri.</p>
                </div>
                <span className="ws-tag">{s?.rows.length ?? 0} işlem</span>
              </div>
              {s?.rows.length ? (
                <div className="log-list">
                  {s.rows.map((r, i) => (
                    <div key={i} className="log-row">
                      <span className="log-label">
                        <span className="log-net-pill">{r.network}</span>
                        <strong>{labels[r.phase]}</strong>
                      </span>
                      <a href={r.url} target="_blank" rel="noreferrer" className="log-link" title={r.hash}>
                        {shortHex(r.hash, 12, 8)} ↗
                      </a>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="ws-helper">Henüz kaydedilmiş zincir olayı yok.</p>
              )}
            </section>
          )}
        </section>

        <WorkspaceFooter mode="testnet" onNavigate={go} />
      </main>
    </div>
  );
}
