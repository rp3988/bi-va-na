// What to say and which recorded clip could say it (voice script sections 0 and 18).

export function fillText(lines, line, vars, lang) {
  return line[lang].replace(/\{(name|color)\}/g, (_, key) => {
    const value = key === 'name' ? vars.name : lines[vars.color]?.[lang];
    if (!value) console.warn(`voice: no value for {${key}}`);
    return value ?? '';
  }).replace(/\s+/g, ' ').replace(/ ([.,!?])/g, '$1').trim();
}

/**
 * Keys looked up in audio/index.json ({ "<key>": "<file in app/audio>" }):
 * <id>[.bi|.na][.<colour>].<lang>. Name and KID lines only use a clip when the name is known.
 */
export function clipNames(lineId, line, vars, lang) {
  const parts = [lineId];
  if (line.vars.includes('name') || line.who === 'KID') {
    if (!vars.name) return [];
    parts.push(String(vars.name).toLowerCase());
  }
  if (line.vars.includes('color')) {
    if (!vars.color) return [];
    parts.push(vars.color.replace(/^c_/, ''));
  }
  return [[...parts, lang].join('.')];
}
