// Sons de aviso do painel gerados com Web Audio (não dependem de arquivo de áudio).
// Cada aviso tem um som diferente e alto, para ouvir no meio do barulho do bar.
let ctx;
let master;

export function unlockAudio() {
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    if (!master) {
      // Compressor + ganho alto: deixa o som forte sem estourar
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.knee.value = 6;
      comp.ratio.value = 8;
      master = ctx.createGain();
      master.gain.value = 1.6;
      master.connect(comp).connect(ctx.destination);
    }
  } catch {
    /* navegador sem suporte */
  }
}

function tone(freq, start, duration, { type = 'sine', peak = 0.9, attack = 0.01 } = {}) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peak, start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain).connect(master);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

function play(fn) {
  try {
    unlockAudio();
    fn(ctx.currentTime + 0.02);
  } catch {
    /* sem som */
  }
}

/** Novo pedido: "plim-plim-plim" subindo, tocado duas vezes. */
export function playNewOrderSound() {
  play((t0) => {
    for (const rep of [0, 0.75]) {
      [784, 988, 1319].forEach((f, i) => tone(f, t0 + rep + i * 0.13, 0.32, { type: 'triangle' }));
    }
  });
}

/** Chamar garçom: campainha de balcão ("trim!") duas vezes. */
export function playWaiterSound() {
  play((t0) => {
    for (const rep of [0, 0.55]) {
      // sino: fundamental + harmônicos que somem devagar
      tone(1760, t0 + rep, 1.1, { peak: 0.9, attack: 0.003 });
      tone(3520, t0 + rep, 0.7, { peak: 0.35, attack: 0.003 });
      tone(5280, t0 + rep, 0.4, { peak: 0.15, attack: 0.003 });
    }
  });
}

/** Pedir a conta: "dim-dom" descendo, três vezes. */
export function playBillSound() {
  play((t0) => {
    for (const rep of [0, 0.7, 1.4]) {
      tone(1046, t0 + rep, 0.3, { type: 'square', peak: 0.35 });
      tone(659, t0 + rep + 0.28, 0.38, { type: 'square', peak: 0.35 });
    }
  });
}
