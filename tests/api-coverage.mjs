// Is every backend route used by this frontend?
// Reads the routes from the backend's controllers and looks for each path in the frontend source.
// The check is by path (not by HTTP method): `:params` match any `${…}` in a frontend path.
//
//   node tests/api-coverage.mjs [path to Temple_Management_System]
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const BACKEND = resolve(process.argv[2] || join(here, '..', '..', 'Temple_Management_System'));
const FRONTEND = join(here, '..', 'src');

const walk = (dir, test, out = []) => {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, test, out);
    else if (test(name)) out.push(full);
  }
  return out;
};
const segments = (path) => path.split('/').filter(Boolean);

// ---- backend routes ---------------------------------------------------------------------------
const routes = [];
for (const file of walk(join(BACKEND, 'src'), (n) => n.endsWith('.controller.ts'))) {
  let base = '';
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const controller = line.match(/^\s*@Controller\((?:'([^']*)')?\)/);
    if (controller) base = controller[1] || '';
    const route = line.match(/^\s*@(Get|Post|Patch|Put|Delete)\((?:'([^']*)')?\)/);
    if (route) routes.push({ method: route[1].toUpperCase(), path: '/' + [base, route[2] || ''].filter(Boolean).join('/') });
  }
}

// ---- frontend paths -----------------------------------------------------------------------------
// Every quoted or back-ticked string that looks like an API path. "{T}" and "${ctx.T}" are the
// current temple; any other ${…} is a wildcard. A path that starts with a variable (`${base}/x`)
// is matched against the end of a route.
const patterns = [];
const add = (text) => {
  let s = text.replace(/\{T\}|\$\{(?:ctx|c)\.T\}/g, '/temples/:w').replace(/\?.*$/, '');
  const open = s.startsWith('${');
  s = s.replace(/\$\{[^}]*\}/g, ':w');
  const segs = segments(s);
  if (!segs.some((x) => x !== ':w')) return;
  patterns.push({ segs, open });
};
for (const file of walk(FRONTEND, (n) => /\.tsx?$/.test(n))) {
  const source = readFileSync(file, 'utf8');
  for (const m of source.matchAll(/(['"`])((?:\{T\}|\/|\$\{[^}]+\}\/)[^'"`\n]*)\1/g)) add(m[2]);
}
// Paths the engine builds from a list's `path`: one record, and the deactivate / reactivate pair.
for (const p of [...patterns]) {
  patterns.push({ segs: [...p.segs, ':w'], open: p.open });
  for (const suffix of ['deactivate', 'reactivate']) patterns.push({ segs: [...p.segs, ':w', suffix], open: p.open });
}
// Built at run time in pages/Reports.tsx: `${base}/${name}` with base = /org/reports or {T}/reports.
for (const name of ['attendance', 'stock', 'stock-movements', 'expenses', 'campaigns', 'hall-bookings']) {
  patterns.push({ segs: ['temples', ':w', 'reports', name], open: false });
}
patterns.push({ segs: ['org', 'reports', ':w'], open: false });

const same = (a, b) => a.length === b.length && a.every((seg, i) => seg === ':w' || b[i].startsWith(':') || seg === b[i]);
const used = (route) => {
  const r = segments(route.path);
  return patterns.some((p) => (p.open ? p.segs.length <= r.length && same(p.segs, r.slice(r.length - p.segs.length)) : same(p.segs, r)));
};

const missing = routes.filter((r) => !used(r));
console.log(`Backend routes: ${routes.length}`);
console.log(`Used by the frontend: ${routes.length - missing.length}`);
if (missing.length) {
  console.log(`\nNot found in the frontend (${missing.length}):`);
  for (const r of missing) console.log(`  ${r.method.padEnd(6)} ${r.path}`);
  process.exit(1);
}
console.log('Every backend route is called somewhere in the frontend.');
