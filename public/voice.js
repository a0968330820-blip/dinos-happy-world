/**
 * DINOWORLD - 100% Taiwan Mandarin Natural Voice & Cozy Sound FX
 * Primary: /api/tts (edge-tts Neural + macOS Meijia fallback)
 * Browser fallback: strictly zh-TW / zh voices (waits for voiceschanged if needed, never English).
 */
class DinoVoiceEngine {
  constructor() {
    this.ctx = null;
    this.muted = localStorage.getItem("dw4_muted") === "1";
    const savedVol = parseFloat(localStorage.getItem("dw4_volume") ?? "0.88");
    this.volume = Number.isFinite(savedVol) ? Math.max(0, Math.min(1, savedVol)) : 0.88;
    this.customAudioClips = {};
    this.currentAudio = null;
    if ("speechSynthesis" in window) {
      window.speechSynthesis.getVoices();
    }
  }

  setMuted(flag) {
    this.muted = Boolean(flag);
    localStorage.setItem("dw4_muted", this.muted ? "1" : "0");
    if (this.muted) this.stopSpeaking();
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, Number(val)));
    localStorage.setItem("dw4_volume", String(this.volume));
    if (this.currentAudio) this.currentAudio.volume = this.volume;
  }

  registerCustomClip(dinoId, triggerKey, audioUrl) {
    if (!this.customAudioClips[dinoId]) this.customAudioClips[dinoId] = {};
    this.customAudioClips[dinoId][triggerKey] = audioUrl;
  }

  getClipSource(dinoId, triggerKey) {
    return this.customAudioClips[dinoId]?.[triggerKey] || null;
  }

  stopSpeaking() {
    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.currentTime = 0;
      } catch (_) {}
      this.currentAudio = null;
    }
    if ("speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }
  }

  ensureCtx() {
    if (this.muted || this.volume <= 0.01) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  tone(freq, duration = 0.09, type = "sine", baseGain = 0.08, delay = 0) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const v = Math.max(0.001, baseGain * this.volume);
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(v, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playDinoVoice(dino, personality, triggerKey, overrideText = null) {
    if (!dino || !personality) return "";
    const text = overrideText || personality.lines?.[triggerKey] || "";
    if (!text || this.muted || this.volume <= 0.01) return text;

    this.stopSpeaking();

    const clipUrl = this.getClipSource(dino.id, triggerKey);
    const ttsUrl =
      clipUrl ||
      `/api/tts?text=${encodeURIComponent(text)}&personality=${encodeURIComponent(personality.id)}`;
    const voiceCfg = personality.voice || {};

    try {
      const audio = new Audio(ttsUrl);
      audio.volume = this.volume;
      this.currentAudio = audio;
      audio.onerror = () => this.fallbackChineseSpeech(text, voiceCfg);
      audio.play().catch(() => this.fallbackChineseSpeech(text, voiceCfg));
    } catch (_) {
      this.fallbackChineseSpeech(text, voiceCfg);
    }
    return text;
  }

  fallbackChineseSpeech(text, voiceCfg = {}) {
    if (this.muted || this.volume <= 0.01 || !text || !("speechSynthesis" in window)) return;
    const speakWithVoice = () => {
      const voices = window.speechSynthesis.getVoices();
      const zhTwVoice =
        voices.find((v) => v.lang && v.lang.toLowerCase().includes("zh-tw")) ||
        voices.find((v) => v.lang && v.lang.toLowerCase().includes("zh_tw")) ||
        voices.find((v) => v.lang && v.lang.toLowerCase().startsWith("zh"));
      if (!zhTwVoice) return; // Strictly Chinese only — never speak English/non-Chinese voice!
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = "zh-TW";
      utter.voice = zhTwVoice;
      utter.pitch = Number(voiceCfg.pitch || 1.02);
      utter.rate = Number(voiceCfg.rate || 0.98);
      utter.volume = this.volume;
      window.speechSynthesis.speak(utter);
    };

    try {
      const voices = window.speechSynthesis.getVoices();
      if (voices.length > 0) {
        speakWithVoice();
      } else {
        window.speechSynthesis.addEventListener("voiceschanged", speakWithVoice, { once: true });
      }
    } catch (_) {}
  }

  sweep(startFreq, endFreq, duration = 0.16, type = "sine", baseGain = 0.1, delay = 0) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const v = Math.max(0.001, baseGain * this.volume);
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(v, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playEatSound() {
    // 3 crunchy nom-nom bites + happy sparkle chime
    [0, 0.17, 0.34].forEach((d) => {
      this.sweep(340, 170, 0.1, "triangle", 0.14, d);
    });
    [659, 784, 1046].forEach((f, i) => this.tone(f, 0.12, "sine", 0.1, 0.52 + i * 0.08));
  }

  playPetSound() {
    [523, 659, 784, 987].forEach((f, i) => this.tone(f, 0.14, "sine", 0.09, i * 0.07));
  }

  playToySound(toyId) {
    if (toyId === "toy_frisbee") {
      this.sweep(280, 920, 0.28, "sine", 0.11, 0);
      this.tone(1046, 0.14, "triangle", 0.12, 0.32);
    } else if (toyId === "toy_bubbles") {
      [580, 720, 890, 1120].forEach((f, i) => this.sweep(f, f * 1.25, 0.08, "sine", 0.09, i * 0.09));
    } else if (toyId === "toy_plush") {
      this.sweep(760, 1080, 0.09, "sine", 0.1, 0);
      this.sweep(820, 1180, 0.1, "sine", 0.1, 0.13);
    } else if (toyId === "toy_trampoline") {
      this.sweep(190, 620, 0.22, "triangle", 0.13, 0);
      this.sweep(240, 760, 0.22, "triangle", 0.13, 0.25);
    } else {
      // Bouncy rainbow ball
      this.sweep(240, 560, 0.14, "sine", 0.12, 0);
      this.sweep(280, 640, 0.14, "sine", 0.12, 0.18);
    }
  }

  playSleepChime() {
    [659, 523, 392].forEach((f, i) => this.tone(f, 0.22, "sine", 0.08, i * 0.16));
  }

  playHealChime() {
    [493.88, 493.88, 493.88, 415.3, 659.25].forEach((f, i) =>
      this.tone(f, 0.15, "triangle", 0.1, i * 0.14)
    );
  }

  playClick() { this.tone(600, 0.05, "sine", 0.06); }
  playTick() { this.tone(780, 0.04, "sine", 0.05); }
  playSetComplete() { [523, 659, 784].forEach((f, i) => this.tone(f, 0.1, "sine", 0.09, i * 0.08)); }
  playCheck() { [587, 880].forEach((f, i) => this.tone(f, 0.12, "sine", 0.09, i * 0.07)); }
  playBuy() { [659, 987].forEach((f, i) => this.tone(f, 0.12, "sine", 0.08, i * 0.07)); }
  playEggCrack() { [280, 380, 560].forEach((f, i) => this.tone(f, 0.09, "triangle", 0.1, i * 0.11)); }
  playHatchFanfare() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.18, "sine", 0.11, i * 0.09)); }
  playMysterySuccess() { [494, 659, 784, 988].forEach((f, i) => this.tone(f, 0.16, "sine", 0.1, i * 0.08)); }
}

window.dinoVoice = new DinoVoiceEngine();
