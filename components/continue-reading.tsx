"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { globalLastReadKey, type LastRead } from "@/lib/reader-storage";

export default function ContinueReading() {
  const [lastRead, setLastRead] = useState<LastRead | null>(null);

  useEffect(() => {
    let storedRead: LastRead | null = null;

    try {
      const stored = localStorage.getItem(globalLastReadKey);
      if (stored) {
        const parsed = JSON.parse(stored) as Partial<LastRead>;
        if (parsed.slug && parsed.title && typeof parsed.progress === "number") {
          storedRead = {
            slug: parsed.slug,
            title: parsed.title,
            progress: Math.min(100, Math.max(0, Math.round(parsed.progress))),
            updatedAt: typeof parsed.updatedAt === "number" ? parsed.updatedAt : 0,
          };
        }
      }
    } catch {
      // Continue-reading history is optional when browser storage is unavailable.
    }

    const timer = window.setTimeout(() => setLastRead(storedRead), 0);
    return () => window.clearTimeout(timer);
  }, []);

  if (!lastRead) return null;

  return (
    <div className="resume-banner" role="status">
      <p><span>Continue where you left off</span><strong>{lastRead.title}</strong></p>
      <Link href={`/books/${lastRead.slug}`}>Open reader <span aria-hidden="true">→</span></Link>
    </div>
  );
}
