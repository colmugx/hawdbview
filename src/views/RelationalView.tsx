import { Scroll, signal, Text, View } from "nsh";
import { Badge, Button, Card, Input } from "../ui";
import type { WorkspaceStore } from "../store/workspace";

export function RelationalView(props: { store: WorkspaceStore }) {
  const s = props.store;
  const newColName = signal("");
  const newColType = signal("TEXT");

  return (
    <View class="flex-1 flex-col bg-background">
      <View class="px-4 py-2 border-b border-border bg-card flex-row items-center justify-between">
        <View class="flex-row items-center gap-2">
          <Text class="text-sm font-mono font-semibold text-foreground">
            {s.selectedTable().name}
          </Text>
          <Badge
            label={
              s.selectedTable().storageMode === "strict_append"
                ? "strict_append"
                : "PostgreSQL Table"
            }
            tone="sql"
          />
        </View>
        <View class="flex-row gap-1">
          <Button
            label="Data"
            variant={s.relationalSubTab() === "data" ? "primary" : "ghost"}
            size="xs"
            onPress={() => s.relationalSubTab.set("data")}
          />
          <Button
            label="Structure / Columns"
            variant={s.relationalSubTab() === "structure" ? "primary" : "ghost"}
            size="xs"
            onPress={() => s.relationalSubTab.set("structure")}
          />
          <Button
            label="SQL / PGQ"
            variant={s.relationalSubTab() === "sql" ? "primary" : "ghost"}
            size="xs"
            onPress={() => s.relationalSubTab.set("sql")}
          />
        </View>
      </View>

      {s.relationalSubTab() === "data" ? (
        <Scroll class="flex-1 p-4 gap-2">
          <Card title="Table Rows" subtitle="PostgreSQL-dialect canonical rows">
            <View class="gap-1.5">
              {s.selectedTable().rows.map((row, idx) => (
                <View
                  key={String(idx)}
                  class="px-3 py-2 rounded-(--radius) border border-border bg-background flex-row gap-4"
                >
                  {s.selectedTable().columns.map((c) => (
                    <Text key={c.name} class="text-xs font-mono text-foreground flex-1">
                      {row[c.name] ?? "NULL"}
                    </Text>
                  ))}
                </View>
              ))}
            </View>
          </Card>
        </Scroll>
      ) : s.relationalSubTab() === "structure" ? (
        <Scroll class="flex-1 p-4 gap-4">
          <Card title="Column Definitions" subtitle="Manage PostgreSQL columns via ALTER TABLE">
            <View class="gap-2">
              {s.selectedTable().columns.map((col) => (
                <View
                  key={col.name}
                  class="px-3 py-2 rounded-(--radius) border border-border bg-background flex-row items-center justify-between"
                >
                  <View class="flex-row items-center gap-2">
                    <Text class="text-xs font-mono font-semibold text-foreground">{col.name}</Text>
                    <Badge label={col.type} tone="sql" />
                    {col.primaryKey ? <Badge label="PK" tone="branch" /> : null}
                  </View>
                  <Button
                    label="Drop"
                    variant="ghost"
                    size="xs"
                    disabled={col.primaryKey}
                    onPress={() => s.dropColumn(s.selectedTable().name, col.name)}
                  />
                </View>
              ))}
            </View>
          </Card>

          <Card title="Add Column" subtitle="Executes ALTER TABLE ... ADD COLUMN">
            <View class="flex-row items-center gap-2">
              <Input value={newColName} onChange={(v) => newColName.set(v)} placeholder="column_name" mono />
              <Input value={newColType} onChange={(v) => newColType.set(v)} placeholder="TEXT" mono />
              <Button
                label="Add Column"
                variant="primary"
                size="sm"
                onPress={() => {
                  if (!newColName().trim()) return;
                  s.addColumn(s.selectedTable().name, {
                    name: newColName().trim(),
                    type: newColType().trim() || "TEXT",
                    nullable: true,
                    defaultValue: "",
                    primaryKey: false,
                  });
                  newColName.set("");
                }}
              />
            </View>
          </Card>
        </Scroll>
      ) : (
        <Scroll class="flex-1 p-4">
          <Card title="SQL & SQL/PGQ Console" subtitle="Cascades optimizer & GRAPH_TABLE">
            <Input value={s.sqlQuery} onChange={(v) => s.sqlQuery.set(v)} mono />
          </Card>
        </Scroll>
      )}
    </View>
  );
}
