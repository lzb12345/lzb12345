# 音频资源说明

当前仓库的音乐配置指向正式站已验证的 Butter 音频：`https://liuyibin.online/assets/audio/bts-butter.v1.mp3`。这样克隆源码即可复用已验证的播放与卡点逻辑，同时不把受版权限制的录音重新授权为 MIT 代码。

如需完全自托管，请将你拥有公开使用权的 MP3 放到本目录，并把 `music-config.js` 的 `src` 改为 `assets/audio/你的文件.mp3`，同时移除 `allowCrossOrigin`。

