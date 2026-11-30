import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'tests',outputDir:'test-results/playwright',timeout:120000,workers:1,use:{baseURL:process.env.CORONAE_URL||'http://127.0.0.1:4179',viewport:{width:960,height:640},launchOptions:{args:process.env.CORONAE_GPU==='hardware'?['--use-angle=d3d11','--enable-gpu']:['--enable-unsafe-swiftshader']}},webServer:process.env.CORONAE_URL?undefined:{command:'npm run build && npx vite preview --host 127.0.0.1 --port 4179',url:'http://127.0.0.1:4179',reuseExistingServer:true}});

