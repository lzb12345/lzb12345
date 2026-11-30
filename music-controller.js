/* One media element per page, with a bounded no-progress loading watchdog. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BTSMusicController = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createMusicController(media, options = {}) {
    if (!media || typeof media.play !== 'function' || typeof media.pause !== 'function') {
      throw new TypeError('A single HTMLMediaElement is required.');
    }
    const onChange = typeof options.onChange === 'function' ? options.onChange : () => {};
    let status = 'idle', desiredPlaying = false, userPaused = false, error = null;
    let pending = null, revision = 0, started = false, destroyed = false;
    let suspended = false, resumeWanted = false, reloading = false, restorePosition = null;
    const timeoutMs = Number.isFinite(options.timeoutMs) && options.timeoutMs > 0 ? options.timeoutMs : 20000;
    let loadTimer = null, watchRevision = 0, needsReload = false, lastPosition = media.currentTime || 0;
    const listeners = [];
    const snapshot = () => Object.freeze({
      status, isPlaying: !media.paused && !media.ended && status === 'playing',
      desiredPlaying, userPaused, pending: !!pending,
      position: Number.isFinite(media.currentTime) ? media.currentTime : 0,
      duration: Number.isFinite(media.duration) ? media.duration : null,
      error: error ? Object.freeze({ ...error }) : null
    });
    function emit() { onChange(snapshot()); }
    function listen(name, fn) { media.addEventListener(name, fn); listeners.push([name, fn]); }
    function recordError(reason) {
      return { name: reason?.name || 'MediaError', message: reason?.message || 'Audio playback failed.', code: reason?.code || null };
    }
    function stopPhysicalPlayback() { if (!media.paused) media.pause(); }
    function clearLoadingTimeout() {
      watchRevision++;
      if (loadTimer !== null) clearTimeout(loadTimer);
      loadTimer = null;
    }
    function armLoadingTimeout() {
      if (loadTimer !== null || destroyed || suspended || !desiredPlaying) return;
      const watch = ++watchRevision;
      loadTimer = setTimeout(() => {
        if (watch !== watchRevision || destroyed || suspended || !desiredPlaying) return;
        clearLoadingTimeout();
        revision++; pending = null; desiredPlaying = false; needsReload = true;
        error = { name: 'TimeoutError', message: 'Audio loading made no progress. Please retry.', code: null };
        status = 'error';
        stopPhysicalPlayback(); emit();
      }, timeoutMs);
      // Node unit tests should not stay alive solely for a browser watchdog.
      loadTimer?.unref?.();
    }
    function cancelledStatus() {
      return suspended ? 'suspended' : (status === 'error' || status === 'ended' ? status : 'paused');
    }
    function restoreAfterLoad() {
      if (destroyed || restorePosition === null || media.readyState < 1) return;
      try { media.currentTime = clampPosition(restorePosition); restorePosition = null; }
      catch (_) { /* Some engines accept seeking only after canplay. */ }
    }
    function clampPosition(seconds) {
      return Number.isFinite(media.duration) && media.duration >= 0 ? Math.min(seconds, media.duration) : seconds;
    }

    function attempt() {
      if (destroyed || suspended || !desiredPlaying || pending) return;
      error = null;
      if (!media.paused && !media.ended) { status = 'playing'; emit(); return; }
      status = 'loading';
      const request = { revision };
      pending = request;
      armLoadingTimeout();
      emit();
      let result;
      try { result = media.play(); }
      catch (reason) { rejected(request, reason); return; }
      Promise.resolve(result).then(() => {
        if (pending !== request) {
          if (destroyed || suspended || !desiredPlaying) stopPhysicalPlayback();
          return;
        }
        pending = null;
        clearLoadingTimeout();
        if (destroyed || suspended || !desiredPlaying) {
          stopPhysicalPlayback();
          if (!destroyed) { status = cancelledStatus(); emit(); }
          return;
        }
        if (media.paused) {
          // A newer resume may have arrived while the original play was cancelled.
          if (revision !== request.revision) attempt();
          else { desiredPlaying = false; status = 'paused'; emit(); }
          return;
        }
        status = 'playing'; emit();
      }, reason => rejected(request, reason));
    }
    function rejected(request, reason) {
      if (pending !== request) return;
      pending = null;
      clearLoadingTimeout();
      if (destroyed) { stopPhysicalPlayback(); return; }
      if (suspended || !desiredPlaying) { status = cancelledStatus(); emit(); return; }
      if (revision !== request.revision) { attempt(); return; }
      error = recordError(reason);
      if (reason?.name === 'NotAllowedError') status = 'blocked';
      else {
        desiredPlaying = false;
        status = reason?.name === 'AbortError' ? 'paused' : 'error';
      }
      emit();
    }
    function requestPlay(cuePosition = null) {
      if (destroyed) return;
      started = true; userPaused = false; error = null; revision++;
      if (suspended) { resumeWanted = true; emit(); return; }
      // Resume never seeks. Only a deliberate replay after natural completion does.
      const replay = cuePosition === null && (media.ended || status === 'ended');
      if (replay) { restorePosition = null; media.currentTime = 0; }
      if (cuePosition !== null) restorePosition = cuePosition;
      desiredPlaying = true;
      // A persistent HTMLMediaElement error needs load(), not another play() alone.
      // Keep its position and restore it when metadata makes seeking possible.
      if ((media.error || needsReload) && typeof media.load === 'function') {
        restorePosition = replay ? 0 : (restorePosition ?? (Number.isFinite(media.currentTime) ? media.currentTime : 0));
        reloading = true;
        try { media.load(); needsReload = false; restoreAfterLoad(); }
        catch (reason) { error = recordError(reason); desiredPlaying = false; status = 'error'; emit(); }
        finally { reloading = false; }
        if (!desiredPlaying) return;
      }
      restoreAfterLoad();
      if (pending) { status = 'loading'; armLoadingTimeout(); emit(); }
      else attempt();
    }
    function play() { requestPlay(); }
    function cue(seconds) {
      if (!Number.isFinite(seconds) || seconds < 0 || destroyed || suspended || userPaused) return false;
      // Card cues move this same audio element; an explicit pause always wins.
      requestPlay(clampPosition(seconds));
      return true;
    }
    function pause() {
      if (destroyed) return;
      clearLoadingTimeout();
      revision++; desiredPlaying = false; userPaused = true; resumeWanted = false;
      status = suspended ? 'suspended' : 'paused'; error = null;
      media.pause(); emit();
    }
    function start() { if (!started && !destroyed) play(); }
    function activate() {
      if (destroyed || suspended || userPaused) return;
      if (!started || (desiredPlaying && media.paused && (status === 'blocked' || status === 'loading'))) play();
    }
    function toggle() {
      if (destroyed) return;
      if (desiredPlaying && (pending || !media.paused)) pause(); else play();
    }
    function suspend() {
      if (destroyed || suspended) return;
      clearLoadingTimeout();
      resumeWanted = desiredPlaying && !userPaused;
      suspended = true; revision++; desiredPlaying = false; status = 'suspended';
      media.pause(); emit();
    }
    function resume() {
      if (destroyed || !suspended) return;
      suspended = false;
      const shouldPlay = resumeWanted && !userPaused;
      resumeWanted = false;
      status = 'paused';
      if (shouldPlay) play(); else emit();
    }
    function destroy() {
      if (destroyed) return;
      clearLoadingTimeout();
      destroyed = true; revision++; desiredPlaying = false; resumeWanted = false;
      restorePosition = null;
      listeners.forEach(([name, fn]) => media.removeEventListener(name, fn));
      media.pause(); status = 'destroyed'; emit();
    }

    listen('play', () => {
      if (destroyed || suspended || !desiredPlaying) { stopPhysicalPlayback(); return; }
      status = 'loading'; emit();
    });
    listen('playing', () => {
      if (destroyed || suspended || !desiredPlaying) { stopPhysicalPlayback(); return; }
      clearLoadingTimeout();
      status = 'playing'; error = null; emit();
    });
    listen('pause', () => {
      if (destroyed || reloading || !media.paused || media.ended || status === 'error') return;
      if (suspended) status = 'suspended';
      else if (desiredPlaying && pending) status = 'loading';
      else {
        // Respect a native control/OS pause, without fighting it by restarting.
        if (desiredPlaying) { desiredPlaying = false; userPaused = true; revision++; }
        clearLoadingTimeout();
        status = 'paused';
      }
      emit();
    });
    listen('waiting', () => { if (desiredPlaying && !suspended) { status = 'loading'; armLoadingTimeout(); emit(); } });
    listen('ended', () => {
      if (destroyed) return;
      clearLoadingTimeout();
      revision++; desiredPlaying = false; userPaused = false; resumeWanted = false;
      restorePosition = null;
      status = 'ended'; emit();
    });
    listen('error', () => {
      if (destroyed) return;
      clearLoadingTimeout();
      revision++; desiredPlaying = false; resumeWanted = false;
      error = recordError(media.error); status = 'error'; emit();
    });
    listen('timeupdate', () => {
      const position = media.currentTime || 0;
      if (position > lastPosition && !media.seeking && !media.paused) clearLoadingTimeout();
      lastPosition = position;
      emit();
    });
    listen('loadedmetadata', () => { restoreAfterLoad(); emit(); });
    listen('canplay', restoreAfterLoad);
    return Object.freeze({ start, activate, toggle, play, pause, cue, suspend, resume, destroy, snapshot });
  }
  return Object.freeze({ createMusicController });
});
