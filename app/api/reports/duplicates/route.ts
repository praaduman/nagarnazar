
import { z } from "zod";
import { handle, json, readJson } from "@/lib/http";
import { getCurrentUser } from "@/lib/server-auth";
import {
  findPotentialDuplicates,
  saveReportEmbedding,
} from "@/lib/server/repositories/report-repository";
import {
  cosineSimilarity,
  generateImageEmbedding,
  parseEmbedding,
} from "@/lib/server/image-embedding";

export const dynamic = "force-dynamic";

export const POST = handle(async (req: Request) => {
  const user = await getCurrentUser();

  if (!user) {
    return json({ error: "Please log in first." }, 401);
  }

  const input = z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    category: z.string().min(1),
    photo: z.string().max(650000).optional(),
  }).parse(await readJson(req));

  const incomingEmbedding = await generateImageEmbedding(input.photo);

  const reports = await findPotentialDuplicates(input);

  const scored = await Promise.all(
    reports.map(async (report) => {
      let candidateEmbedding = parseEmbedding(report.image_embedding);

      if (!candidateEmbedding && report.photo_url) {
        try {
          candidateEmbedding = await generateImageEmbedding(
            report.photo_url
          );

          if (candidateEmbedding) {
            await saveReportEmbedding(
              report.id,
              candidateEmbedding
            );
          }
        } catch (error) {
          console.error(
            `Could not embed existing report ${report.id}:`,
            error
          );
        }
      }

      const imageSimilarity =
        incomingEmbedding && candidateEmbedding
          ? Math.round(
              cosineSimilarity(
                incomingEmbedding,
                candidateEmbedding
              ) * 100
            )
          : null;

      const locationScore = Math.max(
        0,
        100 * (1 - report.distance_meters / 50)
      );

      const duplicateScore =
        imageSimilarity === null
          ? Math.round(locationScore)
          : Math.round(
              imageSimilarity * 0.65 + locationScore * 0.35
            );

      return {
        id: report.id,
        category: report.category,
        description: report.description,
        distance_meters: report.distance_meters,
        image_similarity_score: imageSimilarity,
        duplicate_score: duplicateScore,
      };
    })
  );

  return json({
    potentialDuplicates: scored,
    imageEmbedding: incomingEmbedding,
  });
});
