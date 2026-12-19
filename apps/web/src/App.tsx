import { AmbientBackground } from "./components/AmbientBackground";
import { AppView } from "./components/AppView";
import { SearchLauncher } from "./components/SearchLauncher";
import { useGlobalShortcuts } from "./hooks/useGlobalShortcuts";
import { useAppRegistry } from "./stores/registry";

export default function App() {
  const activeAppId = useAppRegistry((s) => s.activeAppId);

  useGlobalShortcuts();

  return (
    <div className="relative min-h-screen">
      <AmbientBackground />
      <main className="relative z-10 flex min-h-screen flex-col items-center justify-center px-4">
        {activeAppId === null ? <SearchLauncher /> : <AppView />}
      </main>
    </div>
  );
}
