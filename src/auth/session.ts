import type { CurrentUser } from '../types';
import { demoCodes } from '../config/demoUsers';
import { OTHER_APPROVER, REVIEWER, SUBMITTER } from '../mock/data';

/**
 * mock 登录服务。
 *
 * 登录码只从 VITE_DEMO_CODE_* 读取；登录成功后签发一个随机会话 token，
 * token 只保存到 sessionStorage，用户身份保存在本模块的内存会话表里。
 * resolveSession(token) 只查内存表，不解析 token、不从 URL / localStorage 取身份。
 *
 * 生产环境替换点：mockLogin → POST /api/v1/session（校验登录码/SSO），
 * resolveSession → GET /api/v1/me（携带会话 cookie 或 Authorization 头）。
 */

const TOKEN_KEY = 'clawhunt.demo.session.token';

/** token → 用户 id 的内存会话表；刷新页面后内存清空，需要重新登录（mock 行为）。 */
const sessions = new Map<string, string>();

const usersById = new Map<string, CurrentUser>([
  [SUBMITTER.id, SUBMITTER],
  [REVIEWER.id, REVIEWER],
  [OTHER_APPROVER.id, OTHER_APPROVER],
]);

export type LoginResult =
  | { ok: true; user: CurrentUser; token: string }
  | { ok: false; error: string };

/** 生成不可预测的会话 token；仅作本地演示，真实会话由服务端签发。 */
function newToken(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return 'sess.' + crypto.randomUUID();
  }
  return 'sess.' + Date.now().toString(36) + '.' + Math.random().toString(36).slice(2);
}

function writeToken(token: string): void {
  try {
    sessionStorage.setItem(TOKEN_KEY, token);
  } catch {
    // 隐私模式下 sessionStorage 可能不可写；此时仅在内存中保留会话。
  }
}

function readToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

/** 用演示登录码登录；码错误只返回统一错误，不泄露哪个码接近正确。 */
export function mockLogin(rawCode: string): LoginResult {
  const code = rawCode.trim();
  if (code === '') return { ok: false, error: '登录码无效' };

  let user: CurrentUser | undefined;
  if (code === demoCodes.submitter) user = SUBMITTER;
  else if (code === demoCodes.reviewer) user = REVIEWER;
  else if (code === demoCodes.other) user = OTHER_APPROVER;
  if (!user) return { ok: false, error: '登录码无效' };

  const token = newToken();
  sessions.set(token, user.id);
  writeToken(token);
  return { ok: true, user, token };
}

/** 用 token 查内存会话表；查不到返回 null。 */
export function resolveSession(token: string | null): CurrentUser | null {
  if (!token) return null;
  const userId = sessions.get(token);
  if (!userId) return null;
  return usersById.get(userId) ?? null;
}

/** 从 sessionStorage 取 token 并恢复会话；刷新后内存表为空则返回 null。 */
export function restoreSession(): CurrentUser | null {
  return resolveSession(readToken());
}

/** 退出登录：删除内存会话并清掉 sessionStorage 里的 token。 */
export function logout(): void {
  const token = readToken();
  if (token) sessions.delete(token);
  try {
    sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // 忽略存储不可用。
  }
}

export { TOKEN_KEY };
