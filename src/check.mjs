// SafeSwap Check — core logic. Pure verdict engine + data fetchers.
// Data: CoinGecko onchain surface (GeckoTerminal, keyless) + Solana RPC.
// Works in browser and Node (tests / CLI verification).

export const GT_BASE = 'https://api.geckoterminal.com/api/v2';
export const SOLANA_RPC = 'https://api.mainnet-beta.solana.com';
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

export function isValidMint(s) {
  return typeof s === 'string' && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s.trim());
}

export function base58Encode(bytes) {
  let zeros = 0;
  while (zeros < bytes.length && bytes[zeros] === 0) zeros++;
  const digits = [0];
  for (let i = zeros; i < bytes.length; i++) {
    let carry = bytes[i];
    for (let j = 0; j < digits.length; j++) {
      carry += digits[j] << 8;
      digits[j] = carry % 58;
      carry = (carry / 58) | 0;
    }
    while (carry) { digits.push(carry % 58); carry = (carry / 58) | 0; }
  }
  let out = '1'.repeat(zeros);
  for (let i = digits.length - 1; i >= 0; i--) out += B58[digits[i]];
  return out;
}

/** Parse 82-byte SPL mint account: mintAuthority COption 0..36, freeze 46..82. */
export function parseMintAccount(bytes) {
  if (!bytes || bytes.length < 82) return null;
  const opt = (off) => {
    const tag = bytes[off] | (bytes[off + 1] << 8) | (bytes[off + 2] << 16) | (bytes[off + 3] << 24);
    return tag === 0 ? null : base58Encode(bytes.slice(off + 4, off + 36));
  };
  return { mintAuthority: opt(0), freezeAuthority: opt(46), decimals: bytes[44] };
}

const num = (v) => (v == null || v === '' ? null : Number(v));

export function normalizeToken(tokenJson, poolsJson) {
  const a = tokenJson?.data?.attributes ?? {};
  const pools = (poolsJson?.data ?? []).map((p) => {
    const pa = p.attributes ?? {};
    return {
      address: pa.address,
      name: pa.name,
      createdAt: pa.pool_created_at,
      reserveUsd: num(pa.reserve_in_usd),
      volume24h: num(pa.volume_usd?.h24),
      priceChange24h: num(pa.price_change_percentage?.h24),
      buys24h: pa.transactions?.h24?.buys ?? null,
      sells24h: pa.transactions?.h24?.sells ?? null,
      traders24h: pa.transactions?.h24?.unique_traders ?? null,
    };
  }).sort((x, y) => (y.reserveUsd ?? 0) - (x.reserveUsd ?? 0));
  return {
    mint: a.address,
    name: a.name ?? 'Unknown token',
    symbol: a.symbol ?? '?',
    image: a.image_url ?? null,
    coingeckoId: a.coingecko_coin_id ?? null,
    priceUsd: num(a.price_usd),
    fdvUsd: num(a.fdv_usd),
    marketCapUsd: num(a.market_cap_usd),
    totalReserveUsd: num(a.total_reserve_in_usd),
    volume24h: num(a.volume_usd?.h24),
    pools,
    topPool: pools[0] ?? null,
    oldestPoolAt: pools.map((p) => p.createdAt).filter(Boolean).sort()[0] ?? null,
  };
}

/**
 * Traffic-light verdict. Each check: {id, status: ok|warn|bad|unknown, detail}
 * detail carries the raw numbers so UI text stays grounded/traceable.
 */
