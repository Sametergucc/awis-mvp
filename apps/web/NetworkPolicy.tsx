import { useEffect, useState } from 'react';
import { encodeFunctionData, isAddress, parseUnits, zeroAddress, formatUnits } from 'viem';
import { readNetworkPolicy, policyAbi } from '../../services/network-policy';
import { client, fuji, dispatch, pool } from './live-route';
import type { Snapshot, Step } from './live-route';
import { shortHex } from './ui';

export function NetworkPolicy({
  snapshot,
  reserve,
  review,
}: {
  snapshot?: Snapshot;
  reserve: string;
  review: (s: Step) => void;
}) {
  const [data, setData] = useState<Awaited<ReturnType<typeof readNetworkPolicy>>>();
  const [note, setNote] = useState('');
  const [op, setOp] = useState('');
  const [limit, setLimit] = useState('0.1');
  const [floor, setFloor] = useState('0.01');
  const [hours, setHours] = useState('1');

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    const source = client(fuji);
    const target = client(dispatch);
    async function refresh() {
      try {
        const s = await readNetworkPolicy(fuji.addr, dispatch.addr, fuji.from, source, target);
        if (alive) setData(s);
      } catch {
        if (alive) setData(undefined);
      } finally {
        if (alive) timer = setTimeout(refresh, 15000);
      }
    }
    void refresh();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, []);

  async function prepare(action: 'confirm' | 'enable' | 'revoke') {
    if (!data) return;
    try {
      const expiry = Math.floor(Date.now() / 1000) + 300;
      if (action === 'confirm') {
        const position = snapshot?.rows.find((r) => r.phase === 3);
        if (!position) throw Error('Başarılı yatırım kaydı bekleniyor.');
        if (
          await client(dispatch).readContract({
            address: dispatch.addr,
            abi: policyAbi,
            functionName: 'confirmationSent',
            args: [position.id],
          })
        ) {
          throw Error('Teyit gönderilmiş. Fuji teslimatı bekleniyor.');
        }
        review({
          name: 'Manuel yatırım teyidini Fuji’ye gönder',
          n: dispatch,
          to: dispatch.addr,
          data: encodeFunctionData({ abi: policyAbi, functionName: 'confirmInvestment', args: [position.id] }),
          minimum: 'Uygulanmaz',
          units: 0n,
          expiry,
        });
      } else {
        let call;
        if (action === 'enable') {
          if (
            !isAddress(op) ||
            op === zeroAddress ||
            !/^\d+$/.test(hours) ||
            +hours < 1 ||
            +hours > 720 ||
            ![limit, floor, reserve].every((x) => /^\d+(\.\d{1,6})?$/.test(x)) ||
            parseUnits(limit, 6) <= 0n
          ) {
            throw Error('Operatör adresi, pozitif limit ve 1–720 saat girin.');
          }
          const end = BigInt(Math.floor(Date.now() / 1000)) + BigInt(hours) * 3600n;
          call = encodeFunctionData({
            abi: policyAbi,
            functionName: 'setPolicy',
            args: [
              {
                operator: op,
                limit: parseUnits(limit, 6),
                minNet: parseUnits(floor, 6),
                expiry: end,
                reserve: parseUnits(reserve, 6),
              },
            ],
          });
        } else {
          call = encodeFunctionData({ abi: policyAbi, functionName: 'revokePolicy' });
        }
        review({
          name:
            action === 'enable'
              ? 'Politika: ' + shortHex(op) + ' · limit ' + limit + ' USDC · asgari net ' + floor + ' USDC · ' + hours + ' saat'
              : 'Operatör politikasını iptal et',
          n: fuji,
          to: fuji.addr,
          data: call,
          minimum: 'Uygulanmaz',
          units: 0n,
          expiry,
        });
      }
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'Politika okunamadı.');
    }
  }

  return (
    <section className="ws-card">
      <div className="ws-card-head">
        <div>
          <h2>Test Ağı Operatörü</h2>
          <p className="ws-card-sub">Fuji kaynak kasası üzerindeki yetkili operatör ve anapara limitleri.</p>
        </div>
        {data && <span className="ws-tag">Sürüm v{String(data.revision)}</span>}
      </div>

      {data ? (
        <>
          <dl className="ws-kv" style={{ marginBottom: 16 }}>
            <div>
              <dt>Politika sürümü</dt>
              <dd>v{String(data.revision)}</dd>
            </div>
            <div>
              <dt>Açık anapara</dt>
              <dd>{formatUnits(data.outstanding, 6)} test USDC</dd>
            </div>
            <div>
              <dt>Hedef havuz</dt>
              <dd title={pool}>{shortHex(pool, 10, 6)}</dd>
            </div>
            <div>
              <dt>Operatör yetkisi</dt>
              <dd>{data.policy[0] === zeroAddress ? 'Kapalı' : shortHex(data.policy[0], 8, 6)}</dd>
            </div>
          </dl>

          {data.reasons.length > 0 && (
            <ul className="ws-reason-list">
              {data.reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          )}

          {data.history.length > 0 && (
            <div className="log-list" style={{ margin: '14px 0' }}>
              {data.history.map((h) => (
                <div key={h.id} className="log-row">
                  <span className="log-label">
                    <span className="log-net-pill">v{String(h.revision)}</span>
                    <strong>Otomasyon kaydı</strong>
                  </span>
                  <a href={fuji.explorer + '/tx/' + h.hash} target="_blank" rel="noreferrer" className="log-link">
                    {shortHex(h.id, 12, 8)} ↗
                  </a>
                </div>
              ))}
            </div>
          )}

          {snapshot?.rows.some((r) => r.phase === 3) && data.confirmed === zeroAddress && (
            <div className="btn-row" style={{ marginTop: 14 }}>
              <button type="button" className="btn btn-primary" onClick={() => prepare('confirm')}>
                Manuel yatırım teyidini incele
              </button>
            </div>
          )}

          {data.confirmed.toLowerCase() === pool && (
            <div style={{ marginTop: 18, paddingTop: 18, borderTop: '1px solid var(--hairline)' }}>
              <div className="field-grid">
                <label className="field-label">
                  Operatör adresi
                  <input className="field-input" value={op} onChange={(e) => setOp(e.target.value)} placeholder="0x..." />
                </label>
                <label className="field-label">
                  Anapara limiti (USDC)
                  <input className="field-input" value={limit} onChange={(e) => setLimit(e.target.value)} />
                </label>
                <label className="field-label">
                  Asgari net avantaj (USDC)
                  <input className="field-input" value={floor} onChange={(e) => setFloor(e.target.value)} />
                </label>
                <label className="field-label">
                  Süre (saat)
                  <input className="field-input" value={hours} onChange={(e) => setHours(e.target.value)} />
                </label>
              </div>
              <div className="btn-row" style={{ marginTop: 8 }}>
                <button type="button" className="btn btn-primary" onClick={() => prepare('enable')}>
                  Politika yetkisini incele
                </button>
                {data.policy[0] !== zeroAddress && (
                  <button type="button" className="btn btn-danger" onClick={() => prepare('revoke')}>
                    İptali incele
                  </button>
                )}
              </div>
            </div>
          )}

          {data.confirmed.toLowerCase() !== pool && data.policy[0] !== zeroAddress && (
            <div className="btn-row" style={{ marginTop: 14 }}>
              <button type="button" className="btn btn-danger" onClick={() => prepare('revoke')}>
                İptali incele
              </button>
            </div>
          )}
        </>
      ) : (
        <p className="ws-helper">İki ağın politika verileri bekleniyor…</p>
      )}

      {note && <p className="caution-note">{note}</p>}
    </section>
  );
}
