import Anthropic from '@anthropic-ai/sdk';
import type { ZodType } from 'zod';
import { config } from '../config.ts';

let client: Anthropic | null = null;
const anthropic = () => (client ??= new Anthropic({ apiKey: config.anthropic.apiKey() }));

/**
 * One research turn with Claude's server-side web search.
 * Handles `pause_turn` (long searches) by continuing the turn.
 */
export async function askWithSearch(system: string, prompt: string): Promise<string> {
  const messages: Anthropic.MessageParam[] = [{ role: 'user', content: prompt }];

  for (let i = 0; i < 4; i++) {
    const msg = await anthropic()
      .messages.stream({
        model: config.anthropic.model,
        max_tokens: 16000,
        system,
        messages,
        tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: config.anthropic.maxSearches }],
      })
      .finalMessage();

    if (msg.stop_reason === 'pause_turn') {
      messages.push({ role: 'assistant', content: msg.content });
      continue;
    }
    return msg.content
      .filter((b): b is Anthropic.TextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('\n');
  }
  throw new Error('Claude research did not finish');
}

/** Pulls the last ```json block (or bare object) out of a reply and validates it. */
export function parseJson<T>(text: string, schema: ZodType<T>): T {
  const fenced = [...text.matchAll(/```json\s*([\s\S]*?)```/g)].pop()?.[1];
  const raw = fenced ?? text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1);
  return schema.parse(JSON.parse(raw));
}

/** Ask, parse, and retry once with the validation error if the JSON is off. */
export async function askJson<T>(system: string, prompt: string, schema: ZodType<T>): Promise<T> {
  const first = await askWithSearch(system, prompt);
  try {
    return parseJson(first, schema);
  } catch (err) {
    const fix = `${prompt}\n\nYour previous answer could not be parsed (${(err as Error).message.slice(0, 400)}). Return only the corrected JSON block.`;
    return parseJson(await askWithSearch(system, fix), schema);
  }
}
