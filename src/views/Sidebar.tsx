import { Scroll, Text, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import { Menu } from "nsh/desktop";
import type { WorkspaceStore } from "../store/workspace";

export function Sidebar(props: { store: WorkspaceStore }) {
  const s = props.store;

  const graphLabels = () => {
    const counts = new Map<string, number>();
    for (const n of s.graphNodes()) {
      counts.set(n.label, (counts.get(n.label) ?? 0) + 1);
    }
    const entries = Array.from(counts.entries());
    if (entries.length > 0) return entries;
    return [
      ["Note", 0],
      ["Entity", 0],
      ["Agent", 0],
    ] as [string, number][];
  };

  const openWorkspaceMenu = (wsId: string, wsName: string, wsPath: string) => {
    Menu.popup([
      {
        label: `Open "${wsName}"`,
        onSelect: () => s.connectDatabase(wsPath, wsName),
      },
      { type: "separator" },
      {
        label: "Open Another Folder…",
        onSelect: () => s.chooseFolderAndConnect(),
      },
      {
        label: "Create Local Database…",
        onSelect: () => s.activeModal.set("new-db"),
      },
      { type: "separator" },
      {
        label: "Remove from Locations",
        onSelect: () => s.removeWorkspace(wsId),
      },
    ]);
  };

  const openTableMenu = (tableName: string) => {
    Menu.popup([
      {
        label: `Browse "${tableName}"`,
        onSelect: () => {
          s.selectedTableName.set(tableName);
          s.selectedRowIndex.set(0);
          s.activeTab.set("data");
        },
      },
      {
        label: "Inspect Structure",
        onSelect: () => {
          s.selectedTableName.set(tableName);
          s.activeTab.set("structure");
        },
      },
      {
        label: "Query in SQL Console",
        onSelect: () => {
          s.selectedTableName.set(tableName);
          s.sqlQuery.set(`SELECT * FROM "${tableName}" LIMIT 50;`);
          s.activeTab.set("sql");
          s.runSql();
        },
      },
      { type: "separator" },
      {
        label: "Export CSV…",
        onSelect: () => {
          s.selectedTableName.set(tableName);
          s.exportCurrentTableCsv();
        },
      },
      {
        label: "New Table…",
        onSelect: () => s.activeModal.set("new-table"),
      },
    ]);
  };

  return (
    <View class="w-[220px] border-r border-border bg-sidebar/92 flex-col">
      {/* Top traffic-light safe drag strip */}
      <View
        desktop={{ windowDrag: true }}
        class="h-[44px] flex-row items-center px-3.5"
      />

      {/* Brand header */}
      <View
        desktop={{ windowDrag: true }}
        class="px-3.5 pb-2.5 flex-row items-center gap-2"
      >
        <Text class="text-[12px] text-muted-foreground">⛁</Text>
        <Text class="text-[13px] font-semibold text-sidebar-foreground">
          HawDB Studio
        </Text>
      </View>

      <Scroll class="flex-1 px-2.5 pb-3 gap-4">
        {/* LOCATIONS */}
        <View class="gap-0.5">
          <View class="px-2 py-1 flex-row items-center justify-between">
            <Text class="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              LOCATIONS
            </Text>
            <BaseButton
              desktop={{ windowDrag: false }}
              onPress={() => s.chooseFolderAndConnect()}
              class="px-1 rounded-[4px] active:bg-secondary"
            >
              <Text class="text-[12px] text-muted-foreground">+</Text>
            </BaseButton>
          </View>

          <BaseButton
            desktop={{ windowDrag: false }}
            onPress={() => s.connectDatabase(":memory:", "In-Memory")}
            class={`px-2 py-1.5 rounded-[6px] flex-row items-center justify-between ${
              s.dbPath() === ":memory:" && s.activeTab() !== "vector" && s.activeTab() !== "graph"
                ? "bg-secondary/90"
                : "bg-transparent active:bg-secondary/60"
            }`}
          >
            <View class="flex-row items-center gap-2">
              <Text class="text-[12px] text-primary">◈</Text>
              <Text class="text-[12px] font-medium text-sidebar-foreground">
                In-Memory
              </Text>
            </View>
            {s.dbPath() === ":memory:" && (
              <Text class="text-[10px] text-primary">●</Text>
            )}
          </BaseButton>

          {s.workspaces().map((w) => {
            const isCurrent = s.dbPath() === w.path;
            return (
              <View class="flex-row items-center gap-0.5">
                <BaseButton
                  desktop={{ windowDrag: false }}
                  onPress={() => s.connectDatabase(w.path, w.name)}
                  class={`flex-1 px-2 py-1.5 rounded-[6px] flex-row items-center justify-between ${
                    isCurrent
                      ? "bg-secondary/90"
                      : "bg-transparent active:bg-secondary/60"
                  }`}
                >
                  <View class="flex-row items-center gap-2">
                    <Text class="text-[12px] text-primary">⛁</Text>
                    <Text class="text-[12px] font-medium text-sidebar-foreground">
                      {w.name}
                    </Text>
                  </View>
                  {isCurrent && <Text class="text-[10px] text-primary">●</Text>}
                </BaseButton>
                <BaseButton
                  desktop={{ windowDrag: false }}
                  onPress={() => openWorkspaceMenu(w.id, w.name, w.path)}
                  class="px-1.5 py-1 rounded-[4px] active:bg-secondary"
                >
                  <Text class="text-[11px] text-muted-foreground">⋯</Text>
                </BaseButton>
              </View>
            );
          })}
        </View>

        {/* TABLES */}
        <View class="gap-0.5">
          <View class="px-2 py-1 flex-row items-center justify-between">
            <Text class="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              TABLES
            </Text>
            <BaseButton
              desktop={{ windowDrag: false }}
              onPress={() => s.activeModal.set("new-table")}
              class="px-1 rounded-[4px] active:bg-secondary"
            >
              <Text class="text-[12px] text-muted-foreground">+</Text>
            </BaseButton>
          </View>

          {s.tables().length === 0 ? (
            <View class="px-2 py-1">
              <Text class="text-[11px] text-muted-foreground">No tables</Text>
            </View>
          ) : (
            s.tables().map((tbl) => {
              const selected =
                s.selectedTableName() === tbl.name &&
                (s.activeTab() === "data" ||
                  s.activeTab() === "structure" ||
                  s.activeTab() === "sql");
              return (
                <View class="flex-row items-center gap-0.5">
                  <BaseButton
                    desktop={{ windowDrag: false }}
                    onPress={() => {
                      s.selectedTableName.set(tbl.name);
                      s.selectedRowIndex.set(0);
                      if (s.activeTab() === "vector" || s.activeTab() === "graph") {
                        s.activeTab.set("data");
                      }
                    }}
                    class={`flex-1 px-2 py-1.5 rounded-[6px] flex-row items-center justify-between ${
                      selected
                        ? "bg-primary"
                        : "bg-transparent active:bg-secondary/60"
                    }`}
                  >
                    <View class="flex-row items-center gap-2">
                      <Text
                        class={`text-[12px] ${
                          selected ? "text-primary-foreground" : "text-primary"
                        }`}
                      >
                        ⊞
                      </Text>
                      <Text
                        class={`text-[12px] font-medium ${
                          selected
                            ? "text-primary-foreground"
                            : "text-sidebar-foreground"
                        }`}
                      >
                        {tbl.name}
                      </Text>
                    </View>
                    <Text
                      class={`text-[11px] font-mono ${
                        selected
                          ? "text-primary-foreground/80"
                          : "text-muted-foreground"
                      }`}
                    >
                      {String(tbl.rowCount)}
                    </Text>
                  </BaseButton>
                  <BaseButton
                    desktop={{ windowDrag: false }}
                    onPress={() => openTableMenu(tbl.name)}
                    class="px-1 py-1 rounded-[4px] active:bg-secondary"
                  >
                    <Text class="text-[11px] text-muted-foreground">⋯</Text>
                  </BaseButton>
                </View>
              );
            })
          )}
        </View>

        {/* VECTORS */}
        <View class="gap-0.5">
          <View class="px-2 py-1">
            <Text class="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              VECTORS
            </Text>
          </View>
          {(s.vectorColumns().length > 0
            ? s.vectorColumns().map((v) => `${v.columnName}_${v.dimensions}d`)
            : ["note_embeddings_768d"]
          ).map((label) => {
            const selected = s.activeTab() === "vector";
            return (
              <BaseButton
                desktop={{ windowDrag: false }}
                onPress={() => s.activeTab.set("vector")}
                class={`px-2 py-1.5 rounded-[6px] flex-row items-center gap-2 ${
                  selected ? "bg-primary" : "bg-transparent active:bg-secondary/60"
                }`}
              >
                <Text
                  class={`text-[12px] ${
                    selected ? "text-primary-foreground" : "text-model-vector"
                  }`}
                >
                  ⬡
                </Text>
                <Text
                  class={`text-[12px] font-medium ${
                    selected
                      ? "text-primary-foreground"
                      : "text-sidebar-foreground"
                  }`}
                >
                  {label}
                </Text>
              </BaseButton>
            );
          })}
        </View>

        {/* GRAPH */}
        <View class="gap-0.5">
          <View class="px-2 py-1">
            <Text class="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              GRAPH
            </Text>
          </View>
          {graphLabels().map(([label, count]) => {
            const selected = s.activeTab() === "graph";
            return (
              <BaseButton
                desktop={{ windowDrag: false }}
                onPress={() => s.activeTab.set("graph")}
                class={`px-2 py-1.5 rounded-[6px] flex-row items-center justify-between ${
                  selected ? "bg-secondary/90" : "bg-transparent active:bg-secondary/60"
                }`}
              >
                <View class="flex-row items-center gap-2">
                  <Text class="text-[12px] text-model-graph">◇</Text>
                  <Text class="text-[12px] font-medium text-sidebar-foreground">
                    {`:${label}`}
                  </Text>
                </View>
                {count > 0 && (
                  <Text class="text-[11px] font-mono text-muted-foreground">
                    {String(count)}
                  </Text>
                )}
              </BaseButton>
            );
          })}
        </View>
      </Scroll>
    </View>
  );
}
