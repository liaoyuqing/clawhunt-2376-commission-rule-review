import { vi } from 'vitest';
import type { DemoConfig } from '../src/config/demoConfig';
import { setDemoConfig } from '../src/config/demoConfig';

/**
 * 测试用的运行期配置：测试不读 import.meta.env，而是用 fetch mock 返回同一份 JSON。
 * 页面级用例直接调用 setDemoConfig 注入内存配置，登录码由 TEST_CONFIG.codes 提供。
 */
export const TEST_CONFIG: DemoConfig = {
  users: {
    submitter: { id: 'demo-sub-001', name: '演示提交人A' },
    reviewer: { id: 'demo-rev-001', name: '演示审核人B' },
    other: { id: 'demo-oth-001', name: '演示其他审批人C' },
  },
  codes: {
    submitter: 'test-code-sub',
    reviewer: 'test-code-rev',
    other: 'test-code-oth',
  },
};

/** 让 fetch 返回给定的配置对象；demo-config 用例可传缺字段的对象。 */
export function stubConfigFetch(config: unknown = TEST_CONFIG) {
  const mock = vi.fn(async () => ({
    ok: true,
    status: 200,
    json: async () => config,
  }));
  vi.stubGlobal('fetch', mock);
  return mock;
}

stubConfigFetch();
setDemoConfig(TEST_CONFIG);
