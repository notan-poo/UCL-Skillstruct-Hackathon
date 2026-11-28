// HTTPS previews run inside another site's frame. CHIPS keeps the credential
// available there without sharing it with other top-level sites.
export function ownerCookieOptions(request: Request) {
  const secure =
    new URL(request.url).protocol === "https:" ||
    request.headers.get("x-forwarded-proto") === "https";
  return {
    httpOnly: true,
    secure,
    sameSite: secure ? ("none" as const) : ("lax" as const),
    partitioned: secure,
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  };
}