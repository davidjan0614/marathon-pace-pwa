# 馬拉松配速計算器（PWA）

純 HTML、CSS、JavaScript 打造的繁體中文馬拉松配速計算器，無任何外部 API、CDN 或第三方套件。所有資源均採用相對路徑，支援 GitHub Pages 子路徑部署與手機離線使用。

## 功能特色

- **距離選擇**：5K、10K、半馬（21.0975 km）、全馬（42.195 km）及自訂公里數。
- **完賽時間 → 配速**：輸入時／分／秒，即時算出每公里配速（`/km`）與跑步機時速（`km/h`）。
- **目標配速 → 時間**：輸入目標每公里配速，反算預估完賽時間與對應跑步機時速。
- **分段過站時間**：自動列出里程點累計時間（1K、5K、10K、15K、半馬、30K、全馬與終點）。
- **深色運動風格**：高對比、大字體、數字等寬對齊，專為手機觸控與戶外閱讀設計。
- **離線可用 PWA**：包含 `manifest.json`、Service Worker 離線快取與 192 / 512 / maskable / Apple Touch 圖示。

## 專案檔案

- `index.html`：主頁面與 PWA metadata。
- `styles.css`：深色運動風格與響應式手機版樣式。
- `calculator.js`：配速、時速、時間與分段計算模組（純函式）。
- `app.js`：介面互動、輸入驗證、本機記憶、安裝提示與 Service Worker 註冊。
- `manifest.json`：PWA 設定檔（全相對路徑）。
- `sw.js`：Service Worker 快取與離線回應邏輯。
- `icons/`：192x192、512x512、512x512 maskable 及 180x180 Apple Touch 圖示。
- `tests/calculator.test.js`：自動化計算與邊界測試。

## 本機執行

Service Worker 需要透過 `http://localhost` 或 `https://` 開啟：

```bash
python -m http.server 8080
```

接著在瀏覽器打開 `http://localhost:8080/`。

## 加入手機主畫面

- **iPhone（Safari）**：開啟網址 → 點下方「分享」→「加入主畫面」。
- **Android（Chrome）**：開啟網址 → 點頁面上的「安裝」提示，或右上角選單 →「安裝應用程式／加到主畫面」。
