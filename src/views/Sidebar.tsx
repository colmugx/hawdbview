import { Scroll, Text, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import { titleBar } from "nsh/desktop";
import { Button } from "../ui";
import type { WorkspaceStore } from "../store/workspace";

export function Sidebar(props: { store: WorkspaceStore }) {
  const s = props.store;

  const labelCounts = () => {
    const map = new Map<string, number>();
    for (const n of s.graphNodes()) {
      map.set(n.label, (map.get(n.label) ?? 0) + 1);
    }
    return Array.from(map.entries());
  };

  const barHeight = () => {
    try {
      return titleBar().height || 44;
    } catch {
      return 44;
    }
  };

  const trafficLightLeft = () => {
    try {
      return titleBar().left || 12;
    } catch {
      return 12;
    }
  };

  return (
    <View class="w-56 border-r border-border bg-sidebar/75 flex-col">
      {/* Native traffic-light zone (draggable window header) */}
      <View
        desktop={{ windowDrag: true }}
        style={{ height: barHeight(), paddingLeft: trafficLightLeft() + 8 }}
        class="pr-2.5 flex-row items-center justify-end gap-1"
      >
        <Button label="Refresh" variant="ghost" size="xs" onPress={() => s.refreshCatalog()} />
      </View>

      <Scroll class="flex-1 px-2 pb-3 gap-3.5">
        {/* Workspaces / Locations */}
        <View class="gap-0.5">
          <View class="px-2 py-1 flex-row items-center justify-between">
            <Text class="text-[11px] font-semibold text-muted-foreground">Workspaces</Text>
            <Button label="Open…" variant="ghost" size="xs" onPress={() => s.chooseFolderAndConnect()} />
          </View>
          <BaseButton
            onPress={() => s.connectDatabase(":memory:", "In-Memory Scratchpad")}
            class={`px-2 py-1 rounded-[6px] flex-row items-center justify-between ${
              s.dbPath() === ":memory:" ? "bg-primary" : ""
            }`}
          >
            <Text
              class={`text-[12px] font-medium ${
                s.dbPath() === ":memory:" ? "text-primary-foreground" : "text-sidebar-foreground"
              }`}
            >
              In-Memory
            </Text>
            <Text
              class={`text-[10px] font-mono ${
                s.dbPath() === ":memory:" ? "text-primary-foreground/80" : "text-muted-foreground"
              }`}
            >
              RAM
            </Text>
          </BaseButton>
          {s.workspaces().map((ws) => (
            <BaseButton
              onPress={() => s.connectDatabase(ws.path, ws.name)}
              class={`px-2 py-1 rounded-[6px] flex-row items-center justify-between ${
                s.dbPath() === ws.path ? "bg-primary" : ""
              }`}
            >
              <Text
                class={`text-[12px] font-medium ${
                  s.dbPath() === ws.path ? "text-primary-foreground" : "text-sidebar-foreground"
                }`}
              >
                {ws.name}
              </Text>
              <Text
                class={`text-[10px] font-mono ${
                  s.dbPath() === ws.path ? "text-primary-foreground/80" : "text-muted-foreground"
                }`}
              >
                DISK
              </Text>
            </BaseButton>
          ))}
        </View>

        {/* Relational Tables */}
        <View class="gap-0.5">
          <View class="px-2 py-1 flex-row items-center justify-between">
            <Text class="text-[11px] font-semibold text-muted-foreground">
              {`Tables (${s.tables().length})`}
            </Text>
            <Text class="text-[10px] font-mono text-model-sql">SQL</Text>
          </View>
          {s.tables().length === 0 ? (
            <Text class="px-2 py-1 text-[11px] text-muted-foreground">No tables</Text>
          ) : (
            s.tables().map((tbl) => {
              const active = () =>
                s.selectedTableName() === tbl.name && s.activeTab() === "relational";
              return (
                <BaseButton
                  onPress={() => {
                    s.selectedTableName.set(tbl.name);
                    s.activeTab.set("relational");
                  }}
                  class={`px-2 py-1 rounded-[6px] flex-row items-center justify-between ${
                    active() ? "bg-primary" : ""
                  }`}
                >
                  <Text
                    class={`text-[12px] font-mono ${
                      active() ? "text-primary-foreground font-medium" : "text-sidebar-foreground"
                    }`}
                  >
                    {tbl.name}
                  </Text>
                  <Text
                    class={`text-[10px] font-mono ${
                      active() ? "text-primary-foreground/80" : "text-muted-foreground"
                    }`}
                  >
                    {tbl.rowCount}
                  </Text>
                </BaseButton>
              );
            })
          )}
        </View>

        {/* Vector Indexes */}
        <View class="gap-0.5">
          <View class="px-2 py-1 flex-row items-center justify-between">
            <Text class="text-[11px] font-semibold text-muted-foreground">Vectors</Text>
            <Text class="text-[10px] font-mono text-model-vector">DiskANN</Text>
          </View>
          {s.vectorColumns().length > 0 ? (
            s.vectorColumns().map((vc) => (
              <BaseButton
                onPress={() => s.activeTab.set("vector")}
                class={`px-2 py-1 rounded-[6px] flex-row items-center justify-between ${
                  s.activeTab() === "vector" ? "bg-primary" : ""
                }`}
              >
                <Text
                  class={`text-[12px] font-mono ${
                    s.activeTab() === "vector" ? "text-primary-foreground" : "text-sidebar-foreground"
                  }`}
                >
                  {`${vc.tableName}.${vc.columnName}`}
                </Text>
                <Text
                  class={`text-[10px] font-mono ${
                    s.activeTab() === "vector" ? "text-primary-foreground/80" : "text-muted-foreground"
                  }`}
                >
                  {`${vc.dimensions}d`}
                </Text>
              </BaseButton>
            ))
          ) : (
            <BaseButton
              onPress={() => s.activeTab.set("vector")}
              class={`px-2 py-1 rounded-[6px] flex-row items-center justify-between ${
                s.activeTab() === "vector" ? "bg-primary" : ""
              }`}
            >
              <Text
                class={`text-[12px] font-mono ${
                  s.activeTab() === "vector" ? "text-primary-foreground" : "text-sidebar-foreground"
                }`}
              >
                pca_embedding_space
              </Text>
              <Text
                class={`text-[10px] font-mono ${
                  s.activeTab() === "vector" ? "text-primary-foreground/80" : "text-muted-foreground"
                }`}
              >
                RaBitQ
              </Text>
            </BaseButton>
          )}
        </View>

        {/* Canonical Property Graph */}
        <View class="gap-0.5">
          <View class="px-2 py-1 flex-row items-center justify-between">
            <Text class="text-[11px] font-semibold text-muted-foreground">
              {`Graph (${s.graphNodes().length})`}
            </Text>
            <Text class="text-[10px] font-mono text-model-graph">Cypher</Text>
          </View>
          {labelCounts().length === 0 ? (
            <Text class="px-2 py-1 text-[11px] text-muted-foreground">No nodes</Text>
          ) : (
            labelCounts().map(([lbl, count]) => (
              <BaseButton
                onPress={() => s.activeTab.set("graph")}
                class="px-2 py-1 rounded-[6px] flex-row items-center justify-between"
              >
                <Text class="text-[12px] font-mono text-sidebar-foreground">{`:${lbl}`}</Text>
                <Text class="text-[10px] font-mono text-muted-foreground">{count}</Text>
              </BaseButton>
            ))
          )}
        </View>
      </Scroll>
    </View>
  );
}
