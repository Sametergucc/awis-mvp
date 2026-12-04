import { useEffect, useRef, useState } from 'react';
import { encodeFunctionData, erc20Abi, formatUnits, parseUnits } from 'viem';
import type { Address, EIP1193Provider, Hex } from 'viem';
import { decide } from '../../services/decision';
import { Automation } from './Automation';
import { TestnetHistory } from './TestnetHistory';
import { abi, poolAbi, network, snapshot, labels, money, describeError } from './panel-chain';
import type { Manifest, EventRow } from './panel-chain';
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

type Quote = {
  id: Hex;
  amount: bigint;
  reserve: bigint;
  minimum: bigint;
  expiry: bigint;
  decision: string;
  net: bigint;
  returnAt: bigint;
  reason: string;
};

const injected = () => (window as Window & { ethereum?: EIP1193Provider }).ethereum;

export function Panel({ onNavigate }: { onNavigate?: (view: AppView) => void }) {
  const [m, setManifest] = useState<Manifest>();
  const [account, setAccount] = useState<Address>();
  const [external, setExternal] = useState(false);
  const [state, setState] = useState<Awaited<ReturnType<typeof snapshot>>>();
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [amount, setAmount] = useState('300');
  const [reserve, setReserve] = useState('200');
  const [days, setDays] = useState('30');
  const [quote, setQuote] = useState<Quote>();
  const [tab, setTab] = useState<'auto' | 'localLogs' | 'testnetLogs'>('auto');
  const lock = useRef(false);

  const go =
    onNavigate ??
    ((v: AppView) => {
      window.location.search = v === 'testnet' ? '?testnet' : v === 'local' ? '?app' : '';
    });

  useEffect(() => {
    fetch(location.search === '?phase6' ? '/phase6-local.json' : '/panel-local.json', { cache: 'no-store' })
      .then((r) => r.json())
      .then((man) => {
        if (!['http://127.0.0.1:18545', 'http://127.0.0.1:18546'].includes(man.rpc)) throw Error();
        setManifest(man);
      })
      .catch(() => setMsg('Yerel dağıtımı başlatmak için proje klasöründe npm run panel:local çalıştırın.'));
  }, []);

  useEffect(() => {
    if (!m || !account) return;
    let live = true;
    async function refresh() {
      try {
        const next = await snapshot(m!, account!);
        if (live) setState(next);
      } catch (e) {
        if (live) setMsg(describeError(e));
      }
    }
    void refresh();
    const timer = setInterval(refresh, 1000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [m, account]);

  async function connect(useExternal: boolean) {
    if (!m) return;
    try {
      const p = useExternal ? injected() : undefined;
      if (useExternal && !p) throw Error('Tarayıcı cüzdanı bulunamadı.');
      const { wallet } = network(m, p);
      const [a] = useExternal ? await wallet.requestAddresses() : await wallet.getAddresses();
      if ((await wallet.getChainId()) !== 31337) throw Error('chain mismatch');
      if (a.toLowerCase() !== m.owner.toLowerCase()) throw Error('Bağlı hesap bu kasanın hazine sahibi değil.');
      setAccount(a);
      setExternal(useExternal);
      setMsg('');
    } catch (e) {
      setMsg(describeError(e));
    }
  }

  async function review() {
    if (!m || !state) return;
    try {
      if (
        !/^\d+(\.\d{1,6})?$/.test(amount) ||
        !/^\d+(\.\d{1,6})?$/.test(reserve) ||
        !/^\d+$/.test(days) ||
        Number(days) < 1 ||
        Number(days) > 365
      ) {
        throw Error('Tutarları en fazla 6 ondalıkla, vadeyi 1–365 gün girin.');
      }
      const a = parseUnits(amount, 6);
      const r = parseUnits(reserve, 6);
      if (a <= 0n || a + r > state.wallet) throw Error('Tutar ödeme rezervini aşıyor.');
      const { read } = network(m);
      const shares = await read.readContract({
        address: m.pool,
        abi: poolAbi,
        functionName: 'previewDeposit',
        args: [a],
      });
      const minimum = shares - shares / 100n;
      const now = BigInt(Math.floor(Date.now() / 1000));
      const fee = {
        units: 10000n,
        asset: 'TEST',
        numerator: 1n,
        denominator: 1n,
        source: 'Yerel senaryo',
        observed: now,
      };
      const q = decide({
        sourceChain: 31337,
        targetChain: 31337,
        vault: m.home,
        token: m.token,
        pool: m.pool,
        amount: a,
        minShares: minimum,
        now,
        due: now + BigInt(days) * 86400n,
        expires: now + 300n,
        observed: now,
        maxAge: 300n,
        rateSource: 'Örnek oran',
        sourceBps: 0n,
        targetBps: 800n,
        outboundSeconds: 30n,
        inboundSeconds: 30n,
        idleSeconds: 0n,
        fees: { outbound: fee, entry: fee, exit: fee, inbound: fee },
      });
      if (q.net === null) throw Error(q.reason);
      setQuote({
        id: q.id,
        amount: a,
        reserve: r,
        minimum,
        expiry: q.expiry!,
        decision: q.decision,
        net: q.net,
        returnAt: q.returnAt!,
        reason: q.reason,
      });
      setMsg('');
    } catch (e) {
      setQuote(undefined);
      setMsg(describeError(e));
    }
  }

  async function send(action: string, p?: EventRow) {
    if (!m || !account || lock.current) return;
    lock.current = true;
    setBusy(true);
    const key = 'awis-pending:' + m.home + ':' + account;
    try {
      const { read, wallet } = network(m, external ? injected() : undefined);
      if ((await wallet.getChainId()) !== 31337) throw Error('chain mismatch');
      const pending = localStorage.getItem(key) as Hex | null;
      if (pending) {
        setMsg('Önceki işlemin zincir onayı kontrol ediliyor.');
        await read.waitForTransactionReceipt({ hash: pending, timeout: 20000 });
        localStorage.removeItem(key);
        setState(await snapshot(m, account));
        return;
      }
      let to = m.home;
      let data: Hex;
      if (action === 'allow' || action === 'start') {
        if (!quote || quote.decision !== 'taşıma öner') return;
        if (Math.floor(Date.now() / 1000) >= Number(quote.expiry)) {
          throw Error('Teklif süresi doldu. Tekrar karşılaştırın.');
        }
        if (action === 'allow') {
          to = m.token;
          data = encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [m.home, quote.amount] });
        } else {
          data = encodeFunctionData({
            abi,
            functionName: 'startQuoted',
            args: [quote.id, quote.expiry, quote.amount, quote.reserve, quote.minimum],
          });
        }
      } else if (p) {
        if (action === 'withdraw') {
          data = encodeFunctionData({ abi, functionName: 'withdraw', args: [p.id] });
        } else {
          to = m.remote;
          data =
            action === 'invest'
              ? encodeFunctionData({ abi, functionName: 'invest', args: [p.id] })
              : encodeFunctionData({ abi, functionName: 'returnFunds', args: [p.id, p.amount - p.amount / 100n] });
        }
      } else {
        return;
      }
      await read.call({ account, to, data });
      setMsg('Cüzdan onayı bekleniyor.');
      const hash = await wallet.sendTransaction({ account, to, data });
      localStorage.setItem(key, hash);
      setMsg('İşlem gönderildi. Zincir onayı bekleniyor.');
      const receipt = await read.waitForTransactionReceipt({ hash });
      localStorage.removeItem(key);
      if (receipt.status !== 'success') throw Error('Zincirde işlem reddedildi.');
      setState(await snapshot(m, account));
      if (action === 'start') setQuote(undefined);
      setMsg('İşlem zincirde onaylandı.');
    } catch (e) {
      setMsg(describeError(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  const sum = (phases: number[]) =>
    state?.positions.filter((p) => phases.includes(p.phase)).reduce((n, p) => n + p.amount, 0n) ?? 0n;

  const walletNum = state ? Number(formatUnits(state.wallet, 6)) : 0;
  const reserveNum = Math.max(0, Number(reserve) || 0);
  const amountNum = Math.max(0, Number(amount) || 0);
  const totalBudget = Math.max(walletNum, reserveNum + amountNum, 1);
  const overBudget = state ? reserveNum + amountNum > walletNum : false;
  const reservePct = Math.min(100, (reserveNum / totalBudget) * 100);
  const routePct = Math.min(100 - reservePct, (amountNum / totalBudget) * 100);
  const tone = statusTone(msg);

  return (
    <div className="awis-shell">
      <AmbientBackdrop />
      <div className="ws-dot-aura" aria-hidden="true" />
      <AppHeader mode="local" onNavigate={go} />

      <main className="app-main">
        {/* COCKPIT HEADER */}
        <header className="ws-header">
          <div className="ws-header-left">
            <div className="ws-status-line">
              <span className={`sync-dot${account ? ' live' : ' loading'}`} aria-hidden="true" />
              <span>
                Anvil 31337 Sandbox · {account ? 'Yerel kasa bağlı' : m ? 'Dağıtım hazır' : 'Yerel ağ bekleniyor'}
              </span>
            </div>
            <h1 className="editorial-h1" aria-label="Hazine rotası">
              Hazine <em>rotası.</em>
            </h1>
            <p className="ws-subtitle">
              Ödeme rezervini ayırın, iki rotayı deterministik motorla karşılaştırın ve fonun dönüşünü uçtan uca izleyin.
            </p>
          </div>

          <div className="ws-header-right">
            {account ? (
              <div className="ws-wallet-pill">
                <span className="sync-dot live" aria-hidden="true" />
                <code title={account}>{shortHex(account, 8, 5)}</code>
                <span className="role-chip owner">Hazine Sahibi</span>
                <CopyButton value={account} />
              </div>
            ) : (
              <div className="btn-row">
                <button type="button" className="btn btn-primary btn-lg" disabled={!m} onClick={() => connect(true)}>
                  Cüzdan bağla
                </button>
                <button type="button" className="btn btn-glass btn-lg" disabled={!m} onClick={() => connect(false)}>
                  Yerel test cüzdanını kullan
                </button>
              </div>
            )}
          </div>
        </header>

        <p role="status" className={`status-banner${tone ? ` tone-${tone}` : ''}`}>
          {msg}
        </p>

        {/* DEVELOPER SANDBOX LAUNCHPAD (WHEN DISCONNECTED OR ANVIL STOPPED) */}
        {!state && (
          <div className="ws-grid">
            <section className="ws-card ws-card-primary">
              <div className="ws-card-head">
                <div>
                  <h2>{m ? 'Yerel test ortamı hazır' : 'Yerel Sandbox’ı Başlat'}</h2>
                  <p className="ws-card-sub">
                    {m
                      ? 'Anvil 31337 sözleşmeleri algılandı. Tek tıkla test cüzdanıyla simülasyona başlayabilirsiniz.'
                      : 'İki uçlu yerel EVM ve ERC-4626 havuz simülasyonunu terminalden tek komutla ayağa kaldırın.'}
                  </p>
                </div>
                <span className="ws-tag">Anvil 31337</span>
              </div>

              <div className="ws-steps-list">
                <div className={`ws-step-item${m ? ' done' : ' active'}`}>
                  <span className="ws-step-num">01</span>
                  <div className="ws-step-body">
                    <strong>Yerel iki uçlu ağı başlatın</strong>
                    <div className="ws-cmd-row">
                      <code>npm run panel:local</code>
                      <CopyButton value="npm run panel:local" />
                    </div>
                  </div>
                </div>
                <div className={`ws-step-item${m ? ' active' : ''}`}>
                  <span className="ws-step-num">02</span>
                  <div className="ws-step-body">
                    <strong>Hazine cüzdanını bağlayın</strong>
                    <p>Tarayıcı cüzdanı veya hazır 1.000 TEST bakiyeli yerel test hesabı ile bağlanın.</p>
                  </div>
                </div>
                <div className="ws-step-item">
                  <span className="ws-step-num">03</span>
                  <div className="ws-step-body">
                    <strong>Teklifi imzalayın ve dönüşü izleyin</strong>
                    <p>Kaynak A’dan ERC-4626 Havuz B’ye transfer, yatırım, geri çağırma ve çekimi test edin.</p>
                  </div>
                </div>
              </div>

              {m && (
                <div className="btn-row" style={{ marginTop: 20 }}>
                  <button type="button" className="btn btn-primary btn-lg btn-full" onClick={() => connect(false)}>
                    Test cüzdanıyla başla
                  </button>
                </div>
              )}
            </section>

            <section className="ws-card">
              <div className="ws-card-head">
                <div>
                  <h2>Simülasyon Mimarisi</h2>
                  <p className="ws-card-sub">Canlı Fuji ↔ Dispatch sözleşmelerinin yerel birebir kopyası.</p>
                </div>
                <span className="ws-tag">ERC-4626</span>
              </div>

              <RouteCorridorVisual
                fromTitle="Kaynak Kasa A"
                fromSub="Anvil · 31337"
                toTitle="Havuz B"
                toSub="ERC-4626 · %8 APY"
                badge="Yerel ICM"
                active={Boolean(m)}
              />

              <dl className="ws-kv" style={{ marginTop: 18 }}>
                <div>
                  <dt>Başlangıç bakiyesi</dt>
                  <dd>1.000 TEST</dd>
                </div>
                <div>
                  <dt>4 bacaklı toplam ücret</dt>
                  <dd>0,04 TEST</dd>
                </div>
                <div>
                  <dt>Hedef / Kaynak oran</dt>
                  <dd>%8 / %0</dd>
                </div>
                <div>
                  <dt>Veri tazelik sınırı</dt>
                  <dd>300 saniye</dd>
                </div>
              </dl>
            </section>
          </div>
        )}

        {state && m && (
          <>
            {/* ASYMMETRIC HERO KPI STAGE (.metrics b FIRST ELEMENT = '1000 TEST' for panel.browser.ts) */}
            <div className="metrics metrics-hero-5">
              <section className="metric-featured" onMouseMove={handleSpotlight}>
                <div className="metric-featured-top">
                  <div>
                    <small>Anvil · 31337 · Ana Hazine</small>
                    <h3>Cüzdanda kalan</h3>
                  </div>
                  <span className="ws-tag">TEST</span>
                </div>
                <b>{money(state.wallet)}</b>
                <RouteCorridorVisual
                  fromTitle="Kaynak A"
                  fromSub="Anvil · 31337"
                  toTitle="Havuz B"
                  toSub="ERC-4626 · %8"
                  badge="Bağlı"
                  active
                />
              </section>

              <div className="metrics-subgrid-4">
                {(
                  [
                    ['Hemen çekilebilir', sum([5]), 'Kaynak kasa'],
                    ['Yolda', sum([1, 4]), 'Köprü transferi'],
                    ['Hedefte teslim', sum([2]), 'Yatırıma hazır'],
                    ['Hedef havuz', sum([3]), 'ERC-4626 aktif'],
                  ] as const
                ).map(([k, v, sub]) => (
                  <section key={k} onMouseMove={handleSpotlight}>
                    <small>{sub}</small>
                    <h3>{k}</h3>
                    <b>{money(BigInt(v))}</b>
                  </section>
                ))}
              </div>
            </div>

            {/* PRIMARY 2-COLUMN WORKSPACE */}
            <div className="ws-grid">
              {/* LEFT: BUDGET + INLINE QUOTE & SIGN */}
              <section className="ws-card ws-card-primary">
                <div className="ws-card-head">
                  <div>
                    <h2>Strateji Bütçesi</h2>
                    <p className="ws-card-sub">Kaynak %0 · Hedef %8 · 4 ücret toplamı 0,04 TEST</p>
                  </div>
                  <span className="ws-tag">Anvil 31337</span>
                </div>

                <div className="ios-alloc-track" aria-hidden="true">
                  <div className="ios-alloc-reserve" style={{ width: `${reservePct}%` }} />
                  <div
                    className={`ios-alloc-routed${overBudget ? ' over' : ''}`}
                    style={{ width: `${routePct}%` }}
                  />
                </div>
                <div className="ios-balance-sub" style={{ marginBottom: 20 }}>
                  <span>Kilitli Rezerv: {reserve || '0'} TEST</span>
                  <span style={{ color: overBudget ? 'var(--negative)' : '#ffffff' }}>
                    Rota: {amount || '0'} TEST
                  </span>
                </div>

                <div className="ws-form-grid">
                  {(
                    [
                      [reserve, setReserve, 'Ödeme rezervi (TEST)', 'TEST'],
                      [amount, setAmount, 'Strateji tutarı (TEST)', 'TEST'],
                      [days, setDays, 'Vade (gün)', 'GÜN'],
                    ] as const
                  ).map(([v, set, label, unit]) => (
                    <label key={label} className="field-label">
                      {label}
                      <div className="input-shell">
                        <input
                          className="field-input"
                          disabled={busy}
                          value={v}
                          onChange={(e) => {
                            set(e.target.value);
                            setQuote(undefined);
                          }}
                        />
                        <span className="input-unit">{unit}</span>
                      </div>
                    </label>
                  ))}
                </div>

                <button type="button" className="btn btn-primary btn-lg btn-full" disabled={busy} onClick={review}>
                  Rotaları karşılaştır
                </button>

                {quote && (
                  <div className="ws-review-box">
                    <div className="ws-review-head">
                      <strong>{quote.decision}</strong>
                      <span className="ws-tag">ID {shortHex(quote.id, 8, 4)}</span>
                    </div>

                    <dl className="ws-kv">
                      <div>
                        <dt>Kaynak kazancı</dt>
                        <dd>0 TEST</dd>
                      </div>
                      <div>
                        <dt>Net fark</dt>
                        <dd style={{ color: 'var(--positive)' }}>{money(quote.net)}</dd>
                      </div>
                      <div>
                        <dt>Hedef net kazancı</dt>
                        <dd style={{ color: 'var(--positive)' }}>{money(quote.net)}</dd>
                      </div>
                      <div>
                        <dt>Tahmini dönüş</dt>
                        <dd>{new Date(Number(quote.returnAt) * 1000).toLocaleString('tr-TR')}</dd>
                      </div>
                    </dl>

                    <details className="ws-details">
                      <summary>İmza bilgilerini göster</summary>
                      <dl className="ws-kv ws-kv-compact">
                        <div>
                          <dt>Token / Havuz</dt>
                          <dd>
                            {shortHex(m.token)} · {shortHex(m.pool)}
                          </dd>
                        </div>
                        <div>
                          <dt>Harcama yetkilisi</dt>
                          <dd>{shortHex(m.home)}</dd>
                        </div>
                        <div>
                          <dt>İstenen / Mevcut izin</dt>
                          <dd>
                            {money(quote.amount)} / {money(state.allowance)}
                          </dd>
                        </div>
                        <div>
                          <dt>Asgari çıktı · Son süre</dt>
                          <dd>
                            {quote.minimum.toString()} · {new Date(Number(quote.expiry) * 1000).toLocaleTimeString('tr-TR')}
                          </dd>
                        </div>
                      </dl>
                    </details>

                    {quote.decision === 'taşıma öner' && (
                      <button
                        type="button"
                        className="btn btn-primary btn-lg btn-full"
                        style={{ marginTop: 16 }}
                        disabled={busy}
                        onClick={() => send(state.allowance < quote.amount ? 'allow' : 'start')}
                      >
                        {Date.now() / 1000 >= Number(quote.expiry)
                          ? 'Teklif süresi doldu'
                          : state.allowance < quote.amount
                            ? 'Harcama iznini imzala'
                            : 'Tahsisi imzala'}
                      </button>
                    )}
                  </div>
                )}
              </section>

              {/* RIGHT: ACTIVE POSITIONS */}
              <section className="ws-card">
                <div className="ws-card-head">
                  <div>
                    <h2>Aktif Pozisyonlar</h2>
                    <p className="ws-card-sub">Açık tahsislerin canlı köprü, havuz ve çekim adımları.</p>
                  </div>
                  <span className="ws-tag">{state.positions.length} kayıt</span>
                </div>

                {state.positions.length === 0 ? (
                  <div className="ws-empty">
                    <PhaseStepper phase={0} preview />
                    <strong>Açık pozisyon yok.</strong>
                    <p>Sol panelden bütçe ve vadeyi belirleyip rotaları karşılaştırarak tahsis başlatabilirsiniz.</p>
                  </div>
                ) : (
                  <div className="ws-stack">
                    {state.positions.map((p) => (
                      <article key={p.id} className="position-card">
                        <div className="position-top">
                          <strong className="position-title">
                            {labels[p.phase]} · {money(p.amount)}
                          </strong>
                          <span className="ws-tag">Aşama {p.phase}/6</span>
                        </div>
                        <div className="position-meta-row">
                          <code className="position-id" title={p.id}>
                            {shortHex(p.id, 14, 10)}
                          </code>
                          <CopyButton value={p.id} />
                        </div>
                        <PhaseStepper phase={p.phase} />
                        {[1, 4].includes(p.phase) && (
                          <p className="caution-note">Teslimat bekleniyor. Gecikme halinde fonlar yolda izlenir.</p>
                        )}
                        <div className="btn-row">
                          {p.phase === 2 && (
                            <button
                              type="button"
                              className="btn btn-primary"
                              disabled={busy}
                              onClick={() => send('invest', p)}
                            >
                              Havuza yatır
                            </button>
                          )}
                          {[2, 3].includes(p.phase) && (
                            <button
                              type="button"
                              className="btn btn-glass"
                              disabled={busy}
                              onClick={() => send('return', p)}
                            >
                              Kaynağa geri çağır
                            </button>
                          )}
                          {p.phase === 5 && (
                            <button
                              type="button"
                              className="btn btn-primary"
                              disabled={busy}
                              onClick={() => send('withdraw', p)}
                            >
                              Cüzdana çek
                            </button>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </>
        )}

        {/* CLEAN SECONDARY WORKSPACE TABS */}
        <section className="ws-secondary">
          {(account || state) && (
            <div className="ws-tabbar" role="tablist" aria-label="Gelişmiş modüller">
              {account && m && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'auto'}
                  className={`ws-tab${tab === 'auto' ? ' active' : ''}`}
                  onClick={() => setTab('auto')}
                >
                  Otomasyon Politikası
                </button>
              )}
              {state && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'localLogs'}
                  className={`ws-tab${tab === 'localLogs' ? ' active' : ''}`}
                  onClick={() => setTab('localLogs')}
                >
                  Yerel Geçmiş ({state.rows.length})
                </button>
              )}
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'testnetLogs'}
                className={`ws-tab${tab === 'testnetLogs' ? ' active' : ''}`}
                onClick={() => setTab('testnetLogs')}
              >
                Fuji &amp; Dispatch Geçmişi
              </button>
            </div>
          )}

          {account && m && tab === 'auto' ? (
            <Automation
              m={m}
              account={account}
              provider={external ? injected() : undefined}
              reserve={reserve}
            />
          ) : state && tab === 'localLogs' ? (
            <section className="ws-card">
              <div className="ws-card-head">
                <div>
                  <h2>Zincir Geçmişi</h2>
                  <p className="ws-card-sub">Yerel Anvil 31337 üzerindeki pozisyon geçiş kayıtları.</p>
                </div>
                <span className="ws-tag">{state.rows.length} olay</span>
              </div>
              {state.rows.length ? (
                <div className="log-list">
                  {state.rows.slice().reverse().map((r) => (
                    <article key={r.hash + r.index} className="log-row">
                      <span className="log-label">
                        <span className="log-net-pill">Blok {String(r.block)}</span>
                        <strong>{labels[r.phase]}</strong>
                      </span>
                      <code title={r.hash}>{shortHex(r.hash, 14, 10)}</code>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="ws-helper">Henüz yerel işlem kaydı yok.</p>
              )}
            </section>
          ) : (
            <TestnetHistory />
          )}
        </section>

        <WorkspaceFooter mode="local" onNavigate={go} />
      </main>
    </div>
  );
}
