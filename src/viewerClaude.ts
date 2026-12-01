/**
 * Talk through the visitor's own Claude account when the app runs as a claude.ai
 * artifact. claude.ai gives the page a `window.claude` whose "sample" capability asks
 * Claude on the viewer's account (they are asked to allow it once). Anywhere else
 * there is no `window.claude`, and Talk uses the app's own server as before.
 */

export interface ViewerTurn {
  role: "user" | "assistant";
  content: string;
}

export interface ViewerTool {
  name: string;
  description: string;
  inputSchema?: object;
  execute(input: Record<string, unknown>): unknown;
}

interface ViewerSampleOptions {
  onText?: (update: { text: string }) => void;
  tools?: ViewerTool[];
  cache?: boolean;
}

/** The claude.ai "sample" function, typed for just what this app uses. */
export interface ViewerSample {
  (
    input: ViewerTurn[],
    options?: ViewerSampleOptions,
  ): Promise<{ text: string; truncated: boolean }>;
  limits(): Promise<{ tools?: { maxCount: number } }>;
}

/** What a failed call rejects with: a plain object, not an Error. */
export interface ViewerSampleError {
  code: string;
  text?: string;
}

interface ClaudeHost {
  use(name: "sample"): Promise<ViewerSample | null>;
}

/** True when the app runs as a claude.ai artifact, which blocks downloads and phone links. */
export function insideClaude(): boolean {
  const host = (window as unknown as { claude?: { use?: unknown } }).claude;
  return typeof host?.use === "function";
}

/** claude.ai's own save prompt, the only way a page there can hand over a file. */
export interface ViewerDownloads {
  save(request: { filename: string; data: string }): Promise<{ status: string }>;
}

/** The save prompt, or null when it isn't available here. */
export async function viewerDownloads(): Promise<ViewerDownloads | null> {
  const host = (window as unknown as { claude?: { use?: (name: string) => Promise<unknown> } })
    .claude;
  if (typeof host?.use !== "function") return null;
  try {
    return (await host.use("downloads")) as ViewerDownloads | null;
  } catch {
    return null;
  }
}

let samplePromise: Promise<ViewerSample | null> | null = null;

/** The visitor's Claude, or null when the app isn't running inside claude.ai. Asked once per load. */
export function viewerSample(): Promise<ViewerSample | null> {
  samplePromise ??= (async () => {
    const host = (window as unknown as { claude?: Partial<ClaudeHost> }).claude;
    if (typeof host?.use !== "function") return null;
    try {
      return await host.use("sample");
    } catch {
      return null;
    }
  })();
  return samplePromise;
}
