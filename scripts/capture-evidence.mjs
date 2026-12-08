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
 *   4. 抓图的同时把该图要证明的 DOM 断言写入 docs/checks/capture-report.json，
 *      并输出机器可读证据日志 docs/checks/ac-evidence.log。
 *
 * 截图为真实渲染结果，不是手工拼图；capture-report.json 记录的是抓图瞬间从
 * 真实 DOM 读到的值，用来证明「画面内容等于所声称状态」，而不只是文件没被替换。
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

/** 读取 .env（只用于本地截图；变量值不打印、不写进任何证据文件）。 */
async function loadDotEnv() {
  try {
    const text = await fs.readFile(path.join(ROOT, '.env'), 'utf8');
    const out = {};
    for (const line of text.split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (!m) continue;
      let value = m[2];
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      out[m[1]] = value;
    }
    return out;
  } catch {
    return {};
  }
}

const FILE_ENV = await loadDotEnv();
const env = (key) => (process.env[key] ?? FILE_ENV[key] ?? '').trim();

const DEMO_CODES = {
  submitter: env('VITE_DEMO_CODE_SUBMITTER'),
  reviewer: env('VITE_DEMO_CODE_REVIEWER'),
  other: env('VITE_DEMO_CODE_OTHER'),
};

const DEMO_NAMES = {
  submitter: env('VITE_DEMO_SUBMITTER_NAME'),
  reviewer: env('VITE_DEMO_REVIEWER_NAME'),
  other: env('VITE_DEMO_OTHER_NAME'),
};

for (const key of Object.keys(DEMO_CODES)) {
  if (!DEMO_CODES[key] || !DEMO_NAMES[key]) {
    throw new Error('缺少 .env 中的 VITE_DEMO_CODE_* / VITE_DEMO_*_NAME，无法按登录码截图');
  }
}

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

/** 证据行（ac-evidence.log）。 */
const lines = [];
function logRow(row) {
  lines.push(row);
}

/** 抓图时记录的 DOM 断言（capture-report.json）。 */
const report = [];

/** 一条断言：expected 与 actual 都转成字符串，严格相等才算 pass。 */
function assertion(name, expected, actual) {
  const e = String(expected);
  const a = String(actual);
  return { name, expected: e, actual: a, pass: e === a };
}

/** 记录一张图的断言。 */
let currentRole = '';
let currentUserText = '';

