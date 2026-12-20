"use client";
import { useEffect, useState } from "react";

// Small localStorage-backed state, shared between components via a window event.
export function useStored<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  useEffect(() => {
    const read = () => {
      try {
        const raw = localStorage.getItem(key);
        if (raw) setValue(JSON.parse(raw));
      } catch {}
    };
    read();
    window.addEventListener("openly-store", read);
    return () => window.removeEventListener("openly-store", read);
  }, [key]);
  const set = (v: T) => {
    setValue(v);
    try {
      localStorage.setItem(key, JSON.stringify(v));
      window.dispatchEvent(new Event("openly-store"));
    } catch {}
  };
  return [value, set] as const;
}

export function useSaved() {
  const [ids, setIds] = useStored<string[]>("openly.saved", []);
  const toggle = (id: string) => setIds(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);
  return { ids, toggle, has: (id: string) => ids.includes(id) };
}

export interface Profile { citizen: string; level: string; field: string }
export const useProfile = () => useStored<Profile>("openly.profile", { citizen: "UA", level: "any", field: "any" });

// Client-only "now" so pre-rendered HTML doesn't disagree with the viewer's date.
export function useMounted() {
  const [m, setM] = useState(false);
  useEffect(() => setM(true), []);
  return m;
}

export const useSubscription = () =>
  useStored<{ email: string; token: string } | null>("openly.subscription", null);