export function evaluate(token, authorities, now = Date.now()) {
  const checks = [];
  const add = (id, status, detail = {}) => checks.push({ id, status, detail });

  // A live authority on an unknown token is a hard danger. On a CoinGecko-
  // listed token with deep liquidity (e.g. USDC, whose issuer legitimately
  // holds mint/freeze authority) it is a caution, not a red light.
  const established = Boolean(token.coingeckoId) && (token.totalReserveUsd ?? 0) >= 1_000_000;
  const authStatus = (live) => (!live ? 'ok' : established ? 'warn' : 'bad');
  if (!authorities) add('authority', 'unknown');
  else {
    add('mintAuthority', authStatus(authorities.mintAuthority),
      { authority: authorities.mintAuthority, established });
    add('freezeAuthority', authStatus(authorities.freezeAuthority),
      { authority: authorities.freezeAuthority, established });
  }

  const liq = token.totalReserveUsd;
  if (liq == null) add('liquidity', 'unknown');
  else if (liq >= 100_000) add('liquidity', 'ok', { usd: liq });
  else if (liq >= 10_000) add('liquidity', 'warn', { usd: liq });
  else add('liquidity', 'bad', { usd: liq });

  const ageDays = token.oldestPoolAt
    ? (now - Date.parse(token.oldestPoolAt)) / 86_400_000 : null;
  if (ageDays == null) add('age', 'unknown');
  else if (ageDays >= 30) add('age', 'ok', { days: Math.floor(ageDays) });
  else if (ageDays >= 3) add('age', 'warn', { days: Math.floor(ageDays) });
  else add('age', 'bad', { days: Math.max(0, Math.floor(ageDays)) });

  const vol = token.volume24h;
  if (vol == null || !liq) add('activity', 'unknown');
  else {
    const ratio = vol / liq;
    if (ratio > 20) add('activity', 'warn', { ratio: +ratio.toFixed(1) });
    else if (vol >= 10_000) add('activity', 'ok', { usd: vol });
    else add('activity', 'warn', { usd: vol });
  }

  const pc = token.topPool?.priceChange24h;
  if (pc == null) add('swing', 'unknown');
  else if (Math.abs(pc) >= 300) add('swing', 'bad', { pct: Math.round(pc) });
  else if (Math.abs(pc) >= 80) add('swing', 'warn', { pct: Math.round(pc) });
  else add('swing', 'ok', { pct: Math.round(pc) });

  add('listed', token.coingeckoId ? 'ok' : 'warn', { id: token.coingeckoId });

  const bad = checks.filter((c) => c.status === 'bad').length;
  const warn = checks.filter((c) => c.status === 'warn').length;
  const unknown = checks.filter((c) => c.status === 'unknown').length;
  // Red: any hard danger (live authority / tiny liquidity / brand-new+wild).
  // Unknown authority can never be green.
  let light = 'green';
  if (bad >= 1) light = 'red';
  else if (warn >= 2 || unknown >= 1) light = 'yellow';
  else if (warn === 1) light = 'yellow';
  const score = Math.max(0, 100 - bad * 35 - warn * 12 - unknown * 15);
  return { light, score, checks };
}

