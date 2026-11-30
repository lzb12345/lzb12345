/* The media clock drives beat feedback. No timer-driven seeking or extra audio. */
(function () {
  'use strict';
  window.BTSMusicInteraction = Object.freeze({
    attach({audio, controller, controls, config}) {
      const settings = config.interaction;
      if (!settings?.enabled) return;
      const period = Number(settings.beatPeriod), offset = Number(settings.beatOffset);
      if (!(period > 0) || !Number.isFinite(offset)) return;
      const names = {entry:'开场', preview:'卡牌预览', album:'专辑彩蛋', result:'三次相遇'};
      const accents = new Set(['browse', 'flip', 'shuffle']);
      const reduced = matchMedia('(prefers-reduced-motion: reduce)');
      let frame = 0, lastBeat = -1, pulses = 0, actionSerial = 0, lastBrowse = -Infinity;
      let lastCue = '', lastCueAt = -Infinity;
      controls.dataset.segment = '开场';
      controls.dataset.musicAction = 'entry';
      function pulse(beat) {
        controls.dataset.beat = String(beat);
        if (!pulses || document.body.classList.contains('cinema')) return;
        pulses--;
        controls.dataset.pulseCount = String(Number(controls.dataset.pulseCount || 0) + 1);
        if (reduced.matches) return;
        const targets = [controls.querySelector('button'), ...document.querySelectorAll('.stage-orbit, #albumFrame, .result-card')];
        for (const target of targets) {
          if (!target || !target.getClientRects().length) continue;
          target.animate([{outline:'1px solid #e3caaa99',outlineOffset:'2px'}, {outline:'1px solid #e3caaa00',outlineOffset:'6px'}], {duration:Math.min(360, period*700), easing:'ease-out'});
        }
      }
      function tick() {
        frame = 0;
        if (audio.paused || audio.ended || document.hidden) return;
        if (!audio.seeking && audio.readyState >= 2) {
          const beat = Math.floor((audio.currentTime - offset) / period);
          if (beat >= 0 && beat !== lastBeat) { lastBeat = beat; pulse(beat); }
        }
        frame = requestAnimationFrame(tick);
      }
      function startClock() { if (!frame && !audio.paused && !document.hidden) frame = requestAnimationFrame(tick); }
      function stopClock() { cancelAnimationFrame(frame); frame = 0; }
      function onAction(event) {
        const action = event.detail?.action;
        const snapshot = controller.snapshot();
        if (snapshot.userPaused || ['suspended','destroyed'].includes(snapshot.status)) return;
        if (Object.hasOwn(names, action)) {
          // Ignore duplicate app notifications, but never discard a different action.
          const now = performance.now();
          if (lastCue === action && now - lastCueAt < 350) return;
          if (!controller.cue(settings.cues[action])) return;
          lastCue = action; lastCueAt = now;
          controls.dataset.segment = names[action];
          controls.dataset.musicAction = action;
          controls.dataset.cueTime = String(settings.cues[action]);
          controls.dataset.actionSerial = String(++actionSerial);
          lastBeat = Math.floor((settings.cues[action] - offset) / period) - 1;
          pulses = 4;
        } else if (accents.has(action)) {
          if (action === 'browse') {
            const now = performance.now();
            if (now-lastBrowse < 300) return;
            lastBrowse = now;
          }
          controller.activate();
          // Browsing accents wait for the next audible beat, and never seek.
          pulses = 1;
          controls.dataset.lastAccent = action;
        } else return;
        startClock();
      }
      document.addEventListener('bts:music-action', onAction);
      document.addEventListener('scroll', event => {
        if (event.isTrusted) onAction({detail:{action:'browse'}});
      }, {passive:true, capture:true});
      audio.addEventListener('playing', startClock);
      audio.addEventListener('seeked', startClock);
      audio.addEventListener('pause', stopClock);
      audio.addEventListener('ended', stopClock);
      document.addEventListener('visibilitychange', () => document.hidden ? stopClock() : startClock());
      window.addEventListener('pagehide', stopClock);
    }
  });
})();
