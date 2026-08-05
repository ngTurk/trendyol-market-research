import { NextResponse } from "next/server";
import { deleteKeyword, updateKeyword } from "../../../../modules/keywords/index";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json();

  const data: Parameters<typeof updateKeyword>[1] = {};
  if (typeof body.value === "string") data.value = body.value;
  if (typeof body.group === "string" || body.group === null) data.group = body.group;
  if (typeof body.maxResults === "number") data.maxResults = body.maxResults;
  if (typeof body.enabled === "boolean") data.enabled = body.enabled;

  try {
    const keyword = await updateKeyword(id, data);
    return NextResponse.json({ keyword });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    await deleteKeyword(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}
