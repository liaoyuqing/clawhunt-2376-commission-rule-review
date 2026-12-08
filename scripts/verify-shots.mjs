// 离线校验 evidence/ 下的截图证据链，只用 Node 标准库：
// 不联网、不启动浏览器、不依赖任何第三方包。
//
// 三段校验：
//   ① 文件本身：存在、字节数、SHA-256 与 docs/checks/shots-manifest.json 一致；
//   ② 画面内容：docs/checks/capture-report.json 里每张图的 DOM 断言全部 pass=true 且 expected===actual；
//   ③ 对应关系：manifest 与 capture-report 的文件名一一对应，不多不少。
// 任一不符 → 打印差异并以 1 退出。
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const manifestPath = join(root, 'docs', 'checks', 'shots-manifest.json');
const reportPath = join(root, 'docs', 'checks', 'capture-report.json');

function sha256(buf) {
  return createHash('sha256').update(buf).digest('hex');
}

function readJson(p, label) {
  try {
    return JSON.parse(readFileSync(p, 'utf8'));
  } catch (err) {
    console.error(`[verify-shots] 读取${label}失败: ${p}`);
    console.error(`[verify-shots] ${err.message}`);
    process.exit(1);
  }
}

const manifest = readJson(manifestPath, ' manifest ');
const report = readJson(reportPath, ' capture-report ');

const entries = Array.isArray(manifest.files) ? manifest.files : [];
if (entries.length === 0) {
  console.error('[verify-shots] manifest 里没有任何条目，无法校验');
  process.exit(1);
}

const reports = Array.isArray(report.files) ? report.files : [];
if (reports.length === 0) {
  console.error('[verify-shots] capture-report 里没有任何条目，无法校验画面内容');
  process.exit(1);
}

console.info(`[verify-shots] manifest: docs/checks/shots-manifest.json（${entries.length} 条）`);
console.info(`[verify-shots] report:   docs/checks/capture-report.json（${reports.length} 条）`);

let bad = 0;

// ③ 文件一一对应
const manifestNames = new Set(entries.map((e) => e.file));
const reportNames = new Set(reports.map((r) => r.file));
for (const name of manifestNames) {
  if (!reportNames.has(name)) {
    bad += 1;
    console.error(`[verify-shots] REPORT  ${name} 在 capture-report 中缺少 DOM 断言`);
  }
}
for (const name of reportNames) {
  if (!manifestNames.has(name)) {
    bad += 1;
    console.error(`[verify-shots] MANIFEST ${name} 在 shots-manifest 中没有字节数/SHA-256 记录`);
  }
}

// ① 文件字节数 + SHA-256
const reportByName = new Map(reports.map((r) => [r.file, r]));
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

  // ② DOM 断言
  const item = reportByName.get(entry.file);
  const assertions = item && Array.isArray(item.assertions) ? item.assertions : [];
  if (!item) {
    continue; // 已在 ③ 报过
  }
  if (assertions.length === 0) {
    bad += 1;
    console.error(`[verify-shots] ASSERT  ${entry.file} 没有任何 DOM 断言`);
    continue;
  }
  let assertionsOk = true;
  for (const a of assertions) {
    if (a.pass !== true || a.expected !== a.actual) {
      assertionsOk = false;
      bad += 1;
      console.error(
        `[verify-shots] ASSERT  ${entry.file} · ${a.name} 期望 ${JSON.stringify(a.expected)}，实测 ${JSON.stringify(a.actual)}，pass=${a.pass}`,
      );
    }
  }

  if (bytesOk && hashOk && assertionsOk) {
    console.info(
      `[verify-shots] OK      ${entry.file} ${bytes} 字节 sha256=${hash.slice(0, 12)}… DOM 断言 ${assertions.length} 条`,
    );
  }
}

if (bad > 0) {
  console.error(`[verify-shots] 校验未通过：${bad} 处与 manifest / capture-report 不一致`);
  process.exit(1);
}

console.info(`${entries.length}/${entries.length} evidence files verified（hash + DOM assertions）`);
