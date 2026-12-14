# 🛡️ SafeSwap Check

**▶ Live app:** https://cheynax.github.io/safeswap-check/ · **🎬 Demo video (18s):** https://cheynax.github.io/safeswap-check/docs/safeswap-demo.mp4

**Mau swap token? Cek dulu, 5 detik.** Paste a Solana token address and get a
traffic light — 🟢 green, 🟡 yellow, 🔴 red — explained in plain, simple
language (Bahasa Indonesia + English toggle). Built for everyday users, not
traders: one screen, one action, one clear answer before you swap.

![Home](docs/screenshots/home.png)
![Red verdict](docs/screenshots/verdict-red.png)
![Green verdict](docs/screenshots/verdict-green.png)

## How it works

1. Paste a Solana token mint — or tap a trending token.
2. SafeSwap fetches price, liquidity, pool age, volume and 24h swing from
   **CoinGecko's onchain surface (GeckoTerminal)**, and checks the token's
   **mint & freeze authority directly on-chain** via Solana RPC
   (`getAccountInfo`, parsing the 82-byte SPL mint account).
3. Seven checks become a traffic light + 0–100 safety score, each explained
   in plain words with the real number beside it:
   supply locked? · can your wallet be frozen? · money in the pool ·
   token age · trading activity · 24h price swing · listed on CoinGecko?
4. Share the result: copy a text summary or download a result-card PNG.

Nuance built in: a live mint/freeze authority on an unknown token is a red
light, but on a CoinGecko-listed token with deep liquidity (e.g. USDC, whose
issuer legitimately holds those authorities) it is a yellow caution — the app
explains instead of crying wolf. If the on-chain check cannot run, the token
can never get a green light.

Live examples (13 Dec 2026): Wrapped SOL 🟢 100/100 · USDC 🟡 76/100
(issuer authorities) · a brand-new trending memecoin 🔴 0/100
(0 days old, +2,059% 24h swing, thin liquidity).

## Run it

Static site, zero dependencies, no API key, no build step:

```bash
npx serve .          # or any static server / GitHub Pages
node --test          # 10 unit tests
node bin/check.mjs EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v
```

Deep link: `?mint=<address>` runs a check immediately.

## Structure

- `index.html` — the one-screen consumer app (ID/EN, trending chips, share card)
- `src/check.mjs` — verdict engine + CoinGecko/Solana data layer (browser + Node)
- `bin/check.mjs` — CLI check for verification
- `test/check.test.mjs` — 10 tests (verdict rules, mint parsing, i18n, share text)

Built solo for the Superteam Long Tail hackathon, **Consumer Apps** track.
A different project from my Trading-track (Long-Tail Launch Radar, a screener
dashboard) and AI Agents-track (PoolScout Agent, an autonomous scout)
entries — one project, one track. Not financial advice.
