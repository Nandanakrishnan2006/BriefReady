import { useState, useRef, useEffect } from "react";
import { ArrowLeft, ScanText } from "lucide-react";
import type { Requirement, Sample } from "../../types/project";
import type { Attachment } from "../../types/source";
import { AttachmentSummary } from "../request/Attachments";
import { priorities } from "../../types/taxonomy";
import { Editor } from "./Editor";
import { Inspector } from "./Inspector";
import { draft, keyOf, type Reviews } from "./draft";
import { Checklist, Questions } from "./Tools";
import { Reply } from "./Reply";
import { Overview } from "./Overview";
import { readiness } from "./readiness";
import { applyReply } from "./apply";
import type { Preview } from "../../validation/reply";
import type { EvidenceRef } from "../../types/source";

function Card({
  item,
  inspect,
}: {
  item: Requirement;
  inspect: (item: Requirement) => void;
}) {
  return (
    <article className="box">
      <strong className={item.status.toLowerCase()}>● {item.status}</strong>
      {item.conflict && (
        <strong className="missing ml-3">Conflicting statements</strong>
      )}
      <h3>{item.title}</h3>
      {item.category && (
        <small className="block my-2">
          {item.category} · {item.intent}{" "}
          {item.status !== "Confirmed" && " · " + item.priority + " priority"}{" "}
          {!!item.references?.length &&
            " · Sources " +
              new Set(item.references.map((r) => r.sourceId)).size}
        </small>
      )}
      <p>
        {item.status === "Confirmed" && item.detail === item.quote
          ? "Exact source excerpt"
          : item.detail}
      </p>
      {item.reason && item.reason !== item.detail && <p>{item.reason}</p>}
      {item.status !== "Missing" && item.quote && (
        <>
          <blockquote>“{item.quote}”</blockquote>
          <button onClick={() => inspect(item)}>
            <ScanText />
            View Evidence
          </button>
          {item.references?.slice(1).map((ref, i) => (
            <button
              key={i}
              onClick={() =>
                inspect({
                  ...item,
                  quote: ref.quote,
                  evidence: ref,
                })
              }
            >
              View Evidence {i + 2}
            </button>
          ))}
        </>
      )}
      {item.priorityReason && (
        <details className="mt-2">
          <summary>Why this priority?</summary>
          <p>Suggested impact · {item.priorityReason}</p>
        </details>
      )}
      {item.status !== "Confirmed" && (
        <p className="mt-3 font-medium">{item.question}</p>
      )}
    </article>
  );
}

