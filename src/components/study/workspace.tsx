import type { ReactNode } from "react";
import { Link, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  BookOpen,
  LayoutDashboard,
  FileText,
  ShieldCheck,
  GraduationCap,
  LogOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { leaveBrowser } from "@/lib/study/sessions.functions";
import { useState } from "react";
export function Workspace({
  children,
  title = "Your workspace",
}: {
  children: ReactNode;
  title?: string;
}) {
  const leave = useServerFn(leaveBrowser);
  const router = useRouter();
  const [error, setError] = useState("");
  async function exit() {
    if (
      !window.confirm(
        "Leave this browser? Your saved lessons will no longer be accessible here. Delete any sessions you do not want stored before leaving.",
      )
    )
      return;
    try {
      await leave();
      await router.invalidate();
    } catch {
      setError("Could not leave this browser. Please retry.");
    }
  }
  return (
    <div className="workspace">
      <aside className="side-nav">
        <div>
          <Link to="/" className="brand">
            <span className="brand-symbol">
              <BookOpen strokeWidth={1.7} />
            </span>
            Study AI
          </Link>
          <div className="brand-subtitle">A little curiosity goes a long way.</div>
        </div>
        <nav className="nav-section" aria-label="Main navigation">
          <Link to="/" activeOptions={{ exact: true }} activeProps={{ className: "active" }}>
            <LayoutDashboard />
            My sessions
          </Link>
          <Link to="/reports" activeProps={{ className: "active" }}>
            <FileText />
            Reports
          </Link>
          <Button
            variant="ghost"
            size="icon"
            className="mobile-leave"
            title="Leave this browser"
            aria-label="Leave this browser"
            onClick={exit}
          >
            <LogOut />
          </Button>
        </nav>
        <div className="nav-bottom">
          <div className="locale">
            <GraduationCap size={17} />
            <span>
              Made for curious minds
              <br />
              <span className="text-xs">UK secondary education</span>
            </span>
          </div>
          <Button variant="ghost" size="sm" onClick={exit}>
            <LogOut />
            Leave this browser
          </Button>
          {error && <p role="alert">{error}</p>}
        </div>
      </aside>
      <main className="main-area">
        <header className="top-bar">
          <span>{title}</span>
          <span className="privacy-badge">
            <ShieldCheck />
            Private to this browser
          </span>
        </header>
        {children}
      </main>
    </div>
  );
}
export function PrivacyNote() {
  return (
    <div className="privacy-note">
      <ShieldCheck />
      <p>
        Your lessons and reports are saved in Lovable Cloud. Teaching content passes through
        Lovable’s AI service to Anthropic, which may retain it. No added analytics. Anyone sharing
        this browser profile can see your lessons; clearing cookies loses access. Please don’t share
        personal information.
      </p>
    </div>
  );
}
export function LoadError() {
  return (
    <Workspace>
      <div className="page-body">
        <h1 className="display-heading">Your workspace couldn’t load</h1>
        <p className="intro-text">
          Your lessons have not been deleted. Please try again in the browser where you created
          them.
        </p>
        <Button className="mt-6" onClick={() => window.location.reload()}>
          Try again
        </Button>
      </div>
    </Workspace>
  );
}
