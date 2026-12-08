import { createContext, useContext } from 'react';
import type { CurrentUser } from './types';

/**
 * 当前登录用户上下文（由 App 在会话校验通过后提供）。
 *
 * 对接点：依赖 S2-IAM（身份、角色与数据范围）。真实实现应调用
 * GET /api/v1/me 拿到 { id, name, roles, permissions }，
 * 页面只用 permissions 判断是否有 commission.rule.approve，
 * 用 submitted_by.id 与 currentUser.id 判断是否为提交人本人。
 */
export const SessionContext = createContext<CurrentUser | null>(null);

/** 读取当前用户；未登录时抛错，防止页面在无会话时静默使用默认身份。 */
export function useCurrentUser(): CurrentUser {
  const user = useContext(SessionContext);
  if (!user) throw new Error('当前没有登录会话');
  return user;
}
