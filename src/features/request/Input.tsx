import {
  useRef,
  useState,
  useEffect,
  useLayoutEffect,
  type RefObject,
} from "react";
import {
  ArrowRight,
  Files,
  ShoppingBag,
  Smartphone,
  Building2,
  LockKeyhole,
  FileText,
  X,
  Paperclip,
  ChevronDown,
  Upload,
} from "lucide-react";
import dynamic from "next/dynamic";
import { AnalysisError } from "./AnalysisError";
import type { AnalysisSource } from "../../validation/request";
import { samples } from "../demo/samples";
import { loadDemo } from "../demo/loadDemo";
import type { Sample } from "../../types/project";
import { limits, type Attachment, type Source } from "../../types/source";
import { attachment, extract, AttachmentSummary } from "./Attachments";
import Button from "../../components/Button";
const Results = dynamic(() => import("../analysis/Results"), {
  loading: () => <p role="status">Opening your brief…</p>,
});

const icons = [ShoppingBag, Smartphone, Building2];
export default function Input({
  dirtyRef,
  providerName,
  enabled,
  limit,
}: {
  providerName: string;
  enabled: boolean;
  limit: number;
  dirtyRef: RefObject<boolean>;
}) {
  const [draft, setDraft] = useState(""),
    [files, setFiles] = useState<Attachment[]>([]);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [drag, setDrag] = useState(false);
  const [result, show] = useState<Sample | null>(null);
  const picker = useRef<HTMLDialogElement>(null),
    upload = useRef<HTMLInputElement>(null),
    area = useRef<HTMLTextAreaElement>(null);
  const active = useRef<AbortController | null>(null);
  const [retry, setRetry] = useState(false);
  const sources: Source[] = [
    { id: "original", type: "pasted", text: draft, status: "Original text" },
    ...files,
  ];
  const count = sources.reduce((n, s) => n + (s.text?.length ?? 0), 0);
  const usable = sources.some((s) => s.text?.trim());
  const reading = files.some((f) => f.status === "Extracting");
  const selected = samples.find((s) => s.text === draft);
  const demo = selected && !files.some((f) => f.text);
  const max = demo ? limits.characters : limit;
  useLayoutEffect(() => {
    dirtyRef.current = !!(files.length || draft || result);
    const node = area.current!;
    function resize() {
      node.style.height = "auto";
      node.style.height = node.scrollHeight + "px";
    }
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [files, draft, result, dirtyRef]);
  useEffect(() => {
    function stop(e: DragEvent) {
      if (e.dataTransfer?.types.includes("Files")) e.preventDefault();
    }
    function end(e: DragEvent) {
      stop(e);
      setDrag(false);
    }
    window.addEventListener("dragover", stop);
    window.addEventListener("drop", end);
    return () => {
      active.current?.abort();
      active.current = null;
      window.removeEventListener("dragover", stop);
      window.removeEventListener("drop", end);
    };
  }, []);
  function discard() {
    if (
      result &&
      !confirm("Discard generated results, checklist progress and edits?")
    )
      return false;
    active.current?.abort();
    active.current = null;
    setBusy(false);
    setRetry(false);
    show(null);
    setError("");
    return true;
  }
  function clear() {
    if (!discard()) return;
    setDraft("");
    setFiles([]);
    setDrag(false);
    area.current?.focus();
  }
  function add(list: FileList | null) {
    if (!list?.length || busy || reading) return;
    const chosen = Array.from(list);
    if (files.length + chosen.length > limits.count)
      return setError("Attach up to 5 files. Remove a file or select fewer.");
    if (chosen.some((f) => f.size > limits.file))
      return setError("Each file must be 10 MB or smaller.");
    if (
      [...files, ...chosen].reduce((sum, f) => sum + f.size, 0) > limits.total
    )
      return setError("Combined attachments cannot exceed 25 MB.");
    if (result && !discard()) return;
    setError("");
    setFiles([...files, ...chosen.map(attachment)]);
  }
  async function read(item: Attachment) {
    if (reading || busy || (result && !discard())) return;
    setError("");
    function patch(values: Partial<Attachment>) {
      setFiles((list) =>
        list.map((f) => (f.id === item.id ? { ...f, ...values } : f)),
      );
    }
    patch({ status: "Extracting", error: undefined });
    try {
      const text = await extract(item.file, limit - count);
      patch({ text, status: "Text extracted" });
    } catch (e) {
      patch({
        status: "Extraction failed",
        error: e instanceof Error ? e.message : "Unable to read this file.",
      });
    }
  }
  async function analyse() {
    if (active.current || reading) return;
    if (result) {
      document.getElementById("generated")?.scrollIntoView();
      return;
    }
    setError("");
    setRetry(false);
    if (demo && selected) {
      try {
        show(loadDemo(selected));
      } catch {
        setError("Sample unavailable. Try another sample.");
      }
      return;
    }
    if (!enabled) {
      setError(
        "Live analysis is not configured. Load a sample to explore Demo Mode.",
      );
      return;
    }
    const payload: AnalysisSource[] = [];
    if (draft.trim())
      payload.push({
        id: "original",
        type: "pasted_text",
        name: "Client request",
        text: draft,
        status: "original",
      });
    for (const f of files)
      if (f.status === "Text extracted" && f.text?.trim())
        payload.push({
          id: f.id,
          type: "document",
          name: f.filename,
          size: f.size,
          text: f.text,
          status: "extracted",
        });
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    try {
      const { live } = await import("./live");
      if (controller.signal.aborted) return;
      const data = await live(payload, limit, controller.signal);
      if (!controller.signal.aborted) show(data);
    } catch (e) {
      if (!controller.signal.aborted) {
        setRetry(true);
        setError(
          e instanceof AnalysisError
            ? e.message
            : "Connection interrupted or timed out. Please retry.",
        );
      }
    } finally {
      if (active.current === controller) {
        active.current = null;
        setBusy(false);
      }
    }
  }
  const invalid =
    count > max
      ? "Remove " + (count - max) + " characters to continue."
      : !usable && files.length
        ? "Paste a request or extract text from TXT, MD, CSV, JSON, PDF or DOCX. Other files are attached only."
        : draft && !usable
          ? "Enter more than spaces."
          : "";
  return (
    <>
      <section
        className={"composer box" + (drag ? " dragging" : "")}
        aria-label="Request workbench"
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes("Files")) {
            e.preventDefault();
            setDrag(true);
          }
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null))
            setDrag(false);
        }}
        onDrop={(e) => {
          if (!e.dataTransfer.types.includes("Files")) return;
          e.preventDefault();
          setDrag(false);
          add(e.dataTransfer.files);
        }}
      >
        {drag && (
          <div className="drop">
            <Upload />
            Drop your project documents here.
          </div>
        )}
        <div className="topline">
          <label htmlFor="request">
            <FileText />
            Client request
          </label>
          <span className="badge">
            {demo
              ? "Demo Mode"
              : enabled
                ? "Live Analysis"
                : "Live unavailable"}
          </span>
        </div>
        <textarea
          id="request"
          ref={area}
          aria-describedby="feedback count"
          aria-invalid={count > max}
          readOnly={busy || reading}
          value={draft}
          onChange={(e) => {
            if (discard()) setDraft(e.target.value);
          }}
          placeholder="Paste a client email, message or project description here..."
        />
        {files.length > 0 && (
          <div className="files">
            <small>
              Attached · {files.length} / 5 · Only extracted text is included
            </small>
            {files.map((item) => (
              <AttachmentSummary
                item={item}
                key={item.id}
                locked={reading || busy}
                read={() => read(item)}
                remove={
                  busy
                    ? undefined
                    : () => {
                        if (!discard()) return;
                        setFiles((list) =>
                          list.filter((f) => f.id !== item.id),
                        );
                        setError("");
                      }
                }
              />
            ))}
          </div>
        )}
        <div className="toolbar">
          <span id="count" title="Pasted and extracted characters">
            {count.toLocaleString("en-US")} / {max.toLocaleString("en-US")}
          </span>
          <button disabled={!draft && !files.length && !error} onClick={clear}>
            <X />
            Clear
          </button>
          <div className="utilities">
            <Button
              disabled={busy || reading}
              onClick={() => picker.current?.showModal()}
            >
              <Files />
              Load Sample
              <ChevronDown />
            </Button>
            <input
              type="file"
              multiple
              hidden
              ref={upload}
              onChange={(e) => {
                add(e.target.files);
                e.target.value = "";
              }}
            />
            <Button
              disabled={busy || reading}
              onClick={() => upload.current?.click()}
            >
              <Paperclip />
              Upload File
            </Button>
            <Button
              primary
              busy={busy}
              disabled={!usable || !!invalid || reading}
              onClick={analyse}
            >
              {busy
                ? "Analysing…"
                : retry
                  ? "Retry"
                  : result
                    ? "View brief"
                    : "Analyse Request"}
              <ArrowRight />
            </Button>
          </div>
        </div>
        <div
          role="status"
          id="feedback"
          className={error || invalid ? "missing" : ""}
        >
          {error ||
            invalid ||
            (busy
              ? `Waiting for ${providerName} analysis… This can take up to 45 seconds. Clear to cancel.`
              : selected && !files.some((f) => f.text)
                ? "Sample loaded · " + selected.name
                : usable
                  ? enabled
                    ? "Only pasted and extracted text will be analysed."
                    : "Configure live analysis or load a sample."
                  : "")}
        </div>
      </section>
      <p className="privacy">
        <LockKeyhole />
        Files remain in your browser. Live analysis sends request text and
        extracted document text to {providerName}. Reply analysis sends the
        reply and relevant project context to the same provider. Samples run
        locally. BriefReady keeps the draft in this tab without a document
        database. Avoid passwords, credentials and confidential personal
        information.
      </p>
      <dialog ref={picker} aria-labelledby="choose">
        <button
          className="float-right"
          aria-label="Close"
          onClick={() => picker.current?.close()}
        >
          <X />
        </button>
        <h2 id="choose">Load Sample</h2>
        <p className="my-3">Replaces your request, files and extracted text.</p>
        {samples.map((s, i) => {
          const Icon = icons[i];
          return (
            <button
              className="sample"
              key={s.name}
              onClick={() => {
                picker.current?.close();
                if (!discard()) return;
                setFiles([]);
                setDraft(s.text);
                area.current?.focus();
              }}
            >
              <Icon />
              {s.name}
              <ArrowRight />
            </button>
          );
        })}
      </dialog>
      {result && (
        <Results
          sample={result}
          files={files}
          back={() => area.current?.focus()}
        />
      )}
    </>
  );
}
