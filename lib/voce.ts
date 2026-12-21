/**
 * La voce e il bip delle schermate con la fotocamera (chi fa il test è lontano dal telefono e non guarda lo schermo).
 * Solo client. Su iPhone suono e voce partono solo dopo un tocco: il primo `sblocca` va chiamato dentro un tocco.
 */

/** Una frase ad alta voce, in italiano. Una correzione interrompe quella prima; con `coda` aspetta che finisca */
export function parla(testo: string, coda = false) {
  try {
    const s = window.speechSynthesis;
    if (!s) return;
    if (!coda) s.cancel();
    const u = new SpeechSynthesisUtterance(testo);
    u.lang = 'it-IT';
    u.rate = 1.05;
    const voce = s.getVoices().find((v) => v.lang?.toLowerCase().startsWith('it'));
    if (voce) u.voice = voce;
    s.speak(u);
  } catch { /* senza voce */ }
}

/** Zitta la voce */
export function zitto() {
  try { window.speechSynthesis?.cancel(); } catch { /* niente */ }
}

let ctx: AudioContext | null = null;

/** Da chiamare dentro un tocco: prepara il suono */
export function sblocca() {
  try { ctx = ctx ?? new AudioContext(); ctx.resume().catch(() => {}); } catch { /* senza suono */ }
}

/** Un bip di `ms` millisecondi a `hz` */
export function bip(ms: number, hz: number) {
  try {
    if (!ctx) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = hz; g.gain.value = 0.3; o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + ms / 1000);
  } catch { /* senza suono */ }
}
