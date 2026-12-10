import { Text, View } from "nsh";
import { DataTable, type DataTableColumn } from "nsh/base";
import { Button } from "../ui";
import type { WorkspaceStore } from "../store/workspace";

function inferColumnWidth(name: string, dataType: string): number {
  const lower = name.toLowerCase();
  const upperType = dataType.toUpperCase();
  if (lower.includes("title") || lower.includes("name") || lower.includes("desc")) {
    return 280;
  }
  if (lower.includes("id")) return 120;
  if (lower.includes("epoch") || lower.includes("time") || lower.includes("created")) {
    return 145;
  }
  if (upperType.includes("INT") || upperType.includes("FLOAT") || upperType.includes("DOUBLE")) {
    return 125;
  }
  return 150;
}

function isNumericType(dataType: string): boolean {
  const upper = dataType.toUpperCase();
  return (
    upper.includes("INT") ||
    upper.includes("FLOAT") ||
    upper.includes("DOUBLE") ||
    upper.includes("REAL") ||
    upper.includes("NUM")
  );
}

export function DataGridView(props: { store: WorkspaceStore }) {
  const s = props.store;

  const tbl = () => s.selectedTable();
  const rows = () => s.filteredRows();

  const columns = (): DataTableColumn[] => {
    const current = tbl();
    if (!current) return [];
    return current.columns.map((c, idx) => ({
      key: c.name,
      title: `${c.name}  ${c.type.toUpperCase()}`,
      width: inferColumnWidth(c.name, c.type),
      minWidth: 80,
      grow: idx === 1 ? 1 : undefined,
      align: isNumericType(c.type) ? "end" : "start",
      sortable: true,
      resizable: true,
      movable: true,
    }));
  };

  return (
    <View class="flex-1 bg-background flex-col">
      {!tbl() ? (
        <View class="flex-1 items-center justify-center gap-3 p-8">
          <Text class="text-[14px] font-semibold text-foreground">
            No tables in {s.activeWorkspaceName()}
          </Text>
          <Text class="text-[12px] text-muted-foreground">
            Create a new table, open an existing .hawdb folder, or seed sample data.
          </Text>
          <View class="flex-row items-center gap-2 pt-1">
            <Button
              label="New Table…"
              variant="primary"
              size="sm"
              onPress={() => s.activeModal.set("new-table")}
            />
            <Button
              label="Open Folder…"
              variant="secondary"
              size="sm"
              onPress={() => s.chooseFolderAndConnect()}
            />
            <Button
              label="Seed Sample DB"
              variant="outline"
              size="sm"
              onPress={() => s.seedSampleData()}
            />
          </View>
        </View>
      ) : (
        <DataTable
          columns={columns()}
          data={rows()}
          stripe
          rowHeight={32}
          headerHeight={32}
          fontSize={12}
          resizableColumns
          movableColumns
          rowSelectable
          columnSelectable={false}
          selection={{ row: s.selectedRowIndex() }}
          onSelectionChange={({ selection }) => {
            if (selection && typeof selection.row === "number") {
              s.selectedRowIndex.set(selection.row);
            }
          }}
          class="flex-1 bg-background"
          classes={{
            header: "bg-card border-b border-border",
            headerCell:
              "px-3 border-r border-border/50 text-[11px] font-medium text-muted-foreground",
            headerContent: "gap-1.5",
            cell: "px-3 text-[12px] text-foreground",
            row: "bg-background border-b border-border/35",
            rowOdd: "bg-muted/45",
            rowHover: "bg-accent/45",
            rowSelected: "bg-primary/18",
            resizeHandle: "bg-border",
            empty: "items-center justify-center p-8",
          }}
          empty={
            <View class="items-center gap-2">
              <Text class="text-[12px] text-muted-foreground">
                {s.rowFilter().trim()
                  ? `No rows match "${s.rowFilter()}"`
                  : `Table "${tbl()!.name}" has 0 rows`}
              </Text>
              <Button
                label="+ Insert Row…"
                variant="secondary"
                size="xs"
                onPress={() => s.activeModal.set("insert-row")}
              />
            </View>
          }
        />
      )}
    </View>
  );
}
