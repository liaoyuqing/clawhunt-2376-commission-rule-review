// 维护脚本：重算 evidence/ 下全部截图的字节数与 SHA-256，写入 docs/checks/shots-manifest.json。
// 只在重出截图之后需要运行；日常校验用 npm run verify:shots（只读、离线）。
// 纯 Node 标准库，不联网、不启动浏览器。
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'evidence');
const files = readdirSync(dir).filter((f) => f.endsWith('.png')).sort();
const entries = files.map((file) => {
  const buf = readFileSync(join(dir, file));
  return { file, bytes: buf.length, sha256: createHash('sha256').update(buf).digest('hex') };
});
const manifest = {
  generator: 'node:crypto（现场计算，非手写）',
  algorithm: 'sha256',
  count: entries.length,
  files: entries,
};
writeFileSync(join(root, 'docs', 'checks', 'shots-manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
for (const e of entries) console.info(e.file + ' ' + e.bytes + ' sha256=' + e.sha256.slice(0, 16) + '…');
console.info('[shots-manifest] 已写入 ' + entries.length + ' 条 → docs/checks/shots-manifest.json');
