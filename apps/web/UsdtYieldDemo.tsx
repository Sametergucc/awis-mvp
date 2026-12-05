import { useEffect, useState } from 'react';
import { formatUnits } from 'viem';
import { automaticUsdtCost, parseUsdt, rankUsdtYields, readUsdtYields, usdtPools } from '../../services/usdt-yield';
import type { PoolId, YieldSnapshot } from '../../services/usdt-yield';
import { gasSamples } from '../../services/usdt-gas-samples';
import {
  AmbientBackdrop,
  AppHeader,
  CopyButton,
  WorkspaceFooter,
  shortHex,
  statusTone,
} from './ui';
import type { AppView } from './ui';

const AMOUNT_PRESETS = ['1000', '10000', '50000', '250000'] as const;
const DAY_PRESETS = ['7', '30', '90', '365'] as const;
const REFRESH_MS = 60_000;

const money = (value: bigint) => `${formatUnits(value, 6).replace('.', ',')} USDT`;
const signedMoney = (value: bigint) => `${value > 0n ? '+' : ''}${formatUnits(value, 6).replace('.', ',')} USDT`;
const shortSignedMoney = (value: bigint) => {
  const n = Number(formatUnits(value, 6));
  const abs = Math.abs(n);
  const formatted = abs >= 10 ? abs.toFixed(2) : abs.toFixed(4);
  return `${value > 0n ? '+' : value < 0n ? '-' : ''}${formatted.replace('.', ',')} USDT`;
};
const wall = () => BigInt(Math.floor(Date.now() / 1000));
const date = (observed: bigint) =>
  new Date(Number(observed) * 1000).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' });

function compactUsdt(value: bigint) {
  const n = Number(formatUnits(value, 6));
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2).replace('.', ',')}M USDT`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace('.', ',')}K USDT`;
  return `${n.toFixed(2).replace('.', ',')} USDT`;
}

function formatApr(aprRay: bigint) {
  return `%${formatUnits(aprRay / 10n ** 22n, 3).replace('.', ',')}`;
}

function formatGwei(wei: bigint) {
  const n = Number(formatUnits(wei, 9));
  return `${n < 1 ? n.toFixed(3) : n.toFixed(2)} gwei`.replace('.', ',');
}

