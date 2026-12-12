/**
 * Optional AI copilot. Off unless the user pastes their own Anthropic API key in Settings.
 * The key lives in sessionStorage only (gone when the tab closes), is never persisted or
 * committed, and is sent only to the Anthropic API. The SDK is lazy-loaded, so the app ships
 * and works offline without it.
 */
const KEY = 'loadlens-llm-key';
export const LLM_MODEL = 'claude-opus-5-5';

export const getLlmKey = (): string | null => {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
};
export const setLlmKey = (key: string) => sessionStorage.setItem(KEY, key.trim());
export const clearLlmKey = () => sessionStorage.removeItem(KEY);

const SYSTEM = `You are the copilot inside LoadLens 3D, an educational demo for truck load planning, cold-chain logistics, green-corridor medical freight and inventory.
Answer the user's question about their current plan or the app in at most 120 words of plain text.
All values in the app are illustrative seed data, not real operations; say so if the user asks for clinical or regulatory decisions.
Units: metres, kg, INR (₹).`;

export class LlmError extends Error {}

/** One question about the current app state. `context` is a short text summary from the page. */
export async function askCopilot(question: string, context: string): Promise<string> {
  const apiKey = getLlmKey();
  if (!apiKey) throw new LlmError('No API key set. Add one in Settings to use the AI copilot.');
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  // Browser use is deliberate here: the key is the user's own, typed into this tab.
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
  try {
    const response = await client.beta.messages.create({
      model: LLM_MODEL,
      max_tokens: 2048,
      output_config: { effort: 'low' },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: SYSTEM,
      messages: [{ role: 'user', content: `Current app state:\n${context}\n\nQuestion: ${question}` }],
    });
    if (response.stop_reason === 'refusal') throw new LlmError('The model declined to answer this question.');
    const text = response.content
      .flatMap((b) => (b.type === 'text' ? [b.text] : []))
      .join('\n')
      .trim();
    return text || 'No answer returned.';
  } catch (e) {
    if (e instanceof LlmError) throw e;
    if (e instanceof Anthropic.AuthenticationError) throw new LlmError('The API key was rejected. Check it in Settings.');
    if (e instanceof Anthropic.RateLimitError) throw new LlmError('Rate limited. Try again in a moment.');
    if (e instanceof Anthropic.APIConnectionError) throw new LlmError('Could not reach the Anthropic API (offline?).');
    if (e instanceof Anthropic.APIError) throw new LlmError(`API error ${String(e.status)}: ${e.message}`);
    throw e;
  }
}
