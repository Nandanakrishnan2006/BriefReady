import { useState, useRef, useEffect } from "react";
import { Copy as Icon } from "lucide-react";
export default function Copy({ text, label }: { text: string; label: string }) {
  const [copied, set] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <>
      <button
        type="button"
        className="copy"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            set(text);
            clearTimeout(timer.current);
            timer.current = window.setTimeout(() => set(null), 2200);
          } catch {
            dialog.current?.showModal();
            dialog.current?.querySelector("textarea")?.select();
          }
        }}
      >
        <Icon />
        <span aria-live="polite">{copied === text ? "Copied!" : label}</span>
      </button>
      <dialog ref={dialog} aria-label="Copy manually">
        <h2>Copy manually</h2>
        <p>
          Clipboard access is unavailable. Press Ctrl+C or ⌘C, or long-press and
          choose Copy.
        </p>
        <textarea
          aria-label="Text to copy"
          rows={8}
          readOnly
          value={text}
          onFocus={(e) => e.currentTarget.select()}
        />
        <button onClick={() => dialog.current?.close()}>Close</button>
      </dialog>
    </>
  );
}