export const STRINGS = {
  id: {
    green: 'Terlihat aman', yellow: 'Hati-hati dulu', red: 'Jangan asal swap',
    greenSub: 'Tidak ada tanda bahaya besar yang terdeteksi. Tetap cek sendiri sebelum swap.',
    yellowSub: 'Ada beberapa hal yang perlu kamu tahu sebelum swap.',
    redSub: 'Ada tanda bahaya serius. Pikirkan ulang sebelum swap.',
    checks: {
      mintAuthority: ['Suplai token', 'Suplai sudah dikunci — tidak bisa dicetak lagi', 'Pembuatnya MASIH bisa mencetak token baru kapan saja'],
      freezeAuthority: ['Dompetmu', 'Tokenmu tidak bisa dibekukan orang lain', 'Pembuatnya MASIH bisa membekukan token di dompetmu'],
      liquidity: ['Uang di kolam (likuiditas)', 'Likuiditas besar — jual-beli lebih mudah', 'Likuiditas kecil — harga gampang digoyang, susah keluar'],
      age: ['Umur token', 'Sudah beredar cukup lama', 'Masih sangat baru — belum teruji'],
      activity: ['Aktivitas jual-beli', 'Perdagangan terlihat wajar', 'Aktivitas tidak wajar / sangat sepi'],
      swing: ['Ayunan harga 24 jam', 'Harga relatif tenang', 'Harga berayun ekstrem — bisa naik/turun tajam'],
      listed: ['Terdaftar di CoinGecko', 'Token ini dikenal CoinGecko', 'Belum terdaftar resmi di CoinGecko'],
      authority: ['Pemeriksaan on-chain', '', 'Gagal memeriksa otoritas token di blockchain'],
    },
    unknown: 'Data tidak tersedia',
  },
  en: {
    green: 'Looks safe', yellow: 'Slow down a second', red: "Don't swap blindly",
    greenSub: 'No major danger signs detected. Still double-check before swapping.',
    yellowSub: 'A few things you should know before swapping.',
    redSub: 'Serious danger signs found. Think twice before swapping.',
    checks: {
      mintAuthority: ['Token supply', 'Supply is locked — no more can be minted', 'The creator can STILL mint new tokens anytime'],
      freezeAuthority: ['Your wallet', 'Nobody can freeze your tokens', 'The creator can STILL freeze tokens in your wallet'],
      liquidity: ['Money in the pool (liquidity)', 'Deep liquidity — easier to buy and sell', 'Thin liquidity — price is easy to move, hard to exit'],
      age: ['Token age', 'Has been trading for a while', 'Very new — unproven'],
      activity: ['Trading activity', 'Trading looks normal', 'Unusual or very quiet activity'],
      swing: ['24h price swing', 'Price is relatively calm', 'Extreme price swings — sharp moves both ways'],
      listed: ['Listed on CoinGecko', 'CoinGecko knows this token', 'Not officially listed on CoinGecko yet'],
      authority: ['On-chain check', '', 'Could not check token authorities on-chain'],
    },
    unknown: 'Data unavailable',
  },
};

async function fetchJson(url, options = {}, fetchImpl = fetch) {
  const res = await fetchImpl(url, { headers: { Accept: 'application/json' }, ...options });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function fetchAuthorities(mint, fetchImpl = fetch) {
  const data = await fetchJson(SOLANA_RPC, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0', id: 1, method: 'getAccountInfo',
      params: [mint, { encoding: 'base64' }],
    }),
  }, fetchImpl);
  const b64 = data?.result?.value?.data?.[0];
  if (!b64) return null;
  const bin = typeof atob === 'function'
    ? Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
    : Uint8Array.from(Buffer.from(b64, 'base64'));
  return parseMintAccount(bin);
}

export async function checkToken(mint, fetchImpl = fetch) {
  mint = mint.trim();
  if (!isValidMint(mint)) throw new Error('invalid_mint');
  const [tokenJson, poolsJson, authorities] = await Promise.all([
    fetchJson(`${GT_BASE}/networks/solana/tokens/${mint}`, {}, fetchImpl),
    fetchJson(`${GT_BASE}/networks/solana/tokens/${mint}/pools?page=1`, {}, fetchImpl)
      .catch(() => ({ data: [] })),
    fetchAuthorities(mint, fetchImpl).catch(() => null),
  ]);
  const token = normalizeToken(tokenJson, poolsJson);
  return { token, authorities, verdict: evaluate(token, authorities) };
}

export async function fetchTrending(fetchImpl = fetch) {
  const data = await fetchJson(`${GT_BASE}/networks/solana/trending_pools`, {}, fetchImpl);
  const seen = new Set();
  const out = [];
  for (const p of data.data ?? []) {
    const mint = p.relationships?.base_token?.data?.id?.replace(/^solana_/, '');
    const name = p.attributes?.name?.split(' / ')[0];
    if (mint && !seen.has(mint)) { seen.add(mint); out.push({ mint, name }); }
    if (out.length >= 8) break;
  }
  return out;
}

export function shareText(token, verdict, lang = 'id') {
  const s = STRINGS[lang];
  const icon = { green: '🟢', yellow: '🟡', red: '🔴' }[verdict.light];
  return `${icon} SafeSwap Check: ${token.symbol} (${token.name}) — ${s[verdict.light]} (${verdict.score}/100)\n${token.mint}`;
}
