# Pixel Scope 紙上光影
[直接開啟程式](https://shanksace.github.io/pixel-lab/pixel-scope/)

比較光線不均時的筆記與收據，將照片轉成容易閱讀的黑白稿。

![筆記局部二值化實測](preview.jpg)

## 操作
1. 選筆記、收據，或載入自己的 JPG、PNG、WebP（15 MB 內，長邊最多 1600 px，透明處填白）。
2. 選灰階、固定二值化、局部二值化或 Sobel 邊緣偵測。模式各自從原圖計算，切換即回到預設參數。
3. 拖曳滑桿，左右比較並觀察黑色像素占比。試試筆記固定門檻 150 和局部偏移量 12。
4. 按下載 PNG 儲存右圖。圖片只在本機處理，重新整理後清除。

## 原理與執行
HTML、CSS、原生 JavaScript 與 Canvas 2D，無外部套件。app.js 使用加權灰階、全域門檻、積分圖計算 31×31 局部平均（邊界裁切）、3×3 Sobel 梯度（邊界複製）。黑色占比只反映像素分布，不能當成辨識率。本工具不做 OCR 或透視校正。

GitHub Pages 由 main 的工作流程發布 dist。本機可在本目錄執行 python -m http.server 8000，再開啟 http://localhost:8000/ 。

## 來源
note.jpg 和 bill.jpg 是以 Noto Sans CJK 字型排版並模擬陰影的自製測試圖，preview.jpg 為程式截圖。使用 OpenAI Codex 協助設計、撰寫及測試。
- [Canvas 像素操作](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Pixel_manipulation_with_canvas)
- [二值化原理](https://docs.opencv.org/4.x/d7/d4d/tutorial_py_thresholding.html)
- [Sobel 原理](https://docs.opencv.org/4.x/d2/d2c/tutorial_sobel_derivatives.html)
