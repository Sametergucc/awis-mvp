import { parseAbi } from 'viem';
import type { Hash } from 'viem';

export const gasPriceFeeds = {
  avax: '0x0A77230d17318075983913bC2145DB16C7366156',
  usdt: '0xEBE676ee90Fe1112671f19b6B7459bC678B67e8a'
} as const;

export const priceFeedAbi = parseAbi([
  'function decimals() view returns (uint8)',
  'function latestRoundData() view returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound)'
]);

export interface GasSample {
  operation: string;
  hash: Hash;
  block: bigint;
  observed: bigint;
  units: bigint;
}

export interface GasQuote {
  weiPerGas: bigint;
  observed: bigint;
  avax: FeedReading;
  usdt: FeedReading;
}

export interface FeedReading {
  answer: bigint;
  decimals: number;
  observed: bigint;
  round: bigint;
  answeredInRound: bigint;
}

const quoteMaxAge = 300n;
const feedMaxAge = 86400n;
const sampleMaxAge = 90n * 86400n;

function isFresh(observed: bigint, now: bigint, maxAge: bigint) {
  return observed > 0n && observed <= now && now - observed < maxAge;
}

function isFeedValid(feed: FeedReading, now: bigint) {
  return feed.answer > 0n && feed.round > 0n && feed.answeredInRound >= feed.round &&
    Number.isInteger(feed.decimals) && feed.decimals >= 0 && feed.decimals <= 18 &&
    isFresh(feed.observed, now, feedMaxAge);
}

export function estimateUsdtGas(
  quote: GasQuote | undefined,
  samples: readonly [GasSample, GasSample, GasSample] | undefined,
  now: bigint
): bigint | undefined {
  if (!quote || !samples || quote.weiPerGas <= 0n || !isFresh(quote.observed, now, quoteMaxAge) ||
      !isFeedValid(quote.avax, now) || !isFeedValid(quote.usdt, now) ||
      samples.some(sample => sample.units <= 0n || !isFresh(sample.observed, now, sampleMaxAge))) return;

  const units = samples.reduce((sum, sample) => sum + sample.units, 0n);
  const numerator = units * quote.weiPerGas * quote.avax.answer * 10n ** BigInt(6 + quote.usdt.decimals);
  const denominator = quote.usdt.answer * 10n ** BigInt(18 + quote.avax.decimals);
  return (numerator + denominator - 1n) / denominator;
}
