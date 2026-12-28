import { z } from "zod";
import { handle, json, readJson } from "@/lib/http";
import { getCurrentUser } from "@/lib/server-auth";
import { createSupabaseServerClient } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (_req: Request, { params }: Ctx) => {
  const { id } = await params;

  const supabase = await createSupabaseServerClient();
  const { data: report, error } = await supabase
  .from("reports")
  .select("*")
  .eq("id", id)
  .is("deleted_at", null)
  .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!report) {
    return json({ error: "Report not found." }, 404);
  }

  return json({ report });
});

const patchSchema = z.object({
  status: z.enum(["open", "in_progress", "resolved"]),
});

export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const user = await getCurrentUser();

  if (!user) {
    return json({ error: "Please log in first." }, 401);
  }

  if (user.role !== "admin") {
    return json({ error: "Admin access required." }, 403);
  }

  const { id } = await params;
  const { status } = patchSchema.parse(await readJson(req));

  const supabase = await createSupabaseServerClient();

  const { data: existingReport, error: existingError } =
  await supabase
    .from("reports")
    .select("id")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();

if (existingError) {
  throw new Error(existingError.message);
}

if (!existingReport) {
  return json({ error: "Report not found." }, 404);
}

  const { error: updateError } = await supabase.rpc(
    "admin_update_report_status",
    {
      report_id: id,
      new_status: status,
    }
  );

  if (updateError) {
    throw new Error(updateError.message);
  }

  const { data: report, error: fetchError } = await supabase
    .from("reports")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (fetchError) {
    throw new Error(fetchError.message);
  }

  if (!report) {
    return json({ error: "Report not found." }, 404);
  }

  return json({ report });
});

export const DELETE = handle(
  async (_req: Request, { params }: Ctx) => {
    const user = await getCurrentUser();

    if (!user) {
      return json({ error: "Please log in first." }, 401);
    }

    if (user.role !== "admin") {
      return json({ error: "Admin access required." }, 403);
    }

    const { id } = await params;

    if (!z.string().uuid().safeParse(id).success) {
      return json({ error: "Invalid report ID." }, 400);
    }

    const supabase = await createSupabaseServerClient();

    const { error } = await supabase.rpc(
      "admin_soft_delete_report",
      {
        p_report_id: id,
      }
    );

    if (error) {
      if (
        error.message.includes("Report not found") ||
        error.message.includes("already deleted")
      ) {
        return json({ error: error.message }, 404);
      }

      console.error("Soft deletion failed:", error);

      throw new Error(error.message);
    }

    return json({
      success: true,
      deletedId: id,
    });
  }
);