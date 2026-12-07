import type { RecipeDraft } from './recipe-from-text';

/** Reading text from photos needs the phone (ML Kit / Apple Vision); nothing on the web. */
export function PhotoImport(_: { onRead: (draft: RecipeDraft) => void }) {
  return null;
}
