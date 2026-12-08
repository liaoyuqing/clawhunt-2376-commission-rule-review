import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * 演示身份只从 VITE_DEMO_* 读取：缺失时回落到演示默认值并打印一次 warn，
 * 配置后按环境变量取值。断言只比对「默认值与配置值的关系」，不在测试里写死账号。
 */
describe('演示身份环境变量（VITE_DEMO_*）', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
    vi.restoreAllMocks();
  });

  it('未配置时回落到演示默认值并 warn', async () => {
    vi.resetModules();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    for (const key of [
      'VITE_DEMO_SUBMITTER_ID',
      'VITE_DEMO_SUBMITTER_NAME',
      'VITE_DEMO_REVIEWER_ID',
      'VITE_DEMO_REVIEWER_NAME',
      'VITE_DEMO_OTHER_ID',
      'VITE_DEMO_OTHER_NAME',
    ]) {
      vi.stubEnv(key, '');
    }

    const mod = await import('../src/config/demoUsers');
    expect(mod.demoSubmitter.id).not.toBe('');
    expect(mod.demoReviewer.id).not.toBe('');
    expect(mod.demoOther.id).not.toBe('');
    // 三个身份互不相同，避免又退化成「提交人=审核人」
    expect(new Set([mod.demoSubmitter.id, mod.demoReviewer.id, mod.demoOther.id]).size).toBe(3);
    expect(warn).toHaveBeenCalledWith('VITE_DEMO_* 未配置，使用演示默认值');
  });

  it('配置后按环境变量取值', async () => {
    vi.resetModules();
    vi.stubEnv('VITE_DEMO_SUBMITTER_ID', 'demo-sub-001');
    vi.stubEnv('VITE_DEMO_SUBMITTER_NAME', '测试提交人');
    vi.stubEnv('VITE_DEMO_REVIEWER_ID', 'demo-rev-001');
    vi.stubEnv('VITE_DEMO_REVIEWER_NAME', '测试审核人');
    vi.stubEnv('VITE_DEMO_OTHER_ID', 'demo-oth-001');
    vi.stubEnv('VITE_DEMO_OTHER_NAME', '测试审批人');

    const mod = await import('../src/config/demoUsers');
    expect(mod.demoSubmitter).toEqual({ id: 'demo-sub-001', name: '测试提交人' });
    expect(mod.demoReviewer).toEqual({ id: 'demo-rev-001', name: '测试审核人' });
    expect(mod.demoOther).toEqual({ id: 'demo-oth-001', name: '测试审批人' });
  });
});
