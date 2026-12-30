import { charge } from "../quota";
import { ApiError, GoogleGenAI } from "@google/genai";
import { setTimeout as pause } from "node:timers/promises";
import { z } from "zod";
import { wire } from "../../validation/analysis";
import { Failure } from "../errors";
import { instructions } from "./prompt";
import type { Provider } from "./provider";

const schema = z.toJSONSchema(wire);
delete schema.$schema;

function failure(error: unknown) {
  if (error instanceof Failure) return error;
  if (error instanceof SyntaxError) return new Failure("output");
  if (error instanceof TypeError && /fetch failed|network/i.test(error.message))
    return new Failure("geminiNetwork");
  if (error instanceof ApiError) {
    switch (error.status) {
      case 400:
        return new Failure(
          /API_KEY_INVALID|api key/i.test(error.message) ? "auth" : "model",
        );
      case 401:
        return new Failure("auth");
      case 403:
        return new Failure("access");
      case 404:
        return new Failure("model");
      case 429:
        return new Failure("geminiLimit");
      case 408:
      case 504:
        return new Failure("timeout");
      case 500:
      case 502:
      case 503:
        return new Failure("geminiBusy");
    }
  }
  return new Failure("geminiRequest");
}

export function gemini(model: string, apiKey: string): Provider {
  return async (sources, signal, task) => {
    try {
      const client = new GoogleGenAI({
        apiKey,
        vertexai: false,
        httpOptions: {
          retryOptions: { attempts: 1 },
        },
      });
      const generate = () => {
        charge(signal);
        return client.models.generateContent({
          model,
          contents: JSON.stringify({
            context: task?.context,
            sources: sources.map(({ id, type, text }) => ({ id, type, text })),
          }),
          config: {
            abortSignal: signal,
            systemInstruction: task?.instructions ?? instructions,
            responseMimeType: "application/json",
            responseJsonSchema: task?.schema ?? schema,
            maxOutputTokens: 8192,
          },
        });
        // Only retry an explicit transient server failure, within the route deadline.
      };
      const response = await generate().catch(async (error: unknown) => {
        if (signal.aborted || failure(error).code !== "geminiBusy") throw error;
        await pause(1000 + Math.random() * 500, undefined, { signal });
        signal.throwIfAborted();
        return generate();
      });
      const candidate = response.candidates?.[0];
      if (response.promptFeedback?.blockReason) throw new Failure("refused");
      if (candidate?.finishReason === "MAX_TOKENS")
        throw new Failure("truncated");
      if (!candidate?.finishReason) throw new Failure("output");
      if (candidate.finishReason !== "STOP") throw new Failure("refused");
      if (
        candidate.content?.parts?.some(
          (p) => !p.thought && typeof p.text !== "string",
        )
      )
        throw new Failure("output");
      const raw = candidate.content?.parts
        ?.filter((part) => !part.thought)
        .map((part) => part.text)
        .join("");
      if (!raw || Buffer.byteLength(raw) > 512000) throw new Failure("output");
      // Both providers go through candidates.safeParse in analyze before classification.
      return JSON.parse(raw);
    } catch (error) {
      throw signal.aborted ? new Failure("timeout") : failure(error);
    }
  };
}
