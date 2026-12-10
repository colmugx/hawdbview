import { Scroll, Text, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import { Badge, Button } from "../ui";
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

  return (
    <View class="w-64 border-r border-border bg-sidebar flex-col">
      <View class="px-3 py-2.5 border-b border-border flex-row items-center justify-between">
        <Text class="text-xs font-semibold text-sidebar-foreground uppercase">Explorer</Text>
        <Button label="Refresh" variant="ghost" size="xs" onPress={() => s.refreshCatalog()} />
      </View>

      <Scroll class="flex-1 p-2 gap-3">
        <View class="gap-1">
          <View class="px-2 py-1 flex-row items-center justify-between">
            <Text class="text-[11px] font-semibold text-muted-foreground uppercase">
              Workspaces ({s.workspaces().length})
            </Text>
            <Button label="Open…" variant="ghost" size="xs" onPress={() => s.chooseFolderAndConnect()} />
          </View>
          <BaseButton
            onPress={() => s.connectDatabase(":memory:", "In-Memory Scratchpad")}
            class={`px-2.5 py-1.5 rounded-(--radius) flex-row items-center justify-between ${
              s.dbPath() === ":memory:" ? "bg-accent" : ""
            }`}
          >
            <Text class="text-xs font-mono text-sidebar-foreground">:memory:</Text>
            <Badge label="RAM" tone="neutral" />
          </BaseButton>
          {s.workspaces().map((ws) => (
            <BaseButton
              onPress={() => s.connectDatabase(ws.path, ws.name)}
              class={`px-2.5 py-1.5 rounded-(--radius) flex-row items-center justify-between ${
                s.dbPath() === ws.path ? "bg-accent" : ""
              }`}
            >
              <Text class="text-xs font-mono text-sidebar-foreground">{ws.name}</Text>
              <Badge label="DISK" tone="ok" />
            </BaseButton>
          ))}
        </View>

        <View class="gap-1">
          <View class="px-2 py-1 flex-row items-center justify-between">
            <Text class="text-[11px] font-semibold text-muted-foreground uppercase">
              Relational Tables ({s.tables().length})
            </Text>
            <Badge label="SQL" tone="sql" />
          </View>
          {s.tables().length === 0 ? (
            <Text class="px-2.5 py-1 text-xs text-muted-foreground">No tables in database</Text>
          ) : (
            s.tables().map((tbl) => (
              <BaseButton
                onPress={() => {
                  s.selectedTableName.set(tbl.name);
                  s.activeTab.set("relational");
                }}
                class={`px-2.5 py-1.5 rounded-(--radius) flex-row items-center justify-between ${
                  s.selectedTableName() === tbl.name && s.activeTab() === "relational"
                    ? "bg-accent"
                    : ""
                }`}
              >
                <Text class="text-xs font-mono text-sidebar-foreground">{tbl.name}</Text>
                <Text class="text-[10px] font-mono text-muted-foreground">{tbl.rowCount}</Text>
              </BaseButton>
            ))
          )}
        </View>

        <View class="gap-1">
          <View class="px-2 py-1 flex-row items-center justify-between">
            <Text class="text-[11px] font-semibold text-muted-foreground uppercase">
              Vector Projections
            </Text>
            <Badge label="DiskANN" tone="vector" />
          </View>
          {s.vectorColumns().length > 0 ? (
            s.vectorColumns().map((vc) => (
              <BaseButton
                onPress={() => s.activeTab.set("vector")}
                class="px-2.5 py-1.5 rounded-(--radius) flex-row items-center justify-between"
              >
                <Text class="text-xs font-mono text-sidebar-foreground">
                  {`${vc.tableName}.${vc.columnName}`}
                </Text>
                <Text class="text-[10px] text-model-vector">{`${vc.dimensions}d`}</Text>
              </BaseButton>
            ))
          ) : (
            <BaseButton
              onPress={() => s.activeTab.set("vector")}
              class="px-2.5 py-1.5 rounded-(--radius) flex-row items-center justify-between"
            >
              <Text class="text-xs font-mono text-sidebar-foreground">pca_embedding_space</Text>
              <Text class="text-[10px] text-model-vector">RaBitQ 4b</Text>
            </BaseButton>
          )}
        </View>

        <View class="gap-1">
          <View class="px-2 py-1 flex-row items-center justify-between">
            <Text class="text-[11px] font-semibold text-muted-foreground uppercase">
              Canonical Graph ({s.graphNodes().length})
            </Text>
            <Badge label="Cypher" tone="graph" />
          </View>
          {labelCounts().length === 0 ? (
            <Text class="px-2.5 py-1 text-xs text-muted-foreground">No graph nodes yet</Text>
          ) : (
            labelCounts().map(([lbl, count]) => (
              <BaseButton
                onPress={() => s.activeTab.set("graph")}
                class="px-2.5 py-1.5 rounded-(--radius) flex-row items-center justify-between"
              >
                <Text class="text-xs font-mono text-sidebar-foreground">{`:${lbl}`}</Text>
                <Text class="text-[10px] font-mono text-muted-foreground">{count}</Text>
              </BaseButton>
            ))
          )}
        </View>
      </Scroll>
    </View>
  );
}
