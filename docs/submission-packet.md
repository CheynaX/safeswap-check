# Superteam submission packet — SafeSwap Check (Consumer Apps track)

Deadline: **16 Dec 2026 06:59 WIB** · Listing:
https://superteam.fun/earn/listing/long-tail-consumer-apps-with-coingecko-data/
Prizes: $3,000 / $2,000 / $1,250 USDC + CoinGecko API plans.

## Form answers (paste-ready)

**Project title (pitch style):**
SafeSwap Check — paste any Solana token and get a green/yellow/red safety
light in 5 seconds, explained in plain Bahasa Indonesia or English, grounded
in CoinGecko data and on-chain mint/freeze authority checks.

**Live app:** <GitHub Pages URL after deploy — parent browser step>
**GitHub repo:** https://github.com/CheynaX/safeswap-check <create — parent>
**Video demo:** docs/safeswap-demo.mp4 (18s, captioned) <upload unlisted YouTube>

**How CoinGecko API is used:**
CoinGecko's onchain surface (GeckoTerminal) powers every number on screen:
token price/FDV, total reserve (liquidity), 24h volume, top-pool age and 24h
price swing, CoinGecko listing status, and the trending-tokens picker. Each
plain-language check shows its real figure next to it, so the verdict is
traceable to the data.

**How Solana is used:**
For the pasted mint, the app reads the SPL mint account directly via Solana
mainnet RPC getAccountInfo and parses the 82-byte layout to determine mint
and freeze authority — the two checks that catch "creator can print more" and
"creator can freeze your wallet". If the on-chain check fails, the token can
never receive a green light.

**Anything else:**
Built solo during the hackathon window. One screen, one action: check before
you swap. Bilingual plain language (ID/EN) for everyday Indonesian users,
shareable result card (copy text / download PNG), zero dependencies, no API
key, 10 unit tests. Smart nuance: issuer authority on a listed, deep token
like USDC reads as yellow caution, not a false red. This is a different
project from my Trading-track entry (Long-Tail Launch Radar) and AI
Agents-track entry (PoolScout Agent) — one project, one track.

**Team members' X handles:** @beHa36
**Tweet Link:** (leave blank — X suspended)

## Parent browser steps

1. Create public repo `CheynaX/safeswap-check`, upload all files
   (index.html, src/, bin/, test/, docs/, README, package.json, LICENSE,
   .gitignore — create .gitignore via UI if dotfile upload fails).
2. Enable GitHub Pages main/root → https://cheynax.github.io/safeswap-check/
   verify 200 + a live check renders.
3. Upload docs/safeswap-demo.mp4 to YouTube unlisted (channel cryptopely).
4. Submit Consumer Apps form before 16 Dec 06:59 WIB from BosBao
   (hackathon, no credits). Do not post to X.
