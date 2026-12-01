const AI_SERVICE_URL = "http://127.0.0.1:8000";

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
  const formData = new FormData();
  formData.append("file", image);

  const response = await fetch(`${AI_SERVICE_URL}/predict`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    throw new Error(`AI service failed: ${response.status}`);
  }

  return response.json();
}