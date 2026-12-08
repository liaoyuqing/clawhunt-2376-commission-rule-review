/**
 * 运行期演示配置的容器与惰性身份引用。
 *
 * 读取与字段校验在 loadDemoConfig.ts；本模块只保存校验后的配置，
 * 不访问网络、不读取浏览器存储，也不提供任何默认身份。
 */

export type DemoRole = 'submitter' | 'reviewer' | 'other';

export interface DemoUser {
  id: string;
  name: string;
}

export interface DemoConfig {
  users: Record<DemoRole, DemoUser>;
  codes: Record<DemoRole, string>;
}

let activeConfig: DemoConfig | null = null;

/** 由 App 启动加载成功后注入；测试直接注入内存配置。 */
export function setDemoConfig(config: DemoConfig | null): void {
  activeConfig = config;
}

export function getDemoConfig(): DemoConfig | null {
  return activeConfig;
}

/**
 * 惰性身份引用：属性在渲染/比较时实时读取当前运行期配置。
 * mock 数据在模块加载时构造，不能在模块顶层固化身份。
 */
export function runtimeUser(role: DemoRole): DemoUser {
  return {
    get id(): string {
      return activeConfig?.users[role].id ?? '';
    },
    get name(): string {
      return activeConfig?.users[role].name ?? '';
    },
  };
}
