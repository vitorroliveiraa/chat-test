"use client";

import { useRef, useState } from "react";

type Message = { role: "user" | "assistant"; content: string };

export default function ChatPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [useRag, setUseRag] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || loading) return;
    setInput("");
    const nextMessages: Message[] = [...messages, { role: "user", content: text }];
    setMessages(nextMessages);
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, useRag }),
      });
      if (!res.ok || !res.body) {
        throw new Error("Falha na requisição");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let assistantText = "";
      setMessages((curr) => [...curr, { role: "assistant", content: "" }]);

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        assistantText += chunk;
        setMessages((curr) => {
          const updated = curr.slice();
          updated[updated.length - 1] = { role: "assistant", content: assistantText };
          return updated;
        });
        containerRef.current?.scrollTo({ top: containerRef.current.scrollHeight });
      }
    } catch (err) {
      setMessages((curr) => [...curr, { role: "assistant", content: "[Erro ao gerar resposta]" }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#1e1e1e]">
      <header className="border-b border-[#2d2d2d] bg-[#1e1e1e] px-4 py-3">
        <h1 className="text-lg font-semibold text-[#d4d4d4]">Chat IA Local (Ollama + RAG)</h1>
        <div className="mt-2 flex items-center justify-between text-sm text-[#9da1a6]">
          <p>Modelo: llama3.2</p>
          <label className="flex items-center gap-2">
            <span>Usar RAG</span>
            <button
              type="button"
              onClick={() => setUseRag((v) => !v)}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${useRag ? "bg-blue-600" : "bg-[#3c3c3c]"}`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${useRag ? "translate-x-5" : "translate-x-1"}`}
              />
            </button>
          </label>
        </div>
      </header>

      <main className="flex-1">
        <div ref={containerRef} className="mx-auto max-w-3xl space-y-4 p-4 overflow-y-auto" style={{ maxHeight: "calc(100vh - 160px)" }}>
          {messages.length === 0 && (
            <div className="rounded-md border border-[#2d2d2d] bg-[#252526] p-4 text-sm text-[#9da1a6]">
              Faça uma pergunta sobre a Infortronics. O sistema usará contexto local via LanceDB.
            </div>
          )}

          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[80%] whitespace-pre-wrap rounded-lg px-3 py-2 text-sm shadow ${m.role === "user" ? "bg-blue-600 text-white" : "bg-[#252526] text-[#d4d4d4]"}`}>
                {m.content}
              </div>
            </div>
          ))}

          {loading && (
            <div className="text-sm text-[#9da1a6]">Digitando...</div>
          )}
        </div>
      </main>

      <form onSubmit={sendMessage} className="border-t border-[#2d2d2d] bg-[#1e1e1e]">
        <div className="mx-auto flex max-w-3xl gap-2 p-4">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Digite sua pergunta"
            className="flex-1 rounded-md border border-[#2d2d2d] bg-[#252526] px-3 py-2 text-sm text-[#d4d4d4] placeholder:text-[#9da1a6] focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          <button
            type="submit"
            disabled={loading}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            Enviar
          </button>
        </div>
      </form>
    </div>
  );
}


