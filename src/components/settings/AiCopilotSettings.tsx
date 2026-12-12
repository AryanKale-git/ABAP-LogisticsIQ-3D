import { Bot, KeyRound, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { clearLlmKey, getLlmKey, LLM_MODEL, setLlmKey } from '@/lib/llm';

/** Optional LLM copilot. The key stays in this tab's sessionStorage and is sent only to Anthropic. */
export function AiCopilotSettings() {
  const [has, setHas] = useState(() => !!getLlmKey());
  const [draft, setDraft] = useState('');

  return (
    <section className="rounded-xl border bg-card p-4" aria-labelledby="ai-copilot-title">
      <h2 id="ai-copilot-title" className="flex items-center gap-2 text-sm font-semibold">
        <Bot className="size-4 text-primary" aria-hidden="true" /> AI copilot (optional)
      </h2>
      <p className="mt-1 max-w-2xl text-xs text-muted-foreground">
        The command bar (Ctrl/Cmd+K) works fully offline. If you add your own Anthropic API key, questions the offline
        parser does not understand are answered by {LLM_MODEL} using a short summary of the current plan. The key is
        kept in this browser tab's session storage only: it is never saved to disk, never committed, and is sent only to
        the Anthropic API. Closing the tab forgets it. API usage is billed to your account.
      </p>
      {has ? (
        <div className="mt-3 flex items-center gap-3 text-xs">
          <span className="flex items-center gap-1.5 text-success">
            <KeyRound className="size-3.5" aria-hidden="true" /> Key set for this session
          </span>
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5"
            onClick={() => {
              clearLlmKey();
              setHas(false);
              toast('API key removed from this session');
            }}
          >
            <Trash2 className="size-3.5" /> Remove key
          </Button>
        </div>
      ) : (
        <form
          className="mt-3 flex max-w-xl gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!draft.trim()) return;
            setLlmKey(draft);
            setDraft('');
            setHas(true);
            toast.success('API key stored for this session only');
          }}
        >
          <label className="sr-only" htmlFor="llm-key">
            Anthropic API key
          </label>
          <input
            id="llm-key"
            type="password"
            autoComplete="off"
            spellCheck={false}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Anthropic API key (sk-ant-…)"
            className="h-8 flex-1 rounded-md border bg-background px-2 text-xs"
          />
          <Button size="sm" type="submit" disabled={!draft.trim()}>
            Use for this session
          </Button>
        </form>
      )}
    </section>
  );
}
