const PREFIX = "resume-scroll:";
const MAX_AGE_MS = 30_000;

export interface ResumeScrollPayload {
  percent: number;
  ts: number;
}

export function setResumeScroll(slugOrId: string, percent: number): void {
  if (!slugOrId || typeof window === "undefined") return;
  const clamped = Math.min(100, Math.max(0, percent));
  if (clamped <= 0) return;

  try {
    const payload: ResumeScrollPayload = {
      percent: clamped,
      ts: Date.now(),
    };
    window.sessionStorage.setItem(`${PREFIX}${slugOrId}`, JSON.stringify(payload));
  } catch {
  }
}

export function peekResumeScroll(slugOrId: string): number | null {
  if (!slugOrId || typeof window === "undefined") return null;

  try {
    const raw = window.sessionStorage.getItem(`${PREFIX}${slugOrId}`);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<ResumeScrollPayload>;
    const isFresh =
      typeof parsed.ts === "number" && Date.now() - parsed.ts <= MAX_AGE_MS;
    const isValidPercent =
      typeof parsed.percent === "number" &&
      Number.isFinite(parsed.percent) &&
      parsed.percent > 0;

    if (!isFresh || !isValidPercent) {
      window.sessionStorage.removeItem(`${PREFIX}${slugOrId}`);
      return null;
    }

    if (typeof parsed.percent !== "number" || !Number.isFinite(parsed.percent) || parsed.percent <= 0) {
        window.sessionStorage.removeItem(`${PREFIX}${slugOrId}`);
        return null;
    }

    return Math.min(100, Math.max(0, parsed.percent));
  } catch {
    return null;
  }
}

export function consumeResumeScroll(slugOrId: string): number | null {
  const percent = peekResumeScroll(slugOrId);
  if (percent !== null && typeof window !== "undefined") {
    try {
      window.sessionStorage.removeItem(`${PREFIX}${slugOrId}`);
    } catch {
    }
  }
  return percent;
}