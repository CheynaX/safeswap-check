#!/usr/bin/env node
import { checkToken, shareText } from '../src/check.mjs';
const mint = process.argv[2];
if (!mint) { console.error('usage: node bin/check.mjs <solana-mint>'); process.exit(1); }
const { token, authorities, verdict } = await checkToken(mint);
console.log(shareText(token, verdict, 'id'));
console.log('authorities:', authorities);
for (const c of verdict.checks) console.log(' ', c.status.padEnd(7), c.id, JSON.stringify(c.detail));
