
import { handle, json, readJson } from "@/lib/http";
import { getCurrentUser } from "@/lib/server-auth";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { z } from "zod";

const schema = z.object({
  primaryId: z.string().uuid(),
});

export const POST = handle(async (
  req: Request,
  context: { params: Promise<{ id: string }> }
) => {
  const user = await getCurrentUser();

  if (!user) {
    return json({ error: "Please log in first." }, 401);
  }

  if (user.role !== "admin") {
    return json({ error: "Admin access required." }, 403);
  }

  const { id } = await context.params;
  const { primaryId } = schema.parse(await readJson(req));

  if (id === primaryId) {
    return json(
      { error: "A report cannot be merged into itself." },
      400
    );
  }

  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.rpc("admin_merge_reports", {
    p_duplicate_id: id,
    p_primary_id: primaryId,
  });

  if (error) {
    return json({ error: error.message }, 400);
  }

  return json({ success: true });
});
