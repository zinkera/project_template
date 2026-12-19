import { create } from "zustand";
import { z } from "zod";

/**
 * Canonical registry of launcher apps.
 *
 * The seed is static today; when an app source becomes external (fetch,
 * user install), the same schema guards that boundary with safeParse —
 * parse here stays the single definition of the shape.
 */
export const appSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string(),
  keywords: z.array(z.string()),
});

export type LauncherApp = z.infer<typeof appSchema>;

const appSeedSchema = z.array(appSchema);

const seed = [
  {
    id: "todo",
    title: "Todo 待办",
    description: "记录并管理你的每日任务。",
    keywords: ["todo", "待办", "任务", "task"],
  },
];

function parseSeed(apps: unknown): LauncherApp[] {
  const result = appSeedSchema.safeParse(apps);
  if (!result.success) {
    throw new Error(`App registry seed failed schema validation: ${result.error.message}`);
  }
  return result.data;
}

interface RegistryState {
  apps: LauncherApp[];
  /** Always null or the id of an app in `apps`. */
  activeAppId: string | null;
  openApp: (id: string) => void;
  closeApp: () => void;
}

export const useAppRegistry = create<RegistryState>((set, get) => ({
  apps: parseSeed(seed),
  activeAppId: null,
  openApp: (id) => {
    if (get().apps.some((app) => app.id === id)) set({ activeAppId: id });
  },
  closeApp: () => set({ activeAppId: null }),
}));
