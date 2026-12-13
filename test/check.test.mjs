import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, parseMintAccount, isValidMint, normalizeToken, shareText, STRINGS }
  from '../src/check.mjs';

const NOW = Date.parse('2026-12-13T00:00:00Z');
const base = {
  mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', name: 'USD Coin', symbol: 'USDC',
  coingeckoId: 'usd-coin', priceUsd: 1, fdvUsd: 8e9, totalReserveUsd: 3e8,
  volume24h: 3e8, oldestPoolAt: '2024-01-01T00:00:00Z',
  topPool: { priceChange24h: 0.1 }, pools: [],
};
const locked = { mintAuthority: null, freezeAuthority: null };

test('established token with locked supply = green', () => {
  const v = evaluate(base, locked, NOW);
  assert.equal(v.light, 'green');
  assert.ok(v.score >= 85);
});

test('live mint authority on unknown token = red', () => {
  const t = { ...base, coingeckoId: null, totalReserveUsd: 50_000 };
  const v = evaluate(t, { mintAuthority: 'SomeCreator111', freezeAuthority: null }, NOW);
  assert.equal(v.light, 'red');
});

test('live freeze authority on unknown token = red', () => {
  const t = { ...base, coingeckoId: null, totalReserveUsd: 50_000 };
  const v = evaluate(t, { mintAuthority: null, freezeAuthority: 'Freezer111' }, NOW);
  assert.equal(v.light, 'red');
});

test('issuer authority on listed deep token (USDC-like) = yellow, not red', () => {
  const v = evaluate(base,
    { mintAuthority: 'Issuer111', freezeAuthority: 'Issuer222' }, NOW);
  assert.equal(v.light, 'yellow');
});

test('unknown authority can never be green', () => {
  assert.notEqual(evaluate(base, null, NOW).light, 'green');
});

test('brand-new thin token = red', () => {
  const t = { ...base, coingeckoId: null, totalReserveUsd: 2_000, volume24h: 500,
    oldestPoolAt: '2026-12-13T00:00:00Z', topPool: { priceChange24h: 900 } };
  assert.equal(evaluate(t, locked, NOW).light, 'red');
});

test('mid token = yellow', () => {
  const t = { ...base, coingeckoId: null, totalReserveUsd: 50_000, volume24h: 20_000,
    oldestPoolAt: '2026-11-20T00:00:00Z', topPool: { priceChange24h: 20 } };
  assert.equal(evaluate(t, locked, NOW).light, 'yellow');
});

test('mint account parsing: locked vs live authority', () => {
  const lockedBytes = new Uint8Array(82); lockedBytes[44] = 6;
  assert.deepEqual(parseMintAccount(lockedBytes),
    { mintAuthority: null, freezeAuthority: null, decimals: 6 });
  const live = new Uint8Array(82); live[0] = 1; live[44] = 9;
  for (let i = 0; i < 32; i++) live[4 + i] = i + 1;
  const parsed = parseMintAccount(live);
  assert.ok(parsed.mintAuthority && parsed.mintAuthority.length >= 32);
  assert.equal(parsed.freezeAuthority, null);
  assert.equal(parseMintAccount(new Uint8Array(10)), null);
});

test('mint validation', () => {
  assert.ok(isValidMint(base.mint));
  assert.ok(!isValidMint('hello world'));
  assert.ok(!isValidMint('0OIl-invalid-chars-000000000000000'));
});

test('normalize + bilingual strings + share text', () => {
  const t = normalizeToken(
    { data: { attributes: { address: base.mint, name: 'USD Coin', symbol: 'USDC',
      price_usd: '1.0', total_reserve_in_usd: '1000', volume_usd: { h24: '5' } } } },
    { data: [] });
  assert.equal(t.symbol, 'USDC');
  assert.equal(t.totalReserveUsd, 1000);
  for (const lang of ['id', 'en']) {
    assert.ok(STRINGS[lang].green && STRINGS[lang].red);
    assert.ok(shareText(base, evaluate(base, locked, NOW), lang).includes('USDC'));
  }
});
