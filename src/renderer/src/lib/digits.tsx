import { Fragment, type ReactNode } from "react";

/**
 * Pixelify Sans draws 2 like 8 and 5 like S, so "1.21.1" reads as "1.81.1". Any text set in the
 * display font goes through this: runs of digits get the reading font (see `.num` in base.css).
 */
export function digits(text: string): ReactNode {
  const parts = text.split(/(\d[\d.,]*%?)/);
  if (parts.length === 1) return text;
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <span className="num" key={i}>
        {part}
      </span>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  );
}
