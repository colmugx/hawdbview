import { Scroll, Text, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import { Badge } from "../ui";
import type { WorkspaceStore } from "../store/workspace";

export function Sidebar(props: { store: WorkspaceStore }) {
  const s = props.store;

  return (
    <View class="w-60 border-r border-border bg-sidebar flex-col">
      <View class="px-3 py-2.5 border-b border-border flex-row items-center justify-between">
        <Text class="text-xs font-semibold text-sidebar-foreground uppercase">Explorer</Text>
        <Badge label={s.activeBranch().name} tone="branch" />
      </View>

      <Scroll class="flex-1 p-2 gap-3">
        <View class="gap-1">
          <View class="px-2 py-1 flex-row items-center justify-between">
            <Text class="text-[11px] font-semibold text-muted-foreground uppercase">
              Relational Tables
            </Text>
            <Badge label="SQL" tone="sql" />
          </View>
          {s.tables().map((tbl) => (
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
              <Text class="text-[10px] text-muted-foreground">
                {tbl.storageMode === "strict_append" ? "append" : `${tbl.rowCount}`}
              </Text>
            </BaseButton>
          ))}
        </View>

        <View class="gap-1">
          <View class="px-2 py-1 flex-row items-center justify-between">
            <Text class="text-[11px] font-semibold text-muted-foreground uppercase">
              Vector Projections
            </Text>
            <Badge label="DiskANN" tone="vector" />
          </View>
          <BaseButton
            onPress={() => s.activeTab.set("vector")}
            class="px-2.5 py-1.5 rounded-(--radius) flex-row items-center justify-between"
          >
            <Text class="text-xs font-mono text-sidebar-foreground">note_embeddings_768d</Text>
            <Text class="text-[10px] text-model-vector">RaBitQ 4b</Text>
          </BaseButton>
        </View>

        <View class="gap-1">
          <View class="px-2 py-1 flex-row items-center justify-between">
            <Text class="text-[11px] font-semibold text-muted-foreground uppercase">
              Canonical Graph
            </Text>
            <Badge label="Cypher" tone="graph" />
          </View>
          {["Note (4.1k)", "Entity (1.9k)", "Agent (32)", "Session (640)"].map((lbl) => (
            <BaseButton
              onPress={() => s.activeTab.set("graph")}
              class="px-2.5 py-1.5 rounded-(--radius) flex-row items-center"
            >
              <Text class="text-xs text-sidebar-foreground">{lbl}</Text>
            </BaseButton>
          ))}
        </View>
      </Scroll>
    </View>
  );
}
