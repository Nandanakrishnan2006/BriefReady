import Copy from "../../components/Copy";
import type { Requirement } from "../../types/project";
import type { readiness } from "./readiness";
export function Overview({
  items,
  result,
  previous,
}: {
  items: Requirement[];
  result: ReturnType<typeof readiness>;
  previous?: number | null;
}) {
  const { score, status, critical, dimensions, resolved, blockers } = result;
  const confirmed = items.filter((i) => i.status === "Confirmed");
  const next = blockers[0];
  return (
    <section className="box">
      <h2>Estimated Brief Readiness</h2>
      <p aria-live="polite">
        <strong>
          {score !== null && score + "% · "}
          {status}
        </strong>
      </p>
      {score !== null && (
        <progress
          aria-label="Estimated brief completeness"
          value={score}
          max={100}
        />
      )}
      {previous != null && score !== null && (
        <p>
          Before last update {previous}% → now {score}%
        </p>
      )}
      <p>
        {resolved} resolved dimensions · {dimensions.length - resolved}{" "}
        unresolved · {critical} critical blockers
      </p>
      <div className="flex flex-wrap gap-3 my-3">
        {["Confirmed", "Unclear", "Missing"].map((s) => (
          <strong className={s.toLowerCase()} key={s}>
            {items.filter((i) => i.status === s).length} {s}
          </strong>
        ))}
      </div>
      <small>
        Evidence integrity ·{" "}
        {
          confirmed.filter((i) => i.quote && (i.references?.length || !i.id))
            .length
        }{" "}
        of {confirmed.length} confirmed with source references
      </small>
      <details>
        <summary>How readiness is calculated</summary>
        <p>
          Each analysed category counts once. Its highest impact sets the
          weight. Critical 4, High 3, Medium 2, Low 1. Confirmed items use
          Medium. Divide weighted points by total weight and multiply by 100.
        </p>
        <p>
          Resolved 1 · mixed ½ · open or conflicting 0. This estimates brief
          completeness only. Client approval and feasibility require separate
          review.
        </p>
        {dimensions.map((d) => (
          <p key={d.name}>
            {d.name} · {d.value} × {d.weight}
          </p>
        ))}
      </details>
      <details>
        <summary>Project blockers · {blockers.length}</summary>
        {blockers.map((b) => (
          <div key={b.id} className="draft-section">
            <small>
              {b.priority} · {b.id}
            </small>
            <p>{b.title}</p>
            <p>{b.reason}</p>
            <strong>{b.question}</strong>
          </div>
        ))}
      </details>
      <div className="draft-section">
        <strong>Next best action</strong>
        <p>{next?.question ?? "Review the draft with the client."}</p>
        {next && <Copy label="Copy next question" text={next.question} />}
      </div>
    </section>
  );
}
