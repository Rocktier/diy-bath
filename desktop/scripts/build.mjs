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
  // Stage only committed web artifacts. Dotfiles (notably web/.data with mock
  // accounts/tokens) are skipped so they are never embedded in the binary.
  rmSync(stagedWeb, { recursive: true, force: true });
  mkdirSync(stagedWeb, { recursive: true });
  for (const entry of readdirSync(repoWeb, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    cpSync(join(repoWeb, entry.name), join(stagedWeb, entry.name), { recursive: true });
  }
  console.log(`[desktop] staged ${repoWeb} -> ${stagedWeb}`);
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
