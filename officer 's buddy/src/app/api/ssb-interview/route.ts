// Mock-interview endpoint (Loop 5d).
//
// Runs server side so the API key never reaches the browser. When no key is
// configured — which is the default for anyone who just clones this repo — the
// route falls back to the PIQ-derived scripted engine rather than failing, so
// the interview stage always works. The same fallback catches refusals and API
// errors: a rehearsal must never dead-end mid-interview.

import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import {
  buildSystemPrompt,
  isInterviewFinished,
  nextScriptedQuestion,
  recentHistory,
} from "@/modules/ssb/interview";
import type { InterviewMessage, PiqAnswers } from "@/modules/ssb/types";

export const runtime = "nodejs";

interface RequestBody {
  piq?: PiqAnswers;
  messages?: InterviewMessage[];
}

interface ReplyBody {
  question: string | null;
  source: "model" | "scripted";
  finished: boolean;
  /** Set when the model was attempted but could not be used. */
  notice?: string;
}

function scriptedReply(piq: PiqAnswers, messages: InterviewMessage[], notice?: string): ReplyBody {
  const question = nextScriptedQuestion(piq, messages);
  return {
    question,
    source: "scripted",
    finished: question === null || isInterviewFinished(piq, messages),
    ...(notice ? { notice } : {}),
  };
}

export async function POST(request: Request) {
  let body: RequestBody;
  try {
    body = (await request.json()) as RequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const piq = body.piq ?? {};
  const messages = Array.isArray(body.messages) ? body.messages : [];

  // Hard stop regardless of engine, so an LLM cannot run the interview forever.
  if (isInterviewFinished(piq, messages)) {
    return NextResponse.json<ReplyBody>({ question: null, source: "scripted", finished: true });
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json<ReplyBody>(
      scriptedReply(
        piq,
        messages,
        "Running the built-in interviewer. Set ANTHROPIC_API_KEY to have the questions follow up on your answers.",
      ),
    );
  }

  try {
    const client = new Anthropic();

    // The API needs an opening user turn; an interview that has not started yet
    // has no candidate message to send.
    const history: Anthropic.MessageParam[] = recentHistory(messages).map((m) => ({
      role: m.role === "interviewer" ? ("assistant" as const) : ("user" as const),
      content: m.content,
    }));
    if (history.length === 0 || history[0].role !== "user") {
      history.unshift({
        role: "user",
        content: "I am ready for my interview, sir.",
      });
    }

    const response = await client.beta.messages.create({
      model: "claude-opus-5",
      max_tokens: 1024,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: [
        {
          type: "text",
          text: buildSystemPrompt(piq),
          // The PIQ and instructions are identical across a whole interview.
          cache_control: { type: "ephemeral" },
        },
      ],
      messages: history,
    });

    if (response.stop_reason === "refusal") {
      return NextResponse.json<ReplyBody>(
        scriptedReply(piq, messages, "Switched to the built-in interviewer for this question."),
      );
    }

    const text = response.content
      .filter((block): block is Anthropic.Beta.BetaTextBlock => block.type === "text")
      .map((block) => block.text.trim())
      .join("\n")
      .trim();

    if (!text) {
      return NextResponse.json<ReplyBody>(
        scriptedReply(piq, messages, "Switched to the built-in interviewer for this question."),
      );
    }

    return NextResponse.json<ReplyBody>({
      question: text,
      source: "model",
      finished: false,
    });
  } catch (error) {
    // Never surface an API failure as a broken interview — fall back and say so.
    let notice = "Switched to the built-in interviewer after an API error.";
    if (error instanceof Anthropic.AuthenticationError) {
      notice = "ANTHROPIC_API_KEY was rejected, so the built-in interviewer is running instead.";
    } else if (error instanceof Anthropic.RateLimitError) {
      notice = "Rate limited, so the built-in interviewer is running for this question.";
    } else if (error instanceof Anthropic.APIError) {
      notice = `API error ${error.status}, so the built-in interviewer is running instead.`;
    }
    return NextResponse.json<ReplyBody>(scriptedReply(piq, messages, notice));
  }
}
