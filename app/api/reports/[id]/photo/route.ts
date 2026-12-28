import { z } from "zod";
import { handle, json } from "@/lib/http";
import { getCurrentUser } from "@/lib/server-auth";
import { createSupabaseServerClient } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

type Ctx = {
  params: Promise<{ id: string }>;
};

export const GET = handle(async (_req: Request, { params }: Ctx) => {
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

  const { data, error } = await supabase
    .from("reports")
    .select("photo_url")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    return json({ error: "Report not found." }, 404);
  }

  return json({ photo_url: data.photo_url });
});
