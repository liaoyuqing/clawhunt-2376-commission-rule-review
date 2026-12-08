import { createContext, useContext } from 'react';
import type { CurrentUser } from './types';
import { REVIEWER, SUBMITTER, VIEW_ONLY, viewerOf } from './mock/data';

export { viewerOf };

/**
 * 当前登录用户上下文（mock）。
 *
 * 对接点：依赖 S2-IAM（身份、角色与数据范围）。真实实现应调用
 * GET /api/v1/me 拿到 { id, name, roles, permissions }，
 * 页面只用 permissions 判断是否有 commission.rule.approve，
 * 用 submitted_by.id 与 currentUser.id 判断是否为提交人本人。
 */
export const SessionContext = createContext<CurrentUser>(REVIEWER);

/** 按 mock 标识取当前用户。 */
export function userByAlias(alias: string | null): CurrentUser {
  if (alias === 'submitter') return SUBMITTER;
  if (alias === 'viewer') return VIEW_ONLY;
  return REVIEWER;
}

/** 读取当前用户。 */
export function useCurrentUser(): CurrentUser {
  return useContext(SessionContext);
}
