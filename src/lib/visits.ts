import { inject } from '@vercel/analytics';

/** True only in the build Vercel makes for the real site, so local runs and other people's copies count nothing. */
declare const __COUNT_VISITS__: boolean;

/** What may be counted: the page, never what comes after ? or #. A planned night lives after the #, and it stays in the browser. */
export const pageOnly = (url: string) => url.replace(/[?#].*$/, '');

/** Visitor counts, without cookies. Browsers that ask not to be tracked aren't counted at all. */
export function countVisits() {
  if (!__COUNT_VISITS__) return;
  const n = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (n.globalPrivacyControl || n.doNotTrack === '1') return;
  inject({ mode: 'production', beforeSend: (e) => ({ ...e, url: pageOnly(e.url) }) });
}
