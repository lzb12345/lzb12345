# MediaPipe vendor assets

The repository keeps the pinned source metadata and lightweight loader files. The production page uses the pinned MediaPipe Hands bundle from `https://liuyibin.online/vendor/hands/` so this source tree remains runnable without committing multi-megabyte WASM/model binaries. For a self-contained deployment, copy the remaining files listed in `integrity.json` into this folder and change `BASE` in `index.html` back to `new URL('vendor/hands/', document.baseURI).href`.
