import type { LanguageIssue } from "../../validation/analysis";
import type { Reviews } from "./draft";
export function Inspector({
  issues,
  actions,
  set,
  show,
}: {
  issues: LanguageIssue[];
  actions: Reviews;
  set: (value: Reviews) => void;
  show: (i: LanguageIssue) => void;
}) {
  return (
    <details className="box mb-4">
      <summary>Language &amp; Clarity Inspector · {issues.length}</summary>
      {!issues.length && <p>No language issues detected.</p>}
      {issues.map((i) => (
        <div className="draft-section" key={i.id}>
          <small>
            {i.type} · {i.impact}
          </small>
          <p>
            “{i.original}” → <strong>{i.suggestion}</strong>
          </p>
          <p>{i.explanation}</p>
          {i.manualConfirmation && (
            <p>Confirm the intended wording with the client.</p>
          )}
          <div className="views">
            <button onClick={() => show(i)}>View in Source</button>
            {actions[i.id] ? (
              <>
                <strong>{actions[i.id]}</strong>
                <button onClick={() => set({ ...actions, [i.id]: "" })}>
                  Undo
                </button>
              </>
            ) : (
              <>
                {!i.manualConfirmation && (
                  <button
                    onClick={() => set({ ...actions, [i.id]: "Applied" })}
                  >
                    Apply to Brief
                  </button>
                )}
                <button
                  onClick={() => set({ ...actions, [i.id]: "Dismissed" })}
                >
                  Dismiss Suggestion
                </button>
                <button onClick={() => set({ ...actions, [i.id]: "Clarify" })}>
                  Needs Client Clarification
                </button>
              </>
            )}
          </div>
        </div>
      ))}
    </details>
  );
}
