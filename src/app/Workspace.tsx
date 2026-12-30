"use client";
import { useState, useRef } from "react";
import { Plus, CircleHelp, Moon, Sun, X } from "lucide-react";
import Input from "../features/request/Input";
import Hero from "../features/request/Hero";
import Button from "../components/Button";

export default function Workspace({
  providerName,
  enabled,
  limit,
}: {
  providerName: string;
  enabled: boolean;
  limit: number;
}) {
  const [session, restart] = useState(0);
  const dirtyRef = useRef(false);
  const help = useRef<HTMLDialogElement>(null);
  function reset() {
    if (
      dirtyRef.current &&
      !confirm("Discard this request, files and any brief edits?")
    )
      return;
    dirtyRef.current = false;
    restart((i) => i + 1);
    window.scrollTo(0, 0);
    requestAnimationFrame(() =>
      document.getElementById("request")?.focus({ preventScroll: true }),
    );
  }
  function toggle() {
    const root = document.documentElement;
    root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
    try {
      localStorage.setItem("briefready:theme", root.dataset.theme);
    } catch {
      /* Private browsing may block storage. */
    }
  }
  return (
    <>
      <header>
        <div className="bar">
          <div className="brand">
            <svg
              width="33"
              height="34"
              viewBox="0 0 36 36"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M1 2h22l-6 8H1zM1 14h31l-6 8H1zM1 26h22l-6 8H1z" />
              <path d="M26 2h9l-6 8h-9zM26 26h9l-6 8h-9z" />
            </svg>
            BriefReady
          </div>
          <nav>
            <button
              aria-label="How It Works"
              onClick={() => help.current?.showModal()}
            >
              <CircleHelp />
              <span className="hidden sm:inline">How It Works</span>
            </button>
            <button aria-label="Toggle theme" onClick={toggle}>
              <Moon className="moon" />
              <Sun className="sun" />
            </button>
            <Button onClick={reset}>
              <Plus />
              New Brief
            </Button>
          </nav>
        </div>
      </header>
      <main>
        <Hero />
        <Input
          providerName={providerName}
          enabled={enabled}
          limit={limit}
          key={session}
          dirtyRef={dirtyRef}
        />
      </main>
      <dialog ref={help} aria-labelledby="help">
        <button
          className="float-right"
          aria-label="Close"
          onClick={() => help.current?.close()}
        >
          <X />
        </button>
        <h2 id="help">How It Works</h2>
        <ol className="list-decimal pl-5 space-y-3 my-5">
          <li>
            Paste a request or attach a supported document and extract text
            locally. Load a sample to explore the demo.
          </li>
          <li>
            Choose Analyse Request to review confirmed scope and open decisions.
            Exact samples without extracted text use local demo results.
          </li>
          <li>
            Use View Evidence to check each quote in the original request.
          </li>
          <li>
            Edit and copy your brief. Edits stay separate from client evidence.
          </li>
        </ol>
        <p>
          {enabled
            ? `Live analysis sends text to ${providerName}. The live badge indicates configuration only. Access and quota are checked on submission.`
            : "Live analysis is unavailable until configured."}{" "}
          Copy your work before leaving this tab.
        </p>
      </dialog>
    </>
  );
}
