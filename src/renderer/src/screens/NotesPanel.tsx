import { useEffect, useMemo, useState } from "react";
import type { ReleaseNotes } from "../../../shared/ipc.js";
import { digits } from "../lib/digits.js";
import { formatDate } from "../lib/format.js";
import { sanitizeHtml } from "../lib/sanitize.js";

type Loaded = { status: "loading" } | { status: "error" } | { status: "done"; notes: ReleaseNotes | null };

// notes never change for a released version: fetch each one once per session
const cache = new Map<string, ReleaseNotes | null>();

/** Mojang's patch notes for the selected version: the Play screen at rest. */
export function NotesPanel({ version }: { version: string }): JSX.Element {
  const [loaded, setLoaded] = useState<Loaded>(() =>
    cache.has(version) ? { status: "done", notes: cache.get(version) ?? null } : { status: "loading" },
  );

  useEffect(() => {
    if (!version) return;
    if (cache.has(version)) {
      setLoaded({ status: "done", notes: cache.get(version) ?? null });
      return;
    }
    let stale = false;
    setLoaded({ status: "loading" });
    window.mcl
      .getReleaseNotes(version)
      .then((notes) => {
        cache.set(version, notes);
        if (!stale) setLoaded({ status: "done", notes });
      })
      .catch(() => {
        if (!stale) setLoaded({ status: "error" });
      });
    return () => {
      stale = true;
    };
  }, [version]);

  const notes = loaded.status === "done" ? loaded.notes : null;
  const body = useMemo(() => (notes ? sanitizeHtml(notes.bodyHtml) : ""), [notes]);

  if (!notes) {
    const message =
      loaded.status === "loading"
        ? `Loading the notes for ${version || "this version"}…`
        : loaded.status === "error"
          ? `Couldn’t load the notes for ${version}. Are you offline?`
          : `Mojang hasn’t published notes for ${version}.`;
    return (
      <section className="panel empty" aria-busy={loaded.status === "loading"}>
        {message}
      </section>
    );
  }

  const date = formatDate(notes.date);
  return (
    <article className="panel notes">
      <div className="notes__grid" style={notes.imageUrl ? undefined : { gridTemplateColumns: "1fr" }}>
        <div>
          <h2>{digits(notes.title)}</h2>
          {date && <p className="caption notes__date">Released {date}</p>}
          <div className="notes__body" dangerouslySetInnerHTML={{ __html: body }} />
        </div>
        {notes.imageUrl && <img className="notes__hero" src={notes.imageUrl} alt="" />}
      </div>
    </article>
  );
}
