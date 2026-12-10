import { mount, signal, Text, View } from "nsh";
import { Button as BaseButton, Sheet } from "nsh/base";
import { Menu, Window } from "nsh/desktop";
import {
  createWorkspaceStore,
  formatBytes,
  type MainTab,
} from "./src/store/workspace";
import { Button, Input } from "./src/ui";
import { Sidebar } from "./src/views/Sidebar";
import { DataGridView } from "./src/views/DataGridView";
import { InspectorPane } from "./src/views/InspectorPane";
import { StructureView } from "./src/views/StructureView";
import { SqlConsoleView } from "./src/views/SqlConsoleView";
import { VectorView } from "./src/views/VectorView";
import { GraphView } from "./src/views/GraphView";

const TABS: { id: MainTab; label: string }[] = [
  { id: "data", label: "Data" },
  { id: "structure", label: "Structure" },
  { id: "sql", label: "SQL" },
  { id: "vector", label: "Vector" },
  { id: "graph", label: "Graph" },
];

function HawDBStudioApp() {
  const store = createWorkspaceStore();

  // Modal local form signals
  const newDbName = signal("");
  const newTableName = signal("");
  const newTablePk = signal("id");
  const newTablePkType = signal("TEXT");
  const newBranchName = signal("");
  const insertDraft = signal<Record<string, string>>({});

  try {
    Menu.setApplicationMenu([
      {
        label: "File",
        submenu: [
          {
            label: "Open Folder…",
            shortcut: "CmdOrCtrl+O",
            onSelect: () => store.chooseFolderAndConnect(),
          },
          {
            label: "Create Local Database…",
            shortcut: "CmdOrCtrl+Shift+N",
            onSelect: () => store.activeModal.set("new-db"),
          },
          {
            label: "Connect Path…",
            onSelect: () => store.activeModal.set("connect"),
          },
          { type: "separator" },
          {
            label: "Import .sql Script…",
            onSelect: () => store.importSqlScriptFromDisk(),
          },
          {
            label: "Export Table CSV…",
            shortcut: "CmdOrCtrl+E",
            onSelect: () => store.exportCurrentTableCsv(),
          },
          { type: "separator" },
          {
            label: "Refresh Catalog",
            shortcut: "CmdOrCtrl+R",
            onSelect: () => store.refreshCatalog(),
          },
        ],
      },
      {
        label: "Database",
        submenu: [
          {
            label: "New Table…",
            shortcut: "CmdOrCtrl+N",
            onSelect: () => store.activeModal.set("new-table"),
          },
          {
            label: "Insert Row…",
            onSelect: () => {
              insertDraft.set({});
              store.activeModal.set("insert-row");
            },
          },
          {
            label: "New Branch…",
            onSelect: () => store.activeModal.set("new-branch"),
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
          { label: "Data", shortcut: "CmdOrCtrl+1", onSelect: () => store.activeTab.set("data") },
          { label: "Structure", shortcut: "CmdOrCtrl+2", onSelect: () => store.activeTab.set("structure") },
          { label: "SQL Console", shortcut: "CmdOrCtrl+3", onSelect: () => store.activeTab.set("sql") },
          { label: "Vector Space", shortcut: "CmdOrCtrl+4", onSelect: () => store.activeTab.set("vector") },
          { label: "Graph Explorer", shortcut: "CmdOrCtrl+5", onSelect: () => store.activeTab.set("graph") },
          { type: "separator" },
          {
            label: "Toggle Row Inspector",
            shortcut: "CmdOrCtrl+I",
            onSelect: () => store.inspectorOpen.update((v) => !v),
          },
        ],
      },
    ]);
  } catch {
    // Headless test environments may not expose native menu bar
  }

  const openBranchMenu = () => {
    Menu.popup([
      ...store.branches().map((b) => ({
        label: b.name,
        checked: b.id === store.activeBranchId(),
        onSelect: () => store.switchBranch(b.id),
      })),
      { type: "separator" },
      {
        label: "New Branch…",
        onSelect: () => store.activeModal.set("new-branch"),
      },
    ]);
  };

  const openQuickActionMenu = () => {
    Menu.popup([
      {
        label: "Open Folder…",
        onSelect: () => store.chooseFolderAndConnect(),
      },
      {
        label: "Create Local Database…",
        onSelect: () => store.activeModal.set("new-db"),
      },
      {
        label: "Connect Path…",
        onSelect: () => store.activeModal.set("connect"),
      },
      { type: "separator" },
      {
        label: "New Table…",
        onSelect: () => store.activeModal.set("new-table"),
      },
      {
        label: "Insert Row…",
        onSelect: () => {
          insertDraft.set({});
          store.activeModal.set("insert-row");
        },
      },
      { type: "separator" },
      {
        label: "Import .sql Script…",
        onSelect: () => store.importSqlScriptFromDisk(),
      },
      {
        label: "Export Table CSV…",
        onSelect: () => store.exportCurrentTableCsv(),
      },
      {
        label: "Seed Sample Workspace",
        onSelect: () => store.seedSampleData(),
      },
    ]);
  };

  const closeModal = () => store.activeModal.set(null);

  return (
    <View class="flex-1 flex-row bg-background">
      {/* Left Translucent Finder Source-List Sidebar */}
      <Sidebar store={store} />

      {/* Right Main Column: Unified 44px Toolbar + Workspace Split + 24px Status Bar */}
      <View class="flex-1 flex-col bg-background">
        {/* Unified Draggable macOS Toolbar (44px) */}
        <View
          desktop={{ windowDrag: true }}
          class="h-[44px] border-b border-border bg-card/85 px-3.5 flex-row items-center justify-between gap-3"
        >
          {/* Left: Breadcrumb + Branch pill */}
          <View class="flex-row items-center gap-2">
            <View class="flex-row items-center gap-1.5">
              <Text class="text-[12px] font-semibold text-foreground">
                {store.activeWorkspaceName()}
              </Text>
              {store.selectedTableName() !== "" && (
                <>
                  <Text class="text-[12px] text-muted-foreground">›</Text>
                  <Text class="text-[12px] font-semibold text-foreground">
                    {store.selectedTableName()}
                  </Text>
                </>
              )}
            </View>

            <BaseButton
              desktop={{ windowDrag: false }}
              onPress={openBranchMenu}
              class="px-2 py-0.5 rounded-[5px] bg-secondary border border-border/70 active:opacity-80 flex-row items-center gap-1"
            >
              <Text class="text-[11px] font-mono text-muted-foreground">⎇</Text>
              <Text class="text-[11px] font-mono font-medium text-foreground">
                {store.activeBranch().name}
              </Text>
            </BaseButton>
          </View>

          {/* Center: macOS Segmented Control */}
          <View
            desktop={{ windowDrag: false }}
            class="flex-row items-center rounded-[7px] bg-secondary/85 p-0.5 border border-border/50"
          >
            {TABS.map((t) => {
              const active = store.activeTab() === t.id;
              return (
                <BaseButton
                  desktop={{ windowDrag: false }}
                  onPress={() => store.activeTab.set(t.id)}
                  class={`px-2.5 py-1 rounded-[5px] ${
                    active ? "bg-background" : "bg-transparent active:opacity-70"
                  }`}
                >
                  <Text
                    class={`text-[12px] ${
                      active
                        ? "font-semibold text-foreground"
                        : "font-medium text-muted-foreground"
                    }`}
                  >
                    {t.label}
                  </Text>
                </BaseButton>
              );
            })}
          </View>

          {/* Right: Refresh, + Menu, Search, Inspector Toggle */}
          <View desktop={{ windowDrag: false }} class="flex-row items-center gap-1.5">
            <BaseButton
              desktop={{ windowDrag: false }}
              onPress={() => store.refreshCatalog()}
              class="h-7 w-7 rounded-[6px] items-center justify-center active:bg-secondary"
            >
              <Text class="text-[13px] text-muted-foreground">↻</Text>
            </BaseButton>

            <BaseButton
              desktop={{ windowDrag: false }}
              onPress={openQuickActionMenu}
              class="h-7 px-2 rounded-[6px] items-center justify-center active:bg-secondary flex-row gap-0.5"
            >
              <Text class="text-[14px] font-medium text-muted-foreground">+</Text>
              <Text class="text-[10px] text-muted-foreground">▾</Text>
            </BaseButton>

            <View class="w-40">
              <Input
                value={store.rowFilter()}
                onChange={(v) => {
                  store.rowFilter.set(v);
                  store.selectedRowIndex.set(0);
                }}
                placeholder="Search table…"
              />
            </View>

            <BaseButton
              desktop={{ windowDrag: false }}
              onPress={() => store.inspectorOpen.update((v) => !v)}
              class={`h-7 w-7 rounded-[6px] items-center justify-center border ${
                store.inspectorOpen()
                  ? "bg-secondary border-border"
                  : "bg-transparent border-transparent active:bg-secondary"
              }`}
            >
              <Text class="text-[12px] text-foreground">◫</Text>
            </BaseButton>
          </View>
        </View>

        {/* Inline Error Banner (only visible on engine/file error) */}
        {store.errorMessage() && (
          <View class="px-3.5 py-1.5 bg-destructive/10 border-b border-destructive/25 flex-row items-center justify-between gap-2">
            <Text class="text-[11px] text-destructive font-medium">
              {store.errorMessage()}
            </Text>
            <Button
              label="Dismiss"
              variant="ghost"
              size="xs"
              onPress={() => store.errorMessage.set(null)}
            />
          </View>
        )}

        {/* Center Main View + Collapsible Right Inspector */}
        <View class="flex-1 flex-row bg-background">
          <View class="flex-1 flex-col bg-background">
            {store.activeTab() === "data" && <DataGridView store={store} />}
            {store.activeTab() === "structure" && <StructureView store={store} />}
            {store.activeTab() === "sql" && <SqlConsoleView store={store} />}
            {store.activeTab() === "vector" && <VectorView store={store} />}
            {store.activeTab() === "graph" && <GraphView store={store} />}
          </View>

          {store.inspectorOpen() && <InspectorPane store={store} />}
        </View>

        {/* Finder-Style 24px Bottom Status Bar */}
        <View class="h-[24px] border-t border-border bg-card/80 px-3.5 flex-row items-center justify-between">
          <View class="flex-row items-center gap-2">
            <Text class="text-[11px] text-muted-foreground">
              {`${store.filteredRows().length} rows · ${
                store.dbPath() === ":memory:"
                  ? "In-Memory"
                  : formatBytes(store.dirListing().total_size_bytes)
              } · Epoch #${store.commitEpoch()}`}
            </Text>
            <Text class="text-[11px] text-muted-foreground/75">
              {store.statusMessage()}
            </Text>
          </View>

          <Text class="text-[11px] font-mono text-muted-foreground">
            {store.dbPath()}
          </Text>
        </View>
      </View>

      {/* Native Sheet Modal: Connect / Open Path */}
      <Sheet
        open={store.activeModal() === "connect"}
        onOpenChange={(e) => {
          if (!e.open) closeModal();
        }}
        side="top"
        backdropClass="bg-black/30"
        popupClass="mx-auto mt-16 w-[460px] rounded-[10px] border border-border bg-popover p-4 gap-3"
      >
        <Text class="text-[14px] font-semibold text-popover-foreground">
          Connect to HawDB Database
        </Text>
        <View class="gap-1">
          <Text class="text-[11px] text-muted-foreground">
            Directory path or :memory:
          </Text>
          <Input
            value={store.dbPathInput()}
            onChange={(v) => store.dbPathInput.set(v)}
            placeholder="/path/to/knowledge.hawdb"
            mono
          />
        </View>
        <View class="flex-row items-center justify-between">
          <Button
            label={`Durability: ${store.durability()}`}
            variant="outline"
            size="xs"
            onPress={() =>
              store.durability.set(
                store.durability() === "SyncOnEveryWrite"
                  ? "SyncOnCheckpoint"
                  : "SyncOnEveryWrite"
              )
            }
          />
          <Button
            label="Open Folder…"
            variant="secondary"
            size="xs"
            onPress={() => {
              closeModal();
              store.chooseFolderAndConnect();
            }}
          />
        </View>
        <View class="flex-row items-center justify-end gap-2 pt-1 border-t border-border">
          <Button label="Cancel" variant="ghost" size="sm" onPress={closeModal} />
          <Button
            label="Connect"
            variant="primary"
            size="sm"
            onPress={() => {
              store.connectDatabase();
              closeModal();
            }}
          />
        </View>
      </Sheet>

      {/* Native Sheet Modal: Create Local Database */}
      <Sheet
        open={store.activeModal() === "new-db"}
        onOpenChange={(e) => {
          if (!e.open) closeModal();
        }}
        side="top"
        backdropClass="bg-black/30"
        popupClass="mx-auto mt-16 w-[420px] rounded-[10px] border border-border bg-popover p-4 gap-3"
      >
        <Text class="text-[14px] font-semibold text-popover-foreground">
          Create Local HawDB Database
        </Text>
        <View class="gap-1">
          <Text class="text-[11px] text-muted-foreground">
            Folder name (created in ~/.hawdb-studio/)
          </Text>
          <Input
            value={newDbName()}
            onChange={(v) => newDbName.set(v)}
            placeholder="my-knowledge.hawdb"
            mono
          />
        </View>
        <View class="flex-row items-center justify-end gap-2 pt-1 border-t border-border">
          <Button label="Cancel" variant="ghost" size="sm" onPress={closeModal} />
          <Button
            label="Create & Open"
            variant="primary"
            size="sm"
            onPress={() => {
              store.createNewLocalDatabase(newDbName());
              newDbName.set("");
              closeModal();
            }}
          />
        </View>
      </Sheet>

      {/* Native Sheet Modal: New Table */}
      <Sheet
        open={store.activeModal() === "new-table"}
        onOpenChange={(e) => {
          if (!e.open) closeModal();
        }}
        side="top"
        backdropClass="bg-black/30"
        popupClass="mx-auto mt-16 w-[420px] rounded-[10px] border border-border bg-popover p-4 gap-3"
      >
        <Text class="text-[14px] font-semibold text-popover-foreground">
          Create New Table
        </Text>
        <View class="gap-2">
          <View class="gap-1">
            <Text class="text-[11px] text-muted-foreground">Table Name</Text>
            <Input
              value={newTableName()}
              onChange={(v) => newTableName.set(v)}
              placeholder="agent_notes"
              mono
            />
          </View>
          <View class="flex-row gap-2">
            <View class="flex-1 gap-1">
              <Text class="text-[11px] text-muted-foreground">Primary Key</Text>
              <Input
                value={newTablePk()}
                onChange={(v) => newTablePk.set(v)}
                placeholder="id"
                mono
              />
            </View>
            <View class="w-32 gap-1">
              <Text class="text-[11px] text-muted-foreground">Type</Text>
              <Input
                value={newTablePkType()}
                onChange={(v) => newTablePkType.set(v)}
                placeholder="TEXT"
                mono
              />
            </View>
          </View>
        </View>
        <View class="flex-row items-center justify-end gap-2 pt-1 border-t border-border">
          <Button label="Cancel" variant="ghost" size="sm" onPress={closeModal} />
          <Button
            label="Create Table"
            variant="primary"
            size="sm"
            onPress={() => {
              store.createTable(newTableName(), newTablePk(), newTablePkType());
              newTableName.set("");
              closeModal();
            }}
          />
        </View>
      </Sheet>

      {/* Native Sheet Modal: Insert Row */}
      <Sheet
        open={store.activeModal() === "insert-row"}
        onOpenChange={(e) => {
          if (!e.open) closeModal();
        }}
        side="top"
        backdropClass="bg-black/30"
        popupClass="mx-auto mt-16 w-[460px] rounded-[10px] border border-border bg-popover p-4 gap-3"
      >
        <Text class="text-[14px] font-semibold text-popover-foreground">
          {`Insert Row into ${store.selectedTable()?.name ?? "table"}`}
        </Text>
        <View class="gap-2">
          {(store.selectedTable()?.columns ?? []).map((col) => (
            <View class="gap-1">
              <Text class="text-[11px] font-mono text-muted-foreground">
                {`${col.name} (${col.type})`}
              </Text>
              <Input
                value={insertDraft()[col.name] ?? ""}
                onChange={(v) =>
                  insertDraft.update((prev) => ({ ...prev, [col.name]: v }))
                }
                placeholder={col.nullable ? "optional" : "required"}
                mono
              />
            </View>
          ))}
        </View>
        <View class="flex-row items-center justify-end gap-2 pt-1 border-t border-border">
          <Button label="Cancel" variant="ghost" size="sm" onPress={closeModal} />
          <Button
            label="Insert Row"
            variant="primary"
            size="sm"
            onPress={() => {
              const t = store.selectedTable();
              if (t) store.insertRow(t.name, insertDraft());
              insertDraft.set({});
              closeModal();
            }}
          />
        </View>
      </Sheet>

      {/* Native Sheet Modal: New Branch */}
      <Sheet
        open={store.activeModal() === "new-branch"}
        onOpenChange={(e) => {
          if (!e.open) closeModal();
        }}
        side="top"
        backdropClass="bg-black/30"
        popupClass="mx-auto mt-16 w-[400px] rounded-[10px] border border-border bg-popover p-4 gap-3"
      >
        <Text class="text-[14px] font-semibold text-popover-foreground">
          Create Copy-on-Write Branch
        </Text>
        <View class="gap-1">
          <Text class="text-[11px] text-muted-foreground">
            {`Branch off "${store.activeBranch().name}" at Epoch #${store.commitEpoch()}`}
          </Text>
          <Input
            value={newBranchName()}
            onChange={(v) => newBranchName.set(v)}
            placeholder="agent/experiment-1"
            mono
          />
        </View>
        <View class="flex-row items-center justify-end gap-2 pt-1 border-t border-border">
          <Button label="Cancel" variant="ghost" size="sm" onPress={closeModal} />
          <Button
            label="Create Branch"
            variant="primary"
            size="sm"
            onPress={() => {
              store.createBranch(newBranchName());
              newBranchName.set("");
              closeModal();
            }}
          />
        </View>
      </Sheet>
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
    <HawDBStudioApp />
  </Window>
));
