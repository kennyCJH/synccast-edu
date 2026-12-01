# SyncCast EDU — 多裝置即時同步簡報與互動教學平台

**SyncCast EDU** 是一套專為校長演講、教師授課、工作坊與智慧教室打造的全端多裝置同步簡報平台。講者上傳 `.ppt`、`.pptx` 或 `.pdf` 後，系統會自動轉換為高畫質投影片，並即時同步翻頁、雷射筆、畫筆標註、專注模式、隨堂快問快答與提問牆到所有手機、平板與教室大螢幕。

---

## 核心功能一覽

- **房間建立與 QR Code 分享**
  - 支援 `.ppt` / `.pptx`（透過 LibreOffice 無損轉 PDF，並自動擷取 `.pptx` 講者備忘錄）與 `.pdf` 直接上傳，另內建「6 頁互動範例簡報」可一鍵試用。
  - 自訂或自動產生 6 碼房間代碼，可選填講者保護密碼 (PIN)。
  - 一鍵產生「觀眾端加入 QR Code (`?room=XXXXXX&role=audience`)」與「講者手機遙控 QR Code (`?room=XXXXXX&role=presenter&pin=XXXX`)」。
- **雙角色專屬介面**
  - **講者遙控與控制台**：大尺寸上一頁／下一頁按鈕、手勢左右滑動、鍵盤方向鍵、快速跳頁縮圖列、僅講者可見之即時編輯講者備忘錄、下一頁預覽，以及內建正數／倒數計時器（含視覺與震動提醒）。
  - **觀眾端與教室大螢幕模式**：全螢幕沉浸閱讀，預設與講者同步鎖定；講者可隨時開啟「允許觀眾自由回顧頁面」，觀眾翻看他頁時將浮現「回到講者目前頁面」按鈕。
- **即時視覺與課堂控制工具**
  - **同步雷射筆**：正規化 `(0.0 ~ 1.0)` 座標即時廣播，無論手機直式或 4K 投影機皆精準對位。
  - **即時畫筆標註**：紅筆、黃色螢光筆、藍筆即時跨螢幕繪製，並支援單鍵「清除筆跡」。
  - **專注模式**：一鍵暗化全場觀眾螢幕並顯示「**請將目光移向講台**」。
- **觀眾即時互動與課後匯出**
  - **漂浮回饋泡泡**：`👍 讚`、`💡 懂了`、`❓ 有疑問` 即時飄升於主螢幕。
  - **課堂提問牆 (Q&A)**：觀眾送出問題後講者端即時顯示未讀徽章，點擊「投影此問題」即可讓全場螢幕聚焦顯示。
  - **隨堂快問快答**：一鍵發起 `A / B / C / D` 單選題或 `是 / 否` 是非題，觀眾端自動彈出投票按鈕，大螢幕即時渲染動態長條圖。
  - **課後下載簡報**：講者開啟「開放下載簡報 PDF」後，觀眾可直接儲存完整 PDF 檔案。

---

## 快速開始（零金鑰本機即時測試）

不需要設定任何 Firebase 金鑰，即可立即啟動並透過內建 **SSE + BroadcastChannel 雙引擎** 進行單機多分頁或同區網多裝置即時同步測試！

### 1. 安裝與啟動開發伺服器

```bash
npm install
npm run dev
```

啟動後於瀏覽器開啟：`http://localhost:3000`

> **同區網手機實測**：開發伺服器預設監聽 `0.0.0.0:3000`。只要手機與電腦連上同一個 Wi-Fi，改用電腦區網 IP（例如 `http://192.168.1.50:3000`）開啟並產生 QR Code，即可讓手機直接掃碼連線實測！

### 2. 關於 `.ppt` / `.pptx` 本機轉檔

- **`.pdf` 檔案**：開箱即用，不需額外安裝軟體。
- **`.ppt` / `.pptx` 檔案**：後端會呼叫本機 `soffice --headless --convert-to pdf`（LibreOffice）。
  - Windows：安裝 [LibreOffice](https://www.libreoffice.org/) 後系統會自動偵測 `C:\Program Files\LibreOffice\program\soffice.exe`（或於 `.env.local` 設定 `LIBREOFFICE_PATH`）。
  - 亦推薦直接使用下方的 **Docker** 啟動，已內建 LibreOffice 與 **Noto Sans CJK TC 繁體中文字型**，完全不怕簡報缺字。

---

## 串接 Firebase（跨網際網路大型演講／正式環境）

若希望讓不同網路環境（4G/5G 與校內網路）的百人以上觀眾皆能享有 <100ms 雲端同步：

1. 前往 [Firebase Console](https://console.firebase.google.com/) 建立專案，並啟用：
   - **Realtime Database**（即時狀態同步）
   - **Storage**（選用，用於雲端託管轉換後的 PDF 檔案）
2. 複製範例設定檔：
   ```bash
   cp env.example .env.local
   ```
3. 填入 `.env.local` 中的 `NEXT_PUBLIC_FIREBASE_*` 變數：
   ```env
   NEXT_PUBLIC_FIREBASE_API_KEY=your_api_key
   NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
   NEXT_PUBLIC_FIREBASE_DATABASE_URL=https://your_project-default-rtdb.asia-southeast1.firebasedatabase.app
   NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
   NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your_project.firebasestorage.app
   NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=1234567890
   NEXT_PUBLIC_FIREBASE_APP_ID=1:1234567890:web:abcdef
   ```
4. 重新啟動 `npm run dev` 或 `npm run build && npm start`，畫面右上角徽章會自動切換為 **「Firebase 雲端模式」**。

---

## Docker 部署（含 LibreOffice + 繁體中文字型）

本專案附帶完整多階段 `Dockerfile` 與 `docker-compose.yml`，自動安裝 Node.js 22、LibreOffice 以及 `fonts-noto-cjk` / `fonts-noto-cjk-extra` 繁體中文字型：

```bash
docker compose up --build -d
```

服務將於 `http://localhost:3000` 啟動，上傳與轉檔後的簡報將持久保存於 Docker Volume `synccast_uploads`。

> **一鍵部署至 Render Free（推薦全端免費方案）**：本專案已內附 `render.yaml` Docker Blueprint 與 `/api/health` 健康檢查端點。推送至 GitHub 後，登入 [Render Dashboard](https://dashboard.render.com) → 點擊 **New + → Blueprint** → 選擇此 GitHub Repository → 點擊 **Apply**，即可自動建置含 LibreOffice 與繁體中文字型的公開 HTTPS 網站（Firebase 環境變數可留空直接使用內建即時同步，或日後補填）。
>
> **關於 Vercel 部署**：專案已包含 `vercel.json`，可直接推送至 Vercel 搭配 Firebase 使用（支援 `.pdf` 檔案）；由於 Serverless 環境無法內建 LibreOffice 執行檔，若需支援 `.ppt` / `.pptx` 線上轉檔，建議部署於支援 Docker 的平台（如 Render、Zeabur、Fly.io、Cloud Run 或校內主機）。

---

## 常用指令

```bash
npm run dev      # 啟動開發模式（監聽 0.0.0.0:3000）
npm run lint     # 執行 ESLint 程式碼檢查
npm run build    # 複製 pdf.worker 並編譯 TypeScript 與 Next.js 正式版
npm run start    # 啟動正式版伺服器
```
