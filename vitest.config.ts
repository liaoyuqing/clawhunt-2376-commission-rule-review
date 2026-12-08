import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// 注意：matcher 扩展（toBeInTheDocument 等）不在 setupFiles 里加载，
// 而是由 tests/setup.tsx 直接 import —— setupFiles 的相对路径在不同工作目录
// （工程根目录、嵌套的干净 clone）下会解析到工程外的同名文件。
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/env.ts'],
    include: ['tests/**/*.test.tsx', 'tests/**/*.test.ts'],
    css: false,
  },
});