export type OllamaGenerateRequest = {
  model: string;
  prompt: string;
  stream?: boolean;
};

export function buildRagPrompt(context: string, question: string): string {
  const safeContext = context?.trim();
  return [
    "Você é um assistente que responde SOMENTE com base no contexto fornecido.",
    "Se a resposta não estiver no contexto, diga claramente: 'Não encontrei essa informação no contexto.'",
    "Seja direto e conciso.",
    "",
    "Contexto:",
    safeContext && safeContext.length > 0 ? safeContext : "(sem contexto relevante)",
    "",
    "Pergunta:",
    question.trim(),
  ].join("\n");
}

export async function* streamOllama(model: string, prompt: string): AsyncGenerator<string> {
  const body: OllamaGenerateRequest = { model, prompt, stream: true };
  const res = await fetch("http://localhost:11434/api/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok || !res.body) {
    throw new Error(`Ollama request failed: ${res.status} ${res.statusText}`);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let done = false;
  while (!done) {
    const { value, done: readerDone } = await reader.read();
    done = readerDone;
    if (value) {
      const chunk = decoder.decode(value, { stream: true });
      // Ollama streams NDJSON lines: { response: "text", done: bool }
      const lines = chunk.split(/\n+/).filter(Boolean);
      for (const line of lines) {
        try {
          const obj = JSON.parse(line);
          if (obj?.response) {
            yield obj.response as string;
          }
        } catch {
          // ignore partial lines
        }
      }
    }
  }
}


