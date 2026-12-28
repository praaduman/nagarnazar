
const EMBEDDING_DIMENSIONS = 512;


export async function generateImageEmbedding(
  image: string | null | undefined
): Promise<number[] | null> {
  if (!image) return null;

  const serviceUrl = process.env.AI_SERVICE_URL;
  const apiKey = process.env.AI_SERVICE_API_KEY;

  if (!serviceUrl) {
    throw new Error("AI_SERVICE_URL is not configured.");
  }

  if (!apiKey) {
    throw new Error("AI_SERVICE_API_KEY is not configured.");
  }

  const imageResponse = await fetch(image);

  if (!imageResponse.ok) {
    throw new Error("Could not read report image.");
  }

  const blob = await imageResponse.blob();

  const formData = new FormData();
  formData.append("file", blob, "report-image.jpg");

  const response = await fetch(
    `${serviceUrl.replace(/\/+$/, "")}/embed`,
    {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
      },
      body: formData,
      cache: "no-store",
    }
  );

  if (!response.ok) {
    throw new Error(`Image embedding failed: ${response.status}`);
  }

  const result = await response.json();

  if (
    result.dimensions !== EMBEDDING_DIMENSIONS ||
    !Array.isArray(result.embedding) ||
    result.embedding.length !== EMBEDDING_DIMENSIONS ||
    !result.embedding.every(
      (value: unknown) =>
        typeof value === "number" && Number.isFinite(value)
    )
  ) {
    throw new Error("Invalid image embedding received from AI service.");
  }

  return result.embedding as number[];
}

export function parseEmbedding(value: unknown): number[] | null {
  if (Array.isArray(value)) {
    return value.every(
      (item) => typeof item === "number" && Number.isFinite(item)
    ) && value.length === EMBEDDING_DIMENSIONS
      ? value
      : null;
  }

  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);

      if (
        Array.isArray(parsed) &&
        parsed.length === EMBEDDING_DIMENSIONS &&
        parsed.every(
          (item: unknown) =>
            typeof item === "number" && Number.isFinite(item)
        )
      ) {
        return parsed;
      }
    } catch {
      const parsed = value
        .replace(/^\[/, "")
        .replace(/\]$/, "")
        .split(",")
        .map(Number);

      if (
        parsed.length === EMBEDDING_DIMENSIONS &&
        parsed.every(Number.isFinite)
      ) {
        return parsed;
      }
    }
  }

  return null;
}

export function cosineSimilarity(
  a: number[],
  b: number[]
): number {
  if (a.length !== b.length || a.length === 0) return 0;

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] ** 2;
    normB += b[i] ** 2;
  }

  if (normA === 0 || normB === 0) return 0;

  return Math.max(
    0,
    Math.min(1, dot / (Math.sqrt(normA) * Math.sqrt(normB)))
  );
}
