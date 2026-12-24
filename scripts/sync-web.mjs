// 单一底座白名单同步脚本（纯 Node 内置模块，零第三方依赖）
// 唯一真源：web/  →  输出：dist-web/（排除 _serve.js、tests/、tools/、package.json、README.md 等开发文件）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const webDir = path.join(root, 'web');
const distDir = path.join(root, 'dist-web');

export const RUNTIME_ENTRIES = [
  'index.html',
  'share.html',
  'manifest.webmanifest',
  'icon.svg',
  'sw.js',
  'styles',
  'src',
  'vendor',
  'assets'
];

const isCheck = process.argv.includes('--check');

function verifySource() {
  const missing = RUNTIME_ENTRIES.filter(e => !fs.existsSync(path.join(webDir, e)));
  if (missing.length) {
    console.error('Missing required runtime entries in web/:', missing.join(', '));
    process.exit(1);
  }
}

function copyInto(targetDir) {
  fs.rmSync(targetDir, { recursive: true, force: true });
  fs.mkdirSync(targetDir, { recursive: true });
  let count = 0;

  const copyRecursive = (src, dst) => {
    const stat = fs.statSync(src);
    if (stat.isDirectory()) {
      fs.mkdirSync(dst, { recursive: true });
      for (const name of fs.readdirSync(src)) {
        if (name.startsWith('.') || name === '.DS_Store') continue;
        copyRecursive(path.join(src, name), path.join(dst, name));
      }
    } else {
      fs.copyFileSync(src, dst);
      count++;
    }
  };

  for (const entry of RUNTIME_ENTRIES) {
    copyRecursive(path.join(webDir, entry), path.join(targetDir, entry));
  }
  console.log(`Synced ${count} runtime files -> ${path.relative(root, targetDir)}/`);
}

verifySource();
if (isCheck) {
  console.log(`web/ runtime source check passed (${RUNTIME_ENTRIES.length}/${RUNTIME_ENTRIES.length} entries present).`);
} else {
  copyInto(distDir);
}
