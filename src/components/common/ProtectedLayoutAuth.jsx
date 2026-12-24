"use client";

import { useEffect } from "react";
import { useAuthGuard } from "@/hooks/useAuthGuard";
import { useIntro } from "@/hooks/useIntro";
import PageNotAvailable from "./PageNotAvailable";
import { EdoxSplash } from "./EdoxLoader";
import { flySanta } from "@/lib/season";

export default function ProtectedLayoutAuth({ children }) {
  const { loading, authorized } = useAuthGuard();
  const { phase, skip } = useIntro(!loading && authorized);

  // Santa on 24 and 25 December, after login and after choosing a project
  useEffect(() => { if (authorized) flySanta(); }, [authorized]);

  if (loading) return <EdoxSplash />;

  if (!authorized) return <PageNotAvailable />;

  return (
    <>
      {children}
      {phase !== "done" && <EdoxSplash leaving={phase === "leave"} onSkip={skip} />}
    </>
  );
}
