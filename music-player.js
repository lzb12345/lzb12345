(function () {
  'use strict';
  const config = window.BTS_MUSIC_CONFIG || {};
  if (config.enabled === false || window.BTSMusic || document.getElementById('musicControls')) return;

  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = 'music-player.css?v=20261114-butter1';
  document.head.append(style);
  const controls = document.createElement('div');
  controls.id = 'musicControls';
  controls.className = 'music-controls';
  const button = document.createElement('button');
  button.id = 'musicToggle';
  button.type = 'button';
  button.className = 'music-toggle glass';
  const label = document.createElement('span');
  label.className = 'music-label';
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  icon.setAttribute('viewBox', '0 0 24 24');
  icon.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  icon.append(path);
  const statusText = document.createElement('span');
  statusText.className = 'music-sr';
  statusText.setAttribute('role', 'status');
  statusText.setAttribute('aria-live', 'polite');
  const hint = document.createElement('span');
  hint.className = 'music-hint';
  hint.hidden = true;
  hint.id = 'musicHint';
  button.setAttribute('aria-describedby', hint.id);
  button.append(icon, label);
  controls.append(button, hint, statusText);
  document.body.append(controls);
  let url;
  try {
    if (!config.src) throw new Error('Audio source is missing');
    url = new URL(config.src, document.baseURI);
    if ((!config.allowCrossOrigin && url.origin !== location.origin) || !/\.(mp3|m4a|mp4|aac|wav|flac|ogg|opus)$/i.test(url.pathname)) throw new Error('Audio source must use a supported same-origin file');
    if (typeof window.BTSMusicController?.createMusicController !== 'function') throw new Error('Music controller is unavailable');
  } catch (error) {
    button.disabled = true;
    button.dataset.state = 'error';
    button.setAttribute('aria-label', '音乐暂不可用');
    label.textContent = '音乐暂不可用';
    path.setAttribute('d', 'M6 6l12 12M18 6 6 18');
    hint.hidden = false;
    hint.textContent = '音乐暂不可用，可继续体验卡牌';
    console.warn('[BTSMusic]', error.message);
    return;
  }
  const audio = document.createElement('audio');
  audio.id = 'btsBgm';
  audio.preload = 'auto';
  audio.setAttribute('playsinline', '');
  audio.hidden = true;
  audio.volume = Math.max(0, Math.min(1, Number.isFinite(config.volume) ? config.volume : 0.35));
  audio.src = url.href;
  document.body.append(audio);

  let lastStatus = '';
  const controller = window.BTSMusicController.createMusicController(audio, {
    onChange(state) {
      const labels = {
        idle: '播放音乐', loading: '取消加载音乐', playing: '暂停音乐',
        paused: '继续音乐', blocked: '点击播放音乐', ended: '重新播放音乐',
        error: '音乐加载失败，点击重试', suspended: '音乐已暂停', destroyed: '音乐已停止'
      };
      const action = labels[state.status] || labels.idle;
      button.dataset.state = state.status;
      button.setAttribute('aria-label', `${action} · ${config.title}`);
      button.setAttribute('aria-pressed', String(state.isPlaying));
      button.title = `${config.title} · ${action}`;
      label.textContent = state.status === 'playing' ? `${config.title} · 暂停` : action;
      hint.hidden = !['blocked', 'error'].includes(state.status);
      hint.textContent = state.status === 'blocked' ? '轻触开启音乐' : state.error?.name === 'TimeoutError' ? '网络较慢，点击音乐按钮重试' : '音乐加载失败，点击重试';
      path.setAttribute('d', state.isPlaying ? 'M8 5v14M16 5v14' : state.status === 'loading' ? 'M6 6l12 12M18 6 6 18' : 'm8 5 11 7-11 7Z');
      if (lastStatus !== state.status) {
        const announcements = {playing:'正在播放', paused:'已暂停', loading:'正在加载', blocked:'浏览器需要一次点击才能播放音乐', ended:'播放完毕', error:'加载失败，可点击音乐按钮重试', suspended:'已暂停', destroyed:'已停止', idle:'等待播放'};
        statusText.textContent = `${config.title}，${announcements[state.status] || '等待播放'}。`;
        lastStatus = state.status;
      }
    }
  });
  button.addEventListener('click', () => controller.toggle());
  function activate(event) {
    if (!event.isTrusted || controls.contains(event.target)) return;
    if (event.type === 'keydown' && (event.repeat || event.ctrlKey || event.metaKey || event.altKey || !['Enter', ' '].includes(event.key) || /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName) || event.target.isContentEditable)) return;
    controller.activate();
  }
  document.addEventListener('click', activate);
  document.addEventListener('keydown', activate);
  window.addEventListener('pagehide', () => controller.suspend());
  window.addEventListener('pageshow', event => { if (event.persisted) controller.resume(); });
  // Diagnostics expose observation only; the UI owns all playback commands.
  window.BTSMusic = Object.freeze({snapshot: () => controller.snapshot()});
  window.BTSMusicInteraction?.attach({audio, controller, controls, config});
  controller.start();
})();


