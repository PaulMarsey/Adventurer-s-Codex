import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { buildDescribeMessage, parseDescription, SYSTEM_PROMPT, type Description, type DescribeInput } from './describe';
import { appStorage } from './storage';

/**
 * The AI area helper talks straight to Anthropic's API with the DM's own key.
 * The key is saved on this device only, in its own store, so it never ends
 * up in a backup file.
 */

export const AI_MODELS = [
  { id: 'claude-sonnet-5-5', label: 'Sonnet 5.5', note: 'Best balance of quality and speed. About a penny per description.' },
  { id: 'claude-haiku-5-5', label: 'Haiku 5.5', note: 'Fastest and cheapest.' },
  { id: 'claude-opus-5-5', label: 'Opus 5.5', note: 'Richest writing, but slower and costs more than Sonnet.' },
] as const;

export type AiModel = (typeof AI_MODELS)[number]['id'];

interface AiSettings {
  apiKey: string;
  model: AiModel;
  setApiKey: (key: string) => void;
  setModel: (model: AiModel) => void;
}

export const useAiSettings = create<AiSettings>()(
  persist(
    (set) => ({
      apiKey: '',
      model: 'claude-sonnet-5-5',
      setApiKey: (apiKey) => set({ apiKey: apiKey.trim() }),
      setModel: (model) => set({ model }),
    }),
    {
      name: 'adventurers-codex-ai',
      version: 1,
      storage: createJSONStorage(() => appStorage),
      partialize: (s) => ({ apiKey: s.apiKey, model: s.model }),
    },
  ),
);

export class AiError extends Error {}

const API_URL = 'https://api.anthropic.com/v1/messages';

/** Keep descriptions quick: low effort, and no up-front thinking where the model allows it. */
function speedSettings(model: AiModel): Record<string, unknown> {
  if (model === 'claude-sonnet-5-5') return { thinking: { type: 'between_tools' }, output_config: { effort: 'low' } };
  if (model === 'claude-haiku-5-5') return { thinking: { type: 'disabled' }, output_config: { effort: 'low' } };
  return { output_config: { effort: 'low' } };
}

async function callClaude(opts: {
  apiKey: string;
  model: AiModel;
  system?: string;
  message: string;
  maxTokens: number;
  signal?: AbortSignal;
}): Promise<string> {
  if (!opts.apiKey) throw new AiError('Add your Claude API key in AI settings first.');
  let response: Response;
  try {
    response = await fetch(API_URL, {
      method: 'POST',
      signal: opts.signal,
      headers: {
        'content-type': 'application/json',
        'x-api-key': opts.apiKey,
        'anthropic-version': '2023-06-01',
        // Lets the web app call the API directly from the browser.
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: opts.model,
        max_tokens: opts.model === 'claude-opus-5-5' ? opts.maxTokens * 3 : opts.maxTokens,
        ...(opts.system ? { system: opts.system } : {}),
        messages: [{ role: 'user', content: opts.message }],
        ...speedSettings(opts.model),
      }),
    });
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') throw e;
    throw new AiError('Couldn’t reach Anthropic. Check your internet connection and try again.');
  }

  if (!response.ok) {
    let detail = '';
    try {
      detail = (await response.json())?.error?.message ?? '';
    } catch {
      // no JSON body
    }
    if (response.status === 401 || response.status === 403) {
      throw new AiError('Anthropic didn’t accept that API key. Check it in AI settings.');
    }
    if (/credit|balance|billing/i.test(detail)) {
      throw new AiError('Your Anthropic account is out of credit. Add some at console.anthropic.com, then try again.');
    }
    if (response.status === 429 || response.status === 529 || response.status >= 500) {
      throw new AiError('Anthropic is busy right now. Try again in a moment.');
    }
    throw new AiError(detail ? `Anthropic said: ${detail}` : `The request failed (error ${response.status}).`);
  }

  const data = await response.json();
  const text = (data?.content ?? [])
    .filter((b: { type?: string }) => b?.type === 'text')
    .map((b: { text?: string }) => b.text ?? '')
    .join('')
    .trim();
  if (!text) throw new AiError('The AI returned an empty answer. Try again.');
  return text;
}

export async function describePlace(input: DescribeInput, signal?: AbortSignal): Promise<Description> {
  const { apiKey, model } = useAiSettings.getState();
  const text = await callClaude({
    apiKey,
    model,
    system: SYSTEM_PROMPT,
    message: buildDescribeMessage(input),
    maxTokens: input.length === 'long' ? 1400 : 900,
    signal,
  });
  return parseDescription(text);
}

/** A tiny request to confirm the key and model work. */
export async function testConnection(apiKey: string, model: AiModel): Promise<void> {
  await callClaude({ apiKey, model, message: 'Reply with the single word: ready', maxTokens: 64 });
}
