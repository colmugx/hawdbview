import { Scroll, signal, Text, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import { Badge, Button, Card, Input } from "../ui";
import type { WorkspaceStore } from "../store/workspace";

export function RelationalView(props: { store: WorkspaceStore }) {
  const s = props.store;
  const newColName = signal("");
  const newColType = signal("TEXT");
  const renameTarget = signal("");
  const renameTo = signal("");
  const newTableName = signal("");
  const newTablePk = signal("id");
  const insertValues = signal<Record<string, string>>({});

  const filteredRows = () => {
    const tbl = s.selectedTable();
    if (!tbl) return [];
    const q = s.rowFilter().trim().toLowerCase();
    if (!q) return tbl.rows;
    return tbl.rows.filter((r) =>
      Object.values(r).some((v) => v.toLowerCase().includes(q))
    );
  };

  return (
    <View class="flex-1 flex-col bg-background">
      {/* TablePro-style compact 36px sub-toolbar */}
      <View class="h-9 px-3 border-b border-border bg-card flex-row items-center justify-between gap-2">
        <View class="flex-row items-center gap-2">
          <Text class="text-[12px] font-mono font-semibold text-foreground">
            {s.selectedTable()?.name ?? "No Table Selected"}
          </Text>
          {s.selectedTable() ? (
            <Text class="text-[11px] font-mono text-muted-foreground">
              {`${s.selectedTable()!.columns.length} cols · ${s.selectedTable()!.rowCount} rows`}
            </Text>
          ) : null}
        </View>

        <View class="flex-row items-center gap-2">
          {s.relationalSubTab() === "data" ? (
            <View class="flex-row items-center gap-1.5">
              <View class="w-40">
                <Input
                  value={s.rowFilter()}
                  onChange={(v) => s.rowFilter.set(v)}
                  placeholder="Filter rows…"
                />
              </View>
              <Button label="Export CSV…" variant="outline" size="xs" onPress={() => s.exportCurrentTableCsv()} />
            </View>
          ) : null}

          {/* Segmented sub-tab switch */}
          <View class="flex-row bg-muted p-0.5 rounded-[6px] border border-border/60">
            {(
              [
                { id: "data", label: "Data" },
                { id: "structure", label: "Structure / Columns" },
                { id: "sql", label: "SQL / PGQ" },
              ] as const
            ).map((tab) => (
              <BaseButton
                onPress={() => s.relationalSubTab.set(tab.id)}
                class={`px-2 py-0.5 rounded-[4px] ${
                  s.relationalSubTab() === tab.id ? "bg-background border border-border/70" : ""
                }`}
              >
                <Text
                  class={`text-[11px] font-medium ${
                    s.relationalSubTab() === tab.id ? "text-foreground" : "text-muted-foreground"
                  }`}
                >
                  {tab.label}
                </Text>
              </BaseButton>
            ))}
          </View>
        </View>
      </View>

      {s.relationalSubTab() === "data" ? (
        <View class="flex-1 flex-col bg-background">
          {s.selectedTable() ? (
            <View class="flex-1 flex-col">
              {/* Sticky TablePro Column Header Bar */}
              <View class="px-3 py-1.5 bg-card border-b border-border flex-row gap-3">
                {s.selectedTable()!.columns.map((c) => (
                  <View class="flex-1 flex-row items-center gap-1">
                    <Text class="text-[11px] font-mono font-semibold text-foreground">{c.name}</Text>
                    <Text class="text-[10px] font-mono text-muted-foreground">{c.type}</Text>
                  </View>
                ))}
              </View>

              {/* Edge-to-edge zebra-striped data rows */}
              <Scroll class="flex-1 bg-background">
                {filteredRows().length === 0 ? (
                  <View class="px-4 py-6">
                    <Text class="text-[12px] text-muted-foreground">No matching rows.</Text>
                  </View>
                ) : (
                  filteredRows().map((row, rowIdx) => (
                    <View
                      class={`px-3 py-1.5 border-b border-border/50 flex-row gap-3 ${
                        rowIdx % 2 === 1 ? "bg-muted/35" : "bg-background"
                      }`}
                    >
                      {s.selectedTable()!.columns.map((c) => (
                        <Text class="text-[12px] font-mono text-foreground flex-1">
                          {row[c.name] ?? "NULL"}
                        </Text>
                      ))}
                    </View>
                  ))
                )}
              </Scroll>

              {/* Compact pinned bottom Insert Row bar */}
              <View class="px-3 py-2 border-t border-border bg-card flex-row items-center gap-1.5">
                {s.selectedTable()!.columns.slice(0, 5).map((col) => (
                  <View class="flex-1">
                    <Input
                      value={insertValues()[col.name] ?? ""}
                      onChange={(v) =>
                        insertValues.update((prev) => ({ ...prev, [col.name]: v }))
                      }
                      placeholder={col.name}
                      mono
                    />
                  </View>
                ))}
                <Button
                  label="+ Insert Row"
                  variant="primary"
                  size="xs"
                  onPress={() => {
                    const tbl = s.selectedTable();
                    if (!tbl) return;
                    s.insertRow(tbl.name, insertValues());
                    insertValues.set({});
                  }}
                />
              </View>
            </View>
          ) : (
            <View class="flex-1 items-center justify-center p-6">
              <Text class="text-[12px] text-muted-foreground">
                Select a table in the sidebar or create one in Structure / Columns.
              </Text>
            </View>
          )}
        </View>
      ) : s.relationalSubTab() === "structure" ? (
        <Scroll class="flex-1 p-3 gap-3 bg-background">
          <Card title="Column Definitions" subtitle="ALTER TABLE ADD / RENAME / DROP COLUMN">
            {s.selectedTable() ? (
              <View class="gap-1">
                {s.selectedTable()!.columns.map((col, idx) => (
                  <View
                    class={`px-2.5 py-1.5 rounded-[5px] flex-row items-center justify-between ${
                      idx % 2 === 1 ? "bg-muted/40" : "bg-background"
                    }`}
                  >
                    <View class="flex-row items-center gap-2">
                      <Text class="text-[12px] font-mono font-semibold text-foreground">{col.name}</Text>
                      <Badge label={col.type} tone="sql" />
                      <Badge label={col.nullable ? "NULL" : "NOT NULL"} tone="neutral" />
                      {col.primaryKey ? <Badge label="PK" tone="branch" /> : null}
                    </View>
                    <View class="flex-row items-center gap-1">
                      <Button
                        label="Rename"
                        variant="outline"
                        size="xs"
                        onPress={() => renameTarget.set(col.name)}
                      />
                      <Button
                        label="Drop"
                        variant="ghost"
                        size="xs"
                        disabled={col.primaryKey}
                        onPress={() => s.dropColumn(s.selectedTable()!.name, col.name)}
                      />
                    </View>
                  </View>
                ))}
              </View>
            ) : (
              <Text class="text-[12px] text-muted-foreground">No table selected.</Text>
            )}
          </Card>

          <View class="flex-row gap-3">
            <View class="flex-1">
              <Card title="Add Column">
                <View class="flex-row items-center gap-1.5">
                  <View class="flex-1">
                    <Input value={newColName()} onChange={(v) => newColName.set(v)} placeholder="column_name" mono />
                  </View>
                  <View class="w-24">
                    <Input value={newColType()} onChange={(v) => newColType.set(v)} placeholder="TEXT" mono />
                  </View>
                  <Button
                    label="Add"
                    variant="primary"
                    size="xs"
                    onPress={() => {
                      const tbl = s.selectedTable();
                      if (!tbl || !newColName().trim()) return;
                      s.addColumn(tbl.name, {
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
            </View>

            <View class="flex-1">
              <Card title="Rename Column">
                <View class="flex-row items-center gap-1.5">
                  <View class="flex-1">
                    <Input value={renameTarget()} onChange={(v) => renameTarget.set(v)} placeholder="old_name" mono />
                  </View>
                  <View class="flex-1">
                    <Input value={renameTo()} onChange={(v) => renameTo.set(v)} placeholder="new_name" mono />
                  </View>
                  <Button
                    label="Rename"
                    variant="secondary"
                    size="xs"
                    onPress={() => {
                      const tbl = s.selectedTable();
                      if (!tbl || !renameTarget().trim() || !renameTo().trim()) return;
                      s.renameColumn(tbl.name, renameTarget().trim(), renameTo().trim());
                      renameTarget.set("");
                      renameTo.set("");
                    }}
                  />
                </View>
              </Card>
            </View>
          </View>

          <Card title="Create New Table">
            <View class="flex-row items-center gap-1.5">
              <View class="flex-1">
                <Input value={newTableName()} onChange={(v) => newTableName.set(v)} placeholder="table_name" mono />
              </View>
              <View class="w-32">
                <Input value={newTablePk()} onChange={(v) => newTablePk.set(v)} placeholder="id" mono />
              </View>
              <Button
                label="+ Create Table"
                variant="primary"
                size="xs"
                onPress={() => {
                  if (!newTableName().trim()) return;
                  s.createTable(newTableName(), newTablePk(), "TEXT");
                  newTableName.set("");
                }}
              />
            </View>
          </Card>
        </Scroll>
      ) : (
        <View class="flex-1 flex-col bg-background">
          {/* SQL Editor Pane */}
          <View class="p-3 border-b border-border bg-card gap-2">
            <View class="flex-row items-center justify-between">
              <Text class="text-[12px] font-semibold text-foreground">SQL & SQL/PGQ Console</Text>
              <View class="flex-row gap-1.5">
                <Button label="Import .sql…" variant="outline" size="xs" onPress={() => s.importSqlScriptFromDisk()} />
                <Button
                  label="system.tables"
                  variant="ghost"
                  size="xs"
                  onPress={() => {
                    s.sqlQuery.set("SELECT * FROM system.tables;");
                    s.runSql("SELECT * FROM system.tables;");
                  }}
                />
                <Button
                  label="information_schema"
                  variant="ghost"
                  size="xs"
                  onPress={() => {
                    s.sqlQuery.set("SELECT table_name, column_name, data_type FROM information_schema.columns LIMIT 30;");
                    s.runSql("SELECT table_name, column_name, data_type FROM information_schema.columns LIMIT 30;");
                  }}
                />
                <Button label="Run SQL" variant="primary" size="xs" onPress={() => s.runSql()} />
              </View>
            </View>
            <Input value={s.sqlQuery()} onChange={(v) => s.sqlQuery.set(v)} mono />
          </View>

          {/* Edge-to-edge SQL Result Grid */}
          <Scroll class="flex-1 bg-background">
            {s.sqlResult() ? (
              s.sqlResult()!.error ? (
                <View class="p-3">
                  <Text class="text-[12px] font-mono text-destructive">{s.sqlResult()!.error}</Text>
                </View>
              ) : (
                <View class="flex-col">
                  <View class="px-3 py-1.5 bg-card border-b border-border flex-row gap-3">
                    {s.sqlResult()!.columns.map((c) => (
                      <Text class="text-[11px] font-mono font-semibold text-muted-foreground flex-1">
                        {c}
                      </Text>
                    ))}
                  </View>
                  {s.sqlResult()!.rows.map((r, idx) => (
                    <View
                      class={`px-3 py-1.5 border-b border-border/50 flex-row gap-3 ${
                        idx % 2 === 1 ? "bg-muted/35" : "bg-background"
                      }`}
                    >
                      {r.map((cell) => (
                        <Text class="text-[12px] font-mono text-foreground flex-1">{cell}</Text>
                      ))}
                    </View>
                  ))}
                </View>
              )
            ) : (
              <View class="p-4">
                <Text class="text-[12px] text-muted-foreground">
                  Run a PostgreSQL or SQL/PGQ query above to inspect results.
                </Text>
              </View>
            )}
          </Scroll>
        </View>
      )}
    </View>
  );
}
