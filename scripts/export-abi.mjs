// Copies contract ABIs from the forge build into lib/abi. Run `forge build --offline` in contracts first.
import { readFileSync, writeFileSync } from 'node:fs';

const NAMES = ['AmphoraFactory', 'AmphoraCore', 'AmphoraToken', 'StakedAmphora', 'AmphoraBond', 'V4ReservePool', 'AmphoraRegistry'];
for (const n of NAMES) {
  const { abi } = JSON.parse(readFileSync(new URL(`../contracts/out/${n}.sol/${n}.json`, import.meta.url)));
  writeFileSync(new URL(`../lib/abi/${n}.json`, import.meta.url), JSON.stringify(abi));
  console.log(`lib/abi/${n}.json`);
}
