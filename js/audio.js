/**
 * Lightweight Web Audio synthesizer for subtle UI & reveal cues.
 * Zero external files required; respects mute state gracefully.
 */
(function (global) {
  'use strict';

  var ctx = null;
  var muted = false;

  function getContext() {
    if (muted) return null;
    if (!ctx && (global.AudioContext || global.webkitAudioContext)) {
      var AudioCtx = global.AudioContext || global.webkitAudioContext;
      ctx = new AudioCtx();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(function () {});
    }
    return ctx;
  }

  function playTone(freq, duration, type, volume, delay) {
    var audio = getContext();
    if (!audio) return;

    var startTime = audio.currentTime + (delay || 0);
    var osc = audio.createOscillator();
    var gain = audio.createGain();

    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(volume || 0.08, startTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(audio.destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.03);
  }

  global.TamilImposterAudio = {
    isMuted: function () {
      return muted;
    },
    setMuted: function (value) {
      muted = Boolean(value);
      return muted;
    },
    playTap: function () {
      playTone(520, 0.08, 'triangle', 0.05, 0);
    },
    playRevealCard: function () {
      playTone(440, 0.14, 'sine', 0.06, 0);
      playTone(660, 0.18, 'sine', 0.06, 0.07);
    },
    playHideCard: function () {
      playTone(480, 0.1, 'sine', 0.04, 0);
      playTone(340, 0.12, 'sine', 0.04, 0.05);
    },
    playImposterReveal: function () {
      playTone(220, 0.25, 'sawtooth', 0.05, 0);
      playTone(277.18, 0.25, 'triangle', 0.06, 0.12);
      playTone(329.63, 0.35, 'triangle', 0.07, 0.24);
      playTone(440, 0.45, 'sine', 0.07, 0.36);
    }
  };
})(window);
