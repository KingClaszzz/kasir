// A short chime, then the amount read out loud, like the payment speakers at Indonesian counters.
export function announce(amount: number, currency: string) {
  try {
    const ctx = new AudioContext();
    [880, 1320].forEach((hz, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const at = ctx.currentTime + i * 0.16;
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(0.25, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.4);
      osc.connect(gain).connect(ctx.destination);
      osc.start(at);
      osc.stop(at + 0.4);
    });
  } catch {}

  if (!("speechSynthesis" in window)) return;
  const id = currency === "idr";
  // The raw number, not "Rp 51.000": voices read the thousands dot as a decimal point.
  const say = new SpeechSynthesisUtterance(id ? `Pembayaran diterima. ${amount} rupiah.` : `Payment received. ${amount} ${currency.toUpperCase()}.`);
  say.lang = id ? "id-ID" : "en-US";
  setTimeout(() => speechSynthesis.speak(say), 500);
}
