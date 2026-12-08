/// <reference types="vite/client" />

/** 演示身份与登录码环境变量（见 .env.example）；九项缺一不可，代码不提供默认值。 */
interface ImportMetaEnv {
  readonly VITE_DEMO_SUBMITTER_ID?: string;
  readonly VITE_DEMO_SUBMITTER_NAME?: string;
  readonly VITE_DEMO_REVIEWER_ID?: string;
  readonly VITE_DEMO_REVIEWER_NAME?: string;
  readonly VITE_DEMO_OTHER_ID?: string;
  readonly VITE_DEMO_OTHER_NAME?: string;
  readonly VITE_DEMO_CODE_SUBMITTER?: string;
  readonly VITE_DEMO_CODE_REVIEWER?: string;
  readonly VITE_DEMO_CODE_OTHER?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
