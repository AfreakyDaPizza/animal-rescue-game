// 固定用 5180 port（5173 俾第二個項目用緊）
// base './'：GitHub Pages 網址有 /animal-rescue-game/ 前綴，用相對路徑先搵到檔案
// 🥚🪽 Issue #41：多頁 —— 主遊戲 index.html + 新遊戲 Fly for Eggs（fly-for-eggs/index.html → 網址 /fly-for-eggs/）
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));

export default {
  base: './',
  server: { port: 5180, strictPort: true },
  build: {
    rollupOptions: {
      input: {
        main: resolve(root, 'index.html'),
        flyForEggs: resolve(root, 'fly-for-eggs/index.html'),
        // 🧱🔫 Issue #41：One Block Horror but Guns（網址 /one-block/）
        oneBlock: resolve(root, 'one-block/index.html'),
        // 🥽 VR test page for Meta Quest 2 (網址 /vr-test/)
        vrTest: resolve(root, 'vr-test/index.html'),
      },
    },
  },
};
