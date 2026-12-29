import { useCallback, useEffect, useRef, useState } from "react";
import { loadDraft, saveDraft, discardDraft, DraftRecord } from "../utils/drafts";

export interface UseDraftOptions<T> {
  kind: string;
  key?: string;
  data: T;
  apply: (data: T, draft: DraftRecord<T>) => void;
  isEmpty?: boolean;
  title?: string;
  step?: number;
  route?: string;
  enabled?: boolean;
  delay?: number;
}

export interface UseDraftReturn<T> {
  pending: DraftRecord<T> | null;
  ready: boolean;
  savedAt: string | null;
  resume: () => void;
  discard: () => Promise<void>;
  clear: () => Promise<void>;
}

export type DraftHandle<T = Record<string, unknown>> = UseDraftReturn<T>;

/**
 * Keep a form's unfinished work and offer to continue it.
 * While a saved draft is waiting for Continue or Discard, nothing is saved,
 * so an empty form never overwrites it.
 */
export default function useDraft<T extends Record<string, unknown>>({
  kind,
  key = "default",
  data,
  apply,
  isEmpty = false,
  title = "",
  step = 0,
  route = "",
  enabled = true,
  delay = 1200,
}: UseDraftOptions<T>): UseDraftReturn<T> {
  const [pending, setPending] = useState<DraftRecord<T> | null>(null);
  const [ready, setReady] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const done = useRef(false);
  const clearedAt = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const applyRef = useRef(apply);
  applyRef.current = apply;

  useEffect(() => {
    setReady(false);
    setPending(null);
    done.current = false;
    clearedAt.current = null;
    if (!enabled) return undefined;
    let live = true;
    const auto =
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("resume") === "1";
    loadDraft<T>(kind, key).then((d) => {
      if (!live) return;
      if (d && d.data && Object.keys(d.data).length) {
        if (auto) {
          applyRef.current(d.data, d);
          setSavedAt(d.updatedAt);
          setReady(true);
        } else {
          setPending(d);
        }
      } else {
        setReady(true);
      }
    });
    return () => {
      live = false;
    };
  }, [kind, key, enabled]);

  const json = JSON.stringify(data);
  useEffect(() => {
    if (done.current && clearedAt.current !== null && json !== clearedAt.current) {
      done.current = false;
    }
    if (!enabled || !ready || done.current || isEmpty) return undefined;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      saveDraft<T>({ kind, key, title, step, route, data }).then(() =>
        setSavedAt(new Date().toISOString())
      );
    }, delay);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [json, ready, isEmpty, enabled]);

  const resume = useCallback(() => {
    if (pending) {
      applyRef.current(pending.data, pending);
      setSavedAt(pending.updatedAt);
    }
    setPending(null);
    setReady(true);
  }, [pending]);

  const discard = useCallback(async () => {
    setPending(null);
    await discardDraft(kind, key);
    setReady(true);
  }, [kind, key]);

  const clear = useCallback(async () => {
    done.current = true;
    clearedAt.current = json;
    if (timer.current) clearTimeout(timer.current);
    setPending(null);
    await discardDraft(kind, key);
  }, [kind, key, json]);

  return { pending, ready, savedAt, resume, discard, clear };
}
