import { useEffect, useRef, useState } from 'react';
import { ChatMarkdown } from './ChatMarkdown';

interface Props {
  /** The full text to render. While `streaming` is true the component
   *  reveals new content in word-group chunks rather than character-by-
   *  character; when `streaming` flips false the remainder is shown
   *  immediately so we never strand the user mid-paragraph. */
  text: string;
  /** Whether the upstream stream is still appending tokens to `text`. */
  streaming?: boolean;
  /** Roughly how many words to reveal per tick. Keep small for a natural
   *  thought-completion feel; tune up for very long answers. */
  wordsPerTick?: number;
  /** Tick interval in ms. Combine with `wordsPerTick` to control cadence. */
  tickMs?: number;
}

/** Word-group reveal of an assistant text part. Mimics natural thought
 *  completion: faster than a typewriter, slower than a hard dump, so the
 *  reader can track the agent's output in flow. */
export function ChunkedMarkdown({
  text,
  streaming = false,
  wordsPerTick = 3,
  tickMs = 45,
}: Props) {
  const [revealed, setRevealed] = useState(streaming ? 0 : text.length);
  const lastTextRef = useRef(text);

  // If the upstream text shrinks (rare — usually new message), reset.
  useEffect(() => {
    if (text.length < lastTextRef.current.length) {
      setRevealed(streaming ? 0 : text.length);
    }
    lastTextRef.current = text;
  }, [text, streaming]);

  // When streaming stops, snap to full text immediately so nothing is
  // hidden in the resolved state.
  useEffect(() => {
    if (!streaming) setRevealed(text.length);
  }, [streaming, text.length]);

  // Reveal loop — only runs while streaming and we're behind the buffer.
  useEffect(() => {
    if (!streaming) return;
    if (revealed >= text.length) return;
    const id = window.setTimeout(() => {
      setRevealed((prev) => {
        if (prev >= text.length) return prev;
        // Advance by N word boundaries (or to end of buffer).
        const slice = text.slice(prev);
        let i = 0;
        let words = 0;
        while (i < slice.length && words < wordsPerTick) {
          // Walk to the next whitespace, then over the whitespace.
          while (i < slice.length && !/\s/.test(slice[i])) i++;
          while (i < slice.length && /\s/.test(slice[i])) i++;
          words++;
        }
        return prev + Math.max(i, 1);
      });
    }, tickMs);
    return () => window.clearTimeout(id);
  }, [revealed, text, streaming, wordsPerTick, tickMs]);

  const visible = streaming ? text.slice(0, revealed) : text;

  return (
    <span className="block animate-[chunk-in_180ms_ease-out]">
      <ChatMarkdown text={visible} />
    </span>
  );
}
