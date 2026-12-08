// Refresh the shipped baseline using read-only Mainnet queries.
import fs from 'node:fs/promises';
import { readActivity, mainnetQuery } from '../dapp/victory-activity-core.js';
const file = new URL('../dapp/victory-activity.json', import.meta.url);
let previous;
try {
  previous = JSON.parse(await fs.readFile(file, 'utf8'));
} catch (err) {
  if (err.code !== 'ENOENT') throw err;
}
const next = await readActivity(mainnetQuery, previous);
await fs.writeFile(file, JSON.stringify(next) + '\n');
console.log(next.asOf, next.entries.length, 'verified records');
