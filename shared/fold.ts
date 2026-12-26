/** Lower case without accents, so a search for "jose" finds "José". */
export const fold = (text: string): string =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
