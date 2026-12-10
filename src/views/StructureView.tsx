import { signal, Text, View } from "nsh";
import { DataTable, type DataTableColumn } from "nsh/base";
import { Button, Input } from "../ui";
import type { WorkspaceStore } from "../store/workspace";

const STRUCTURE_COLUMNS: DataTableColumn[] = [
  { key: "name", title: "Column", width: 180, grow: 1, resizable: true },
  { key: "type", title: "Data Type", width: 130, resizable: true },
  { key: "nullable", title: "Nullable", width: 90 },
  { key: "defaultValue", title: "Default", width: 120 },
  { key: "key", title: "Key", width: 80 },
];

export function StructureView(props: { store: WorkspaceStore }) {
  const s = props.store;
  const newColName = signal("");
  const newColType = signal("TEXT");
  const newColNullable = signal(true);
  const selectedColIdx = signal(0);
  const renameInput = signal("");

  const tbl = () => s.selectedTable();

  const colRows = () => {
    const current = tbl();
    if (!current) return [];
    return current.columns.map((c) => ({
      name: c.name,
      type: c.type.toUpperCase(),
      nullable: c.nullable ? "YES" : "NO",
      defaultValue: c.defaultValue || "—",
      key: c.primaryKey ? "PRIMARY" : "—",
    }));
  };

  const selectedCol = () => {
    const current = tbl();
    if (!current || current.columns.length === 0) return null;
    return current.columns[selectedColIdx()] ?? current.columns[0] ?? null;
  };

  const handleAddColumn = () => {
    const current = tbl();
    const name = newColName().trim();
    if (!current || !name) return;
    s.addColumn(current.name, {
      name,
      type: newColType().trim() || "TEXT",
      nullable: newColNullable(),
      defaultValue: "",
      primaryKey: false,
    });
    newColName.set("");
  };

  const handleRenameColumn = () => {
    const current = tbl();
    const col = selectedCol();
    const next = renameInput().trim();
    if (!current || !col || !next || next === col.name) return;
    s.renameColumn(current.name, col.name, next);
    renameInput.set("");
  };

  const handleDropColumn = () => {
    const current = tbl();
    const col = selectedCol();
    if (!current || !col || col.primaryKey) return;
    s.dropColumn(current.name, col.name);
    selectedColIdx.set(0);
  };

  return (
    <View class="flex-1 bg-background flex-col">
      {!tbl() ? (
        <View class="flex-1 items-center justify-center gap-2 p-8">
          <Text class="text-[13px] font-medium text-foreground">
            Select or create a table to inspect its structure.
          </Text>
          <Button
            label="New Table…"
            variant="primary"
            size="sm"
            onPress={() => s.activeModal.set("new-table")}
          />
        </View>
      ) : (
        <>
          <DataTable
            columns={STRUCTURE_COLUMNS}
            data={colRows()}
            stripe
            rowHeight={32}
            headerHeight={32}
            fontSize={12}
            resizableColumns
            rowSelectable
            columnSelectable={false}
            selection={{ row: selectedColIdx() }}
            onSelectionChange={({ selection }) => {
              if (selection && typeof selection.row === "number") {
                selectedColIdx.set(selection.row);
                const c = tbl()?.columns[selection.row];
                if (c) renameInput.set(c.name);
              }
            }}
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

          {/* Compact TablePro-style bottom schema toolbar */}
          <View class="border-t border-border bg-card/80 px-3 py-2 flex-row items-center justify-between gap-2">
            <View class="flex-row items-center gap-1.5">
              <Text class="text-[11px] font-medium text-muted-foreground">
                Add Column:
              </Text>
              <View class="w-32">
                <Input
                  value={newColName()}
                  onChange={(v) => newColName.set(v)}
                  placeholder="column_name"
                  mono
                />
              </View>
              <View class="w-24">
                <Input
                  value={newColType()}
                  onChange={(v) => newColType.set(v)}
                  placeholder="TEXT"
                  mono
                />
              </View>
              <Button
                label={newColNullable() ? "NULL" : "NOT NULL"}
                variant="outline"
                size="xs"
                onPress={() => newColNullable.update((v) => !v)}
              />
              <Button
                label="+ Add"
                variant="primary"
                size="xs"
                onPress={handleAddColumn}
              />
            </View>

            {selectedCol() && (
              <View class="flex-row items-center gap-1.5">
                <View class="w-28">
                  <Input
                    value={renameInput()}
                    onChange={(v) => renameInput.set(v)}
                    placeholder={selectedCol()!.name}
                    mono
                  />
                </View>
                <Button
                  label="Rename"
                  variant="secondary"
                  size="xs"
                  onPress={handleRenameColumn}
                />
                <Button
                  label="Drop"
                  variant="destructive"
                  size="xs"
                  disabled={selectedCol()!.primaryKey}
                  onPress={handleDropColumn}
                />
              </View>
            )}
          </View>
        </>
      )}
    </View>
  );
}
