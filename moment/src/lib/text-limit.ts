/** Longest caption, in visible characters (CAM-10). */
export const CAPTION_MAX = 60;
/** The caption count appears from here. */
export const CAPTION_COUNT_FROM = 50;

/** Longest text message, in visible characters (CHAT-03). */
export const TEXT_MAX = 1000;
/** The text count appears from here. */
export const TEXT_COUNT_FROM = 900;

type Segmenter = { segment(input: string): Iterable<{ segment: string }> };
type SegmenterConstructor = new (
  locale?: string,
  options?: { granularity: 'grapheme' },
) => Segmenter;

const SegmenterImpl = (Intl as unknown as { Segmenter?: SegmenterConstructor }).Segmenter;
const segmenter = SegmenterImpl ? new SegmenterImpl(undefined, { granularity: 'grapheme' }) : null;

/**
 * Splits text into what a person sees as characters, so an emoji counts as one
 * (CAM-10). Where the engine has no `Intl.Segmenter`, falls back to code points,
 * which still keeps simple emoji as one.
 */
export function graphemes(text: string): string[] {
  if (segmenter) return Array.from(segmenter.segment(text), (s) => s.segment);
  return Array.from(text);
}

export function visibleLength(text: string): number {
  return graphemes(text).length;
}

/** Cuts text to `max` visible characters, never splitting an emoji. */
export function clampVisible(text: string, max: number): string {
  const parts = graphemes(text);
  return parts.length <= max ? text : parts.slice(0, max).join('');
}

/** A caption is one line (CAM-12): pasted line breaks become spaces. */
export function oneLine(text: string): string {
  return text.replace(/[\r\n]+/g, ' ');
}

/** Spaces-only text counts as nothing (CAM-11, CHAT-02). */
export function cleanOrNull(text: string): string | null {
  const trimmed = text.trim();
  return trimmed ? trimmed : null;
}
