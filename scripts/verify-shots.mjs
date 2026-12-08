// 离线校验 evidence/ 下 13 张截图与 docs/checks/shots-manifest.json 是否一致。
// 只用 Node 标准库：不联网、不启动浏览器、不依赖任何第三方包。
// 校验项：文件存在、字节数、SHA-256。任一不符 → 打印差异并以 1 退出。
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const manifestPath = join(root, 'docs', 'checks', 'shots-manifest.json');

function sha256(buf) {
  return createHash('sha256').update(buf).digest('hex');
}

let manifest;
try {
  manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
} catch (err) {
  console.error(`[verify-shots] 读取 manifest 失败: ${manifestPath}`);
  console.error(`[verify-shots] ${err.message}`);
  process.exit(1);
}

const entries = Array.isArray(manifest.files) ? manifest.files : [];
if (entries.length === 0) {
  console.error('[verify-shots] manifest 里没有任何条目，无法校验');
  process.exit(1);
}

console.info(`[verify-shots] manifest: docs/checks/shots-manifest.json（${entries.length} 条）`);

let bad = 0;
for (const entry of entries) {
  const abs = join(root, 'evidence', entry.file);
  if (!existsSync(abs)) {
    bad += 1;
    console.error(`[verify-shots] MISSING ${entry.file} 期望 ${entry.bytes} 字节，文件不存在`);
    continue;
  }
  const buf = readFileSync(abs);
  const bytes = buf.length;
  const hash = sha256(buf);
  const bytesOk = bytes === entry.bytes;
  const hashOk = hash === entry.sha256;
  if (!bytesOk) {
    bad += 1;
    console.error(`[verify-shots] BYTES   ${entry.file} 期望 ${entry.bytes}，实测 ${bytes}`);
  }
  if (!hashOk) {
    bad += 1;
    console.error(`[verify-shots] SHA256  ${entry.file} 期望 ${entry.sha256}，实测 ${hash}`);
  }
  if (bytesOk && hashOk) {
    console.info(`[verify-shots] OK      ${entry.file} ${bytes} 字节 sha256=${hash.slice(0, 12)}…`);
  }
}

if (bad > 0) {
  console.error(`[verify-shots] 校验未通过：${bad} 处与 manifest 不一致`);
  process.exit(1);
}

console.info(`${entries.length}/${entries.length} evidence files verified`);
