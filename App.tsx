import { mount, Text, View } from "nsh";
import { Window, currentWindow } from "nsh/desktop";
import { createWorkspaceStore, formatBytes, type MainTab } from "./src/store/workspace";
import { Badge, Button, Input } from "./src/ui";
import { DashboardView } from "./src/views/DashboardView";
import { GraphView } from "./src/views/GraphView";
import { RelationalView } from "./src/views/RelationalView";
import { Sidebar } from "./src/views/Sidebar";
import { VectorView } from "./src/views/VectorView";

function App() {
  try {
    currentWindow()?.set({ title: "HawDB Studio" });
  } catch {
    // Non-desktop targets do not expose a desktop window handle.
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
      <View class="h-12 px-4 border-b border-border bg-card flex-row items-center justify-between gap-2">
        <View class="flex-row items-center gap-2">
          <Text class="text-sm font-semibold text-foreground">HawDB Studio</Text>
          <Badge
            label={store.connected() ? `LIVE · ${store.activeWorkspaceName()}` : "DISCONNECTED"}
            tone={store.connected() ? "ok" : "warn"}
          />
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

        <View class="flex-row items-center gap-1.5">
          <Button
            label="Open Folder…"
            variant="secondary"
            size="xs"
            onPress={() => store.chooseFolderAndConnect()}
          />
          <View class="w-40">
            <Input
              value={store.dbPathInput}
              onChange={(v) => store.dbPathInput.set(v)}
              placeholder=":memory: or /path/to/db"
              mono
            />
          </View>
          <Button
            label="Connect"
            variant="outline"
            size="xs"
            onPress={() => store.connectDatabase()}
          />
          <Badge label={`Epoch #${store.commitEpoch()}`} tone="ok" />
        </View>
      </View>

      {store.errorMessage() ? (
        <View class="px-4 py-1.5 bg-destructive/10 border-b border-destructive/30 flex-row items-center justify-between">
          <Text class="text-xs text-destructive">{store.errorMessage()}</Text>
          <Button
            label="Dismiss"
            variant="ghost"
            size="xs"
            onPress={() => store.errorMessage.set(null)}
          />
        </View>
      ) : null}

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

      <View class="h-7 px-4 border-t border-border bg-card flex-row items-center justify-between">
        <Text class="text-[11px] font-mono text-muted-foreground">{store.statusMessage()}</Text>
        <Text class="text-[11px] font-mono text-muted-foreground">
          {`${store.dbPath()} · ${store.dirListing().exists ? formatBytes(store.dirListing().total_size_bytes) : "in-memory"} · ${store.tables().length} tables · ${store.graphNodes().length} nodes`}
        </Text>
      </View>
    </View>
  );
}

mount(() => <Window id="main">{App}</Window>);
