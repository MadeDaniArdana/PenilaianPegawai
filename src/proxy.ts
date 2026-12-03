import { NextResponse, type NextRequest } from "next/server";

// Hanya mengarahkan yang belum login. Otorisasi sebenarnya ada di requireRole.
export function proxy(req: NextRequest) {
  if (req.cookies.getAll().some((c) => c.name.includes("authjs.session-token"))) return NextResponse.next();
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = { matcher: ["/((?!login|_next/static|_next/image|favicon.ico|logo-web.png).*)"] };
