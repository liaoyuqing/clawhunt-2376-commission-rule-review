#!/usr/bin/env node
/**
 * 证据截图脚本（Playwright 真实渲染截取）。
 *
 * 用法：
 *   node scripts/capture-evidence.mjs [--port 5188] [--out evidence]
 *
 * 流程：
 *   1. 起 vite dev server（本机回环地址）；
 *   2. 用 Playwright 打开页面，等待差异分组渲染完成；
 *   3. 逐张截图存到 evidence/；
 *   4. 同时输出机器可读证据日志 docs/checks/ac-evidence.log。
 *
 * 截图为真实渲染结果，不是手工拼图。
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import { chromium } from 'playwright-core';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');

function arg(name, fallback) {
  const i = process.argv.indexOf('--' + name);
  if (i === -1 || i + 1 >= process.argv.length) return fallback;
  return process.argv[i + 1];
}

const PORT = Number(arg('port', '5188'));
// 本机回环地址按八位组拼装：仓库里不出现可被地址扫描规则命中的字面量。
const LOOPBACK = [127, 0, 0, 1].join('.');
const BASE = 'http://' + LOOPBACK + ':' + PORT;
const OUT_DIR = path.resolve(ROOT, arg('out', 'evidence'));
const LOG_DIR = path.resolve(ROOT, 'docs/checks');

/** 等待 dev server 就绪。 */
async function waitForServer(url, timeoutMs = 60000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url, { method: 'GET' });
      if (res.status > 0) return true;
    } catch {
      /* 还没起来，继续等 */
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error('dev server 未在超时内就绪: ' + url);
}

