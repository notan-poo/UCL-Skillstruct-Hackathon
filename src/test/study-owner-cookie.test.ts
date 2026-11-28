import { describe, expect, it } from "vitest";
import { ownerCookieOptions } from "@/lib/study/owner-cookie";

describe("Private browser credential cookies", () => {
  it("permits HTTPS embedded previews while keeping credentials HttpOnly and partitioned", () => {
    expect(ownerCookieOptions(new Request("https://study.example/"))).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: "none",
      partitioned: true,
      path: "/",
      maxAge: 31536000,
    });
  });

  it("uses the secure policy behind the HTTPS hosting proxy", () => {
    const request = new Request("http://localhost:8080/", {
      headers: { "x-forwarded-proto": "https" },
    });
    expect(ownerCookieOptions(request)).toMatchObject({
      secure: true,
      sameSite: "none",
      partitioned: true,
    });
  });

  it("retains working same-site cookies for local HTTP development", () => {
    expect(ownerCookieOptions(new Request("http://localhost:8080/"))).toMatchObject({
      httpOnly: true,
      secure: false,
      sameSite: "lax",
      partitioned: false,
    });
  });
});