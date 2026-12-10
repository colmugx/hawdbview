import { mount, Text, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import {
  Window,
  currentWindow,
  isAvailable as desktopAvailable,
  Menu,
  titleBar,
} from "nsh/desktop";
import { createWorkspaceStore, formatBytes, type MainTab } from "./src/store/workspace";
import { Badge, Button } from "./src/ui";
import { DashboardView } from "./src/views/DashboardView";
import { GraphView } from "./src/views/GraphView";
import { RelationalView } from "./src/views/RelationalView";
import { Sidebar } from "./src/views/Sidebar";
import { VectorView } from "./src/views/VectorView";

function App() {
  const store = createWorkspaceStore();

  try {
    if (desktopAvailable) {
      currentWindow()?.set({ title: "HawDB Studio" });
      Menu.setApplicationMenu([
        {
          label: "File",
          submenu: [
            {
              label: "Open Database Folder…",
              shortcut: "mod+o",
              onSelect: () => store.chooseFolderAndConnect(),
            },
            {
              label: "Connect In-Memory (:memory:)",
              onSelect: () => store.connectDatabase(":memory:", "In-Memory Scratchpad"),
            },
            { type: "separator" },
            {
              label: "Import SQL Script…",
              shortcut: "mod+shift+i",
              onSelect: () => store.importSqlScriptFromDisk(),
            },
            {
              label: "Export Current Table as CSV…",
              shortcut: "mod+e",
              onSelect: () => store.exportCurrentTableCsv(),
            },
            { type: "separator" },
            {
              label: "Seed Sample Workspace",
              onSelect: () => store.seedSampleData(),
            },
          ],
        },
        {
          label: "View",
          submenu: [
            {
              label: "Overview",
              shortcut: "mod+1",
              onSelect: () => store.activeTab.set("dashboard"),
            },
            {
              label: "Relational (SQL)",
              shortcut: "mod+2",
              onSelect: () => store.activeTab.set("relational"),
            },
            {
              label: "Vector Studio",
              shortcut: "mod+3",
              onSelect: () => store.activeTab.set("vector"),
            },
            {
              label: "Graph Explorer",
              shortcut: "mod+4",
              onSelect: () => store.activeTab.set("graph"),
            },
            { type: "separator" },
            {
              label: "Refresh Catalog",
              shortcut: "mod+r",
              onSelect: () => store.refreshCatalog(),
            },
          ],
        },
      ]);
    }
  } catch {
    // Non-desktop targets or headless runners may not expose desktop menus.
  }

  const navItems: { id: MainTab; label: string }[] = [
    { id: "dashboard", label: "Overview" },
    { id: "relational", label: "Relational (SQL)" },
    { id: "vector", label: "Vector Studio" },
    { id: "graph", label: "Graph Explorer" },
  ];

  const barHeight = () => {
    try {
      return titleBar().height || 44;
    } catch {
      return 44;
    }
  };

  const barRightInset = () => {
    try {
      return titleBar().right || 0;
    } catch {
      return 0;
    }
  };

  return (
    <View class="flex-1 flex-row">
      {/* Left Finder/TablePro translucent source-list sidebar */}
      <Sidebar store={store} />

      {/* Right opaque native content area */}
      <View class="flex-1 flex-col bg-background">
        {/* Unified draggable macOS toolbar */}
        <View
          desktop={{ windowDrag: true }}
          style={{ height: barHeight(), paddingRight: barRightInset() + 12 }}
          class="pl-3 border-b border-border bg-card flex-row items-center justify-between gap-2"
        >
          <View class="flex-row items-center gap-2">
            <Text class="text-[13px] font-semibold text-foreground">
              {store.activeWorkspaceName()}
            </Text>
            <Badge label={store.activeBranch().name} tone="branch" />
          </View>

          {/* macOS Segmented Control */}
          <View
            desktop={{ windowDrag: false }}
            class="flex-row items-center bg-muted p-0.5 rounded-[7px] border border-border/60"
          >
            {navItems.map((item) => (
              <BaseButton
                onPress={() => store.activeTab.set(item.id)}
                class={`px-2.5 py-1 rounded-[5px] ${
                  store.activeTab() === item.id ? "bg-background border border-border/70" : ""
                }`}
              >
                <Text
                  class={`text-[12px] font-medium ${
                    store.activeTab() === item.id ? "text-foreground" : "text-muted-foreground"
                  }`}
                >
                  {item.label}
                </Text>
              </BaseButton>
            ))}
          </View>

          <View class="flex-row items-center gap-1.5">
            <Button
              label="Open Folder…"
              variant="outline"
              size="xs"
              onPress={() => store.chooseFolderAndConnect()}
            />
            <Badge label={`#${store.commitEpoch()}`} tone="ok" />
          </View>
        </View>

        {/* Native inline alert bar */}
        {store.errorMessage() ? (
          <View class="px-3 py-1.5 bg-destructive/10 border-b border-destructive/25 flex-row items-center justify-between gap-2">
            <Text class="text-[12px] text-destructive flex-1">{store.errorMessage()}</Text>
            <Button
              label="Dismiss"
              variant="ghost"
              size="xs"
              onPress={() => store.errorMessage.set(null)}
            />
          </View>
        ) : null}

        {/* Active View */}
        <View class="flex-1 flex-col bg-background">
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

        {/* Finder-style 24px bottom status bar */}
        <View class="h-6 px-3 border-t border-border bg-card flex-row items-center justify-between">
          <Text class="text-[11px] text-muted-foreground">{store.statusMessage()}</Text>
          <Text class="text-[11px] font-mono text-muted-foreground">
            {`${store.dbPath()} · ${store.dirListing().exists ? formatBytes(store.dirListing().total_size_bytes) : "in-memory"} · ${store.tables().length} tables · ${store.graphNodes().length} nodes`}
          </Text>
        </View>
      </View>
    </View>
  );
}

mount(() => (
  <Window
    id="main"
    title="HawDB Studio"
    titleBar={{ style: "hidden", height: 44 }}
    backdrop="sidebar"
    defaultSize={{ width: 1240, height: 820 }}
    minSize={{ width: 880, height: 560 }}
  >
    {() => <App />}
  </Window>
));
