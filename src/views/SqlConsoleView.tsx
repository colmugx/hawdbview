import { Text, View } from "nsh";
import { DataTable, type DataTableColumn } from "nsh/base";
import { Button, Input } from "../ui";
import type { WorkspaceStore } from "../store/workspace";

export function SqlConsoleView(props: { store: WorkspaceStore }) {
  const s = props.store;

  const resultColumns = (): DataTableColumn[] => {
    const res = s.sqlResult();
    if (!res || res.columns.length === 0) return [];
    return res.columns.map((col, idx) => ({
      key: `c_${idx}`,
      title: col,
      width: 150,
      minWidth: 80,
      grow: idx === 1 ? 1 : undefined,
      resizable: true,
      sortable: true,
    }));
  };

  const resultRows = (): Record<string, string>[] => {
    const res = s.sqlResult();
    if (!res) return [];
    return res.rows.map((r) => {
      const obj: Record<string, string> = {};
      r.forEach((cell, idx) => {
        obj[`c_${idx}`] = cell;
      });
      return obj;
    });
  };

  const activeTable = () => s.selectedTableName() || "knowledge_documents";

  return (
    <View class="flex-1 bg-background flex-col">
      {/* SQL Editor Strip */}
      <View class="border-b border-border bg-card/60 px-3 py-2.5 gap-2">
        <View class="flex-row items-center justify-between">
          <View class="flex-row items-center gap-1.5">
            <Button
              label="SELECT *"
              variant="ghost"
              size="xs"
              onPress={() => {
                s.sqlQuery.set(`SELECT * FROM "${activeTable()}" LIMIT 50;`);
                s.runSql();
              }}
            />
            <Button
              label="COUNT(*)"
              variant="ghost"
              size="xs"
              onPress={() => {
                s.sqlQuery.set(`SELECT COUNT(*) AS total FROM "${activeTable()}";`);
                s.runSql();
              }}
            />
            <Button
              label="Show Tables"
              variant="ghost"
              size="xs"
              onPress={() => {
                s.sqlQuery.set(
                  "SELECT table_name FROM information_schema.tables ORDER BY table_name;"
                );
                s.runSql();
              }}
            />
          </View>

          <View class="flex-row items-center gap-1.5">
            <Button
              label="Import .sql…"
              variant="outline"
              size="xs"
              onPress={() => s.importSqlScriptFromDisk()}
            />
            <Button
              label="Run Query"
              variant="primary"
              size="xs"
              onPress={() => s.runSql()}
            />
          </View>
        </View>

        <Input
          value={s.sqlQuery()}
          onChange={(v) => s.sqlQuery.set(v)}
          placeholder="SELECT * FROM knowledge_documents LIMIT 25;"
          mono
        />
      </View>

      {/* Result Metadata Sub-bar */}
      <View class="h-[26px] border-b border-border bg-card/40 px-3 flex-row items-center justify-between">
        <Text class="text-[11px] font-medium text-muted-foreground">
          {s.sqlResult()
            ? s.sqlResult()!.error
              ? `Error: ${s.sqlResult()!.error}`
              : `${s.sqlResult()!.rows.length} rows · ${s.sqlResult()!.elapsedMs.toFixed(2)} ms`
            : "Run a SQL statement to see results"}
        </Text>
        <Text class="text-[11px] font-mono text-muted-foreground">
          PostgreSQL Dialect · HawDB
        </Text>
      </View>

      {/* Result Grid */}
      {s.sqlResult() && !s.sqlResult()!.error && resultColumns().length > 0 ? (
        <DataTable
          columns={resultColumns()}
          data={resultRows()}
          stripe
          rowHeight={30}
          headerHeight={30}
          fontSize={12}
          resizableColumns
          rowSelectable
          columnSelectable={false}
          class="flex-1 bg-background"
          classes={{
            header: "bg-card border-b border-border",
            headerCell:
              "px-3 border-r border-border/50 text-[11px] font-medium text-muted-foreground",
            cell: "px-3 text-[12px] font-mono text-foreground",
            row: "bg-background border-b border-border/35",
            rowOdd: "bg-muted/45",
            rowHover: "bg-accent/45",
            rowSelected: "bg-primary/18",
            resizeHandle: "bg-border",
          }}
        />
      ) : (
        <View class="flex-1 items-center justify-center p-8">
          <Text class="text-[12px] text-muted-foreground">
            {s.sqlResult()?.error
              ? s.sqlResult()!.error
              : "Press Run Query to execute SQL directly against embedded HawDB."}
          </Text>
        </View>
      )}
    </View>
  );
}
