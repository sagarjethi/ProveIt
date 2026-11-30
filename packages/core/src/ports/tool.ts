import { z } from "zod";
import type { ToolSpec } from "./model.js";

/** What a tool returns to the model. `content` is plain text the model reads. */
export interface ToolResult {
  content: string;
  isError: boolean;
  /** Structured data for the event log and UI; never sent to the model. */
  data?: unknown;
}

export interface ToolContext {
  runId: string;
  /** Id of the agent (graph node instance) calling the tool. */
  agentId: string;
  signal?: AbortSignal;
}

/** A tool is defined once and offered to any model through any provider. */
export interface Tool<Input = unknown> {
  name: string;
  description: string;
  input: z.ZodType<Input>;
  run(input: Input, ctx: ToolContext): Promise<ToolResult>;
}

export function defineTool<Schema extends z.ZodType>(tool: {
  name: string;
  description: string;
  input: Schema;
  run(input: z.output<Schema>, ctx: ToolContext): Promise<ToolResult>;
}): Tool<z.output<Schema>> {
  return tool as Tool<z.output<Schema>>;
}

export function toToolSpec(tool: Tool): ToolSpec {
  const schema = z.toJSONSchema(tool.input) as Record<string, unknown>;
  delete schema["$schema"];
  return { name: tool.name, description: tool.description, inputSchema: schema };
}

/** Validates model-provided input before running; invalid input is returned as an error result. */
export async function runTool(tool: Tool, rawInput: unknown, ctx: ToolContext): Promise<ToolResult> {
  const parsed = tool.input.safeParse(rawInput);
  if (!parsed.success) {
    return {
      content: `Invalid input for ${tool.name}: ${z.prettifyError(parsed.error)}`,
      isError: true,
    };
  }
  try {
    return await tool.run(parsed.data, ctx);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { content: `${tool.name} failed: ${message}`, isError: true };
  }
}
