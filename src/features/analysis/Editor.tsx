import { useState } from "react";
import Copy from "../../components/Copy";
import type { Draft } from "./draft";
type Edit = { base: string; heading: string; value: string };
function download(text: string, ext: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([text], { type: "text/plain;charset=utf-8" }),
  );
  link.download = "BriefReady." + ext;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
export function Editor({
  fields,
  restore,
  demo,
}: Pick<Draft, "fields"> & { restore: () => void; demo: boolean }) {
  const [edits, set] = useState<Record<string, Edit>>({}),
    [order, sort] = useState<string[]>([]),
    [hidden, hide] = useState<string[]>([]);
  const keys = [
    ...new Set([...order, ...Object.keys(fields), ...Object.keys(edits)]),
  ].filter((k) => !hidden.includes(k) && (k in fields || k in edits));
  const rows = keys.map((key) => {
    const original = fields[key] ?? "";
    const e = edits[key] ?? { value: original, heading: key, base: original };
    const edited = e.heading !== key || e.value !== original;
    const stale = !!edits[key] && e.base !== original;
    const update = (part: Partial<Edit>) =>
      set({ ...edits, [key]: { ...e, ...part } });
    const label =
      (e.heading.trim() || key) +
      (key === "Project title" && !edited && !demo ? " [Suggested]" : "") +
      (edited && ["Missing decisions", "Unclear requirements"].includes(key)
        ? " [To Be Confirmed]"
        : "") +
      (edited ? " [User edited · unverified]" : "") +
      (stale ? " [Review changed · To Be Confirmed]" : "");
    return { key, e, edited, stale, update, label };
  });
  function render(md = false) {
    const prefix = md ? "## " : "";
    const safe = (s: string) =>
      md
        ? s
            .replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;")
            .replaceAll("[", "\\[")
            .replaceAll("]", "\\]")
        : s;
    return [
      (md ? "# " : "") + "Project brief · " + (demo ? "Demo" : "Working draft"),
      ...rows
        .filter((r) => r.e.value.trim() || r.key !== "User notes")
        .map(
          ({ label, e }, i) =>
            prefix +
            (i + 1) +
            ". " +
            safe(label) +
            "\n" +
            (e.value.trim() ? safe(e.value) : "To Be Confirmed"),
        ),
    ].join("\n\n");
  }
  const move = (n: number, m: number) => {
    const next = [...keys];
    next.splice(m, 0, ...next.splice(n, 1));
    sort(next);
  };
  return (
    <>
      <h2>Project brief</h2>
      <p>
        Working copy · edits stay in this tab. Original evidence and readiness
        stay unchanged.
      </p>
      <div className="views">
        <Copy label="Copy Complete Brief" text={render()} />
        {["txt", "md"].map((ext) => (
          <button key={ext} onClick={() => download(render(ext === "md"), ext)}>
            Download {ext === "md" ? "Markdown" : "TXT"}
          </button>
        ))}
      </div>
      <details>
        <summary>Copy sections or restore draft</summary>
        <div className="views">
          {rows
            .filter((r) =>
              [
                "Confirmed scope",
                "Deliverables",
                "Client clarification questions",
                "Executive summary",
              ].includes(r.key),
            )
            .map((r) => (
              <Copy
                key={r.key}
                label={"Copy " + r.key}
                text={r.label + "\n" + (r.e.value || "To Be Confirmed")}
              />
            ))}
          <button
            onClick={() => {
              if (
                confirm(
                  "Restore the initial draft and clear all brief edits, review decisions and annotations?",
                )
              ) {
                set({});
                sort([]);
                hide([]);
                restore();
              }
            }}
          >
            Restore original brief
          </button>
          {hidden.map((k) => (
            <button key={k} onClick={() => hide(hidden.filter((v) => v !== k))}>
              Show {k}
            </button>
          ))}
        </div>
      </details>
      {rows.some((r) => r.stale) && (
        <p role="alert" className="missing">
          Review decisions changed. Reset affected sections to refresh their
          contents or reconcile edits manually.
        </p>
      )}
      {rows.map(({ key, e, update, edited, stale }, n) => (
        <section className="draft-section" key={key}>
          <strong>
            {n + 1}. {e.heading || key}
          </strong>
          {key === "Project title" && !demo && !edited && (
            <small> · AI suggestion</small>
          )}
          {edited && (
            <small className="unclear block">User edited · unverified</small>
          )}
          {stale && (
            <small className="missing block">
              Out of date · To Be Confirmed
            </small>
          )}
          <textarea
            aria-label={key}
            rows={Math.max(2, Math.min(12, e.value.split("\n").length + 1))}
            value={e.value}
            placeholder={
              key === "User notes"
                ? "Add notes or proposed changes"
                : "To Be Confirmed"
            }
            onChange={(ev) => update({ value: ev.target.value })}
          />
          <details>
            <summary>Section controls</summary>
            <label>
              Heading{" "}
              <input
                className="draft-heading"
                value={e.heading}
                onChange={(ev) => update({ heading: ev.target.value })}
              />
            </label>
            <div className="views">
              <button disabled={!n} onClick={() => move(n, n - 1)}>
                Move up
              </button>
              <button
                disabled={n === keys.length - 1}
                onClick={() => move(n, n + 1)}
              >
                Move down
              </button>
              <button
                onClick={() => {
                  const next = { ...edits };
                  delete next[key];
                  set(next);
                }}
              >
                Reset section
              </button>
              <button onClick={() => hide([...hidden, key])}>
                Remove section
              </button>
            </div>
          </details>
        </section>
      ))}
    </>
  );
}
