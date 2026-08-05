import { NextResponse } from "next/server";
import { createKeyword, listKeywords } from "../../../modules/keywords/index";

export async function GET() {
  const keywords = await listKeywords();
  return NextResponse.json({ keywords });
}

export async function POST(req: Request) {
  const body = await req.json();
  const value = typeof body.value === "string" ? body.value.trim() : "";
  if (!value) {
    return NextResponse.json({ error: "Keyword value is required." }, { status: 400 });
  }

  try {
    const keyword = await createKeyword({
      value,
      group: typeof body.group === "string" && body.group.trim() ? body.group.trim() : null,
      maxResults: typeof body.maxResults === "number" ? body.maxResults : undefined,
    });
    return NextResponse.json({ keyword }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}
