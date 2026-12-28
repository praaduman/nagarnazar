
import { handle, json } from "@/lib/http";
import { getCurrentUser } from "@/lib/server-auth";
import { createSupabaseServerClient } from "@/lib/supabase-server";

export const POST = handle(async (
  _req: Request,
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
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.rpc("admin_unmerge_report", {
    p_duplicate_id: id,
  });

  if (error) {
    return json({ error: error.message }, 400);
  }

  return json({ success: true });
});