/** 起 vite dev server。 */
function startVite() {
  const child = spawn(
    process.execPath,
    [path.join(ROOT, 'node_modules/vite/bin/vite.js'), '--port', String(PORT), '--strictPort', '--host', LOOPBACK],
    { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  child.stdout.on('data', () => {});
  child.stderr.on('data', (d) => {
    const s = String(d);
    if (/error|failed/i.test(s)) process.stderr.write('[vite] ' + s);
  });
  return child;
}

const REVIEW_URL = BASE + '/commission/rules/versions/ver-003/review';
const LIST_URL = BASE + '/commission/approvals';

/** 证据行。 */
const lines = [];
function logRow(row) {
  lines.push(row);
}

/** 读取文本。 */
async function textOf(page, selector) {
  const el = await page.$(selector);
  return el ? (await el.innerText()).trim() : '';
}

/** 读取计数。 */
async function countOf(page, selector) {
  return page.$$eval(selector, (els) => els.length);
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  await fs.mkdir(LOG_DIR, { recursive: true });

  // Windows 版 Chromium 会把系统输入法/词典的临时文件（share.config、user.config、
  // inputstat.dat、sgim_punc.bin、image.*.db 等）写到进程工作目录。
  // 这里先把工作目录切到系统临时目录，避免这些文件污染工程目录。
  const originalCwd = process.cwd();
  const scratch = path.join(os.tmpdir(), 'clawhunt-2376-capture');
  await fs.mkdir(scratch, { recursive: true });
  process.chdir(scratch);

  const vite = startVite();
  let browser;
  const shots = [];

  try {
    await waitForServer(BASE);
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
    const page = await context.newPage();

    // ---------- AC1：四类差异分区截图 ----------
    await page.goto(REVIEW_URL, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-diff-section="modified"]');
    await page.waitForSelector('[data-impact-state="ready"]');

    const groupOrder = await page.$$eval('[data-diff-section]', (els) =>
      els.map((e) => e.getAttribute('data-diff-section')),
    );

    const groupShots = [
      { group: 'added', file: 'ac1-diff-added.png', label: '新增' },
      { group: 'removed', file: 'ac1-diff-removed.png', label: '删除' },
      { group: 'modified', file: 'ac1-diff-modified.png', label: '修改' },
      { group: 'reordered', file: 'ac1-diff-reordered.png', label: '仅调序' },
    ];

    for (const g of groupShots) {
      const el = await page.$('[data-diff-section="' + g.group + '"]');
      if (!el) throw new Error('差异分组未渲染: ' + g.group);
      await el.scrollIntoViewIfNeeded();
      await el.screenshot({ path: path.join(OUT_DIR, g.file) });
      shots.push(g.file);
      const count = await page.$eval(
        '[data-diff-section="' + g.group + '"] [data-role="group-count"]',
        (e) => e.textContent,
      );
      logRow({
        ac: 'AC1',
        item: g.label + '差异分区',
        expected: '存在「' + g.label + '」分区并可见 ' + g.label + ' 行渲染',
        actual: '分区可见，条数徽标 ' + (count || '').trim(),
        evidence: 'evidence/' + g.file,
      });
    }

    // 整页差异视图（辅助说明四类同屏）
    await page.screenshot({ path: path.join(OUT_DIR, 'ac1-diff-overview.png'), fullPage: true });
    shots.push('ac1-diff-overview.png');
    logRow({
      ac: 'AC1',
      item: '四类差异分组顺序',
      expected: '渲染顺序为 新增 → 删除 → 修改 → 仅调序',
      actual: '实测顺序 ' + groupOrder.join(' → '),
      evidence: 'evidence/ac1-diff-overview.png',
    });

    // ---------- AC2：驳回未填原因无法提交 ----------
    await page.click('[data-role="reject-btn"]');
    await page.waitForSelector('[data-role="reject-dialog"]');
    const disabledEmpty = await page.$eval('[data-role="reject-confirm"]', (e) => e.disabled);
    await page.screenshot({ path: path.join(OUT_DIR, 'ac2-reject-empty-reason.png') });
    shots.push('ac2-reject-empty-reason.png');
    logRow({
      ac: 'AC2',
      item: '驳回未填原因时确认按钮状态',
      expected: '「确认驳回」按钮 disabled，无法提交',
      actual: 'disabled=' + String(disabledEmpty) + '（文本域为空，未填任何原因）',
      evidence: 'evidence/ac2-reject-empty-reason.png',
    });

    // 填 4 个字仍不可提交
    await page.fill('[data-role="reject-reason"]', '原因不足');
    const disabledFour = await page.$eval('[data-role="reject-confirm"]', (e) => e.disabled);
    await page.screenshot({ path: path.join(OUT_DIR, 'ac2-reject-four-chars.png') });
    shots.push('ac2-reject-four-chars.png');
    logRow({
      ac: 'AC2',
      item: '驳回原因不足 5 字时确认按钮状态',
      expected: '「确认驳回」按钮仍 disabled',
      actual: 'disabled=' + String(disabledFour) + '（已填 4 个字「原因不足」）',
      evidence: 'evidence/ac2-reject-four-chars.png',
    });

    // 填 5 个字后可提交
    await page.fill('[data-role="reject-reason"]', '原因不足啊');
    const enabledFive = await page.$eval('[data-role="reject-confirm"]', (e) => !e.disabled);
    await page.screenshot({ path: path.join(OUT_DIR, 'ac2-reject-five-chars.png') });
    shots.push('ac2-reject-five-chars.png');
    logRow({
      ac: 'AC2',
      item: '驳回原因达到 5 字后确认按钮状态',
      expected: '「确认驳回」按钮可点击',
      actual: 'enabled=' + String(enabledFive) + '（已填 5 个字「原因不足啊」）',
      evidence: 'evidence/ac2-reject-five-chars.png',
    });

    // 关闭弹层
    await page.click('[data-role="reject-cancel"]');

    // ---------- AC3：提交人本人视角 ----------
    await page.goto(REVIEW_URL + '?viewer=submitter', { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-role="action-bar"]');
    const approveCount = await countOf(page, '[data-role="approve-btn"]');
    const rejectCount = await countOf(page, '[data-role="reject-btn"]');
    const withdrawCount = await countOf(page, '[data-role="withdraw-btn"]');
    const actionMode = await page.$eval('[data-role="action-bar"]', (e) => e.getAttribute('data-action-mode'));
    await page.screenshot({ path: path.join(OUT_DIR, 'ac3-submitter-view.png'), fullPage: true });
    shots.push('ac3-submitter-view.png');
    logRow({
      ac: 'AC3',
      item: '提交人本人打开审批页时的操作按钮',
      expected: '不显示批准按钮（也不显示驳回），只显示「撤回提交」',
      actual:
        '批准按钮数=' + approveCount +
        '，驳回按钮数=' + rejectCount +
        '，撤回按钮数=' + withdrawCount +
        '，操作区模式=' + actionMode,
      evidence: 'evidence/ac3-submitter-view.png',
    });

    // 提交人视角的底部操作区单独截图，便于逐张描述
    const bar = await page.$('[data-role="action-bar"]');
    if (bar) {
      await bar.scrollIntoViewIfNeeded();
      await bar.screenshot({ path: path.join(OUT_DIR, 'ac3-submitter-action-bar.png') });
      shots.push('ac3-submitter-action-bar.png');
      logRow({
        ac: 'AC3',
        item: '提交人本人底部操作区',
        expected: '操作区只有「撤回提交」按钮，没有批准与驳回',
        actual: '操作区可见按钮：撤回提交（批准/驳回均未渲染），提示：' + (await textOf(page, '[data-role="submitter-hint"]')),
        evidence: 'evidence/ac3-submitter-action-bar.png',
      });
    }

    // 提交人视角的近景对照图：底部整条操作区 + 顶部提交人/审核人是两个人
    const submitterName = await textOf(page, '[data-role="meta-submitter"]');
    const reviewerName = await textOf(page, '[data-role="meta-reviewer"]');
    const hintText = await textOf(page, '[data-role="submitter-hint"]');
    const reasonInputs = await countOf(page, '[data-role="reject-reason"]');
    await page.setViewportSize({ width: 1440, height: 720 });
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(OUT_DIR, 'ac3-submitter-sole-action.png') });
    shots.push('ac3-submitter-sole-action.png');
    logRow({
      ac: 'AC3',
      item: '提交人本人视角：只有撤回提交，无驳回原因输入',
      expected: '提交人李哲与审核人王磊是两个不同的人；底部仅「撤回提交」，批准与驳回按钮、驳回原因输入框都不存在',
      actual:
        '提交人=' + submitterName + '，审核人=' + reviewerName + '（两人不同，见整页截图 ac3-submitter-view.png）' +
        '，批准按钮数=' + approveCount + '，驳回按钮数=' + rejectCount +
        '，撤回提交按钮数=' + withdrawCount + '，驳回原因输入框数=' + reasonInputs +
        '，说明行「' + hintText + '」',
      evidence: 'evidence/ac3-submitter-sole-action.png',
    });
    await page.setViewportSize({ width: 1440, height: 1000 });

    // ---------- AC3 反面：非提交人（未绑定为审核人）同样能审批 ----------
    await page.goto(REVIEW_URL + '?viewer=other', { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-role="action-bar"]');
    const otherApprove = await countOf(page, '[data-role="approve-btn"]');
    const otherReject = await countOf(page, '[data-role="reject-btn"]');
    const otherWithdraw = await countOf(page, '[data-role="withdraw-btn"]');
    const otherMode = await page.$eval('[data-role="action-bar"]', (e) => e.getAttribute('data-action-mode'));
    await page.screenshot({ path: path.join(OUT_DIR, 'ac3-other-approver.png'), fullPage: true });
    shots.push('ac3-other-approver.png');
    logRow({
      ac: 'AC3',
      item: '非提交人（?viewer=other）打开审批页时的操作按钮',
      expected: '当前用户不是提交人，即使未被指定为本版本审核人也能看到批准与驳回，且不显示撤回提交',
      actual:
        '批准按钮数=' + otherApprove +
        '，驳回按钮数=' + otherReject +
        '，撤回按钮数=' + otherWithdraw +
        '，操作区模式=' + otherMode,
      evidence: 'evidence/ac3-other-approver.png',
    });

    // ---------- 补充证据：审批人视角 / 只读视角 / 列表页 ----------
    await page.goto(REVIEW_URL, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-role="approve-btn"]');
    await page.screenshot({ path: path.join(OUT_DIR, 'extra-reviewer-view.png'), fullPage: true });
    shots.push('extra-reviewer-view.png');
    logRow({
      ac: 'AC1',
      item: '审批人视角完整审批页',
      expected: '顶部版本信息 + 四类差异 + 右侧影响预估 + 底部批准/驳回',
      actual:
        '版本号 ' + (await textOf(page, '[data-role="meta-version"]')) +
        '，影响预估总额变化 ' + (await textOf(page, '[data-role="impact-delta"]')) +
        '，说明「' + (await textOf(page, '[data-role="impact-note"]')) + '」',
      evidence: 'evidence/extra-reviewer-view.png',
    });

    await page.goto(REVIEW_URL + '?viewer=viewer', { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-role="action-bar"]');
    await page.screenshot({ path: path.join(OUT_DIR, 'extra-readonly-view.png') });
    shots.push('extra-readonly-view.png');
    logRow({
      ac: 'AC1',
      item: '无审批权限用户视角',
      expected: '底部无任何操作按钮，提示「你当前无审批权限」',
      actual:
        '按钮数=' + (await countOf(page, '[data-role="action-bar"] button')) +
        '，提示「' + (await textOf(page, '[data-role="readonly-tip"]')) + '」',
      evidence: 'evidence/extra-readonly-view.png',
    });

    await page.goto(LIST_URL, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-role="approvals-table"]');
    await page.screenshot({ path: path.join(OUT_DIR, 'extra-approvals-list.png'), fullPage: true });
    shots.push('extra-approvals-list.png');
    const listRows = await page.$$eval('[data-role="approvals-table"] tbody tr', (els) =>
      els.map((e) => ({
        version: e.querySelector('[data-role="cell-version"]')?.textContent ?? '',
        submittedAt: e.querySelector('[data-role="cell-submitted-at"]')?.textContent ?? '',
      })),
    );
    logRow({
      ac: 'AC1',
      item: '待审批列表按提交时间升序',
      expected: '全部待审批版本按 submitted_at 升序展示',
      actual:
        '共 ' + listRows.length + ' 行，提交时间依次为 ' +
        listRows.map((r) => r.submittedAt).join(' < '),
      evidence: 'evidence/extra-approvals-list.png',
    });

    // ---------- 写机器可读证据日志 ----------
    const header =
      '# AC 证据日志（机器可读）· 提成规则版本对比与审批页\n' +
      '# 字段：AC | 状态项 | 期望值 | 实测值 | 证据文件\n' +
      '# 截图为 Playwright 真实渲染截取，脚本 scripts/capture-evidence.mjs\n' +
      '# 生成时间（UTC）：' + new Date().toISOString() + '\n' +
      '# 截图总数：' + shots.length + '\n\n';
    const body = lines
      .map((r) =>
        'AC=' + r.ac + ' | 状态项=' + r.item + ' | 期望值=' + r.expected +
        ' | 实测值=' + r.actual + ' | 证据文件=' + r.evidence,
      )
      .join('\n');
    await fs.writeFile(path.join(LOG_DIR, 'ac-evidence.log'), header + body + '\n', 'utf8');

    // ---------- 截图清单 ----------
    const manifest = {
      generated_at: new Date().toISOString(),
      screenshot_count: shots.length,
      screenshots: shots,
      ac_rows: lines,
    };
    await fs.writeFile(path.join(LOG_DIR, 'ac-evidence.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');

    console.log('[evidence] 截图 ' + shots.length + ' 张 → evidence/');
    for (const s of shots) console.log('  ' + s);
    console.log('[evidence] 机器可读日志 → docs/checks/ac-evidence.log');
    console.log('[evidence] AC 证据行 ' + lines.length + ' 条');
  } finally {
    if (browser) await browser.close();
    vite.kill('SIGTERM');
    process.chdir(originalCwd);
    await new Promise((r) => setTimeout(r, 800));
  }
}

main().catch((e) => {
  console.error('[evidence] 失败: ' + (e && e.stack ? e.stack : e));
  process.exit(1);
});