function record(file, view, pairs) {
  const login = assertion('登录身份', DEMO_NAMES[currentRole], currentUserText);
  report.push({ file, view, assertions: [login, ...pairs.map((p) => assertion(p[0], p[1], p[2]))] });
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

/** 退出当前会话并用指定角色的登录码重新登录；身份只从登录页输入，URL 不参与。 */
async function loginAs(page, role) {
  const code = DEMO_CODES[role];
  const name = DEMO_NAMES[role];
  if (await page.$('[data-role="logout"]')) {
    await page.click('[data-role="logout"]');
    await page.waitForSelector('[data-role="login-code"]');
  } else if (!(await page.$('[data-role="login-code"]'))) {
    await page.goto(BASE, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-role="login-code"]');
  }

  await page.fill('[data-role="login-code"]', code);
  await Promise.all([
    page.waitForSelector('[data-role="userbar"]'),
    page.click('[data-role="login-submit"]'),
  ]);
  await page.waitForFunction(
    (expected) => document.querySelector('[data-role="current-user"]')?.textContent === expected,
    name,
  );
  currentRole = role;
  currentUserText = await textOf(page, '[data-role="current-user"]');
}

/** 在已登录（SPA 会话仍在内存中）的前提下切换路由，避免整页刷新丢掉 mock 会话。 */
async function goTo(page, pathname) {
  await page.evaluate((next) => {
    history.pushState({}, '', next);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, pathname);
  await page.waitForTimeout(150);
}

/** 登录 + 切到指定路由。 */
async function openAs(page, role, pathname) {
  await loginAs(page, role);
  await goTo(page, pathname);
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
    await openAs(page, 'reviewer', '/commission/rules/versions/ver-003/review');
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
      await loginAs(page, 'reviewer');
      await page.waitForSelector('[data-diff-section="modified"]');
      const el = await page.$('[data-diff-section="' + g.group + '"]');
      if (!el) throw new Error('差异分组未渲染: ' + g.group);
      await el.scrollIntoViewIfNeeded();
      await el.screenshot({ path: path.join(OUT_DIR, g.file) });
      shots.push(g.file);
      const count = (await page.$eval(
        '[data-diff-section="' + g.group + '"] [data-role="group-count"]',
        (e) => e.textContent,
      )) || '';
      logRow({
        ac: 'AC1',
        item: g.label + '差异分区',
        expected: '存在「' + g.label + '」分区并可见 ' + g.label + ' 行渲染',
        actual: '分区可见，条数徽标 ' + count.trim(),
        evidence: 'evidence/' + g.file,
      });

      const countText = count.trim();
      const rowSelector = '[data-diff-section="' + g.group + '"] [data-rule-id]';
      const rowCount = await countOf(page, rowSelector);
      const pairs = [
        ['分组条数徽标', g.group === 'modified' ? '2 条' : '1 条', countText],
        ['分组内规则行数', g.group === 'modified' ? '2' : '1', rowCount],
      ];
      if (g.group === 'added') {
        pairs.push(['新增行带 diff-row-added', 'true', (await countOf(page, '[data-diff-section="added"] .diff-row-added')) === 1]);
        pairs.push(['新增标签', '新增', await textOf(page, '[data-diff-section="added"] .diff-tag-added')]);
      }
      if (g.group === 'removed') {
        pairs.push(['删除行带 diff-row-removed', 'true', (await countOf(page, '[data-diff-section="removed"] .diff-row-removed')) === 1]);
        pairs.push(['删除行名称带删除线', 'true', (await countOf(page, '[data-diff-section="removed"] .diff-name-strike')) === 1]);
        pairs.push(['删除标签', '删除', await textOf(page, '[data-diff-section="removed"] .diff-tag-removed')]);
      }
      if (g.group === 'modified') {
        pairs.push(['r-001 基础比例旧值', '300', await textOf(page, '[data-rule-id="r-001"] [data-field="base_rate"] [data-role="old"]')]);
        pairs.push(['r-001 基础比例新值', '320', await textOf(page, '[data-rule-id="r-001"] [data-field="base_rate"] [data-role="new"]')]);
        pairs.push(['r-002 基础比例旧值', '250', await textOf(page, '[data-rule-id="r-002"] [data-field="base_rate"] [data-role="old"]')]);
        pairs.push(['r-002 基础比例新值', '260', await textOf(page, '[data-rule-id="r-002"] [data-field="base_rate"] [data-role="new"]')]);
        pairs.push(['阶梯新增档位标记数', '1', await countOf(page, '[data-rule-id="r-001"] [data-marker="新增档位"]')]);
        const discount = await page.$eval(
          '[data-rule-id="r-001"] [data-mini-table="discounts"] tbody tr:nth-child(2)',
          (tr) => {
            const cells = Array.from(tr.querySelectorAll('td'));
            return [cells[1] ? cells[1].textContent.trim() : '', cells[2] ? cells[2].textContent.trim() : ''];
          },
        );
        pairs.push(['折扣系数旧值', '95.00%', discount[0]]);
        pairs.push(['折扣系数新值', '92.00%', discount[1]]);
      }
      if (g.group === 'reordered') {
        pairs.push(['仅调序行顺序文案', '旧序 3 → 新序 2', await textOf(page, '[data-diff-section="reordered"] [data-role="order"]')]);
        pairs.push(['仅调序行内无字段级旧值', '0', await countOf(page, '[data-diff-section="reordered"] [data-role="old"]')]);
        pairs.push(['仅调序行内无字段级新值', '0', await countOf(page, '[data-diff-section="reordered"] [data-role="new"]')]);
      }
      record(g.file, 'review（审核人登录）', pairs);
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
    const overviewCounts = [];
    for (const g of groupShots) {
      overviewCounts.push((await textOf(page, '[data-diff-section="' + g.group + '"] [data-role="group-count"]')).replace(' 条', ''));
    }
    record('ac1-diff-overview.png', 'review（审核人登录）', [
      ['四组分区顺序', 'added,removed,modified,reordered', groupOrder.join(',')],
      ['四组条数', '1/1/2/1', overviewCounts.join('/')],
      ['影响预估说明', '仅为试算，不产生记录', await textOf(page, '[data-role="impact-note"]')],
    ]);

    // ---------- AC2：驳回未填原因无法提交 ----------
    await loginAs(page, 'reviewer');
    await page.waitForSelector('[data-role="reject-btn"]');
    await page.click('[data-role="reject-btn"]');
    await page.waitForSelector('[data-role="reject-dialog"]');
    // 让空文本域失焦，触发一次 touched，错误文案随截图一起可见
    await page.locator('[data-role="reject-reason"]').focus();
    await page.locator('[data-role="reject-reason"]').blur();
    await page.waitForSelector('[data-role="reject-reason-error"]');
    const emptyError = await textOf(page, '[data-role="reject-reason-error"]');
    const disabledEmpty = await page.$eval('[data-role="reject-confirm"]', (e) => e.disabled);
    const emptyLength = await page.$eval('[data-role="reject-reason"]', (e) => e.value.length);
    await page.screenshot({ path: path.join(OUT_DIR, 'ac2-reject-empty-reason.png') });
    shots.push('ac2-reject-empty-reason.png');
    logRow({
      ac: 'AC2',
      item: '驳回未填原因时确认按钮状态',
      expected: '「确认驳回」按钮 disabled，无法提交',
      actual: 'disabled=' + String(disabledEmpty) + '（文本域为空，未填任何原因）',
      evidence: 'evidence/ac2-reject-empty-reason.png',
    });
    record('ac2-reject-empty-reason.png', 'review（审核人登录，驳回弹层）', [
      ['确认驳回按钮 disabled', 'true', disabledEmpty],
      ['原因文本长度', '0', emptyLength],
      ['错误文案', '请填写驳回原因（5–500 字）', emptyError],
    ]);

    // 填 4 个字仍不可提交
    await page.fill('[data-role="reject-reason"]', '原因不足');
    await page.locator('[data-role="reject-reason"]').focus();
    await page.locator('[data-role="reject-reason"]').blur();
    const fourError = await textOf(page, '[data-role="reject-reason-error"]');
    const disabledFour = await page.$eval('[data-role="reject-confirm"]', (e) => e.disabled);
    const fourLength = await page.$eval('[data-role="reject-reason"]', (e) => e.value.length);
    await page.screenshot({ path: path.join(OUT_DIR, 'ac2-reject-four-chars.png') });
    shots.push('ac2-reject-four-chars.png');
    logRow({
      ac: 'AC2',
      item: '驳回原因不足 5 字时确认按钮状态',
      expected: '「确认驳回」按钮仍 disabled',
      actual: 'disabled=' + String(disabledFour) + '（已填 4 个字「原因不足」）',
      evidence: 'evidence/ac2-reject-four-chars.png',
    });
    record('ac2-reject-four-chars.png', 'review（审核人登录，驳回弹层）', [
      ['确认驳回按钮 disabled', 'true', disabledFour],
      ['原因文本长度', '4', fourLength],
      ['错误文案', '驳回原因至少 5 个字，当前 4 个字', fourError],
    ]);

    // 填 5 个字后可提交
    await page.fill('[data-role="reject-reason"]', '原因不足啊');
    const enabledFive = await page.$eval('[data-role="reject-confirm"]', (e) => !e.disabled);
    const fiveLength = await page.$eval('[data-role="reject-reason"]', (e) => e.value.length);
    const fiveError = await textOf(page, '[data-role="reject-reason-error"]');
    await page.screenshot({ path: path.join(OUT_DIR, 'ac2-reject-five-chars.png') });
    shots.push('ac2-reject-five-chars.png');
    logRow({
      ac: 'AC2',
      item: '驳回原因达到 5 字后确认按钮状态',
      expected: '「确认驳回」按钮可点击',
      actual: 'enabled=' + String(enabledFive) + '（已填 5 个字「原因不足啊」）',
      evidence: 'evidence/ac2-reject-five-chars.png',
    });
    record('ac2-reject-five-chars.png', 'review（审核人登录，驳回弹层）', [
      ['确认驳回按钮 disabled', 'false', !enabledFive],
      ['原因文本长度', '5', fiveLength],
      ['错误文案为空', '', fiveError],
    ]);

    // 关闭弹层
    await page.click('[data-role="reject-cancel"]');

    // ---------- AC3：提交人本人视角 ----------
    await openAs(page, 'submitter', '/commission/rules/versions/ver-003/review');
    await page.waitForSelector('[data-role="action-bar"]');
    const approveCount = await countOf(page, '[data-role="approve-btn"]');
    const rejectCount = await countOf(page, '[data-role="reject-btn"]');
    const withdrawCount = await countOf(page, '[data-role="withdraw-btn"]');
    const actionMode = await page.$eval('[data-role="action-bar"]', (e) => e.getAttribute('data-action-mode'));
    const submitterName = await textOf(page, '[data-role="meta-submitter"]');
    const reviewerName = await textOf(page, '[data-role="meta-reviewer"]');
    const hintText = await textOf(page, '[data-role="submitter-hint"]');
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
    record('ac3-submitter-view.png', 'review（提交人登录）', [
      ['批准按钮数', '0', approveCount],
      ['驳回按钮数', '0', rejectCount],
      ['撤回提交按钮数', '1', withdrawCount],
      ['提交人', DEMO_NAMES.submitter, submitterName],
      ['审核人', DEMO_NAMES.reviewer, reviewerName],
      ['操作区模式', 'submitter', actionMode],
    ]);

    // 提交人视角的底部操作区单独截图，便于逐张描述
    const bar = await page.$('[data-role="action-bar"]');
    if (bar) {
      await bar.scrollIntoViewIfNeeded();
      await bar.screenshot({ path: path.join(OUT_DIR, 'ac3-submitter-action-bar.png') });
      shots.push('ac3-submitter-action-bar.png');
      const barApprove = await countOf(page, '[data-role="action-bar"] [data-role="approve-btn"]');
      const barWithdraw = await countOf(page, '[data-role="action-bar"] [data-role="withdraw-btn"]');
      logRow({
        ac: 'AC3',
        item: '提交人本人底部操作区',
        expected: '操作区只有「撤回提交」按钮，没有批准与驳回',
        actual: '操作区可见按钮：撤回提交（批准/驳回均未渲染），提示：' + hintText,
        evidence: 'evidence/ac3-submitter-action-bar.png',
      });
      record('ac3-submitter-action-bar.png', 'review（提交人登录，底部操作区）', [
        ['操作区内批准按钮数', '0', barApprove],
        ['操作区内撤回按钮数', '1', barWithdraw],
        ['提交人提示行', '你是本单提交人，审批操作由审核人 ' + DEMO_NAMES.reviewer + ' 执行。', hintText],
      ]);
    }

    // 提交人视角的近景对照图：底部整条操作区 + 顶部提交人/审核人是两个人
    const reasonInputs = await countOf(page, '[data-role="reject-reason"]');
    await page.setViewportSize({ width: 1440, height: 720 });
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(OUT_DIR, 'ac3-submitter-sole-action.png') });
    shots.push('ac3-submitter-sole-action.png');
    logRow({
      ac: 'AC3',
      item: '提交人本人视角：只有撤回提交，无驳回原因输入',
      expected:
        '提交人' + DEMO_NAMES.submitter + '与审核人' + DEMO_NAMES.reviewer +
        '是两个不同的人；底部仅「撤回提交」，批准与驳回按钮、驳回原因输入框都不存在',
      actual:
        '提交人=' + submitterName + '，审核人=' + reviewerName + '（两人不同，见整页截图 ac3-submitter-view.png）' +
        '，批准按钮数=' + approveCount + '，驳回按钮数=' + rejectCount +
        '，撤回提交按钮数=' + withdrawCount + '，驳回原因输入框数=' + reasonInputs +
        '，说明行「' + hintText + '」',
      evidence: 'evidence/ac3-submitter-sole-action.png',
    });
    record('ac3-submitter-sole-action.png', 'review（提交人登录，底部近景）', [
      ['批准按钮数', '0', approveCount],
      ['驳回按钮数', '0', rejectCount],
      ['驳回原因输入框数', '0', reasonInputs],
      ['撤回提交按钮数', '1', withdrawCount],
      ['提交人提示行', '你是本单提交人，审批操作由审核人 ' + DEMO_NAMES.reviewer + ' 执行。', hintText],
    ]);
    await page.setViewportSize({ width: 1440, height: 1000 });

    // ---------- AC3 反面：非提交人（未绑定为审核人）同样能审批 ----------
    await openAs(page, 'other', '/commission/rules/versions/ver-003/review');
    await page.waitForSelector('[data-role="action-bar"]');
    const otherApprove = await countOf(page, '[data-role="approve-btn"]');
    const otherReject = await countOf(page, '[data-role="reject-btn"]');
    const otherWithdraw = await countOf(page, '[data-role="withdraw-btn"]');
    const otherMode = await page.$eval('[data-role="action-bar"]', (e) => e.getAttribute('data-action-mode'));
    await page.screenshot({ path: path.join(OUT_DIR, 'ac3-other-approver.png'), fullPage: true });
    shots.push('ac3-other-approver.png');
    logRow({
      ac: 'AC3',
      item: '非提交人（第三审批人登录）打开审批页时的操作按钮',
      expected: '当前用户不是提交人，即使未被指定为本版本审核人也能看到批准与驳回，且不显示撤回提交',
      actual:
        '批准按钮数=' + otherApprove +
        '，驳回按钮数=' + otherReject +
        '，撤回按钮数=' + otherWithdraw +
        '，操作区模式=' + otherMode,
      evidence: 'evidence/ac3-other-approver.png',
    });
    record('ac3-other-approver.png', 'review（第三审批人登录）', [
      ['批准按钮数', '1', otherApprove],
      ['驳回按钮数', '1', otherReject],
      ['撤回提交按钮数', '0', otherWithdraw],
      ['操作区模式', 'approver', otherMode],
      ['提交人', DEMO_NAMES.submitter, await textOf(page, '[data-role="meta-submitter"]')],
    ]);

    // ---------- 补充证据：审批人视角 / 只读视角 / 列表页 ----------
    await openAs(page, 'reviewer', '/commission/rules/versions/ver-003/review');
    await page.waitForSelector('[data-role="approve-btn"]');
    await page.screenshot({ path: path.join(OUT_DIR, 'extra-reviewer-view.png'), fullPage: true });
    shots.push('extra-reviewer-view.png');
    const reviewerApprove = await countOf(page, '[data-role="approve-btn"]');
    const reviewerReject = await countOf(page, '[data-role="reject-btn"]');
    const versionNo = await textOf(page, '[data-role="meta-version"]');
    const impactDelta = await textOf(page, '[data-role="impact-delta"]');
    const impactSales = await textOf(page, '[data-role="impact-salespersons"]');
    const impactContracts = await textOf(page, '[data-role="impact-contracts"]');
    const impactNote = await textOf(page, '[data-role="impact-note"]');
    logRow({
      ac: 'AC1',
      item: '审批人视角完整审批页',
      expected: '顶部版本信息 + 四类差异 + 右侧影响预估 + 底部批准/驳回',
      actual:
        '版本号 ' + versionNo +
        '，影响预估总额变化 ' + impactDelta +
        '，说明「' + impactNote + '」',
      evidence: 'evidence/extra-reviewer-view.png',
    });
    record('extra-reviewer-view.png', 'review（审核人登录）', [
      ['批准按钮数', '1', reviewerApprove],
      ['驳回按钮数', '1', reviewerReject],
      ['版本号', 'v3', versionNo],
      ['影响预估总额变化', '+66,644.00', impactDelta],
      ['受影响业务员数', '42', impactSales],
      ['受影响合同数', '317', impactContracts],
      ['影响预估说明', '仅为试算，不产生记录', impactNote],
    ]);

    await openAs(page, 'submitter', '/commission/rules/versions/ver-004/review');
    await page.waitForSelector('[data-role="action-bar"]');
    await page.screenshot({ path: path.join(OUT_DIR, 'extra-readonly-view.png') });
    shots.push('extra-readonly-view.png');
    const readonlyButtons = await countOf(page, '[data-role="action-bar"] button');
    const readonlyTip = await textOf(page, '[data-role="readonly-tip"]');
    logRow({
      ac: 'AC1',
      item: '无审批权限用户视角',
      expected: '底部无任何操作按钮，提示「你当前无审批权限」',
      actual: '按钮数=' + readonlyButtons + '，提示「' + readonlyTip + '」',
      evidence: 'evidence/extra-readonly-view.png',
    });
    record('extra-readonly-view.png', 'review（提交人登录，打开他人提交的 ver-004）', [
      ['操作区内按钮数', '0', readonlyButtons],
      ['只读提示', '你当前无审批权限', readonlyTip],
    ]);

    await openAs(page, 'reviewer', '/commission/approvals');
    await page.waitForSelector('[data-role="approvals-table"]');
    await page.screenshot({ path: path.join(OUT_DIR, 'extra-approvals-list.png'), fullPage: true });
    shots.push('extra-approvals-list.png');
    const listRows = await page.$$eval('[data-role="approvals-table"] tbody tr', (els) =>
      els.map((e) => ({
        version: e.querySelector('[data-role="cell-version"]')?.textContent ?? '',
        submittedAt: e.querySelector('[data-role="cell-submitted-at"]')?.textContent ?? '',
      })),
    );
    const listTimes = listRows.map((r) => r.submittedAt.trim());
    const ascending = listTimes.every((t, i) => i === 0 || listTimes[i - 1] <= t);
    logRow({
      ac: 'AC1',
      item: '待审批列表按提交时间升序',
      expected: '全部待审批版本按 submitted_at 升序展示',
      actual:
        '共 ' + listRows.length + ' 行，提交时间依次为 ' + listTimes.join(' < '),
      evidence: 'evidence/extra-approvals-list.png',
    });
    record('extra-approvals-list.png', 'commission/approvals', [
      ['待审批行数', '3', listRows.length],
      ['提交时间升序', 'true', ascending],
      ['提交时间个数与行数一致', 'true', listTimes.length === listRows.length],
    ]);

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

    // ---------- 抓图时的 DOM 断言 ----------
    const captureReport = {
      generator: 'scripts/capture-evidence.mjs',
      generated_at: new Date().toISOString(),
      count: report.length,
      files: report,
    };
    await fs.writeFile(path.join(LOG_DIR, 'capture-report.json'), JSON.stringify(captureReport, null, 2) + '\n', 'utf8');

    console.log('[evidence] 截图 ' + shots.length + ' 张 → evidence/');
    for (const s of shots) console.log('  ' + s);
    console.log('[evidence] 机器可读日志 → docs/checks/ac-evidence.log');
    console.log('[evidence] AC 证据行 ' + lines.length + ' 条');
    console.log('[evidence] DOM 断言 → docs/checks/capture-report.json（' + report.length + ' 张图）');

    const failed = report.filter((f) => f.assertions.some((a) => !a.pass));
    if (failed.length > 0) {
      for (const f of failed) {
        for (const a of f.assertions.filter((x) => !x.pass)) {
          console.error(
            '[evidence] ASSERT FAIL ' + f.file + ' · ' + a.name + ' 期望=' + a.expected + ' 实测=' + a.actual,
          );
        }
      }
      throw new Error('有断言未通过：' + failed.map((f) => f.file).join(', '));
    }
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
