// Browser speech tools, wrapped so a screen can ask "is it there?" before showing a microphone.
// Speech to text works in Chrome (the sound goes to Google, so it needs internet). Typing is always the fallback.
// Nothing here runs at import time, so node can import the file.

function scope() {
  return typeof globalThis !== 'undefined' ? globalThis : {};
}

// listenSupported() -> boolean
export function listenSupported() {
  const g = scope();
  return !!(g.SpeechRecognition || g.webkitSpeechRecognition);
}

// createListener({lang, onText, onEnd, onError}) -> {start(), stop()} or null when the browser has no speech to text.
//   onText(text, isFinal) is called with what was heard so far; onEnd() when listening stops;
//   onError(code) with the browser's code: "not-allowed" (microphone refused), "no-speech", "network", ...
export function createListener({ lang = 'en-IN', onText, onEnd, onError } = {}) {
  const g = scope();
  const Ctor = g.SpeechRecognition || g.webkitSpeechRecognition;
  if (!Ctor) return null;
  let rec = null;
  let running = false;
  return {
    start() {
      if (running) return;
      rec = new Ctor();
      rec.lang = lang;
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;
      rec.onresult = (e) => {
        let text = '';
        let final = false;
        for (let i = 0; i < e.results.length; i++) {
          text += e.results[i][0].transcript;
          if (e.results[i].isFinal) final = true;
        }
        if (onText) onText(text.trim(), final);
      };
      rec.onerror = (e) => {
        if (onError) onError(e && e.error ? e.error : 'error');
      };
      rec.onend = () => {
        running = false;
        if (onEnd) onEnd();
      };
      running = true;
      try {
        rec.start();
      } catch (err) {
        running = false;
        if (onError) onError('start-failed');
      }
    },
    stop() {
      if (rec && running) {
        try {
          rec.stop();
        } catch (err) {
          /* already stopped */
        }
      }
    },
  };
}

// speakSupported() -> boolean
export function speakSupported() {
  const g = scope();
  return !!(g.speechSynthesis && g.SpeechSynthesisUtterance);
}

// speak(text, {lang}) -> boolean. Reads the text aloud with the device voice; false when the browser cannot.
export function speak(text, { lang = 'en-IN' } = {}) {
  if (!speakSupported() || !text) return false;
  const g = scope();
  const u = new g.SpeechSynthesisUtterance(String(text));
  u.lang = lang;
  const voices = typeof g.speechSynthesis.getVoices === 'function' ? g.speechSynthesis.getVoices() : [];
  const base = lang.split('-')[0];
  const voice = voices.find((v) => v.lang === lang) || voices.find((v) => v.lang && v.lang.startsWith(base));
  if (voice) u.voice = voice;
  g.speechSynthesis.cancel();
  g.speechSynthesis.speak(u);
  return true;
}
