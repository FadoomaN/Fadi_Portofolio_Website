import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { authorizeAdmin, sameOrigin } from "@/lib/admin-auth";
import { readJsonObject } from "@/lib/http";
import { InputError, isUuid, readDevLogInput } from "@/lib/server/project-input";

const json = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });

const SAVE_ERRORS: Record<string, [message: string, status: number]> = {
  "23505": ["That log slug is already in use.", 409],
  P0002: ["The dev log or its project no longer exists. Refresh the page.", 404],
};

export async function GET(request: NextRequest) {
  const auth = await authorizeAdmin();
  if ("error" in auth) return json({ error: auth.error }, auth.status);
  const projectId = request.nextUrl.searchParams.get("projectId");
  if (!isUuid(projectId)) return json({ error: "Invalid project." }, 400);
  const { data, error } = await auth.supabase.from("project_dev_logs").select("*").eq("project_id", projectId).order("entry_date", { ascending: false }).order("created_at", { ascending: false });
  if (error) return json({ error: "Dev logs could not be loaded." }, 400);
  const ids = (data ?? []).map((entry) => entry.id);
  const result = ids.length ? await auth.supabase.from("project_devlog_blocks").select("*").in("devlog_id", ids).order("sort_order") : { data: [], error: null };
  if (result.error) return json({ error: "Dev log blocks could not be loaded. Apply the latest database migration." }, 400);
  return json({ entries: (data ?? []).map((entry) => ({ ...entry, blocks: (result.data ?? []).filter((block) => block.devlog_id === entry.id) })) });
}

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return json({ error: "Invalid request origin." }, 403);
  const auth = await authorizeAdmin();
  if ("error" in auth) return json({ error: auth.error }, auth.status);
  let input;
  try {
    input = readDevLogInput(await readJsonObject(request));
  } catch (reason) {
    return json({ error: reason instanceof InputError ? reason.message : "Invalid dev log." }, 400);
  }

  const { data: entry, error } = await auth.supabase.rpc("save_project_dev_log", {
    p_id: input.id, p_project_id: input.projectId, p_fields: input.fields, p_blocks: input.blocks,
  });
  if (error || !entry) {
    const [message, status] = SAVE_ERRORS[error?.code ?? ""]
      ?? ["The dev log could not be saved. Nothing was changed.", 503];
    return json({ error: message }, status);
  }
  revalidatePath("/");
  revalidatePath("/projects", "layout");
  return json({ ok: true, entry });
}

export async function DELETE(request: NextRequest) {
  if (!sameOrigin(request)) return json({ error: "Invalid request origin." }, 403);
  const auth = await authorizeAdmin();
  if ("error" in auth) return json({ error: auth.error }, auth.status);
  const id = request.nextUrl.searchParams.get("id");
  if (!isUuid(id)) return json({ error: "Invalid dev log." }, 400);
  const { error } = await auth.supabase.from("project_dev_logs").delete().eq("id", id);
  if (error) return json({ error: "The dev log could not be deleted." }, 400);
  revalidatePath("/");
  revalidatePath("/projects", "layout");
  return json({ ok: true });
}
