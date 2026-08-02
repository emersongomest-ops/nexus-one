/**
 * Multi-round OpenRouter tool loop for completions + buffered stream (ADR-NX-039).
 * Max 2 rounds: tools on round 1, synthesis without tools on round 2.
 */

import type { AppConfig } from './config.js';
import {
  completeViaOpenRouter,
  type ChatTurn,
  type OpenRouterResult,
} from './openrouter.js';
import {
  executeToolPlan,
  type ToolCallRecord,
  type ToolPlanItem,
} from './tools.js';

export type ToolLoopResult = {
  answer: string;
  model: string;
  provider: 'openrouter';
  native_tool_plan: ToolPlanItem[];
  tool_rounds: number;
  tool_calls: ToolCallRecord[];
};

export type CompleteFn = (
  cfg: AppConfig,
  input: { messages: ChatTurn[]; model?: string; tools?: boolean },
) => Promise<OpenRouterResult>;

export async function completeWithToolLoop(
  cfg: AppConfig,
  input: {
    messages: ChatTurn[];
    citationCount: number;
    completeFn?: CompleteFn;
  },
): Promise<ToolLoopResult> {
  const complete = input.completeFn ?? completeViaOpenRouter;
  const first = await complete(cfg, {
    messages: input.messages,
    tools: true,
  });

  let answer = first.answer;
  let model = first.model;
  const native = first.native_tool_plan;
  let tool_rounds = 1;
  let tool_calls: ToolCallRecord[] = [];

  if (native.length > 0) {
    tool_calls = executeToolPlan(native, {
      citationCount: input.citationCount,
    });
    const summary = tool_calls
      .map((c) => `- ${c.name} [${c.status}]: ${c.result_summary}`)
      .join('\n');
    const second = await complete(cfg, {
      messages: [
        ...input.messages,
        {
          role: 'assistant',
          content: answer.trim() || '(requested allowlisted tools)',
        },
        {
          role: 'user',
          content: `Allowlisted tool results (round 2):\n${summary}\nRespond to the user using only these results.`,
        },
      ],
      tools: false,
    });
    answer = second.answer;
    model = second.model;
    tool_rounds = 2;
  }

  return {
    answer,
    model,
    provider: 'openrouter',
    native_tool_plan: native,
    tool_rounds,
    tool_calls,
  };
}
