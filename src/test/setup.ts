import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

/**
 * Node 25 can expose a localStorage stub with no Storage methods when
 * --localstorage-file has no path. jsdom then shares that stub, so
 * localStorage.clear throws. Install an in-memory Storage when that happens.
 */
function installMemoryStorage(name: "localStorage" | "sessionStorage") {
  const map = new Map<string, string>();
  const storage: Storage = {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index) {
      return [...map.keys()][index] ?? null;
    },
    removeItem(key) {
      map.delete(key);
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
  };
  const assign = (target: object) => {
    try {
      Object.defineProperty(target, name, { configurable: true, value: storage });
    } catch {
      const current = (target as Record<string, Storage>)[name];
      if (current) Object.assign(current, storage);
    }
  };
  assign(globalThis);
  if (typeof window !== "undefined") assign(window);
}

if (typeof globalThis.localStorage?.clear !== "function") installMemoryStorage("localStorage");
if (typeof globalThis.sessionStorage?.clear !== "function") installMemoryStorage("sessionStorage");

afterEach(() => cleanup());
