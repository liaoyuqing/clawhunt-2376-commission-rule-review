import { vi } from 'vitest';

/**
 * 测试环境变量：在测试文件加载前注入，保证 src/config/demoUsers.ts
 * 能读到完整配置；测试断言使用这些注入值，不依赖 .env 文件。
 */
export const TEST_ENV = {
  VITE_DEMO_SUBMITTER_ID: 'demo-sub-001',
  VITE_DEMO_SUBMITTER_NAME: '演示提交人A',
  VITE_DEMO_REVIEWER_ID: 'demo-rev-001',
  VITE_DEMO_REVIEWER_NAME: '演示审核人B',
  VITE_DEMO_OTHER_ID: 'demo-oth-001',
  VITE_DEMO_OTHER_NAME: '演示其他审批人C',
  VITE_DEMO_CODE_SUBMITTER: 'test-code-sub',
  VITE_DEMO_CODE_REVIEWER: 'test-code-rev',
  VITE_DEMO_CODE_OTHER: 'test-code-oth',
} as const;

for (const [key, value] of Object.entries(TEST_ENV)) {
  vi.stubEnv(key, value);
}
