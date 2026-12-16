"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import Image from "next/image";
import Link from "next/link";
import type { ReaderTopic } from "@/lib/books";
import {
  defaultReaderSettings,
  globalLastReadKey,
  positionKey,
  settingsKey,
  type ReaderSettings,
  type SavedReadingPosition,
} from "@/lib/reader-storage";

type Props = {
  slug: string;
  bookTitle: string;
  author?: string;
  language?: string;
  topics: ReaderTopic[];
  children: ReactNode;
};

type ProgressControlProps = {
  placement: "top" | "bottom";
  progress: number;
  scrubbing: boolean;
  onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onPointerMove: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onPointerUp: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onPointerCancel: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onKeyDown: (event: ReactKeyboardEvent<HTMLDivElement>) => void;
};

type SettingsControlProps = {
  placement: "header" | "bottom";
  idPrefix: string;
  icon: string;
  includeFontControls: boolean;
  settings: ReaderSettings;
  open: boolean;
  onToggle: () => void;
  onChange: (next: ReaderSettings) => void;
};

const clampProgress = (value: number) => Math.min(100, Math.max(0, Math.round(value)));

function ReaderProgressControl({ placement, progress, scrubbing, ...handlers }: ProgressControlProps) {
  return (
    <div
      className={`reader-progress-control reader-progress-${placement}`}
      role="slider"
      aria-label="Reading progress"
      aria-orientation="horizontal"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={progress}
      aria-valuetext={`${progress}% read`}
      tabIndex={0}
      title="Click or drag to change reading position"
      data-scrubbing={scrubbing}
      {...handlers}>
      <div className="reader-progress-hit">
        <div className="reader-progress-track">
          <div className="reader-progress-fill" style={{ transform: `scaleX(${progress / 100})` }} />
          <span className="reader-progress-thumb" style={{ left: `${progress}%` }} />
        </div>
      </div>
    </div>
  );
}

function ReaderSettingsControl({ placement, idPrefix, icon, includeFontControls, settings, open, onToggle, onChange }: SettingsControlProps) {
  const label = includeFontControls ? "Reading settings" : "More reader settings";

  return (
    <div className={`reader-settings reader-settings-${placement}`}>
      <button
        className="reader-settings-trigger"
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={`${idPrefix}-settings-menu`}
        onClick={onToggle}>
        <span className="settings-type-icon">{icon}</span>
        <span>{label}</span>
        <span className="settings-chevron">{open ? "⌃" : "⌄"}</span>
      </button>
      {open && (
        <div className="reader-settings-menu" id={`${idPrefix}-settings-menu`} aria-label={label}>
          {includeFontControls && (
            <div className="font-controls" aria-label="Text size">
              <button type="button" aria-label="Decrease text size" disabled={settings.fontSize <= 14} onClick={() => onChange({ ...settings, fontSize: Math.max(14, settings.fontSize - 1) })}>A−</button>
              <span>{settings.fontSize}</span>
              <button type="button" aria-label="Increase text size" disabled={settings.fontSize >= 24} onClick={() => onChange({ ...settings, fontSize: Math.min(24, settings.fontSize + 1) })}>A+</button>
            </div>
          )}
          <button className="setting-toggle" type="button" aria-pressed={settings.lineHeight === 2.3} onClick={() => onChange({ ...settings, lineHeight: settings.lineHeight === 2.3 ? defaultReaderSettings.lineHeight : 2.3 })}>
            Line spacing <span>{settings.lineHeight === 2.3 ? "Relaxed" : "Comfortable"}</span>
          </button>
          <button className="setting-toggle" type="button" aria-pressed={settings.width === 1050} onClick={() => onChange({ ...settings, width: settings.width === 1050 ? defaultReaderSettings.width : 1050 })}>
            Page width <span>{settings.width === 1050 ? "Wide" : "Narrow"}</span>
          </button>
        </div>
      )}
    </div>
  );
}

