import type { ComponentType } from "react";
import { Button } from "@workspace/ui/components/button";
import { TodoApp } from "../apps/todo/TodoApp";
import { useAppRegistry } from "../stores/registry";

/** Real app surfaces by registry id; ids without one fall back to the placeholder. */
const appViews: Record<string, ComponentType> = {
  todo: TodoApp,
};

/**
 * View for the active app: the real app surface when one exists for the
 * registry id, otherwise the placeholder describing the entry.
 */
export function AppView() {
  const apps = useAppRegistry((s) => s.apps);
  const activeAppId = useAppRegistry((s) => s.activeAppId);
  const closeApp = useAppRegistry((s) => s.closeApp);
  const app = apps.find((candidate) => candidate.id === activeAppId);

  if (!app) return null;

  const View = appViews[app.id];

  return (
    <section className="flex w-full max-w-xl flex-col items-center gap-4 text-center">
      <p className="text-sm tracking-widest text-muted-foreground uppercase">应用市场</p>
      <h1 className="text-4xl font-bold tracking-tight">{app.title}</h1>
      {View ? <View /> : <p className="text-muted-foreground">{app.description}</p>}
      <Button variant="outline" className="mt-4" onClick={closeApp}>
        返回搜索
      </Button>
    </section>
  );
}
