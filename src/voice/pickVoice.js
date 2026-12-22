// Which device voice may read a language. No match means that language stays silent.

const PREFERRED = { vi: 'vi-vn', en: 'en-us' };
const tag = (voice) => String(voice?.lang ?? '').toLowerCase().replace(/_/g, '-');

export function pickVoice(list, lang) {
  // localService false means the text would be sent to an online speech service: never.
  const matches = list.filter((v) => v.localService !== false && (tag(v) === lang || tag(v).startsWith(`${lang}-`)));
  return matches.find((v) => tag(v) === PREFERRED[lang]) ?? matches[0] ?? null;
}
