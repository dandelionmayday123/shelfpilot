const PYODIDE_JS =
  "https://cdn.jsdelivr.net/pyodide/v0.23.4/full/pyodide.js";

export const PYODIDE_INDEX_URL =
  "https://cdn.jsdelivr.net/pyodide/v0.23.4/full/";

type PyodideGlobal = typeof globalThis & {
  loadPyodide?: (options: { indexURL: string }) => Promise<unknown>;
};

const pyodideGlobal = globalThis as PyodideGlobal;

let bootstrapPromise: Promise<void> | null = null;

/**
 * Loads the Pyodide bootstrap script on demand. Safe to call multiple times;
 * subsequent calls reuse the same in-flight or resolved promise.
 */
export function ensurePyodideBootstrap(): Promise<void> {
  if (typeof pyodideGlobal.loadPyodide === "function") {
    return Promise.resolve();
  }

  if (!bootstrapPromise) {
    bootstrapPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = PYODIDE_JS;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        bootstrapPromise = null;
        reject(new Error("Failed to load Pyodide bootstrap script"));
      };
      document.head.appendChild(script);
    });
  }

  return bootstrapPromise;
}
