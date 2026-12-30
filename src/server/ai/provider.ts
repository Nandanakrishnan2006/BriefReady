import { protect } from "../quota";
import { Failure } from "../errors";
import { openAI } from "./openai";
import type { AnalysisSource } from "../../validation/request";
import { gemini } from "./gemini";

function selected() {
  switch (process.env.LLM_PROVIDER) {
    case "gemini":
      return { name: "Google Gemini", create: gemini };
    case "openai":
      return { name: "OpenAI", create: openAI };
  }
}
export function providerName() {
  return selected()?.name ?? "the configured AI provider";
}
export function available() {
  return (
    !!selected() &&
    !!process.env.LLM_MODEL?.trim() &&
    !!process.env.LLM_API_KEY?.trim()
  );
}
export type Provider = (
  sources: AnalysisSource[],
  signal: AbortSignal,
  task?: {
    schema: Record<string, unknown>;
    instructions: string;
    context: unknown;
  },
) => Promise<unknown>;
export function configuredProvider(): Provider {
  const { LLM_MODEL, LLM_API_KEY } = process.env;
  const provider = selected();
  if (!provider || !available() || !LLM_MODEL || !LLM_API_KEY)
    throw new Failure("config");
  const run = provider.create(LLM_MODEL.trim(), LLM_API_KEY.trim());
  return (sources, signal, task) =>
    protect(
      sources.map((s) => s.text),
      () => run(sources, signal, task),
    );
}
