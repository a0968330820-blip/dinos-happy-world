# 恐龍復健島（Dino Rehab Island）部署與使用指南

## 示範帳號
- **治療師端**：帳號 `therapist` ／ 密碼 `1234`
- **病人端 1**：病人代碼 `P001` ／ 密碼 `1234`（王小明 — 幼年恐龍階段，含連續紀錄）
- **病人端 2**：病人代碼 `P002` ／ 密碼 `1234`（陳美華 — 恐龍蛋階段，完成今日任務即可現場演示孵化升級）

---

## 本機啟動方式
```bash
python3 server.py
```
啟動後開啟瀏覽器前往：`http://localhost:8080`

---

## 雲端環境支援說明（`server.py`）
- **連接埠與位址**：已設定 `port = int(os.environ.get("PORT", 8080))` 並監聽 `0.0.0.0`。
- **相依套件**：已將 `edge-tts>=7.0.0` 列入 `requirements.txt`（用於產生自然台灣中文恐龍配音），`Procfile` 與 `render.yaml` 已備妥。
- **重啟不報錯機制**：每次啟動時若 `DATA_DIR/rehab.db` 不存在，會自動建立資料表並寫入示範帳號與預設任務，不會因為雲端重啟而失敗。
- **持久化磁碟設定（選用）**：可設定環境變數 `DATA_DIR=/data` 並掛載 Persistent Volume（如 Zeabur Disk 或 Render Disk），即可在重啟後完整保留新增的任務與病人上傳的運動影片。
  > ⚠️ 若使用 Render 免費方案且未掛載磁碟，休眠重啟後容器內的本機磁碟會重置為預設示範資料；專題展示建議於展示前先喚醒網址或使用支援掛載硬碟之服務。

---

## 上傳到 GitHub 步驟
1. 在專案資料夾執行：
   ```bash
   git init
   git add .
   git commit -m "Initial commit: Dino Rehab Island"
   ```
2. 到 GitHub 建立一個新 Repository（例如 `dino-rehab-island`），然後連結並推送：
   ```bash
   git branch -M main
   git remote add origin https://github.com/你的帳號/dino-rehab-island.git
   git push -u origin main
   ```

---

## 部署到 Render 或 Zeabur
### 方式 A：Render
1. 登入 Render → 點選 **New +** → **Web Service**。
2. 連結你的 GitHub Repository（系統會自動讀取 `render.yaml`）。
3. **Build Command** 填 `pip install -r requirements.txt`、**Start Command** 填 `python3 server.py`。
4. 建立後即可獲得公開 `https://xxx.onrender.com` 網址，手機與電腦可同時連線使用。

### 方式 B：Zeabur
1. 登入 Zeabur → **Create Project** → **Deploy New Service** → 選擇 GitHub Repo。
2. Zeabur 會自動偵測 Python 與 `Procfile` 並執行 `python3 server.py`。
3. 在 **Networking** 綁定自動生成的 `.zeabur.app` 公開網域即可使用；如需重啟保留影片與資料，可在 **Storage** 掛載磁碟到 `/data` 並新增環境變數 `DATA_DIR=/data`。
