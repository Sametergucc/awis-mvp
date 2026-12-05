import { useEffect, useRef, useState } from 'react';
import { formatUnits, parseUnits, toHex } from 'viem';
import type { EIP1193Provider, Hex } from 'viem';
import { owner, fuji, dispatch, token, wrapped, pool, amount, tracker, prepare, client, isOpenPosition, readManualRouteState } from './live-route';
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
  WorkspaceFooter,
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
  const [returnMinimums, setReturnMinimums] = useState<Record<string, string>>({});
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
      window.location.search = v === 'usdt' ? '?usdt' : v === 'testnet' ? '?testnet' : v === 'local' ? '?app' : '';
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
      const normalizedReserve = reserve.trim().replace(',', '.');
      if (!pos && !/^\d{1,12}(\.\d{1,6})?$/.test(normalizedReserve)) {
        throw Error('Rezerv için en fazla altı ondalık basamakla pozitif sayı veya sıfır girin.');
      }
      setStep(prepare(s, pos ? 0n : parseUnits(normalizedReserve, 6), pos, pos ? returnMinimums[pos.id] : undefined));
      setError('');
    } catch (e) {
      setStep(undefined);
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
      if (step.manual) {
        const state = await readManualRouteState(client(fuji), heads[0].number);
        if (state.routeNonce !== step.manual.routeNonce || state.outstanding !== 0n) {
          setStep(undefined);
          throw Error('Kasa durumu değişti. Pozisyonları kontrol edip teklifi yeniden hazırlayın.');
        }
      }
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

  const targetBlockTime = s?.targetBlockTime === undefined ? '' : new Date(Number(s.targetBlockTime) * 1000)
    .toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' });
  const networkNotice = syncError || (s && !s.sourceFresh
    ? `Fuji son blok ${s.sourceBlock} eski. İmza adımları beklemede.`
    : s && s.targetBlock === undefined ? 'Dispatch verisi şu an alınamıyor. Fuji kayıtları gösteriliyor.'
    : s && !s.targetFresh
      ? `Dispatch son blok ${s.targetBlock} eski (${targetBlockTime} TSİ). Dispatch işlemleri beklemede.`
      : s && !s.historyComplete ? 'Zincir geçmişi yükleniyor.' : '');
  const statusMessage = [networkNotice, error].filter(Boolean).join(' ');
  const tone = statusTone(statusMessage);
  const isOwner = acct.toLowerCase() === owner.toLowerCase();
  const openPositions = s?.positions.filter(isOpenPosition) ?? [];
  const closedPositions = s?.positions.filter((position) => !isOpenPosition(position)).reverse() ?? [];
  const hasPositions = openPositions.length > 0;
  const step1State = acct ? 'done' : 'active';
  const step2State = hasPositions ? 'done' : acct ? 'active' : '';
  const step3State = hasPositions ? 'active' : '';

  return (
    <div className="awis-shell">
      <AmbientBackdrop />
      <div className="ws-dot-aura" aria-hidden="true" />
      <AppHeader mode="testnet" onNavigate={go} />

      <main className="app-main">
        {/* HEADER */}
        <header className="ws-header">
          <div className="ws-header-left">
            <div className="ws-status-line">
              <span className={`sync-dot${stale || !s?.sourceFresh || !s.targetFresh ? ' loading' : ' live'}`} aria-hidden="true" />
              <span>
                Avalanche Testnet · {stale ? 'RPC bağlantısı yenileniyor' : !s?.targetFresh ? 'Dispatch blok bekleniyor' : s.bound ? 'Fuji ↔ Dispatch ICM bağlı' : 'Eşleme bekleniyor'}
              </span>
            </div>
            <h1 className="editorial-h1">
              Test ağı <em>hazinesi.</em>
            </h1>
            <p className="ws-subtitle">
              Fuji’deki test USDC rezervini koruyarak Dispatch ERC-4626 havuzuna güvenli çapraz zincir transferi yapın.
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

        {/* 1. ARCHITECTURAL TREASURY LEDGER STRIP (FLAT HAIRLINES — ZERO NESTED BOXES) */}
        <div className="metrics ledger-strip">
          <div className="ledger-cell primary">
            <span className="ledger-kicker">FUJI 43113 · ANA HAZİNE</span>
            <b className={!s ? 'metric-loading' : ''}>{s ? `${val(s.balance)} USDC` : '…'}</b>
            <div className="ledger-route-micro">
              <span>Fuji</span>
              <span className="ledger-route-bar" aria-hidden="true" />
              <span>Dispatch</span>
            </div>
          </div>

          <div className="ledger-cell">
            <span className="ledger-kicker">FUJI · KASA İZNİ</span>
            <b className={!s ? 'metric-loading' : ''}>{s ? `${val(s.allowance)} USDC` : '…'}</b>
            <span className="ledger-meta">Kaynak kasaya onaylı</span>
          </div>

          <div className="ledger-cell">
            <span className="ledger-kicker">DISPATCH · HAVUZ LİKİDİTESİ</span>
            <b className={s?.liquidity === undefined ? 'metric-loading' : ''}>
              {s?.liquidity === undefined ? '…' : `${val(s.liquidity)} USDC`}
            </b>
            <span className="ledger-meta">ERC-4626 çekilebilir</span>
          </div>

          <div className="ledger-cell">
            <span className="ledger-kicker">ICM KÖPRÜ EŞLEMESİ</span>
            <b className={!s ? 'metric-loading' : ''}>{s ? (s.bound ? 'Bağlı' : 'Bekliyor') : '…'}</b>
            <span className="ledger-meta">
              <a href={`${fuji.explorer}/address/${fuji.addr}`} target="_blank" rel="noreferrer">
                {shortHex(fuji.addr, 6, 4)} ↗
              </a>
            </span>
          </div>
        </div>

        {/* 2. DYNAMIC 3-STEP JOURNEY STRIP */}
        <div className="journey-bar" aria-label="İşlem adımları">
          <div className={`journey-step ${step1State}`}>
            <span className="journey-num">{acct ? '✓' : '1'}</span>
            <div className="journey-copy">
              <strong>Cüzdanı bağla</strong>
              <span>{acct ? `${shortHex(acct, 6, 4)} bağlı` : 'Sağ üstten MetaMask bağlayın'}</span>
            </div>
          </div>
          <div className={`journey-step ${step2State}`}>
            <span className="journey-num">{hasPositions ? '✓' : '2'}</span>
            <div className="journey-copy">
              <strong>Rezervi belirle ve onayla</strong>
              <span>0,1 test USDC teknik transfer emri</span>
            </div>
          </div>
          <div className={`journey-step ${step3State}`}>
            <span className="journey-num">3</span>
            <div className="journey-copy">
              <strong>Havuzu ve dönüşü izle</strong>
              <span>Fuji → Dispatch 6 aşamalı takip</span>
            </div>
          </div>
        </div>

        {/* 3. TWO-COLUMN ARCHITECTURAL TERMINAL SPLIT */}
        <div className="terminal-split">
          {/* LEFT: PRECISION ORDER TICKET */}
          <section className="terminal-ticket">
            <div className="ticket-head">
              <div>
                <h2>Transfer Emri</h2>
                <p>Rezerv korumalı çapraz zincir transferini hazırlayın ve imzalayın.</p>
              </div>
              <span className="ws-tag">0,1 test USDC</span>
            </div>

            <div className="route-inline">
              <div className="route-inline-ends">
                <span className="route-node">
                  <i className="route-dot src" aria-hidden="true" />
                  Fuji (43113)
                </span>
                <span className="route-arrow">→</span>
                <span className="route-node">
                  <i className="route-dot dst" aria-hidden="true" />
                  Dispatch (779672)
                </span>
              </div>
              <span className="route-amount-pill">ERC-4626 Havuz</span>
            </div>

            <div className="callout-strip">
              <div className="callout-strip-head">
                <span className="callout-strip-title">Otomatik ekonomik teklif</span>
                <strong className="decision-tag warn">{economic.decision}</strong>
              </div>
              <p>
                {economic.reason} Canlı piyasa kuru olmadan sistem tahmini getiri uydurmaz; aşağıdan yalnız teknik test transferi başlatılabilir.
              </p>
              <a
                href="?usdt"
                className="callout-link"
                onClick={(e) => {
                  e.preventDefault();
                  go('usdt');
                }}
              >
                Canlı C-Chain USDT getiri karşılaştırmasını aç →
              </a>
            </div>

            <div className="ticket-section">
              <label className="field-label" style={{ marginBottom: 0 }}>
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
              <p className="ticket-field-note">
                Transfer sonrası cüzdan bakiyesi bu tutarın altına düşerse sözleşme işlemi atomik olarak reddeder.
              </p>
            </div>

            <div className="ticket-section">
              <label className="ticket-check">
                <input
                  type="checkbox"
                  checked={tech}
                  onChange={(e) => {
                    setTech(e.target.checked);
                    setStep(undefined);
                  }}
                />
                <span>
                  0,1 test USDC teknik test transferini onaylıyorum
                  <small>Hedefte havuza giriş ve çıkış Dispatch ağında ayrı cüzdan imzası ister.</small>
                </span>
              </label>
            </div>

            {!tech && !step && (
              <p className="ticket-field-note" style={{ marginTop: 0 }}>
                Devam etmek için yukarıdaki teknik transfer onay kutusunu işaretleyin.
              </p>
            )}

            {tech && s && (!s.bound || (!hasPositions && s.outstanding === 0n)) && !step && (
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
              <div className="ticket-review">
                <div className="ws-review-head">
                  <strong>{step.name}</strong>
                  <span className="ws-tag">
                    {step.n.name} ({step.n.id})
                  </span>
                </div>

                <dl className="ticket-kv">
                  <div>
                    <dt>{step.exit ? 'Yatırılan tutar' : 'İşlem tutarı'}</dt>
                    <dd>{val(step.units)} test USDC</dd>
                  </div>
                  {step.exit ? (
                    <div>
                      <dt>Tahmini bozdurma tutarı</dt>
                      <dd>{step.exit.estimatedReturn === undefined ? 'Okunamadı' : `${val(step.exit.estimatedReturn)} test USDC`}</dd>
                    </div>
                  ) : (
                    <div>
                      <dt>Ödeme rezervi</dt>
                      <dd>{reserve} test USDC</dd>
                    </div>
                  )}
                  <div>
                    <dt>Asgari çıktı</dt>
                    <dd>{step.minimum}</dd>
                  </div>
                  <div>
                    <dt>Gas birimi</dt>
                    <dd>{step.n.gas}</dd>
                  </div>
                  {step.manual && (
                    <div>
                      <dt>Teklif kimliği</dt>
                      <dd title={step.manual.quoteId}>{shortHex(step.manual.quoteId, 14, 10)}</dd>
                    </div>
                  )}
                </dl>

                <details className="ws-details">
                  <summary>Sözleşme ve token adreslerini göster</summary>
                  <dl className="ticket-kv">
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
                  <div className="btn-row" style={{ marginTop: 18 }}>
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
                <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => setStep(undefined)}>
                  İncelemeyi kapat
                </button>
              </div>
            )}
          </section>

          {/* RIGHT: FLAT ARCHITECTURAL PIPELINE & POSITIONS LEDGER */}
          <section className="terminal-ledger">
            <div className="ledger-col-head">
              <h2>Canlı Pozisyon Takibi</h2>
              <span>{s ? `${openPositions.length} aktif pozisyon` : 'Okunuyor…'}</span>
            </div>

            {!s ? (
              <div className="ledger-pipeline-wrap">
                <PhaseStepper phase={0} preview />
                <p className="ticket-field-note" style={{ marginTop: 16 }}>
                  Fuji (43113) ve Dispatch (779672) sözleşme olayları okunuyor…
                </p>
              </div>
            ) : !hasPositions ? (
              <>
                <div className="ledger-pipeline-wrap">
                  <PhaseStepper phase={0} preview />
                </div>
                <div className="explainer-wrap">
                  <h3 className="explainer-title">Bu transfer nasıl çalışır?</h3>
                  <div className="explainer-list">
                    <div className="explainer-row">
                      <span className="explainer-idx">01</span>
                      <div>
                        <strong>Fuji’de atomik rezerv koruması</strong>
                        <p>0,1 test USDC köprüye gönderilirken cüzdanda tanımladığın rezerv sınırı zincir üzerinde doğrulanır.</p>
                      </div>
                    </div>
                    <div className="explainer-row">
                      <span className="explainer-idx">02</span>
                      <div>
                        <strong>Avalanche ICM + ICTT ile Dispatch teslimatı</strong>
                        <p>Token ve hedef talimatı aynı pozisyon kimliğiyle Dispatch kasasına (~3 sn) ulaşır ve ERC-4626 havuzuna yatırılır.</p>
                      </div>
                    </div>
                    <div className="explainer-row">
                      <span className="explainer-idx">03</span>
                      <div>
                        <strong>Güvenli çıkış ve yalnız hazine çekimi</strong>
                        <p>Fon Fuji kasasına döndüğünde açık anapara sıfırlanır ve tutar yalnızca hazine sahibi tarafından cüzdana çekilir.</p>
                      </div>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div>
                {openPositions.map((pos) => (
                  <article key={pos.id} className="pos-ledger-row">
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
                    {tech && pos.phase === 3 && (
                      <div className="ticket-section">
                        <label className="field-label">
                          Asgari dönüş tutarı
                          <div className="input-shell">
                            <input
                              className="field-input"
                              type="text"
                              inputMode="decimal"
                              placeholder="Örn. 0,095"
                              value={returnMinimums[pos.id] ?? ''}
                              disabled={busy}
                              onChange={(e) => {
                                const value = e.target.value;
                                setReturnMinimums((current) => ({ ...current, [pos.id]: value }));
                                setStep(undefined);
                              }}
                            />
                            <span className="input-unit" aria-hidden="true">test USDC</span>
                          </div>
                        </label>
                        <p className="ticket-field-note">
                          {pos.estimatedReturn === undefined
                            ? 'Bozdurma tahmini okunamadı.'
                            : `Tahmini bozdurma tutarı ${val(pos.estimatedReturn)} test USDC.`}{' '}
                          Sonuç girdiğiniz sınırın altında kalırsa işlem durur.
                        </p>
                      </div>
                    )}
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
            {closedPositions.length > 0 && (
              <details className="ws-details">
                <summary>Kapalı pozisyonlar ({closedPositions.length})</summary>
                <div className="log-list">
                  {closedPositions.map((pos) => (
                    <div key={pos.id} className="log-row">
                      <span className="log-label">
                        <strong>Cüzdana çekildi · {val(pos.amount)} test USDC</strong>
                        <code title={pos.id}>{shortHex(pos.id, 14, 10)}</code>
                      </span>
                      <a href={pos.url} className="log-link" target="_blank" rel="noreferrer">Çekim makbuzu ↗</a>
                    </div>
                  ))}
                </div>
              </details>
            )}
          </section>
        </div>

        {/* SECONDARY TABS */}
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
