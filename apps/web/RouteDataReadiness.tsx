import { useEffect, useState } from 'react';
import { formatUnits } from 'viem';
import { readAaveFujiMarket } from '../../services/aave-fuji-observation';
import { evaluateEconomicRoute, isRecentRouteBlock } from '../../services/economic-route';
import { amount, client, dispatch, fuji, pool, token, wrapped } from './live-route';
import type { Snapshot } from './live-route';

const aaveSource = 'https://github.com/aave-dao/aave-address-book/blob/main/src/AaveV3Fuji.sol';
const asTestUsdc = (value: bigint) => `${formatUnits(value, 6).replace('.', ',')} test USDC`;
const asApr = (value: bigint) => `%${formatUnits(value / 10n ** 19n, 6).replace('.', ',')}`;
const referenceDays = 30n;

export function RouteDataReadiness({ snapshot, syncLost, now }: { snapshot?: Snapshot; syncLost: boolean; now: bigint }) {
  const [aave, setAave] = useState<Awaited<ReturnType<typeof readAaveFujiMarket>>>();
  const [aaveError, setAaveError] = useState(false);

  useEffect(() => {
    const fujiClient = client(fuji);
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function update() {
      try {
        const [chainId, block] = await Promise.all([fujiClient.getChainId(), fujiClient.getBlock()]);
        if (chainId !== fuji.id) throw Error('Fuji ağı eşleşmedi.');
        const market = await readAaveFujiMarket(fujiClient, token, block);
        if (active) {
          setAave(market);
          setAaveError(false);
        }
      } catch {
        if (active) setAaveError(true);
      } finally {
        if (active) timer = setTimeout(update, 60_000);
      }
    }
    void update();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, []);

  const due = now + referenceDays * 86400n;
  const economic = evaluateEconomicRoute({
    sourceChain: fuji.id, targetChain: dispatch.id, vault: fuji.addr, token, remoteAsset: wrapped, pool,
    amount, now, due,
    sourceBps: { kind: 'verified', value: 0n, source: 'Cüzdanda boşta tutulan test USDC', observed: now, validUntil: due },
  });
  const aaveFresh = aave !== undefined && isRecentRouteBlock(aave.observed, now);
  const dispatchFresh = !syncLost && snapshot?.targetBlockTime !== undefined
    && isRecentRouteBlock(snapshot.targetBlockTime, now);
  const targetLabel = snapshot?.targetBlock === undefined
    ? 'Blok okunamadı'
    : `Blok ${snapshot.targetBlock} · ${dispatchFresh ? 'Güncel' : 'Eski veya bağlantı kesildi'}`;

  return (
    <div className="callout-strip">
      <div className="callout-strip-head">
        <span className="callout-strip-title">Fuji–Dispatch ekonomik teklif</span>
        <strong className="decision-tag warn">{economic.decision}</strong>
      </div>
      <p>Dispatch’te bu sarılı test USDC için doğrulanmış bir getiri stratejisi eksik. Teknik tur için ayrı işlem akışı aşağıda.</p>
      <details className="ws-details">
        <summary>Hangi veriler hazır, hangileri eksik?</summary>
        <dl className="ticket-kv">
          <div>
            <dt>Fuji’de cüzdanda kal</dt>
            <dd>%0 · Karşılaştırma tabanı</dd>
          </div>
          <div>
            <dt>Aave V3 Fuji arz APR’si</dt>
            <dd>{aaveFresh ? asApr(aave.aprRay) : aave ? 'Son ölçüm eski' : aaveError ? 'Okunamadı, tekrar deneniyor' : 'Okunuyor'}</dd>
          </div>
          {aaveFresh && (
            <div>
              <dt>Aave rezerv nakdi · blok {aave.block.toString()}</dt>
              <dd>{asTestUsdc(aave.liquidity)}</dd>
            </div>
          )}
          <div>
            <dt>Dispatch RPC</dt>
            <dd>{targetLabel}</dd>
          </div>
          <div>
            <dt>Dispatch teknik kasası · paylardan çekilebilir</dt>
            <dd>{snapshot?.liquidity !== undefined
              ? `${asTestUsdc(snapshot.liquidity)}${dispatchFresh ? '' : ' · Son okuma'}`
              : 'Okunamadı'}</dd>
          </div>
          <div>
            <dt>Hedef getiri ve likidite</dt>
            <dd>Uyumlu getirili havuz, APR ve çekim koşulu bekleniyor.</dd>
          </div>
          <div>
            <dt>Toplam masraf</dt>
            <dd>Güncel işlem ve relayer ücretleri ile test AVAX/DIS → test USDC kurları eksik.</dd>
          </div>
          <div>
            <dt>Teslim süresi</dt>
            <dd>Geçmiş turun makbuzları var. İleriye dönük gidiş-dönüş tahmini eksik.</dd>
          </div>
        </dl>
        <p>Aave Fuji oranı kaynak ağ referansıdır. Bu oranı kullanarak Dispatch getirisi veya masraf sonrası kazanç hesaplanmaz.</p>
        <div className="btn-row">
          <a href={aaveSource} target="_blank" rel="noreferrer" className="callout-link">Aave dağıtım kaydı ↗</a>
          <a href="/#kanit" className="callout-link">Geçmiş test turu makbuzları →</a>
        </div>
      </details>
    </div>
  );
}
