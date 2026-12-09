// run-node.mjs – dieselben Tests ohne Browser: node test/run-node.mjs
import { runAll } from './runner.js';
import './core.test.js';
import './snap.test.js';

const results = await runAll();
for (const r of results) console.log(`${r.ok ? '✔' : '✘'} ${r.name}${r.ok ? '' : '\n   ' + r.error.message}`);
const failed = results.filter((r) => !r.ok).length;
console.log(failed ? `\n${failed} von ${results.length} fehlgeschlagen` : `\nAlle ${results.length} Tests bestanden`);
process.exit(failed ? 1 : 0);
