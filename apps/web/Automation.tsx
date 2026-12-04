import { useEffect, useRef, useState } from 'react';
import { erc20Abi, parseAbi, parseUnits, zeroAddress } from 'viem';
import type { Address, EIP1193Provider } from 'viem';
import { network, money, describeError } from './panel-chain';
import type { Manifest } from './panel-chain';
import { shortHex, statusTone } from './ui';

const abi = parseAbi([
  'function policy() view returns(address,uint256,uint256,uint256,uint256)',
  'function outstanding() view returns(uint256)',
  'function confirmedPool() view returns(address)',
  'function revision() view returns(uint256)',
  'function setPolicy((address operator,uint256 limit,uint256 minNet,uint256 expiry,uint256 reserve) next)',
  'function revokePolicy()',
  'event Automated(bytes32 indexed id,bytes32 indexed quote,uint256 indexed revision,uint256 reportedNet)',
]);

export function Automation({
  m,
  account,
  provider,
  reserve,
}: {
  m: Manifest;
  account: Address;
  provider?: EIP1193Provider;
  reserve: string;
}) {
  const [limit, setLimit] = useState('150');
  const [threshold, setThreshold] = useState('0.01');
  const [hours, setHours] = useState('24');
  const [summary, setSummary] = useState('');
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState('');
  const [eligible, setEligible] = useState(false);
  const [history, setHistory] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const { read } = network(m);
        const base = { address: m.home, abi };
        const [p, v, out, pool, logs] = await Promise.all([
          read.readContract({ ...base, functionName: 'policy' }),
          read.readContract({ ...base, functionName: 'revision' }),
          read.readContract({ ...base, functionName: 'outstanding' }),
          read.readContract({ ...base, functionName: 'confirmedPool' }),
          read.getContractEvents({ ...base, eventName: 'Automated', fromBlock: 0n, strict: true }),
        ]);
        if (!active) return;
        setEligible(pool.toLowerCase() === m.pool.toLowerCase());
        setSummary(
          (p[0] === zeroAddress
            ? 'Kapalı'
            : p[3] <= BigInt(Math.floor(Date.now() / 1000))
              ? 'Süresi doldu'
              : 'Etkin') +
            ' · sürüm ' +
            v +
            ' · açık anapara ' +
            money(out) +
            ' · limit ' +
            money(p[1]) +
            ' · asgari net ' +
            money(p[2]) +
            (p[3] ? ' · son ' + new Date(Number(p[3]) * 1000).toLocaleString('tr-TR') : '')
        );
        setHistory(
          logs.map(
            (e) =>
              'Politika ' +
              e.args.revision +
              ' · beklenen net ' +
              money(e.args.reportedNet) +
              ' · pozisyon ' +
              e.args.id
          )
        );
        try {
          const status = await (await fetch('/operator-status.json', { cache: 'no-store' })).json();
          if (active) {
            setReason(
              status.home?.toLowerCase() === m.home.toLowerCase() &&
                status.rpc === m.rpc &&
                Date.now() - status.updated < 15000
                ? status.reason
                : 'Operatör durumu güncel değil.'
            );
          }
        } catch {
          if (active) setReason('Operatör durum kaydı bekleniyor.');
        }
      } catch {
        if (active) setSummary('Otomasyon destekli yerel dağıtım bekleniyor.');
      }
    }
    void refresh();
    const timer = setInterval(refresh, 2000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [m]);

  async function change(action: string) {
    if (lock.current || !m.operator) return;
    lock.current = true;
    setBusy(true);
    try {
      const { read, wallet } = network(m, provider);
      if ((await wallet.getChainId()) !== 31337) throw Error('chain mismatch');
      const amount = parseUnits(limit, 6);
      const tx =
        action === 'revoke'
          ? await wallet.writeContract({ account, address: m.home, abi, functionName: 'revokePolicy' })
          : action === 'approve'
            ? await wallet.writeContract({
                account,
                address: m.token,
                abi: erc20Abi,
                functionName: 'approve',
                args: [m.home, amount],
              })
            : await wallet.writeContract({
                account,
                address: m.home,
                abi,
                functionName: 'setPolicy',
                args: [
                  {
                    operator: m.operator,
                    limit: amount,
                    minNet: parseUnits(threshold, 6),
                    expiry: BigInt(Math.floor(Date.now() / 1000)) + BigInt(hours) * 3600n,
                    reserve: parseUnits(reserve, 6),
                  },
                ],
              });
      const receipt = await read.waitForTransactionReceipt({ hash: tx });
      setMessage(receipt.status === 'success' ? 'İşlem onaylandı.' : 'İşlem reddedildi.');
    } catch (e) {
      setMessage(describeError(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  const combined = [message, reason].filter(Boolean).join(' ');
  const tone = statusTone(combined);

  return (
    <section className="ws-card">
      <div className="ws-card-head">
        <div>
          <h2>İsteğe Bağlı Otomasyon</h2>
          <p className="ws-card-sub">
            Anvil kaynak A → hedef B · Havuz {shortHex(m.pool, 8, 6)} · Rezerv {reserve} TEST
          </p>
        </div>
        <span className={`role-chip${eligible ? ' owner' : ''}`}>
          {eligible ? 'Havuz tahsisi doğrulandı' : 'İlk manuel havuz onayı bekleniyor'}
        </span>
      </div>

      {summary && (
        <div className="ws-notice" style={{ marginBottom: 16 }}>
          <div className="ws-notice-top">
            <span className="ws-notice-label">Politika özeti</span>
          </div>
          <p style={{ fontFamily: 'var(--font-mono)', fontSize: 12.5 }}>{summary}</p>
        </div>
      )}

      <div className="field-grid">
        <label className="field-label">
          Toplam anapara limiti (TEST)
          <input className="field-input" value={limit} onChange={(e) => setLimit(e.target.value)} />
        </label>
        <label className="field-label">
          Minimum beklenen net avantaj (TEST)
          <input className="field-input" value={threshold} onChange={(e) => setThreshold(e.target.value)} />
        </label>
        <label className="field-label">
          Yetki süresi (saat)
          <input className="field-input" value={hours} onChange={(e) => setHours(e.target.value)} />
        </label>
      </div>

      <p className="ws-helper">
        Zincir rota, operatör, limit, rezerv, teklif tekrarı ve süreyi denetler. Örnek operatör sürüm başına 100 TEST teklifi değerlendirir.
      </p>

      <div className="btn-row" style={{ marginTop: 14 }}>
        <button type="button" className="btn btn-glass" disabled={busy || !eligible} onClick={() => change('approve')}>
          Limit kadar harcama izni ver
        </button>
        <button type="button" className="btn btn-primary" disabled={busy || !eligible} onClick={() => change('set')}>
          Politikayı imzala
        </button>
        <button type="button" className="btn btn-danger" disabled={busy || !eligible} onClick={() => change('revoke')}>
          Politikayı iptal et
        </button>
      </div>

      <p role="status" className={`status-banner${tone ? ` tone-${tone}` : ''}`} style={{ marginTop: 14, marginBottom: 0 }}>
        {combined}
      </p>

      {history.length > 0 && (
        <div className="log-list" style={{ marginTop: 14 }}>
          {history.map((row) => (
            <article key={row} className="log-row">
              <code>{row}</code>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
