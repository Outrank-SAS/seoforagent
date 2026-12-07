import saved from './tool-examples.json';
import type { ToolArgs } from './tools';

export interface ToolExample {
  args: ToolArgs;
  response: Record<string, unknown>;
  note?: string;
}

export const TOOL_EXAMPLES = saved as unknown as Record<string, ToolExample>;
