// Thin wrapper around the Tauri v2 CLI: sets EDITION, stages the web artifacts
// where frontendDist expects them, then runs `tauri dev|build`.
// No network access is attempted: uses the local CLI, else `npx --no-install`.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const desktop = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const srcTauri = join(desktop, 'src-tauri');
const repoWeb = resolve(desktop, '..', 'web');
// frontendDist="../web" is resolved relative to src-tauri/ -> desktop/web/
const stagedWeb = join(desktop, 'web');

const mode = process.argv[2] === 'build' ? 'build' : 'dev';
const edition = process.argv[3] ?? 'cn_saas';
if (!['cn_saas', 'global_pro'].includes(edition)) {
  console.error(`[desktop] invalid EDITION=${edition}; expected cn_saas or global_pro`);
  process.exit(2);
}
process.env.EDITION = edition;
console.log(`[desktop] mode=${mode} EDITION=${edition}`);

if (!existsSync(join(srcTauri, 'Cargo.toml'))) {
  console.error('[desktop] missing src-tauri/Cargo.toml');
  process.exit(2);
}

if (mode === 'build') {
  // 仅同步运行时白名单文件（排除 _serve.js / tests / tools / .data）
  const syncScript = resolve(desktop, '..', 'scripts', 'sync-web.mjs');
  const sr = spawnSync(process.execPath, [syncScript], { cwd: resolve(desktop, '..'), stdio: 'inherit' });
  if (sr.status !== 0) process.exit(sr.status ?? 1);
  console.log('[desktop] staged runtime whitelist -> dist-web/');
}

const localBin = join(
  desktop,
  'node_modules',
  '.bin',
  process.platform === 'win32' ? 'tauri.cmd' : 'tauri'
);
const cli = existsSync(localBin)
  ? { command: localBin, args: [] }
  : {
      command: process.platform === 'win32' ? 'npx.cmd' : 'npx',
      args: ['--no-install', 'tauri'],
    };

const result = spawnSync(cli.command, [...cli.args, mode], {
  cwd: desktop,
  stdio: 'inherit',
  env: process.env,
});
if (result.error) {
  console.error(`[desktop] could not start Tauri CLI: ${result.error.message}`);
  console.error('[desktop] install the CLI once with: npm install');
  process.exit(1);
}
process.exit(result.status ?? 1);