const views = [
  "Requirements",
  "Deliverables",
  "Questions",
  "Project brief",
  "Client reply",
];
export default function Results({
  sample: initial,
  files,
  back,
}: {
  sample: Sample;
  files: Attachment[];
  back: () => void;
}) {
  const [sample, update] = useState(initial);
  const [pending, preview] = useState<Preview | null>(null);
  const [previous, remember] = useState<number | null>();
  const [earlier, save] = useState<Record<string, EvidenceRef[]>>({});
  const [resolved, archive] = useState<string[]>([]);
  const [reviews, review] = useState<Reviews>({}),
    [actions, annotate] = useState<Reviews>({});
  const estimate = readiness(sample.items, reviews);
  const working = draft(sample, reviews, actions);
  const [status, setStatus] = useState(""),
    [category, setCategory] = useState(""),
    [priority, setPriority] = useState("");
  const categories = [
    ...new Set(sample.items.map((i) => i.category).filter(Boolean)),
  ];
  const visible = sample.items.filter(
    (i) =>
      (!status || status === i.status) &&
      (!category || category === i.category) &&
      (!priority || (i.status !== "Confirmed" && priority === i.priority)),
  );
  const [view, setView] = useState(0),
    [active, setActive] = useState(0),
    [proof, setProof] = useState<Requirement | null>(null);
  const sources = sample.sources
    ? [...sample.sources, ...(pending ? [pending.source] : [])]
    : [{ id: "original", name: "Original client request", text: sample.text }];
  const current = sources[active] ?? sources[0];
  function setPending(p: Preview | null) {
    preview(p);
    if (!p) {
      setActive(0);
      setProof(null);
    }
  }
  function inspectRef(ref: EvidenceRef) {
    inspect({
      status: "Confirmed",
      title: "Source excerpt",
      detail: "Source excerpt",
      quote: ref.quote,
      evidence: ref,
    });
  }
  function apply(p: Preview, ids: string[]) {
    const next = applyReply(sample, p, ids);
    const history = { ...earlier },
      nextReviews = { ...reviews },
      answered = [...resolved];
    for (const c of p.changes) {
      if (!ids.includes(c.id) || !c.target) continue;
      const old = sample.items.find((i) => i.id === c.target);
      if (!old) continue;
      history[c.target] = [
        ...(history[c.target] ?? []),
        ...(old.references ?? []),
      ];
      if (old.status !== "Confirmed" && c.item.status === "Confirmed")
        answered.push(old.question);
      delete nextReviews[c.target];
    }
    remember(estimate.score);
    save(history);
    archive(answered);
    review(nextReviews);
    update(next);
    setStatus("");
    setCategory("");
    setPriority("");
  }
  const quote = proof && proof.status !== "Missing" ? proof.quote : null;
  const first = sample.items.find((i) => i.status === "Confirmed");
  const complexity = sample.analysis?.overview.complexity;
  const source = useRef<HTMLElement>(null);
  useEffect(() => {
    const section = document.getElementById("generated");
    section?.focus({ preventScroll: true });
    section?.scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }, []);
  const start = proof?.evidence?.start ?? current.text.indexOf(quote ?? "");
  function inspect(item: Requirement) {
    const index = sources.findIndex(
      (s) => s.id === (item.evidence?.sourceId ?? "original"),
    );
    if (index < 0) return;
    setActive(index);
    setProof(item);
    requestAnimationFrame(() => {
      source.current?.focus({ preventScroll: true });
      source.current?.scrollIntoView({ block: "nearest" });
      source.current
        ?.querySelector("mark")
        ?.scrollIntoView({ block: "nearest" });
    });
  }
  return (
    <div className="results" id="generated" tabIndex={-1}>
      <div className="topline">
        <button onClick={back}>
          <ArrowLeft />
          Request
        </button>
        <span className="badge">
          {sample.analysis ? "Live Analysis" : "Demo Mode"}
        </span>
      </div>
      <small>Generated Brief</small>
      <h2 className="project">{sample.name}</h2>
      {sample.analysis && (
        <small>
          AI-suggested title and type · {sample.analysis.overview.projectType}
        </small>
      )}
      <p className="mb-6">{sample.objective}</p>
      {complexity && (
        <p className="mb-4">
          <span className="badge">
            AI complexity estimate · {complexity.level}
          </span>{" "}
          {complexity.reason}
        </p>
      )}
      <div className="panels">
        <aside ref={source} tabIndex={-1} className="box">
          <h2>{current.name}</h2>
          {sources.length > 1 && (
            <div
              className="views"
              role="group"
              aria-label="Analysed sources"
              style={{ overflowWrap: "anywhere" }}
            >
              {sources.map((s, i) => (
                <button
                  key={s.id}
                  aria-pressed={i === active}
                  onClick={() => {
                    setActive(i);
                    setProof(null);
                  }}
                >
                  {i + 1} · {s.name}
                </button>
              ))}
            </div>
          )}
          <p aria-live="polite">
            {quote ? (
              <>
                {current.text.slice(0, start)}
                <mark>{quote}</mark>
                {current.text.slice(start + quote.length)}
              </>
            ) : (
              current.text
            )}
          </p>
          <button
            aria-pressed={!!quote}
            onClick={() => (quote ? setProof(null) : first && inspect(first))}
            disabled={!first && !quote}
          >
            <ScanText />
            Proof Mode · {quote ? "On" : "Off"}
          </button>
          <small className="block">
            View Evidence checks exact wording in its source. Review the meaning
            yourself.
          </small>
          {files.length > 0 && (
            <div className="mt-5">
              <small>Source attachments</small>
              {files.map((item) => (
                <AttachmentSummary
                  item={item}
                  key={item.id}
                  included={sources.some((s) => s.id === item.id)}
                />
              ))}
            </div>
          )}
        </aside>
        <div className="min-w-0">
          <Overview
            items={sample.items.filter((i) => reviews[keyOf(i)] !== "Exclude")}
            result={estimate}
            previous={previous}
          />
          {!!resolved.length && (
            <details className="box">
              <summary>Resolved questions · {resolved.length}</summary>
              {resolved.map((q, i) => (
                <p key={i}>{q}</p>
              ))}
            </details>
          )}
          <button className="mb-3" onClick={() => setView(3)}>
            Edit, copy or download brief →
          </button>
          <Inspector
            issues={sample.analysis?.languageIssues ?? []}
            actions={actions}
            set={annotate}
            show={(i) =>
              inspect({
                status: "Unclear",
                quote: i.original,
                title: i.type,
                detail: i.explanation,
                priority: "Medium",
                question: "",
                evidence: {
                  sourceId: i.sourceId,
                  quote: i.original,
                  start: i.start,
                  end: i.end,
                },
              })
            }
          />

          <div role="group" aria-label="Analysis views" className="views">
            {views.map((v, i) => (
              <button
                key={v}
                aria-pressed={view === i}
                onClick={() => setView(i)}
              >
                {v}
              </button>
            ))}
          </div>
          <section hidden={view !== 0}>
            <div
              className="views mb-3"
              role="group"
              aria-label="Requirement filters"
            >
              <select
                aria-label="Status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="">All requirements</option>
                {["Confirmed", "Unclear", "Missing"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
              {categories.length > 0 && (
                <select
                  aria-label="Category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  <option value="">All categories</option>
                  {categories.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              )}
              <select
                aria-label="Priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
              >
                <option value="">All priorities</option>
                {priorities.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
              {(status || priority || category) && (
                <button
                  onClick={() => {
                    setStatus("");
                    setPriority("");
                    setCategory("");
                  }}
                >
                  Reset filters
                </button>
              )}
            </div>
            {!visible.length && <p>No matching requirements.</p>}
            {visible.map((item) => (
              <div key={keyOf(item)}>
                <Card item={item} inspect={inspect} />
                {earlier[keyOf(item)]?.map((ref, n) => (
                  <button key={n} onClick={() => inspectRef(ref)}>
                    View previous evidence {n + 1}
                  </button>
                ))}
                <div className="views">
                  <label>
                    Working brief{" "}
                    <select
                      aria-label={"Review " + item.title}
                      value={reviews[keyOf(item)] ?? ""}
                      onChange={(e) =>
                        review({ ...reviews, [keyOf(item)]: e.target.value })
                      }
                    >
                      <option value="">Use analysis</option>
                      {item.status === "Confirmed" && <option>Disputed</option>}
                      {item.status === "Confirmed" &&
                        (!item.intent || item.intent === "Required") && (
                          <option>Conditional</option>
                        )}
                      {item.status === "Confirmed" && (
                        <option>Needs clarification</option>
                      )}
                      <option>Exclude</option>
                    </select>
                  </label>
                </div>
              </div>
            ))}
          </section>
          {[
            <Checklist key="list" tasks={working.tasks} />,
            <Questions key="questions" questions={working.questions} />,
            <Editor
              key="brief"
              fields={working.fields}
              demo={!sample.analysis}
              restore={() => {
                review({});
                annotate({});
              }}
            />,
            <Reply
              key="reply"
              sample={sample}
              pending={pending}
              setPending={setPending}
              apply={apply}
              inspect={inspectRef}
              open={
                sample.items.filter(
                  (i) =>
                    reviews[keyOf(i)] !== "Exclude" &&
                    (i.status !== "Confirmed" || reviews[keyOf(i)]),
                ).length
              }
            />,
          ].map((child, i) => (
            <section className="box" key={child.key} hidden={view !== i + 1}>
              {child}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
