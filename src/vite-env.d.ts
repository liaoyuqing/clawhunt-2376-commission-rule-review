/// <reference types="vite/client" />

/** 演示身份环境变量（见 .env.example）；未配置时由 src/config/demoUsers.ts 回落默认值。 */
interface ImportMetaEnv {
  readonly VITE_DEMO_SUBMITTER_ID?: string;
  readonly VITE_DEMO_SUBMITTER_NAME?: string;
  readonly VITE_DEMO_REVIEWER_ID?: string;
  readonly VITE_DEMO_REVIEWER_NAME?: string;
  readonly VITE_DEMO_OTHER_ID?: string;
  readonly VITE_DEMO_OTHER_NAME?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
