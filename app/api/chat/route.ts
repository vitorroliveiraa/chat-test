import { NextRequest } from "next/server";
import { buildRagPrompt, streamOllama } from "@/lib/ai";
import { retrieveRelevantContext } from "@/lib/rag";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const { message, useRag } = await req.json();
    if (typeof message !== "string" || message.trim().length === 0) {
      return new Response("Invalid message", { status: 400 });
    }

    let prompt: string;
    if (useRag) {
      const context = await retrieveRelevantContext(message, 3);
      prompt = buildRagPrompt(context, message);
    } else {
      prompt = message.trim();
    }

    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          for await (const token of streamOllama("llama3.2", prompt)) {
            controller.enqueue(encoder.encode(token));
          }
        } catch (err: any) {
          controller.enqueue(encoder.encode("\n[Erro ao consultar o modelo local]"));
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache",
      },
    });
  } catch (err) {
    return new Response("Bad Request", { status: 400 });
  }
}


