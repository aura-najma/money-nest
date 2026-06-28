import { NextRequest, NextResponse } from "next/server";

const APPS_SCRIPT_URL = process.env.APPS_SCRIPT_URL;

export async function POST(request: NextRequest) {
  try {
    if (!APPS_SCRIPT_URL) {
      return NextResponse.json(
        {
          ok: false,
          error: "APPS_SCRIPT_URL belum di-set di environment variables.",
          toast: {
            type: "error",
            title: "Backend belum tersambung",
            message: "Isi APPS_SCRIPT_URL di .env.local atau Vercel Environment Variables.",
          },
        },
        { status: 500 }
      );
    }

    const body = await request.json();

    const response = await fetch(APPS_SCRIPT_URL, {
      method: "POST",
      headers: {
        "Content-Type": "text/plain;charset=utf-8",
      },
      body: JSON.stringify(body),
      redirect: "follow",
      cache: "no-store",
    });

    const text = await response.text();

    try {
      const data = JSON.parse(text);
      return NextResponse.json(data, { status: response.ok ? 200 : 500 });
    } catch {
      return NextResponse.json(
        {
          ok: false,
          error: "Response dari Apps Script bukan JSON.",
          raw: text,
          toast: {
            type: "error",
            title: "Response error",
            message: "Apps Script mengembalikan response yang tidak bisa dibaca.",
          },
        },
        { status: 500 }
      );
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      {
        ok: false,
        error: message,
        toast: {
          type: "error",
          title: "Gagal",
          message,
        },
      },
      { status: 500 }
    );
  }
}
