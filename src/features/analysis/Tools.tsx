import { priorities } from "../../types/taxonomy";
import { useState } from "react";
import Copy from "../../components/Copy";
import { options, keyOf, type Draft } from "./draft";

export function Checklist({ tasks }: Pick<Draft, "tasks">) {
  const [done, set] = useState<string[]>([]);
  return (
    <>
      <h2>Deliverables</h2>
      <p role="status">
        {
          tasks.filter((t) =>
            done.includes(JSON.stringify([t.id, t.description, t.status])),
          ).length
        }{" "}
        of {tasks.length} complete
      </p>
      <small>
        Progress only. Completion does not indicate client approval.
      </small>
      {!tasks.some((t) => t.status === "Confirmed") && (
        <p>No confirmed deliverables.</p>
      )}
      {[
        "Confirmed",
        "Conditional",
        "Optional",
        "Proposed",
        "Awaiting Clarification",
      ].map((status) => {
        const group = tasks.filter((t) => t.status === status);
        return group.length ? (
          <div key={status}>
            <h3 className="mt-5">{status}</h3>
            {group.map(({ id: taskId, item, description, status }) => {
              const id = JSON.stringify([taskId, description, status]);
              return (
                <label key={id} className="row">
                  <input
                    type="checkbox"
                    checked={done.includes(id)}
                    onChange={(e) =>
                      set(
                        e.target.checked
                          ? [...done, id]
                          : done.filter((v) => v !== id),
                      )
                    }
                  />
                  <span>
                    <strong>{item.title}</strong>
                    <small className="block">
                      {taskId} · {keyOf(item)}
                    </small>
                    {item.title !== description && (
                      <span className="block">{description}</span>
                    )}
                    {item.references?.map((r) => (
                      <small className="block" key={r.sourceId + "-" + r.start}>
                        {r.sourceId} · “{r.quote}”
                      </small>
                    ))}
                  </span>
                </label>
              );
            })}
          </div>
        ) : null;
      })}
    </>
  );
}
export function Questions({ questions }: Pick<Draft, "questions">) {
  const [priority, p] = useState(""),
    [category, c] = useState("");
  const message =
    "Hi,\n\nBefore we finalise the project brief, could you please clarify the following?\n\n" +
    questions
      .map((q, n) => n + 1 + ". " + q.question + options(q))
      .join("\n\n") +
    "\n\nOnce these details are confirmed, we can finalise the project scope.";
  const [edit, set] = useState<{ base: string; value: string }>();
  const changed = edit && edit.base !== message;
  const value = edit?.value ?? message;
  const list = questions.filter(
    (q) =>
      (!priority || q.priority === priority) &&
      (!category || q.category === category),
  );
  return (
    <>
      <h2>Clarification questions</h2>
      {!questions.length ? (
        <p>No unresolved requirements.</p>
      ) : (
        <>
          {changed ? (
            <button onClick={() => set(undefined)}>
              Refresh from current decisions
            </button>
          ) : (
            <Copy label="Copy All Questions" text={value} />
          )}
          <details>
            <summary>Edit client message · all priorities</summary>
            <textarea
              aria-label="Client message"
              rows={9}
              value={value}
              onChange={(e) =>
                set({ base: edit?.base ?? message, value: e.target.value })
              }
            />
            <button onClick={() => set(undefined)}>
              Refresh from questions
            </button>
          </details>
          {changed && (
            <p className="unclear">
              Questions changed. Refresh the edited message before sharing.
            </p>
          )}
          <div className="views">
            <select
              aria-label="Question priority"
              value={priority}
              onChange={(e) => p(e.target.value)}
            >
              <option value="">All priorities</option>
              {priorities.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
            <select
              aria-label="Question category"
              value={category}
              onChange={(e) => c(e.target.value)}
            >
              <option value="">All categories</option>
              {[...new Set(questions.map((q) => q.category))].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </div>
          {!list.length && "No matching questions."}
          {list.map((q) => (
            <div className="row" key={q.id}>
              <div>
                <small>
                  Q{questions.indexOf(q) + 1} · {q.priority} priority ·
                  suggested
                </small>
                <p className="font-medium">{q.question}</p>
                <p className="whitespace-pre-line">{options(q)}</p>
                <details>
                  <summary>Why this matters · {q.category}</summary>
                  <p>{q.reason}</p>
                  <small>
                    {q.id} · {q.title}
                  </small>
                </details>
                <Copy label="Copy question" text={q.question + options(q)} />
              </div>
            </div>
          ))}
        </>
      )}
    </>
  );
}
