import { X } from "lucide-react";
import { limits, type Attachment } from "../../types/source";
import Button from "../../components/Button";
export function attachment(file: File): Attachment {
  const ext = file.name.includes(".")
    ? file.name.split(".").pop()?.toUpperCase()
    : "";
  const badge =
    ext === "MARKDOWN"
      ? "MD"
      : ext === "TXT" ||
          ext === "MD" ||
          ext === "CSV" ||
          ext === "JSON" ||
          ext === "PDF" ||
          ext === "DOCX"
        ? ext
        : file.type.startsWith("image/") ||
            /^(PNG|JPE?G|GIF|WEBP|SVG|HEIC|BMP|AVIF)$/.test(ext ?? "")
          ? "IMG"
          : "OTHER";
  const readable =
    badge === "PDF" ||
    badge === "DOCX" ||
    (["TXT", "MD", "CSV", "JSON"].includes(badge) &&
      (!file.type ||
        file.type.startsWith("text/") ||
        [
          "application/json",
          "application/csv",
          "application/vnd.ms-excel",
          "application/octet-stream",
        ].includes(file.type)));
  return {
    id: crypto.randomUUID(),
    type: "attachment",
    file,
    filename: file.name,
    size: file.size,
    badge,
    status: readable ? "Ready to extract" : "Unsupported extraction",
  };
}
export async function extract(file: File, remaining: number) {
  if (/\.(pdf|docx)$/i.test(file.name)) {
    const { documentText } = await import("./documents");
    return documentText(file, remaining);
  }
  if (file.size > remaining * 4 + 3)
    throw Error("Too much text for the remaining character limit.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (
    bytes.some(
      (n) => n < 9 || (n > 10 && n < 13) || (n > 13 && n < 32) || n === 127,
    ) ||
    String.fromCharCode(...bytes.slice(0, 5)) === "%PDF-"
  )
    throw Error("Binary data detected. Choose a plain text file.");
  let text;
  try {
    text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(
      bytes,
    );
  } catch {
    throw Error("Choose a UTF-8 text file.");
  }
  if (!text.trim()) throw Error("No readable text found.");
  if (text.length > remaining)
    throw Error(
      "Exceeds the combined " +
        limits.characters.toLocaleString("en-US") +
        " character limit.",
    );
  return text;
}
function size(n: number) {
  return n < 1000
    ? n + " B"
    : n < 1e6
      ? (n / 1000).toFixed(1) + " KB"
      : (n / 1e6).toFixed(2) + " MB";
}
export function AttachmentSummary({
  item,
  remove,
  read,
  included,
  locked,
}: {
  item: Attachment;
  remove?: () => void;
  read?: () => void;
  included?: boolean;
  locked?: boolean;
}) {
  return (
    <div className="attachment">
      <span className="filetag" data-kind={item.badge}>
        {item.badge}
      </span>
      <div className="fileinfo">
        <strong>{item.filename}</strong>
        <p>
          {size(item.size)} · {item.status} ·{" "}
          {included === undefined
            ? item.text
              ? "Ready for analysis"
              : "Excluded"
            : included
              ? "Analysed"
              : "Excluded"}
        </p>
        {item.error && (
          <p role="alert" className="missing">
            {item.error}
          </p>
        )}
        {item.text && read && (
          <details>
            <summary>
              Preview extracted text · {item.text.length} characters
            </summary>
            <pre>{item.text}</pre>
          </details>
        )}
      </div>
      {read &&
        ["Ready to extract", "Extraction failed", "Extracting"].includes(
          item.status,
        ) && (
          <Button
            busy={item.status === "Extracting"}
            disabled={locked}
            onClick={read}
          >
            Extract Text
          </Button>
        )}
      {remove && (
        <button
          aria-label={"Remove " + item.filename}
          onClick={(e) => {
            const node = e.currentTarget.parentElement!;
            if (matchMedia("(prefers-reduced-motion: reduce)").matches)
              remove();
            else
              node.animate(
                [{ opacity: 1 }, { opacity: 0, transform: "translateX(6px)" }],
                130,
              ).onfinish = remove;
          }}
        >
          <X />
        </button>
      )}
    </div>
  );
}
