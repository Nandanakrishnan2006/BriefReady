import { useEffect, useRef, useState } from "react";
import { preview, type Preview } from "../../validation/reply";
import type { Sample } from "../../types/project";
import type { EvidenceRef } from "../../types/source";
export function Reply({
  sample,
  pending,
  setPending,
  inspect,
  apply,
  open,
}: {
  sample: Sample;
  pending: Preview | null;
  setPending: (p: Preview | null) => void;
  inspect: (r: EvidenceRef) => void;
  apply: (p: Preview, ids: string[]) => void;
  open: number;
}) {
  const [text, setText] = useState(""),
    [error, warn] = useState(""),
    [busy, wait] = useState(false),
    [selection, select] = useState<string[]>([]),
    [notice, notify] = useState("");
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  const a = sample.analysis;
  const limits = a?.replyLimits ?? { reply: 4000, context: 24000 };
  const used = sample.sources?.reduce((n, s) => n + s.text.length, 0) ?? 0;
  const invalid =
    (sample.sources?.filter((s) => s.type === "client_reply").length ?? 0) >= 10
      ? "This session has reached ten replies. Copy the brief before starting another."
      : text.length > limits.reply || text.length + used > limits.context
        ? "Shorten the reply. The session limit is " +
          limits.context +
          " characters."
        : text.includes("\0") || (text && !text.trim())
          ? "Paste a readable reply."
          : "";
  async function submit() {
    if (!a || active.current || invalid || !text.trim() || pending) return;
    const controller = new AbortController();
    active.current = controller;
    wait(true);
    warn("");
    notify("");
    try {
      const res = await fetch("/api/analyze-reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sources: sample.sources, current: a, text }),
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(52000),
        ]),
      });
      const data = await res.json();
      if (controller.signal.aborted) return;
      if (!res.ok) {
        warn(
          typeof data?.error?.message === "string"
            ? data.error.message
            : "Reply analysis failed. Retry.",
        );
        return;
      }
      const p = preview.parse(data);
      if (p.baseId !== a.analysisId || p.source.text !== text) throw Error();
      select([]);
      setPending(p);
    } catch {
      if (!controller.signal.aborted)
        warn(
          "Unable to validate the reply. Your brief is unchanged. Please retry.",
        );
    } finally {
      if (active.current === controller) {
        active.current = null;
        wait(false);
      }
    }
  }
  function clear() {
    active.current?.abort();
    active.current = null;
    wait(false);
    setPending(null);
    select([]);
    warn("");
    setText("");
    notify("");
  }
  function commit(ids: string[]) {
    if (!pending) return;
    try {
      apply(pending, ids);
      clear();
      notify(
        ids.length + " updates applied. Review the revised project brief.",
      );
    } catch {
      warn(
        "This preview could not be applied. Dismiss it and analyse the reply again.",
      );
    }
  }
  return (
    <>
      <h2>Client Reply Loop</h2>
      <p>
        Received answers from your client? Paste their reply to resolve
        outstanding decisions and refine your project brief.
      </p>
      <small>
        {open} unresolved decisions · {text.length} / {limits.reply} characters
      </small>
      {!a && (
        <p>
          Use a live project request to analyse replies. Demo samples stay
          local.
        </p>
      )}
      <textarea
        aria-label="Client reply"
        className="reply-input"
        rows={6}
        style={{ fieldSizing: "content" }}
        disabled={!a || busy || !!pending}
        placeholder="Paste your client's response to the clarification questions here..."
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          warn("");
          notify("");
        }}
      />
      <div className="views">
        <button onClick={clear}>Clear</button>
        <button
          className="primary"
          aria-busy={busy}
          onClick={submit}
          disabled={!a || busy || !!pending || !text.trim() || !!invalid}
        >
          {busy ? "Analysing reply…" : "Analyse Reply"}
        </button>
      </div>
      <p role="status" className={error || invalid ? "missing" : ""}>
        {busy
          ? "Waiting for reply analysis. Clear to cancel."
          : invalid || error || notice}
      </p>
      {pending && (
        <div>
          <h3>Change Preview · not applied</h3>
          <p>
            {pending.source.name} · {pending.unchanged.length} unchanged ·{" "}
            {pending.remaining.length} still open if all applied
          </p>
          <small>
            Review meaning before applying. Conflicts stay unresolved. Changes
            to reviewed items reset their working status.
          </small>
          {!pending.changes.length && (
            <p>No supported requirement updates found.</p>
          )}
          {pending.changes.map((c) => {
            const old = a?.items.find((i) => i.id === c.target);
            const next = c.item.references[0];
            return (
              <div key={c.id} className="draft-section">
                <label>
                  <input
                    type="checkbox"
                    checked={selection.includes(c.id)}
                    onChange={(e) =>
                      select(
                        e.target.checked
                          ? [...selection, c.id]
                          : selection.filter((id) => id !== c.id),
                      )
                    }
                  />{" "}
                  <strong
                    className={
                      c.item.conflict
                        ? "missing"
                        : c.type === "Decision Resolved"
                          ? "confirmed"
                          : c.type === "Requirement Added"
                            ? "new-item"
                            : "unclear"
                    }
                  >
                    {c.type}
                  </strong>
                </label>
                <h3>{old?.title ?? c.item.title}</h3>
                <p>
                  Before ·{" "}
                  {old?.references[0] &&
                    sample.sources?.find(
                      (s) => s.id === old.references[0].sourceId,
                    )?.name}{" "}
                  {c.previous ?? (old ? "To Be Confirmed" : "Not listed")}
                </p>
                {old?.references[0] && (
                  <button onClick={() => inspect(old.references[0])}>
                    View original evidence
                  </button>
                )}
                <p>
                  After · {c.item.status} · {c.item.intent} · {c.item.title}
                </p>
                <blockquote>“{next.quote}”</blockquote>
                <button onClick={() => inspect(next)}>
                  View Evidence · {pending.source.name}
                </button>
                <p>{c.explanation}</p>
                {c.item.status !== "Confirmed" && <p>{c.item.question}</p>}
              </div>
            );
          })}
          {pending.languageIssues.map((i) => (
            <p key={i.id}>
              Language suggestion · {i.original} → {i.suggestion}
            </p>
          ))}
          <div className="views">
            <button
              disabled={!selection.length}
              onClick={() => commit(selection)}
            >
              Apply Selected Updates
            </button>
            <button
              disabled={
                !pending.changes.length && !pending.languageIssues.length
              }
              onClick={() => commit(pending.changes.map((c) => c.id))}
            >
              Apply All Eligible Updates
            </button>
            <button
              onClick={() => {
                setPending(null);
                warn("");
                select([]);
              }}
            >
              Dismiss Preview
            </button>
          </div>
        </div>
      )}
    </>
  );
}
