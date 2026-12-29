// contact sheet: node scripts/sheet.mjs prefix count cols width
import { chromium } from 'playwright-core'; import fs from 'node:fs'; import path from 'node:path';
const [p, n, cols = 2, w = 960] = process.argv.slice(2); const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' }); const pg = await b.newPage({ viewport: { width: cols * w, height: 600 } });
const imgs = Array.from({ length: +n }, (_, i) => `<img style="width:${w}px;display:block" src="data:image/jpeg;base64,${fs.readFileSync(`.shots/${p}-${i}.jpg`).toString('base64')}">`).join('');
await pg.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(${cols},${w}px)">${imgs}`); await pg.screenshot({ path: `.shots/${p}-sheet.jpg`, type: 'jpeg', quality: 86, fullPage: true }); await b.close();
