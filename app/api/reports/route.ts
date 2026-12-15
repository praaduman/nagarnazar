import { z } from "zod";
import { handle, json, readJson } from "@/lib/http";
import { CATEGORY_IDS } from "@/lib/categories";
import { getCurrentUser } from "@/lib/server-auth";
import { fetchReports, submitReport } from "@/lib/server/services/report-service";
import { createReportSchema } from "@/lib/server/validators/report-validator";

export const dynamic = "force-dynamic";

export const GET = handle(async (req: Request) => {
  const sp = new URL(req.url).searchParams;

  const filter = z
    .object({
      status: z.enum(["open", "in_progress", "resolved"]).optional(),
      category: z.enum(CATEGORY_IDS as [string, ...string[]]).optional(),
      roadId: z.string().optional(),
    })
    .parse({
      status: sp.get("status") ?? undefined,
      category: sp.get("category") ?? undefined,
      roadId: sp.get("roadId") ?? undefined,
    });

  const reports = await fetchReports({
    status: filter.status,
    category: filter.category,
  });

  return json({ reports });
});

export const POST = handle(async (req: Request) => {
  const user = await getCurrentUser();

  if (!user) {
    return json({ error: "Please log in first." }, 401);
  }
const inputSchema = createReportSchema.extend({
  imageEmbedding: z.array(z.number().finite()).length(512).nullable().optional(),
});

const input = inputSchema.parse(await readJson(req));

const report = await submitReport(
  user.id,
  input,
  input.imageEmbedding
);
  return json(
  {
    report: report.report,
    potentialDuplicates: report.potentialDuplicates,
  },
  201
);
});