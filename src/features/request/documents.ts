import { Unzip, UnzipInflate } from "fflate";

// Inflate only the Word body. Ignore relationships, embedded objects and macros.
function word(bytes: Uint8Array) {
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let length = 0,
    xml = "",
    complete = false,
    found = false;
  let entries = 0;
  const archive = new Unzip((entry) => {
    if (++entries > 2048)
      throw new DocumentError(
        "Too many DOCX parts. Paste the document text instead.",
      );
    if (entry.name !== "word/document.xml") return;
    if (found || Number(entry.originalSize) > 2000000) throw Error();
    found = true;
    entry.ondata = (error, chunk, final) => {
      if (error || (length += chunk.length) > 2000000) throw Error();
      xml += decoder.decode(chunk, { stream: !final });
      complete = final;
    };
    entry.start();
  });
  archive.register(UnzipInflate);
  for (let i = 0; i < bytes.length; i += 4096)
    archive.push(bytes.subarray(i, i + 4096), i + 4096 >= bytes.length);
  if (!complete || /<!DOCTYPE|<!ENTITY/i.test(xml)) throw Error();
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  const ns = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
  if (
    doc.documentElement.namespaceURI !== ns ||
    doc.querySelector("parsererror")
  )
    throw Error();
  const body = doc.getElementsByTagNameNS(ns, "body")[0];
  const parts: string[] = [];
  for (const el of Array.from(body.getElementsByTagNameNS(ns, "*"))) {
    switch (el.localName) {
      case "p":
        if (parts.length) parts.push("\n");
        break;
      case "t":
        parts.push(el.textContent ?? "");
        break;
      case "tab":
        parts.push("\t");
        break;
      case "cr":
      case "br":
        parts.push("\n");
    }
  }
  return parts.join("");
}
class DocumentError extends Error {}
async function pdf(bytes: Uint8Array, remaining: number) {
  const lib = await import("pdfjs-dist");
  lib.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.min.mjs",
    import.meta.url,
  ).href;
  const task = lib.getDocument({
    data: bytes,
    disableFontFace: true,
    useSystemFonts: false,
    useWasm: false,
    stopAtErrors: true,
  });
  const timeout = setTimeout(() => {
    void task.destroy();
  }, 20000);
  try {
    const doc = await task.promise;
    if (doc.numPages > 100)
      throw new DocumentError("Choose a PDF with at most 100 pages.");
    let text = "";
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      let line = "";
      for (const item of content.items) {
        if ("str" in item) line += item.str + (item.hasEOL ? "\n" : "");
        if (line.length + text.length > remaining)
          throw new DocumentError(
            "Combined text limit exceeded. Shorten the document.",
          );
      }
      if (!line.trim())
        throw new DocumentError(
          "A page has no extractable text. Scans and image-only pages need a text copy.",
        );
      text += (i === 1 ? "" : "\n") + line;
      page.cleanup();
    }
    return text;
  } finally {
    clearTimeout(timeout);
    await task.destroy();
  }
}
export async function documentText(file: File, remaining: number) {
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const text = /\.pdf$/i.test(file.name)
      ? await pdf(bytes, remaining)
      : word(bytes);
    if (text.includes("\0"))
      throw new DocumentError(
        "The document contains invalid text. Paste a clean text copy.",
      );
    if (!text.trim()) throw new DocumentError("No readable body text found.");
    if (text.length > remaining)
      throw new DocumentError(
        "Combined text limit exceeded. Shorten the document.",
      );
    return text;
  } catch (error) {
    if (error instanceof DocumentError) throw error;
    throw Error(
      "Cannot extract this document. Try an unencrypted text PDF, a standard DOCX or paste its text.",
    );
  }
}
