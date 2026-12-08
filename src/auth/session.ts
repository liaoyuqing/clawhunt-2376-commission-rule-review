import type { CurrentUser } from '../types';
import { getDemoConfig, type DemoRole } from '../config/demoConfig';
import { OTHER_APPROVER, REVIEWER, SUBMITTER } from '../mock/data';

/**
 * mock 登录服务。
 *
 * 登录码只从运行期 demo-config.json 读取；登录成功后签发一个随机会话 token。
 * token 只保存在本模块的模块级变量里，用户身份保存在内存会话表里；
 * 不写 sessionStorage / localStorage / cookie，刷新页面即丢会话，需重新输入登录码。
 * resolveSession 只查内存表，不解析 token、不从 URL / Web Storage 取身份。
 *
 * 生产环境替换点：mockLogin → POST /api/v1/session（校验登录码/SSO），
 * resolveSession → GET /api/v1/me（携带服务端会话 cookie）。
 */

/** 当前会话 token；只存内存，不落任何浏览器存储。 */
let currentToken: string | null = null;

/** token → 角色 的内存会话表；刷新页面后内存清空，需要重新登录（mock 行为）。 */
const sessions = new Map<string, DemoRole>();

const usersByRole: Record<DemoRole, CurrentUser> = {
  submitter: SUBMITTER,
  reviewer: REVIEWER,
  other: OTHER_APPROVER,
};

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

/** 用演示登录码登录；码错误只返回统一错误，不泄露哪个码接近正确。 */
export function mockLogin(rawCode: string): LoginResult {
  const code = rawCode.trim();
  const codes = getDemoConfig()?.codes;
  if (code === '' || !codes) return { ok: false, error: '登录码无效' };

  const role = (Object.keys(codes) as DemoRole[]).find(
    (candidate) => codes[candidate] === code,
  );
  if (!role) return { ok: false, error: '登录码无效' };

  const user = usersByRole[role];
  const token = newToken();
  sessions.set(token, role);
  currentToken = token;
  return { ok: true, user, token };
}

/** 用 token 查内存会话表；查不到返回 null。 */
export function resolveSession(token: string | null): CurrentUser | null {
  if (!token) return null;
  const role = sessions.get(token);
  if (!role) return null;
  return usersByRole[role] ?? null;
}

/** 从模块级 token 恢复会话；刷新后 token 与内存表都为 null。 */
export function restoreSession(): CurrentUser | null {
  return resolveSession(currentToken);
}

/** 退出登录：删除内存会话并清空模块级 token。 */
export function logout(): void {
  if (currentToken) {
    sessions.delete(currentToken);
    currentToken = null;
  }
}