export default function ReaderExperience({ slug, bookTitle, author, language, topics, children }: Props) {
  const [settings, setSettings] = useState<ReaderSettings>(defaultReaderSettings);
  const [progress, setProgress] = useState(0);
  const [savedPosition, setSavedPosition] = useState<SavedReadingPosition | null>(null);
  const [showResume, setShowResume] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [contentsOpen, setContentsOpen] = useState(false);
  const [topicQuery, setTopicQuery] = useState("");
  const [scrubbing, setScrubbing] = useState(false);
  const [activeTopicId, setActiveTopicId] = useState(topics[0]?.id ?? "");

  const restoring = useRef(false);
  const allowSaving = useRef(false);
  const scrubbingRef = useRef(false);
  const progressValueRef = useRef(0);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const filteredTopics = useMemo(() => {
    const term = topicQuery.trim().toLowerCase();
    if (!term) return topics;
    return topics.filter((topic) => topic.title.toLowerCase().includes(term) || topic.number.includes(term));
  }, [topics, topicQuery]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      let position: SavedReadingPosition | null = null;

      try {
        const storedSettings = localStorage.getItem(settingsKey(slug));
        if (storedSettings) {
          const parsed = JSON.parse(storedSettings) as Partial<ReaderSettings>;
          setSettings({
            fontSize: Math.min(24, Math.max(14, parsed.fontSize ?? defaultReaderSettings.fontSize)),
            lineHeight: parsed.lineHeight === 2.3 ? 2.3 : defaultReaderSettings.lineHeight,
            width: parsed.width === 1050 ? 1050 : defaultReaderSettings.width,
          });
        }

        const storedPosition = localStorage.getItem(positionKey(slug));
        if (storedPosition) {
          const parsed = JSON.parse(storedPosition) as Partial<SavedReadingPosition>;
          if (typeof parsed.scrollY === "number" && parsed.scrollY > 200) {
            position = {
              scrollY: parsed.scrollY,
              progress: Math.min(100, Math.max(0, parsed.progress ?? 0)),
            };
            setSavedPosition(position);
            setShowResume(true);
          }
        }
      } catch {
        // Ignore invalid or unavailable browser storage and use the defaults.
      }

      try {
        localStorage.setItem(globalLastReadKey, JSON.stringify({
          slug,
          title: bookTitle,
          progress: position?.progress ?? 0,
          updatedAt: Date.now(),
        }));
      } catch {
        // Recent-book history is optional when browser storage is unavailable.
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, [slug, bookTitle]);

  const getMaxScroll = useCallback(() => Math.max(0, document.documentElement.scrollHeight - window.innerHeight), []);

  const updateActiveTopic = useCallback(() => {
    if (!topics.length) return;
    let current = topics[0]?.id ?? "";
    const checkpoint = window.scrollY + 150;

    for (const topic of topics) {
      const element = document.getElementById(topic.id);
      if (!element) continue;
      const top = element.getBoundingClientRect().top + window.scrollY;
      if (top > checkpoint) break;
      current = topic.id;
    }

    setActiveTopicId((previous) => (previous === current ? previous : current));
  }, [topics]);

  const updateProgress = useCallback(() => {
    const maxScroll = getMaxScroll();
    const currentProgress = maxScroll > 0 ? clampProgress((window.scrollY / maxScroll) * 100) : 0;

    if (!scrubbingRef.current) {
      progressValueRef.current = currentProgress;
      setProgress(currentProgress);
    }
    updateActiveTopic();

    if (!restoring.current && allowSaving.current) {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        try {
          localStorage.setItem(positionKey(slug), JSON.stringify({ scrollY: window.scrollY, progress: currentProgress }));
          localStorage.setItem(globalLastReadKey, JSON.stringify({ slug, title: bookTitle, progress: currentProgress, updatedAt: Date.now() }));
        } catch {
          // Reading still works when storage is disabled or full.
        }
      }, 350);
    }
  }, [bookTitle, getMaxScroll, slug, updateActiveTopic]);

  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      if (!restoring.current) allowSaving.current = true;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(updateProgress);
    };

    frame = requestAnimationFrame(updateProgress);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [updateProgress]);

  useEffect(() => {
    if (!settingsOpen) return;

    const onPointerDown = (event: globalThis.PointerEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest(".reader-settings")) return;
      setSettingsOpen(false);
    };
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setSettingsOpen(false);
    };

    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [settingsOpen]);

  useEffect(() => {
    if (!contentsOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setContentsOpen(false);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [contentsOpen]);

  function changeSettings(next: ReaderSettings) {
    setSettings(next);
    try {
      localStorage.setItem(settingsKey(slug), JSON.stringify(next));
    } catch {
      // Preferences remain active for this visit even if storage is unavailable.
    }
  }

  function changeFontSize(delta: number) {
    changeSettings({ ...settings, fontSize: Math.min(24, Math.max(14, settings.fontSize + delta)) });
  }

  function resumeReading() {
    if (!savedPosition) return;
    setShowResume(false);
    restoring.current = true;
    window.scrollTo({ top: savedPosition.scrollY, behavior: "smooth" });
    window.setTimeout(() => {
      restoring.current = false;
      allowSaving.current = true;
      updateProgress();
    }, 900);
  }

  const jumpToY = useCallback((top: number) => {
    const root = document.documentElement;
    const previousBehavior = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    try {
      window.scrollTo(0, top);
    } finally {
      root.style.scrollBehavior = previousBehavior;
    }
  }, []);

  const seekToProgress = useCallback(
    (nextProgress: number) => {
      const target = clampProgress(nextProgress);
      progressValueRef.current = target;
      setProgress(target);

      const maxScroll = getMaxScroll();
      if (maxScroll > 0) {
        allowSaving.current = true;
        jumpToY((target / 100) * maxScroll);
      }
    },
    [getMaxScroll, jumpToY]
  );

  const progressFromPointer = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    if (!bounds.width) return progressValueRef.current;
    return clampProgress(((event.clientX - bounds.left) / bounds.width) * 100);
  }, []);

  const finishScrubbing = useCallback(() => {
    if (!scrubbingRef.current) return;
    scrubbingRef.current = false;
    setScrubbing(false);
    allowSaving.current = true;
    window.requestAnimationFrame(updateProgress);
  }, [updateProgress]);

  const onProgressPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
    scrubbingRef.current = true;
    setScrubbing(true);
    seekToProgress(progressFromPointer(event));
  };

  const onProgressPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!scrubbingRef.current) return;
    event.preventDefault();
    seekToProgress(progressFromPointer(event));
  };

  const onProgressPointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    finishScrubbing();
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const onProgressKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 10 : 2;
    let next = progressValueRef.current;

    switch (event.key) {
      case "ArrowLeft":
      case "ArrowDown":
        next -= step;
        break;
      case "ArrowRight":
      case "ArrowUp":
        next += step;
        break;
      case "PageUp":
        next -= 10;
        break;
      case "PageDown":
        next += 10;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = 100;
        break;
      default:
        return;
    }

    event.preventDefault();
    seekToProgress(next);
    window.requestAnimationFrame(updateProgress);
  };

  const progressHandlers = {
    onPointerDown: onProgressPointerDown,
    onPointerMove: onProgressPointerMove,
    onPointerUp: onProgressPointerEnd,
    onPointerCancel: onProgressPointerEnd,
    onKeyDown: onProgressKeyDown,
  };

  const rtlLanguage = language === "Urdu" || language === "Arabic";

  const readerStyle = {
    "--reader-font-size": `${settings.fontSize}px`,
    "--reader-line-height": settings.lineHeight,
    "--reader-max-width": `${settings.width}px`,
  } as CSSProperties;

  const openContents = () => {
    setSettingsOpen(false);
    setContentsOpen(true);
  };

  const toggleSettings = () => {
    setContentsOpen(false);
    setSettingsOpen((open) => !open);
  };

  return (
    <main className="reader-page" style={readerStyle}>
      <ReaderProgressControl placement="top" progress={progress} scrubbing={scrubbing} {...progressHandlers} />

      <header className="site-header reader-header">
        <Link className="brand" href="/">
          <Image className="brand-mark" src="/icon.png" alt="" width={32} height={32} />
          <span>Seerat e Mustafa</span>
        </Link>
        <div className="reader-header-actions">
          <ReaderSettingsControl
            placement="header"
            idPrefix="reader-header"
            icon="Aa"
            includeFontControls
            settings={settings}
            open={settingsOpen}
            onToggle={toggleSettings}
            onChange={changeSettings}
          />
          <Link className="header-link back-link" href="/"><span aria-hidden="true">←</span> Library</Link>
        </div>
      </header>

      {showResume && savedPosition && (
        <div className="resume-prompt" role="status">
          <p><strong>Welcome back.</strong> You were about {savedPosition.progress}% through this book.</p>
          <button type="button" onClick={resumeReading}>Continue reading <span aria-hidden="true">→</span></button>
          <button className="resume-dismiss" type="button" aria-label="Dismiss continue reading" onClick={() => setShowResume(false)}>×</button>
        </div>
      )}

      <div className="reader-layout">
        <aside className="reader-sidebar" dir={rtlLanguage ? "rtl" : undefined}>
          <p className="eyebrow">IN THIS BOOK</p>
          <h2>{bookTitle}</h2>
          <p className="sidebar-meta">{author || "A work of Seerat"}{language ? ` · ${language}` : ""}</p>
          <nav aria-label="Book contents" className="contents-list">
            {topics.map((topic) => (
              <a
                className="contents-link"
                key={topic.id}
                href={`#${topic.id}`}
                aria-current={topic.id === activeTopicId ? "location" : undefined}>
                <span className="contents-number">{topic.number}</span>
                <span>{topic.title}</span>
              </a>
            ))}
          </nav>
          <div className="reader-sidebar-foot">A Seerat library · Complete text</div>
        </aside>

        <div className="reader-article">{children}</div>
      </div>

      <nav className="reader-bottom-bar" aria-label="Reader controls">
        <ReaderProgressControl placement="bottom" progress={progress} scrubbing={scrubbing} {...progressHandlers} />
        <div className="reader-bottom-actions">
          <div className="reader-bottom-primary">
            <div className="reader-font-buttons" aria-label="Text size">
              <button className="reader-font-button" type="button" aria-label="Decrease text size" disabled={settings.fontSize <= 14} onClick={() => changeFontSize(-1)}>A−</button>
              <span className="reader-font-value">{settings.fontSize}</span>
              <button className="reader-font-button" type="button" aria-label="Increase text size" disabled={settings.fontSize >= 24} onClick={() => changeFontSize(1)}>A+</button>
            </div>
            <ReaderSettingsControl
              placement="bottom"
              idPrefix="reader-bottom"
              icon="⋯"
              includeFontControls={false}
              settings={settings}
              open={settingsOpen}
              onToggle={toggleSettings}
              onChange={changeSettings}
            />
          </div>
          <button
            className="reader-contents-trigger"
            type="button"
            aria-expanded={contentsOpen}
            aria-controls="reader-contents-sheet"
            onClick={openContents}>
            <span className="reader-contents-icon" aria-hidden="true">☰</span>
            <span>Contents</span>
          </button>
        </div>
      </nav>

      {contentsOpen && (
        <div className="reader-contents-overlay">
          <button className="reader-contents-backdrop" type="button" aria-label="Close contents" onClick={() => setContentsOpen(false)} />
          <div className="reader-contents-sheet" id="reader-contents-sheet" role="dialog" aria-modal="true" aria-labelledby="reader-contents-title" dir={rtlLanguage ? "rtl" : undefined}>
            <div className="reader-contents-handle" aria-hidden="true" />
            <div className="reader-contents-head">
              <div>
                <p className="eyebrow">IN THIS BOOK</p>
                <h2 id="reader-contents-title">{bookTitle}</h2>
              </div>
              <button className="reader-contents-close" type="button" onClick={() => setContentsOpen(false)}>Close</button>
            </div>
            <label className="contents-search-field">
              <span aria-hidden="true">⌕</span>
              <input
                type="search"
                value={topicQuery}
                onChange={(event) => setTopicQuery(event.target.value)}
                placeholder="Search topics"
                aria-label="Search topics"
              />
            </label>
            <div className="reader-contents-list">
              {filteredTopics.length ? filteredTopics.map((topic) => (
                <a
                  className="reader-contents-link"
                  key={topic.id}
                  href={`#${topic.id}`}
                  aria-current={topic.id === activeTopicId ? "location" : undefined}
                  onClick={() => setContentsOpen(false)}>
                  <span>{topic.number}</span>
                  <span>{topic.title}{topic.id === activeTopicId ? <small>Currently reading</small> : null}</span>
                </a>
              )) : <p className="reader-contents-empty">No topics match this search.</p>}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
