/** Fisher-Yates on a copy. `rng` is injectable so tests are repeatable. */
export function shuffle(list, rng = Math.random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Shuffled, but never already in the right order (when there is more than one order). */
export function muddle(list, rng = Math.random) {
  const out = shuffle(list, rng);
  if (out.length > 1 && out.every((item, i) => item === list[i])) out.push(out.shift());
  return out;
}
