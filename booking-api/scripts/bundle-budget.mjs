// booking-api/scripts/bundle-budget.mjs
// JS awal per halaman = entry app.tsx + chunk halaman + impor statis
// transitifnya (tanpa dynamicImports), dihitung gzip. Aturan gate: TESTING.md.
// Batas per halaman (KiB) ada di bundle-budget.json: ukuran terukur + 5%.
// Halaman non-kalender tanpa batas, atau batas untuk halaman yang tidak ada, membuat gate gagal.
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import path from 'node:path';

const buildDir = path.resolve('public/build');
const manifest = JSON.parse(readFileSync(path.join(buildDir, 'manifest.json'), 'utf8'));
const LIMITS = JSON.parse(readFileSync(path.resolve('scripts/bundle-budget.json'), 'utf8'));
const ENTRY = 'resources/js/app.tsx';
const EXEMPT = new Set(['resources/js/pages/peminjam/index.tsx', 'resources/js/pages/admin/index.tsx']);

const sizeCache = new Map();
const gz = (file) => {
  if (!sizeCache.has(file)) sizeCache.set(file, gzipSync(readFileSync(path.join(buildDir, file))).length);
  return sizeCache.get(file);
};

function closure(keys) {
  const seen = new Set();
  const stack = [...keys];
  while (stack.length) {
    const key = stack.pop();
    if (seen.has(key) || !manifest[key]) continue;
    seen.add(key);
    stack.push(...(manifest[key].imports ?? []));
  }
  return seen;
}

const rows = Object.keys(manifest)
  .filter((key) => key.startsWith('resources/js/pages/') && manifest[key].isDynamicEntry)
  .map((key) => {
    const total = [...closure([ENTRY, key])].reduce((sum, k) => sum + gz(manifest[k].file), 0);
    const page = key.replace('resources/js/pages/', '');
    const exempt = EXEMPT.has(key);
    const limit = LIMITS[page];
    const kb = total / 1024;
    return { page, kb, limit, exempt, missing: !exempt && limit === undefined, over: !exempt && limit !== undefined && kb > limit };
  })
  .sort((a, b) => b.kb - a.kb);

for (const row of rows) {
  const status = row.over ? 'OVER ' : row.missing ? 'NOLIM' : row.exempt ? 'skip ' : 'ok   ';
  const limit = row.limit === undefined ? '' : ` / ${row.limit.toFixed(1)}`;
  console.log(`${status}${row.kb.toFixed(1).padStart(7)}${limit} KiB  ${row.page}`);
}

const pages = new Set(rows.map((row) => row.page));
const stale = Object.keys(LIMITS).filter((page) => !pages.has(page));
const errors = [
  ...rows.filter((row) => row.over).map((row) => `${row.page} melebihi batas ${row.limit} KiB gzip.`),
  ...rows.filter((row) => row.missing).map((row) => `${row.page} belum punya batas di bundle-budget.json.`),
  ...stale.map((page) => `${page} ada di bundle-budget.json, tetapi halamannya tidak ada.`),
];
if (errors.length) {
  console.error(`\n${errors.join('\n')}`);
  process.exit(1);
}
