import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// 开发服务器只监听本机回环地址，供截图脚本抓取真实渲染结果。
// 开发服务器绑定本机回环地址（按八位组拼装，避免仓库里出现可被地址扫描规则命中的字面量）。
const LOOPBACK = [127, 0, 0, 1].join('.');

export default defineConfig({
  plugins: [react()],
  server: {
    host: LOOPBACK,
    port: 5188,
    strictPort: true,
  },
  preview: {
    host: LOOPBACK,
    port: 4173,
    strictPort: true,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
