import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";
import { AI_MODEL } from "./config";

// The one place Connect talks to Claude. The API key stays on the server (ANTHROPIC_API_KEY);
// without it, AI features are hidden (see aiConfigured).

export function aiConfigured(): boolean {
  return !!process.env.ANTHROPIC_API_KEY;
}

let client: Anthropic | null = null;
function anthropic(): Anthropic {
  // 30s per try, one retry: a draft is short, and the user is waiting on a spinner.
  client ??= new Anthropic({ timeout: 30_000, maxRetries: 1 });
  return client;
}

export type AiResult<T> = { ok: true; value: T } | { ok: false; message: string };

type Request = {
  system: string;
  prompt: string;
  /** Short writing needs little thinking; ranking gets a bit more. */
  effort: "low" | "medium";
  maxTokens: number;
};

/** Plain-text reply (drafts, briefs). */
export async function writeText({ system, prompt, effort, maxTokens }: Request): Promise<AiResult<string>> {
  return call(async () => {
    const response = await anthropic().messages.create({
      model: AI_MODEL,
      max_tokens: maxTokens,
      output_config: { effort },
      system,
      messages: [{ role: "user", content: prompt }],
    });
    if (response.stop_reason === "refusal") return refused();
    // Haiku 5.5 can start with thinking blocks: read the text blocks, not content[0].
    const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("").trim();
    if (!text) return empty();
    return { ok: true, value: text };
  });
}

/** A reply that must match a schema (ranking). */
export async function writeJson<S extends z.ZodType>(schema: S, { system, prompt, effort, maxTokens }: Request): Promise<AiResult<z.infer<S>>> {
  return call(async () => {
    const response = await anthropic().messages.parse({
      model: AI_MODEL,
      max_tokens: maxTokens,
      output_config: { effort, format: zodOutputFormat(schema) },
      system,
      messages: [{ role: "user", content: prompt }],
    });
    if (response.stop_reason === "refusal") return refused();
    if (response.parsed_output == null) return empty();
    return { ok: true, value: response.parsed_output as z.infer<S> };
  });
}

const refused = (): AiResult<never> => ({ ok: false, message: "Claude couldn't write this one. Try rewording what you asked for." });
const empty = (): AiResult<never> => ({ ok: false, message: "Claude didn't send anything back. Try again." });

async function call<T>(run: () => Promise<AiResult<T>>): Promise<AiResult<T>> {
  if (!aiConfigured()) return { ok: false, message: "AI drafting isn't set up on this server yet." };
  try {
    return await run();
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError || error instanceof Anthropic.InternalServerError) {
      return { ok: false, message: "Claude is busy right now. Try again in a minute." };
    }
    if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
      console.error("[ai] Anthropic rejected the API key", error.status);
      return { ok: false, message: "AI drafting isn't working right now. It's on our side, not yours." };
    }
    if (error instanceof Anthropic.APIConnectionError) {
      console.error("[ai] couldn't reach Anthropic", error.message);
      return { ok: false, message: "Couldn't reach Claude. Try again in a moment." };
    }
    // Anything else (billing, a bad request, an unexpected error) is ours to fix, not the user's.
    console.error("[ai] request failed", error instanceof Anthropic.APIError ? `${error.status} ${error.message}` : error);
    return { ok: false, message: "AI drafting isn't working right now. It's on our side, not yours." };
  }
}
