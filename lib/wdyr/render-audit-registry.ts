export type RenderAuditWdyrFlag = {
  reason: string;
  scenario: string;
  at: number;
};

export type RenderAuditComponentStats = {
  renders: number;
  wdyrFlags: RenderAuditWdyrFlag[];
};

export type RenderAuditSnapshot = {
  scenario: string;
  capturedAt: number;
  components: Record<string, RenderAuditComponentStats>;
};

export const MONITORED_COMPONENTS = [
  "AppSidebar",
  "SidebarMainNav",
  "HomeRecentProjects",
  "HomeRecentChats",
  "HomeStatsRow",
  "ImageStudioWorkspace",
] as const;

export type MonitoredComponent = (typeof MONITORED_COMPONENTS)[number];

const emptyStats = (): RenderAuditComponentStats => ({
  renders: 0,
  wdyrFlags: [],
});

function createRegistry(): Record<string, RenderAuditComponentStats> {
  return Object.fromEntries(
    MONITORED_COMPONENTS.map((name) => [name, emptyStats()])
  );
}

let currentScenario = "bootstrap";
const registry = createRegistry();
const snapshots: RenderAuditSnapshot[] = [];

export function setRenderAuditScenario(scenario: string) {
  currentScenario = scenario;
}

export function recordComponentRender(name: string) {
  if (!registry[name]) {
    registry[name] = emptyStats();
  }
  registry[name].renders += 1;
}

export function recordWdyrFlag(name: string, reason: string) {
  if (!registry[name]) {
    registry[name] = emptyStats();
  }
  registry[name].wdyrFlags.push({
    reason,
    scenario: currentScenario,
    at: Date.now(),
  });
}

export function snapshotRenderAudit(scenario: string) {
  const snapshot: RenderAuditSnapshot = {
    scenario,
    capturedAt: Date.now(),
    components: Object.fromEntries(
      Object.entries(registry).map(([name, stats]) => [
        name,
        {
          renders: stats.renders,
          wdyrFlags: [...stats.wdyrFlags],
        },
      ])
    ),
  };
  snapshots.push(snapshot);
  return snapshot;
}

export function resetRenderAuditCounters() {
  for (const name of Object.keys(registry)) {
    registry[name] = emptyStats();
  }
}

export function getRenderAuditState() {
  return {
    scenario: currentScenario,
    registry,
    snapshots: [...snapshots],
  };
}

export function attachRenderAuditToWindow() {
  if (typeof window === "undefined") {
    return;
  }

  const globalWindow = window as Window & {
    __RENDER_AUDIT__?: {
      setScenario: (scenario: string) => void;
      snapshot: (scenario: string) => RenderAuditSnapshot;
      reset: () => void;
      getState: () => ReturnType<typeof getRenderAuditState>;
    };
  };

  globalWindow.__RENDER_AUDIT__ = {
    setScenario: setRenderAuditScenario,
    snapshot: snapshotRenderAudit,
    reset: resetRenderAuditCounters,
    getState: getRenderAuditState,
  };
}
