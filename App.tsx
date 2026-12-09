import { mount, Text, View } from "nsh";
import { Window, currentWindow } from "nsh/desktop";
import { createWorkspaceStore, type MainTab } from "./src/store/workspace";
import { Badge, Button } from "./src/ui";
import { DashboardView } from "./src/views/DashboardView";
import { GraphView } from "./src/views/GraphView";
import { RelationalView } from "./src/views/RelationalView";
import { Sidebar } from "./src/views/Sidebar";
import { VectorView } from "./src/views/VectorView";

function App() {
  try {
    currentWindow()?.set({ title: "HawDB Studio" });
  } catch {
    // Non-desktop targets (web / mobile headless) do not expose a desktop window handle.
  }

  const store = createWorkspaceStore();

  const navItems: { id: MainTab; label: string }[] = [
    { id: "dashboard", label: "Dashboard" },
    { id: "relational", label: "Relational (SQL)" },
    { id: "vector", label: "Vector Studio" },
    { id: "graph", label: "Graph Explorer" },
  ];

  return (
    <View class="flex-1 flex-col bg-background">
      <View class="h-11 px-4 border-b border-border bg-card flex-row items-center justify-between">
        <View class="flex-row items-center gap-2">
          <Text class="text-sm font-semibold text-foreground">HawDB Studio</Text>
          <Badge label={store.dbPath()} tone="neutral" />
          <Badge label={`branch: ${store.activeBranch().name}`} tone="branch" />
        </View>

        <View class="flex-row items-center gap-1">
          {navItems.map((item) => (
            <Button
              label={item.label}
              variant={store.activeTab() === item.id ? "primary" : "ghost"}
              size="xs"
              onPress={() => store.activeTab.set(item.id)}
            />
          ))}
        </View>

        <View class="flex-row items-center gap-2">
          <Badge label={`Epoch #${store.commitEpoch()}`} tone="ok" />
        </View>
      </View>

      <View class="flex-1 flex-row">
        <Sidebar store={store} />
        <View class="flex-1 flex-col">
          {store.activeTab() === "dashboard" ? (
            <DashboardView store={store} />
          ) : store.activeTab() === "relational" ? (
            <RelationalView store={store} />
          ) : store.activeTab() === "vector" ? (
            <VectorView store={store} />
          ) : (
            <GraphView store={store} />
          )}
        </View>
      </View>
    </View>
  );
}

mount(() => <Window id="main">{App}</Window>);
