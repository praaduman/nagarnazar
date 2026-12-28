
const AI_SERVICE_URL = process.env.AI_SERVICE_URL;
const AI_SERVICE_API_KEY = process.env.AI_SERVICE_API_KEY;

export type AIDetection = {
  class: string;
  confidence: number;
  box: [number, number, number, number];
  area_ratio: number;
};

export type AIResult = {
  detections: AIDetection[];
  total_area_ratio: number;
  severity: "None" | "Low" | "Medium" | "High";
  image_width: number;
  image_height: number;
};

export async function analyzeRoadImage(
  image: File | Blob
): Promise<AIResult> {
  if (!AI_SERVICE_URL) {
    throw new Error("AI_SERVICE_URL is not configured.");
  }

  if (!AI_SERVICE_API_KEY) {
    throw new Error("AI_SERVICE_API_KEY is not configured.");
  }

  const formData = new FormData();
  formData.append("file", image, "report-image.jpg");

  const response = await fetch(
    `${AI_SERVICE_URL.replace(/\/+$/, "")}/predict`,
    {
      method: "POST",
      headers: {
        "x-api-key": AI_SERVICE_API_KEY,
      },
      body: formData,
      cache: "no-store",
    }
  );

  if (!response.ok) {
    throw new Error(`AI service failed: ${response.status}`);
  }

  return response.json();
}
