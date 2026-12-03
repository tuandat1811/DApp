/**
 * Lowercase without Vietnamese diacritics, for search: "Phở Bò" → "pho bo".
 * Lets people search without typing accents.
 */
export function foldText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}
