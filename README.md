# BTS · ARIRANG 手势卡牌

这是 BTS · ARIRANG 七张卡牌互动网页的可运行开源版本，当前线上演示地址：

- https://liuyibin.online/

## 仓库说明

本仓库根据当前线上正式站点恢复并整理，提交内容与线上版本的交互、视觉和音乐配置对应。当前工作区未保留原始本地源码包，因此仓库以线上已验证版本为基准，便于后续直接修改和继续发布。

## 运行方式

这是无构建步骤的静态网页，直接使用任意静态服务器即可：

```powershell
cd github-export
python -m http.server 4173
```

然后打开 http://localhost:4173/ 。不要直接用 `file://` 打开，因为手势识别和音频资源需要 HTTP(S) 上下文。

## 目录

- `index.html`：页面结构、卡牌交互、预览和响应式布局
- `music-config.js`：Butter 音频资源与卡点配置
- `music-controller.js` / `music-interaction.js` / `music-player.js`：自动播放限制、暂停/继续和交互卡点逻辑
- `assets/`：页面图片和音频资源
- `vendor/hands/`：MediaPipe Hands 运行时资源
- `UPGRADE.md`：后续修改、验证和重新部署步骤

## 音频与授权说明

当前仓库通过 `music-config.js` 指向线上已验证的 Butter 音频地址，以避免把受版权限制的大型录音文件作为代码许可证的一部分；如你拥有公开使用权，可将 MP3 放入 `assets/audio/` 并把配置改回相对路径。仓库中的 MIT 许可只覆盖本项目代码和配置，不覆盖 BTS 录音、艺人图片或其他第三方媒体。公开分享前请根据你的展示范围和授权情况处理媒体文件；如需仅公开代码，可删除该 MP3 并在 `music-config.js` 中替换为你拥有公开使用权的音频。

## 交互概要

进入页面后会尝试加载并播放 Butter；浏览器禁止无手势自动播放时，页面保留“轻触开启音乐”入口。音乐按钮支持暂停和从当前位置继续。卡牌点击、预览、翻页和揭晓动作会按 `music-config.js` 中的 cue 时间定位并触发视觉/音频段落。


