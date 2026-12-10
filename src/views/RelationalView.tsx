import { Scroll, signal, Text, View } from "nsh";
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
      <View class="px-4 py-2 border-b border-border bg-card flex-row items-center justify-between">
        <View class="flex-row items-center gap-2">
          <Text class="text-sm font-mono font-semibold text-foreground">
            {s.selectedTable()?.name ?? "No Table Selected"}
          </Text>
          <Badge
            label={
              s.selectedTable()?.storageMode === "strict_append"
                ? "strict_append"
                : "PostgreSQL Table"
            }
            tone="sql"
          />
          {s.selectedTable() ? (
            <Text class="text-xs font-mono text-muted-foreground">
              {`${s.selectedTable()!.columns.length} cols · ${s.selectedTable()!.rowCount} rows`}
            </Text>
          ) : null}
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
        <Scroll class="flex-1 p-4 gap-3">
          <Card
            title="Table Rows"
            subtitle="Live rows queried directly from embedded HawDB"
            rightSlot={
              <View class="flex-row items-center gap-2">
                <View class="w-44">
                  <Input
                    value={s.rowFilter()}
                    onChange={(v) => s.rowFilter.set(v)}
                    placeholder="Filter rows..."
                  />
                </View>
                <Button label="Export CSV…" variant="secondary" size="xs" onPress={() => s.exportCurrentTableCsv()} />
                <Button label="Refresh" variant="outline" size="xs" onPress={() => s.refreshCatalog()} />
              </View>
            }
          >
            {s.selectedTable() ? (
              <View class="gap-1.5">
                <View class="px-3 py-1.5 rounded-(--radius) bg-muted flex-row gap-3">
                  {s.selectedTable()!.columns.map((c) => (
                    <Text class="text-[11px] font-mono font-semibold text-muted-foreground flex-1">
                      {`${c.name} (${c.type})`}
                    </Text>
                  ))}
                </View>
                {filteredRows().length === 0 ? (
                  <Text class="px-3 py-2 text-xs text-muted-foreground">No matching rows.</Text>
                ) : (
                  filteredRows().map((row) => (
                    <View class="px-3 py-2 rounded-(--radius) border border-border bg-background flex-row gap-3">
                      {s.selectedTable()!.columns.map((c) => (
                        <Text class="text-xs font-mono text-foreground flex-1">
                          {row[c.name] ?? "NULL"}
                        </Text>
                      ))}
                    </View>
                  ))
                )}
              </View>
            ) : (
              <Text class="text-xs text-muted-foreground">Select or create a table to inspect data.</Text>
            )}
          </Card>

          {s.selectedTable() ? (
            <Card title="Insert Row" subtitle={`Executes real INSERT INTO "${s.selectedTable()!.name}"`}>
              <View class="flex-row items-center gap-2">
                {s.selectedTable()!.columns.slice(0, 5).map((col) => (
                  <View class="flex-1">
                    <Input
                      value={insertValues()[col.name] ?? ""}
                      onChange={(v) =>
                        insertValues.update((prev) => ({ ...prev, [col.name]: v }))
                      }
                      placeholder={`${col.name} (${col.type})`}
                      mono
                    />
                  </View>
                ))}
                <Button
                  label="+ Insert Row"
                  variant="primary"
                  size="sm"
                  onPress={() => {
                    const tbl = s.selectedTable();
                    if (!tbl) return;
                    s.insertRow(tbl.name, insertValues());
                    insertValues.set({});
                  }}
                />
              </View>
            </Card>
          ) : null}
        </Scroll>
      ) : s.relationalSubTab() === "structure" ? (
        <Scroll class="flex-1 p-4 gap-4">
          <Card title="Column Definitions" subtitle="Manage PostgreSQL columns via real ALTER TABLE DDL">
            {s.selectedTable() ? (
              <View class="gap-2">
                {s.selectedTable()!.columns.map((col) => (
                  <View class="px-3 py-2 rounded-(--radius) border border-border bg-background flex-row items-center justify-between">
                    <View class="flex-row items-center gap-2">
                      <Text class="text-xs font-mono font-semibold text-foreground">{col.name}</Text>
                      <Badge label={col.type} tone="sql" />
                      <Badge label={col.nullable ? "NULLABLE" : "NOT NULL"} tone="neutral" />
                      {col.primaryKey ? <Badge label="PK" tone="branch" /> : null}
                    </View>
                    <View class="flex-row items-center gap-1">
                      <Button
                        label="Select to Rename"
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
              <Text class="text-xs text-muted-foreground">No table selected.</Text>
            )}
          </Card>

          <View class="flex-row gap-4">
            <View class="flex-1">
              <Card title="Add Column" subtitle="Executes ALTER TABLE ... ADD COLUMN">
                <View class="flex-row items-center gap-2">
                  <View class="flex-1">
                    <Input value={newColName()} onChange={(v) => newColName.set(v)} placeholder="column_name" mono />
                  </View>
                  <View class="w-28">
                    <Input value={newColType()} onChange={(v) => newColType.set(v)} placeholder="TEXT" mono />
                  </View>
                  <Button
                    label="Add Column"
                    variant="primary"
                    size="sm"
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
              <Card title="Rename Column" subtitle="Executes ALTER TABLE ... RENAME COLUMN">
                <View class="flex-row items-center gap-2">
                  <View class="flex-1">
                    <Input value={renameTarget()} onChange={(v) => renameTarget.set(v)} placeholder="old_column" mono />
                  </View>
                  <View class="flex-1">
                    <Input value={renameTo()} onChange={(v) => renameTo.set(v)} placeholder="new_column" mono />
                  </View>
                  <Button
                    label="Rename"
                    variant="secondary"
                    size="sm"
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

          <Card title="Create New Table" subtitle="Executes CREATE TABLE on the connected HawDB database">
            <View class="flex-row items-center gap-2">
              <View class="flex-1">
                <Input value={newTableName()} onChange={(v) => newTableName.set(v)} placeholder="new_table_name" mono />
              </View>
              <View class="w-36">
                <Input value={newTablePk()} onChange={(v) => newTablePk.set(v)} placeholder="id" mono />
              </View>
              <Button
                label="+ Create Table"
                variant="primary"
                size="sm"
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
        <Scroll class="flex-1 p-4 gap-3">
          <Card
            title="SQL & SQL/PGQ Console"
            subtitle="Execute live PostgreSQL-dialect queries or import a .sql file from disk"
            rightSlot={
              <View class="flex-row gap-1.5">
                <Button
                  label="Import .sql…"
                  variant="secondary"
                  size="xs"
                  onPress={() => s.importSqlScriptFromDisk()}
                />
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
            }
          >
            <Input value={s.sqlQuery()} onChange={(v) => s.sqlQuery.set(v)} mono />
          </Card>

          {s.sqlResult() ? (
            <Card
              title="Query Results"
              subtitle={
                s.sqlResult()!.error
                  ? `Error: ${s.sqlResult()!.error}`
                  : `${s.sqlResult()!.rows.length} rows in ${s.sqlResult()!.elapsedMs.toFixed(2)} ms`
              }
            >
              {s.sqlResult()!.error ? (
                <Text class="text-xs font-mono text-destructive">{s.sqlResult()!.error}</Text>
              ) : (
                <View class="gap-1.5">
                  <View class="px-3 py-1.5 rounded-(--radius) bg-muted flex-row gap-3">
                    {s.sqlResult()!.columns.map((c) => (
                      <Text class="text-[11px] font-mono font-semibold text-muted-foreground flex-1">
                        {c}
                      </Text>
                    ))}
                  </View>
                  {s.sqlResult()!.rows.map((r) => (
                    <View class="px-3 py-1.5 rounded-(--radius) border border-border bg-background flex-row gap-3">
                      {r.map((cell) => (
                        <Text class="text-xs font-mono text-foreground flex-1">{cell}</Text>
                      ))}
                    </View>
                  ))}
                </View>
              )}
            </Card>
          ) : null}
        </Scroll>
      )}
    </View>
  );
}
