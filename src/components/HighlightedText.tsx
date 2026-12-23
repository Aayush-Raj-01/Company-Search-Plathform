import type { HighlightRange } from '../types/company.ts';

interface HighlightedTextProps {
  text: string;
  ranges: HighlightRange[];
}

export function HighlightedText({ text, ranges }: HighlightedTextProps) {
  if (!text || ranges.length === 0) {
    return <>{text}</>;
  }

  const parts: Array<{ key: string; content: string; highlighted: boolean }> =
    [];
  let cursor = 0;

  for (const range of ranges) {
    const start = Math.max(cursor, range.start);
    const end = Math.min(text.length, range.end);
    if (start > cursor) {
      parts.push({
        key: `t-${cursor}`,
        content: text.slice(cursor, start),
        highlighted: false,
      });
    }
    if (end > start) {
      parts.push({
        key: `h-${start}`,
        content: text.slice(start, end),
        highlighted: true,
      });
      cursor = end;
    }
  }

  if (cursor < text.length) {
    parts.push({
      key: `t-${cursor}`,
      content: text.slice(cursor),
      highlighted: false,
    });
  }

  return (
    <>
      {parts.map((part) =>
        part.highlighted ? (
          <mark key={part.key} className="search-highlight">
            {part.content}
          </mark>
        ) : (
          <span key={part.key}>{part.content}</span>
        ),
      )}
    </>
  );
}
