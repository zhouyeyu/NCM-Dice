// Queue entries are sampled by index. Never edit the client's persistent order.
function createShuffle(random = globalThis.crypto) {
  const word = new Uint32Array(1);
  // FNV-1a on UTF-8, then Mulberry32. Re-starting the same seed rewinds the stream.
  let state = null;
  function setSeed(seed) {
    if (seed === "") { state = null; return; }
    let hash = 2166136261;
    for (const byte of new TextEncoder().encode(seed))
      hash = Math.imul(hash ^ byte, 16777619);
    state = hash >>> 0;
  }
  function nextWord() {
    if (state === null) {
      random.getRandomValues(word);
      return word[0];
    }
    state = (state + 0x6D2B79F5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  }
  function uniform(n) {
    if (!Number.isSafeInteger(n) || n < 1 || n > 2 ** 32) throw new RangeError("Invalid queue size");
    const limit = 2 ** 32 - (2 ** 32 % n);
    let sample;
    do { sample = nextWord(); } while (sample >= limit);
    return sample % n;
  }

  function pick(list, current, rule) {
    if (!list.length) return undefined;
    if (rule !== "avoid" || !current || list.length === 1) return list[uniform(list.length)];
    const same = song => song === current ||
      (current.resourceId != null && song.resourceId === current.resourceId);
    const candidates = list.filter(song => !same(song));
    return candidates.length ? candidates[uniform(candidates.length)] : current;
  }

  function wrap(original, getRule) {
    return function jump2Track(action, effects, ...rest) {
      const payload = action?.payload;
      if (payload?.flag !== 1 || !["call", "end"].includes(payload?.type) || getRule() === "native")
        return original.call(this, action, effects, ...rest);
      const call = (fn, ...args) => {
        const [mode, list, current, direction] = args;
        const rule = getRule();
        if (args.length === 4 && mode === "playRandom" && direction === 1 &&
            Array.isArray(list) && list.length && typeof fn === "function" &&
            (rule === "true" || rule === "avoid")) {
          try {
            const next = pick(list, current, rule);
            if (next) return effects.call(() => next);
          } catch { /* Keep native playback available if the random source fails. */ }
        }
        return effects.call(fn, ...args);
      };
      return original.call(this, action, {...effects, call}, ...rest);
    };
  }
  return {uniform, pick, wrap, setSeed};
}
if (typeof module !== "undefined" && module.exports) module.exports = createShuffle;
