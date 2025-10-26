// Singleton for embedding pipeline (all-MiniLM-L6-v2)
let embeddingPipelinePromise: Promise<any> | null = null;

export async function getEmbeddingPipeline() {
  if (!embeddingPipelinePromise) {
    // Dynamic import to avoid bundling binary assets on the client
    const { pipeline } = await import("@xenova/transformers");
    embeddingPipelinePromise = pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2");
  }
  return embeddingPipelinePromise;
}

export async function embedText(text: string): Promise<number[]> {
  const extractor = await getEmbeddingPipeline();
  const output = await extractor(text, { pooling: "mean", normalize: true });
  // output.data is a Float32Array
  return Array.from(output.data as Float32Array);
}


