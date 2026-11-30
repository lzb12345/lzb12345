# 更新指南

## 本地修改

1. `git clone https://github.com/lzb12345/bts-arirang-tarot.git`
2. 使用静态服务器预览：`python -m http.server 4173`
3. 修改 `index.html`、`music-config.js`、`music-interaction.js` 或样式。
4. 在桌面 Chrome/Edge 与安卓 Chrome 各验证一次，再提交：

```powershell
git add .
git commit -m "describe your change"
git push
```

## 音频卡点

在 `music-config.js` 的 `interactionCues` 中维护 `entry`、`preview`、`album`、`result` 等 cue。每个 cue 的 `time` 使用秒数，交互控制器会对音频 currentTime 做边界保护，避免重复跳转；暂停状态由播放器统一维护。

## 发布到正式站

GitHub 仓库是源码备份和协作入口，正式站仍由 EdgeOne 托管。更新后构建/打包当前仓库根目录，再在 EdgeOne 项目中上传新包；发布后用 `https://liuyibin.online/` 验证首页、七张卡牌、音频按钮、预览/揭晓和移动端布局。
