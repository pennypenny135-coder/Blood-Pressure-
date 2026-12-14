# 血壓日誌（bp-log）

繁體中文（廣東話）血壓記錄 PWA。數據 **100% 存喺裝置本機 IndexedDB**，唔使登記、零後端、零 API 呼叫。可以自己用，或者幫屋企人記（多檔案）。

## 功能

- 錄入：日期時間、上壓／下壓／脈搏、早上／夜晚（按時間自動推斷）、左右手、坐／卧、備註（≤50 字）；超出範圍或未來日期會顯示錯誤並唔俾儲存
- 即時分類（以較高一項定級）：正常 / 偏高 / 1 級高血壓 / 2 級高血壓 / 危險（附警告文字）
- 歷史時間軸（按日分組、編輯、刪除）
- 趨勢圖（Recharts）：7／30／90 日、朝早／夜晚 toggle、140／90 參考線
- 覆診報告：「血壓記錄報告」，最近 7 日或自訂範圍（≤90 日），逐日早晚表格＋平均值＋圖表，`window.print()` + `@media print`
- 多檔案：新增／轉換／改名／刪除（刪除要確認）；各檔案數據互相獨立
- CSV 匯出／匯入（`date,profile,systolic,diastolic,pulse,period,arm,posture,note`），可揀目標檔案或跟 CSV 內檔案名稱，按 datetime 去重
- 每日提醒（預設 08:00／21:00）：有通知權限就用系統通知，否則用 in-app banner
- PWA：可安裝、離線可開、自訂安裝提示

## 分類標準

| 類別 | 條件（任一項達到即屬該級，取較高者） | 顏色 |
| --- | --- | --- |
| 正常 | <120 **及** <80 | 綠 |
| 偏高 | 120–139 或 80–89 | 橙 |
| 1 級高血壓 | 140–159 或 90–99 | 淺紅 |
| 2 級高血壓 | 160–179 或 100–109 | 紅 |
| 危險 | ≥180 或 ≥110 | 深紅＋警告 |

例子：`118/78` 正常、`130/80` 偏高、`138/88` 偏高、`138/91` 1 級高血壓。邏輯喺 `src/lib/classify.ts`（純函數）。

## 本機開發

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # 輸出 dist/
npm run preview      # 預覽 production build（Service Worker 只喺 production 註冊）
```

重新產生 PWA 圖示（可選）：`node scripts/gen-icons.mjs`

## 技術說明

- Vite + React + TypeScript、Tailwind CSS（`@tailwindcss/vite`）、React Router（hash 路由）、Dexie（IndexedDB）、Recharts、date-fns
- **Hash 路由**（`/#/record`、`/#/history` …）：喺 Vercel、Cloudflare Pages、子路徑部署都唔使 SPA rewrite，離線 fallback 亦最穩
- **Service Worker**：`public/sw.js`（手寫）——頁面 network-first、離線 fallback 去快取嘅 `index.html`；靜態資源 stale-while-revalidate；只處理同源 GET，**唔會碰健康數據**
- 所有路徑都係相對路徑（`./manifest.webmanifest`、`./sw.js`、`./icons/…`），任何 base path 都用得
- `localStorage` 只存設定（目前檔案、提醒時間等），讀數一律喺 IndexedDB
- 因為冇伺服器，提醒要開住 App（或已安裝嘅 PWA 喺背景）先會彈出

## 部署：Vercel

1. Push 去 GitHub
2. Vercel → **Add New → Project** → Import 該 repo
3. 設定（`vercel.json` 已經包含）：
   - Framework Preset：**Vite**
   - Build Command：`npm run build`
   - Output Directory：`dist`
4. Deploy

## 部署：Cloudflare Pages

**方法 A：Git 匯入**

1. Push 去 GitHub
2. Cloudflare Dashboard → **Workers & Pages → Create → Pages → Connect to Git**
3. Build 設定：Framework preset `Vite`（或 None）、Build command `npm run build`、Build output directory `dist`
4. Save and Deploy

**方法 B：用 Wrangler CLI（用到 `wrangler.toml`）**

```bash
npm run build
npx wrangler pages deploy
```

`wrangler.toml` 已設定 `name = "bp-log"` 同 `pages_build_output_dir = "dist"`，所以唔使再傳路徑。`public/_headers` 會一齊部署（`sw.js` 不快取、manifest MIME type）。

## 私隱

- 冇任何分析、追蹤、第三方請求；所有字型用系統字型
- 想備份或換機：「報告」或「設定」頁匯出 CSV，新機匯入

## 免責聲明

本應用只作記錄用途，唔代替專業醫療建議。如血壓長期偏高或有任何症狀，請諮詢醫生。
