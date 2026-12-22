/**
 * What the wardrobe may offer (spec 4.1, never-event "gender mix"). Every menu goes through here:
 * only the child's own gender's clothes and colours are ever returned.
 */
export function offeredItems(wardrobe, gender, kinds) {
  return wardrobe.items.filter((item) => item.gender === gender && kinds.includes(item.kind));
}

export function offeredColours(wardrobe, gender) {
  return wardrobe.palettes[gender] ?? [];
}

export function passesGate(item, needs) {
  return !!item && item.gateAbility === needs;
}

/**
 * Switching character: today's outfit and colour are cleared and dressing is undone, so the day
 * goes back to the wardrobe.
 */
export function switchGender(run, progress, gender) {
  if (progress.gender === gender) return false;
  progress.gender = gender;
  run.outfit = null;
  run.colour = null;
  run.jobs.delete('dress');
  return true;
}
