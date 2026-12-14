# Pixel Scope 紙上光影
[直接開啟程式](https://shanksace.github.io/pixel-lab/pixel-scope/)

比較光線不均時的筆記與收據，將照片轉成容易閱讀的黑白稿。

![筆記局部二值化實測](preview.jpg)

## 功能與操作
首次開啟請等 OpenCV.js 載入完成，程式會自動顯示範例。若載入失敗，請檢查連線後按「重新載入」。

1. 選筆記、收據，或載入自己的 JPG、PNG、WebP（15 MB 內，長邊最多 1600 px，透明處填白）。
2. 選灰階、固定二值化、局部二值化或 Sobel 邊緣偵測。模式各自從原圖計算，切換即回到預設參數。
3. 拖曳滑桿，左右比較並觀察黑色像素占比。試試筆記固定門檻 150 和局部偏移量 12。
4. 按下載 PNG 儲存右圖。圖片只在本機處理，重新整理後清除。

5. 選用即時攝影機時，允許影像權限後可切換模式。按「定格並關閉」可保留最後畫面。長邊最多 720 px，約每 100 ms 處理一次，不錄音。需 HTTPS 或 localhost，拒絕授權仍能用圖片。

## 原理與執行
路線 A 採 HTML、CSS、JavaScript、Canvas 2D 與隨站提供的 OpenCV.js 4.13.0（WebAssembly）。
- cv.imread 與 cv.cvtColor 取得灰階 Y。亮度模式加上偏移量並限制在 0 至 255。
- cv.threshold 使用 T−1 作為參數，令整數 Y < T 時為黑色。
- 局部模式以 JavaScript 積分圖取得鄰域平均值 M，當 Y < M−C 時為黑色。
- cv.Sobel 和 cv.magnitude 計算梯度，強度高於門檻輸出黑色。cv.imshow 顯示結果，finally 逐一 delete() 釋放 Mat。

app.js 使用加權灰階、全域門檻、積分圖計算 31×31 局部平均（邊界裁切）、3×3 Sobel 梯度（邊界複製）。黑色占比只反映像素分布，不能當成辨識率。本工具不做 OCR 或透視校正。

GitHub Pages 由 main 的工作流程發布 dist。本機可在本目錄執行 python -m http.server 8000，再開啟 http://localhost:8000/ 。

## 快速驗證
筆記的固定門檻 150 與局部偏移 12，黑色占比約為 46.5% 和 11.2%。收據的局部偏移 12 改為 45，底部淡字會明顯減少。瀏覽器解碼可能造成些微差異。

## 來源
- [OpenCV.js 官方版本來源](https://docs.opencv.org/4.x/opencv.js)（本專案保存 4.13.0 原檔，見 [Apache 2.0 授權](LICENSE-OpenCV.txt)）
- [OpenCV.js 操作文件](https://docs.opencv.org/4.x/d0/d84/tutorial_js_usage.html)
- [攝影機 API](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia)
- [Noto CJK](https://github.com/notofonts/noto-cjk)

note.jpg 和 bill.jpg 是以 Noto Sans CJK 字型排版並模擬陰影的自製測試圖，preview.jpg 為程式截圖。使用 OpenAI Codex 協助設計、撰寫及測試。
- [Canvas 像素操作](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Pixel_manipulation_with_canvas)
- [二值化原理](https://docs.opencv.org/4.x/d7/d4d/tutorial_py_thresholding.html)
- [Sobel 原理](https://docs.opencv.org/4.x/d2/d2c/tutorial_sobel_derivatives.html)