export function UsdtYieldDemo({ onNavigate }: { onNavigate?: (view: AppView) => void }) {
  const [amountText, setAmount] = useState('1000');
  const [daysText, setDays] = useState('30');
  const [expenses, setExpenses] = useState({ aave: '', benqi: '' });
  const [snapshot, setSnapshot] = useState<YieldSnapshot>();
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(wall);

  const go =
    onNavigate ??
    ((v: AppView) => {
      window.location.search = v === 'usdt' ? '?usdt' : v === 'testnet' ? '?testnet' : v === 'local' ? '?app' : '';
    });

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function update() {
      setLoading(true);
      try {
        const value = await readUsdtYields();
        if (active) {
          setNow(wall());
          setSnapshot(value);
          setError('');
        }
      } catch {
        if (active) setError('Son yenilemede havuz verileri okunamadı. Otomatik olarak tekrar denenecek.');
      } finally {
        if (active) {
          setLoading(false);
          timer = setTimeout(update, REFRESH_MS);
        }
      }
    }
    void update();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [refresh]);

  useEffect(() => {
    const timer = setInterval(() => setNow(wall()), 5000);
    return () => clearInterval(timer);
  }, []);

  const amount = parseUsdt(amountText);
  const days = /^\d{1,3}$/.test(daysText) ? BigInt(daysText) : 0n;
  const valid = amount !== null && amount > 0n && days >= 1n && days <= 365n;

  const costs: Partial<Record<PoolId, bigint>> = {};
  const manual: Partial<Record<PoolId, bigint>> = {};
  for (const { id } of usdtPools) {
    const parsed = parseUsdt(expenses[id]);
    if (parsed !== null) manual[id] = parsed;
    const cost = manual[id] ?? (snapshot && automaticUsdtCost(snapshot, id, now));
    if (cost !== undefined) costs[id] = cost;
  }
  const invalidCosts = usdtPools.some(({ id }) => expenses[id].trim() !== '' && manual[id] === undefined);
  const comparison = snapshot && valid && !invalidCosts ? rankUsdtYields(snapshot, amount, days, now, costs) : undefined;
  const leader = comparison?.leaders[0];
  const leaderIds = new Set(comparison?.leaders.map((r) => r.id) ?? []);

  const aaveMarket = snapshot?.markets.aave;
  const benqiMarket = snapshot?.markets.benqi;

  const statusMsg = error || (!snapshot || loading ? 'Avalanche C-Chain havuz verileri okunuyor…' : '');
  const tone = statusTone(statusMsg);

  const orderedRows = comparison
    ? [...comparison.ranked, ...comparison.rows.filter((row) => row.gross === undefined)]
    : [];

  return (
    <div className="awis-shell">
      <AmbientBackdrop />
      <div className="ws-dot-aura" aria-hidden="true" />
      <AppHeader mode="usdt" onNavigate={go} />

      <main className="app-main">
        {/* HEADER */}
        <header className="ws-header">
          <div className="ws-header-left">
            <div className="ws-status-line">
              <span className={`sync-dot${snapshot ? ' live' : ' loading'}`} aria-hidden="true" />
              <span>
                Avalanche C-Chain (43114) · Salt okunur
                {snapshot ? ` · Blok ${String(snapshot.block)} · ${date(snapshot.observed)} TSİ` : ''}
              </span>
            </div>
            <h1 className="editorial-h1">
              Canlı USDT <em>getirileri.</em>
            </h1>
            <p className="ws-subtitle">
              Aave V3 ve BENQI havuzlarının canlı arz faizini, rezerv likiditesini ve Chainlink gas masrafını aynı tutar ve vadede net olarak karşılaştırın.
            </p>
          </div>

          <div className="ws-header-right">
            <button
              type="button"
              className="btn btn-primary btn-lg"
              disabled={loading}
              onClick={() => setRefresh((value) => value + 1)}
            >
              Havuz verisini yenile
            </button>
          </div>
        </header>

        <p role="status" className={`status-banner${tone ? ` tone-${tone}` : ''}`}>
          {statusMsg}
        </p>

        {/* 1. ARCHITECTURAL MAINNET LEDGER STRIP */}
        <div className="metrics ledger-strip">
          <div className="ledger-cell primary">
            <span className="ledger-kicker">
              CANLI KARAR · {comparison?.basis === 'gross' ? 'BRÜT SIRALAMA' : 'NET SIRALAMA'}
            </span>
            {!snapshot ? (
              <b className="metric-loading">…</b>
            ) : comparison?.stay ? (
              <b style={{ color: 'var(--caution)' }}>Cüzdanda Kal</b>
            ) : leader ? (
              <b style={{ color: 'var(--positive)' }}>
                {shortSignedMoney(comparison!.basis === 'net' ? leader.net! : leader.gross!)}
              </b>
            ) : (
              <b>Veri bekleniyor</b>
            )}
            <span className="ledger-meta">
              {comparison?.stay
                ? 'Tahmini net kazanç gas masrafını karşılamıyor'
                : leader
                  ? `Lider: ${comparison!.leaders.map((r) => r.name).join(' / ')}`
                  : 'Tutar ve vade girin'}
            </span>
          </div>

          <div className="ledger-cell">
            <span className="ledger-kicker">AAVE V3 · YILLIK APR</span>
            <b className={!aaveMarket ? 'metric-loading' : ''}>{aaveMarket ? formatApr(aaveMarket.aprRay) : '…'}</b>
            <span className="ledger-meta">
              {aaveMarket ? `Likidite: ${compactUsdt(aaveMarket.cash)}` : 'Okunuyor'}
            </span>
          </div>

          <div className="ledger-cell">
            <span className="ledger-kicker">BENQI qiUSDTn · YILLIK APR</span>
            <b className={!benqiMarket ? 'metric-loading' : ''}>{benqiMarket ? formatApr(benqiMarket.aprRay) : '…'}</b>
            <span className="ledger-meta">
              {benqiMarket ? `Likidite: ${compactUsdt(benqiMarket.cash)}` : 'Okunuyor'}
            </span>
          </div>

          <div className="ledger-cell">
            <span className="ledger-kicker">C-CHAIN GAS · CHAINLINK</span>
            <b className={!snapshot?.gasQuote ? 'metric-loading' : ''}>
              {snapshot?.gasQuote ? formatGwei(snapshot.gasQuote.weiPerGas) : '…'}
            </b>
            <span className="ledger-meta">
              {snapshot?.gasQuote ? `${date(snapshot.gasQuote.observed).split(' ')[1] ?? ''} TSİ` : 'Kur okunuyor'}
            </span>
          </div>
        </div>

        {/* 2. TWO-COLUMN ARCHITECTURAL TERMINAL SPLIT */}
        <div className="terminal-split">
          {/* LEFT: PRECISION COMPARISON TICKET */}
          <section className="terminal-ticket">
            <div className="ticket-head">
              <div>
                <h2>Hazine Parametreleri</h2>
                <p>Tutar ve vadeyi değiştirerek net getiri kırılımını anlık görün.</p>
              </div>
              <span className="ws-tag">Mainnet RPC</span>
            </div>

            <div className="ticket-section" style={{ borderTop: 0 }}>
              <label className="field-label" style={{ marginBottom: 10 }}>
                Örnek tutar (USDT)
                <div className="input-shell">
                  <input
                    className="field-input"
                    inputMode="decimal"
                    value={amountText}
                    onChange={(event) => setAmount(event.target.value)}
                  />
                  <span className="input-unit">USDT</span>
                </div>
              </label>
              <div className="preset-row" aria-label="Hazır tutarlar">
                {AMOUNT_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    className={`preset-chip${amountText === preset ? ' active' : ''}`}
                    onClick={() => setAmount(preset)}
                  >
                    {Number(preset).toLocaleString('tr-TR')} USDT
                  </button>
                ))}
              </div>
            </div>

            <div className="ticket-section">
              <label className="field-label" style={{ marginBottom: 10 }}>
                Vade (gün)
                <div className="input-shell">
                  <input
                    className="field-input"
                    type="number"
                    min="1"
                    max="365"
                    step="1"
                    value={daysText}
                    onChange={(event) => setDays(event.target.value)}
                  />
                  <span className="input-unit">GÜN</span>
                </div>
              </label>
              <div className="preset-row" aria-label="Hazır vadeler">
                {DAY_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    className={`preset-chip${daysText === preset ? ' active' : ''}`}
                    onClick={() => setDays(preset)}
                  >
                    {preset} Gün
                  </button>
                ))}
              </div>
            </div>

            {(!valid || invalidCosts) && (
              <p className="caution-note" style={{ marginTop: 4 }}>
                1–365 gün girin. USDT tutarı pozitif, masraflar sıfır veya pozitif ve en fazla 6 ondalıklı olmalı.
              </p>
            )}

            <div className="ticket-section">
              <details className="ws-details" style={{ marginTop: 0, borderTop: 0, paddingTop: 0 }}>
                <summary>Toplam işlem masrafı &amp; Chainlink kurları</summary>
                <p className="ticket-field-note" style={{ marginBottom: 14 }}>
                  Otomatik tahmin; izin, yatırma ve çekim için geçmiş Snowtrace makbuzlarını, güncel AVAX gas fiyatını ve Chainlink kurlarını kullanır. Elle değer girerseniz o havuz için sizin masrafınız esas alınır.
                </p>

                {snapshot?.gasQuote && (
                  <div className="sandbox-spec-list" style={{ marginBottom: 16 }}>
                    <div className="sandbox-spec-row">
                      <span>C-Chain Gas</span>
                      <strong>{formatGwei(snapshot.gasQuote.weiPerGas)}</strong>
                    </div>
                    <div className="sandbox-spec-row">
                      <span>Chainlink AVAX/USD</span>
                      <strong>{date(snapshot.gasQuote.avax.observed)} TSİ</strong>
                    </div>
                    <div className="sandbox-spec-row">
                      <span>Chainlink USDT/USD</span>
                      <strong>{date(snapshot.gasQuote.usdt.observed)} TSİ</strong>
                    </div>
                  </div>
                )}

                <div className="ws-form-grid">
                  {usdtPools.map(({ id, name }) => (
                    <label key={id} className="field-label">
                      {name} masrafı (opsiyonel)
                      <div className="input-shell">
                        <input
                          className="field-input"
                          inputMode="decimal"
                          placeholder="Otomatik"
                          value={expenses[id]}
                          onChange={(event) => setExpenses({ ...expenses, [id]: event.target.value })}
                        />
                        <span className="input-unit">USDT</span>
                      </div>
                    </label>
                  ))}
                </div>

                <div className="gas-samples-list">
                  {usdtPools.map(({ id, name }) => (
                    <div key={id} className="gas-sample-group">
                      <strong>{name} gas kanıtları:</strong>
                      <div className="gas-sample-links">
                        {gasSamples[id]?.map((sample) => (
                          <a
                            key={sample.hash}
                            href={`https://snowtrace.io/tx/${sample.hash}`}
                            target="_blank"
                            rel="noreferrer"
                            className="micro-btn"
                          >
                            {sample.operation} ({String(sample.units)} gas) ↗
                          </a>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </details>
            </div>

            <div className="ticket-section" style={{ paddingBottom: 0 }}>
              <p className="ticket-field-note">Fuji–Dispatch demosu ayrı bir test USDC rotasıdır ve teknik transferi gösterir.</p>
              <button
                type="button"
                className="btn btn-glass btn-full"
                onClick={() => go('testnet')}
              >
                Fuji ↔ Dispatch Çapraz Zincir Test Ağına Geç →
              </button>
            </div>
          </section>

          {/* RIGHT: LIVE POOL RANKING LEDGER */}
          <section className="terminal-ledger">
            <div className="ledger-col-head">
              <h2>
                {!comparison
                  ? 'Canlı Havuz Sıralaması'
                  : comparison.stay
                    ? 'Tahmini net kazanç masrafı karşılamıyor'
                    : leader
                      ? `En yüksek tahmini ${comparison.basis === 'net' ? 'net' : 'brüt'} kazanç`
                      : 'Sıralama için veri yetersiz'}
              </h2>
              <span>{orderedRows.length ? `${orderedRows.length} havuz` : 'Okunuyor…'}</span>
            </div>

            {comparison ? (
              <>
                <div className="ledger-pipeline-wrap" style={{ paddingTop: 16, paddingBottom: 16 }}>
                  <p className="ticket-field-note" style={{ marginTop: 0, color: 'var(--ink-secondary)' }}>
                    {comparison.basis === 'gross'
                      ? 'Sıralama brüt faiz tahminini kullanıyor. Net sıralama için her uygun havuzun güncel masrafı gerekli.'
                      : 'Net sıralama; izin, yatırma ve çekim için gerçekleşen gas makbuzlarından hesaplanan işlem masrafını brüt getiriden düşer.'}
                  </p>
                  <p className="ticket-field-note">
                    Oranlar ve gas masrafları değişebilir. Likidite, gözlem bloğundaki anlık rezerv nakdidir.
                  </p>
                </div>

                <div>
                  {orderedRows.map((row) => {
                    const isLeader = !comparison.stay && leaderIds.has(row.id);
                    const netVal = row.net;
                    const isPositive = netVal !== null && netVal !== undefined && netVal > 0n;
                    const isNegative = netVal !== null && netVal !== undefined && netVal <= 0n;

                    return (
                      <article
                        key={row.id}
                        className={`pool-ledger-row${isLeader ? ' leader' : ''}`}
                      >
                        <div className="pool-row-head">
                          <div className="pool-row-title">
                            <h3>{row.name}</h3>
                            {isLeader ? (
                              <span className="decision-tag pos">Lider</span>
                            ) : comparison.stay && row.gross !== undefined ? (
                              <span className="decision-tag warn">Masraf Aşımı</span>
                            ) : null}
                          </div>
                          {row.market && (
                            <strong className="pool-apy">{formatApr(row.market.aprRay)} APR</strong>
                          )}
                        </div>

                        {row.gross !== undefined ? (
                          <dl className="pool-metrics-grid">
                            <div>
                              <dt>Brüt Getiri</dt>
                              <dd>{money(row.gross)}</dd>
                            </div>
                            <div>
                              <dt>{manual[row.id] === undefined ? 'Otomatik Masraf' : 'Girilen Masraf'}</dt>
                              <dd>{costs[row.id] !== undefined ? money(costs[row.id]!) : 'Bekleniyor'}</dd>
                            </div>
                            <div>
                              <dt>Tahmini Net Kazanç</dt>
                              <dd
                                style={{
                                  color: isPositive
                                    ? 'var(--positive)'
                                    : isNegative
                                      ? 'var(--negative)'
                                      : '#ffffff',
                                }}
                              >
                                {netVal === null || netVal === undefined ? 'Masraf bekleniyor' : signedMoney(netVal)}
                              </dd>
                            </div>
                            <div>
                              <dt>Anlık Likidite</dt>
                              <dd>{row.market ? compactUsdt(row.market.cash) : '—'}</dd>
                            </div>
                          </dl>
                        ) : (
                          <p className="caution-note">{row.reason}</p>
                        )}

                        <div className="pool-row-foot">
                          <span className="pool-source">{row.source}</span>
                          <div className="contract-actions">
                            <CopyButton value={row.address} />
                            <a
                              href={`https://snowtrace.io/address/${row.address}`}
                              target="_blank"
                              rel="noreferrer"
                              className="micro-btn"
                            >
                              {shortHex(row.address, 6, 4)} ↗
                            </a>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="explainer-wrap">
                <p className="ticket-field-note" style={{ marginTop: 0 }}>
                  Avalanche C-Chain RPC üzerinden Aave V3 ve BENQI havuz oranları ile Chainlink AVAX/USD, USDT/USD kurları okunuyor…
                </p>
              </div>
            )}
          </section>
        </div>

        <WorkspaceFooter mode="usdt" onNavigate={go} />
      </main>
    </div>
  );
}
