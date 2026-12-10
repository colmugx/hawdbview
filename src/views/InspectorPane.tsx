import { Scroll, Text, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import { formatBytes, type WorkspaceStore } from "../store/workspace";

export function InspectorPane(props: { store: WorkspaceStore }) {
  const s = props.store;

  const tbl = () => s.selectedTable();
  const row = () => s.selectedRow();

  const rowTitle = () => {
    const r = row();
    const t = tbl();
    if (!r || !t || t.columns.length === 0) return t?.name ?? "No selection";
    const pkCol = t.columns.find((c) => c.primaryKey) ?? t.columns[0];
    return r[pkCol.name] ?? `Row #${s.selectedRowIndex() + 1}`;
  };

  const vectorMeta = () => {
    const t = tbl();
    const match = s.vectorColumns().find((v) => v.tableName === t?.name);
    return match ?? s.vectorColumns()[0] ?? null;
  };

  const sampleVectorPreview = () => {
    const idx = s.selectedRowIndex();
    const cand = s.vectorCandidates()[idx % Math.max(s.vectorCandidates().length, 1)];
    if (!cand) return "[0.0234, -0.1142, 0.0891 ...]";
    return `[${cand.embedding
      .slice(0, 3)
      .map((n) => n.toFixed(4))
      .join(", ")} ...]`;
  };

  return (
    <View class="w-[268px] border-l border-border bg-card/65 flex-col">
      {/* Inspector Header */}
      <View class="px-3.5 py-2.5 border-b border-border flex-row items-center justify-between">
        <View class="flex-row items-center gap-2">
          <Text class="text-[13px] text-muted-foreground">ⓘ</Text>
          <View class="gap-0.5">
            <Text class="text-[12px] font-semibold text-foreground">
              Row Inspector
            </Text>
            <Text class="text-[11px] font-mono text-muted-foreground">
              {rowTitle()}
            </Text>
          </View>
        </View>
        <BaseButton
          desktop={{ windowDrag: false }}
          onPress={() => s.inspectorOpen.set(false)}
          class="px-1.5 py-0.5 rounded-[4px] active:bg-secondary"
        >
          <Text class="text-[12px] text-muted-foreground">✕</Text>
        </BaseButton>
      </View>

      <Scroll class="flex-1 px-3.5 py-3 gap-4">
        {/* Section 1: Row Details */}
        <View class="gap-2">
          <Text class="text-[11px] font-semibold text-foreground">
            Row Details
          </Text>
          {!tbl() || !row() ? (
            <Text class="text-[11px] text-muted-foreground">
              Select a row in the table to inspect its fields.
            </Text>
          ) : (
            <View class="gap-2.5">
              {tbl()!.columns.map((col) => {
                const val = row()![col.name] ?? "NULL";
                const isMono =
                  col.primaryKey ||
                  col.name.toLowerCase().includes("id") ||
                  col.type.toUpperCase().includes("INT") ||
                  col.type.toUpperCase().includes("FLOAT");
                return (
                  <View class="gap-0.5">
                    <View class="flex-row items-center justify-between">
                      <Text class="text-[10px] font-mono text-muted-foreground">
                        {col.name}
                      </Text>
                      <Text class="text-[10px] text-muted-foreground/80">
                        {col.type}
                      </Text>
                    </View>
                    <Text
                      class={`text-[12px] text-foreground ${
                        isMono ? "font-mono" : "font-sans"
                      }`}
                    >
                      {val}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}
        </View>

        {/* Section 2: Vector Payload */}
        <View class="pt-3 border-t border-border gap-1.5">
          <View class="flex-row items-center justify-between">
            <Text class="text-[11px] font-semibold text-foreground">
              Vector Payload
            </Text>
            <Text class="text-[10px] font-mono text-muted-foreground">
              {vectorMeta() ? `${vectorMeta()!.dimensions}d` : "768d"}
            </Text>
          </View>
          <Text class="text-[10px] font-mono text-muted-foreground">
            {vectorMeta() ? vectorMeta()!.columnName : "embedding"}
          </Text>
          <View class="rounded-[6px] bg-background border border-border/70 px-2 py-1.5">
            <Text class="text-[11px] font-mono text-foreground">
              {sampleVectorPreview()}
            </Text>
          </View>
        </View>

        {/* Section 3: System Metadata */}
        <View class="pt-3 border-t border-border gap-2">
          <Text class="text-[11px] font-semibold text-foreground">
            System Metadata
          </Text>
          <View class="gap-1.5">
            <View class="gap-0.5">
              <Text class="text-[10px] text-muted-foreground">Storage</Text>
              <Text class="text-[12px] font-mono text-foreground">
                {s.dbPath() === ":memory:"
                  ? "In-Memory"
                  : `${formatBytes(s.dirListing().total_size_bytes)} · ${s.dirListing().file_count} files`}
              </Text>
            </View>
            <View class="gap-0.5">
              <Text class="text-[10px] text-muted-foreground">Branch / Epoch</Text>
              <Text class="text-[12px] font-mono text-foreground">
                {`${s.activeBranch().name} · #${s.commitEpoch()}`}
              </Text>
            </View>
            <View class="gap-0.5">
              <Text class="text-[10px] text-muted-foreground">Durability</Text>
              <Text class="text-[12px] font-mono text-foreground">
                {s.durability()}
              </Text>
            </View>
          </View>
        </View>

        {/* Section 4: Directory Files (when disk-backed) */}
        {s.dbPath() !== ":memory:" && s.dirListing().entries.length > 0 && (
          <View class="pt-3 border-t border-border gap-1.5">
            <Text class="text-[11px] font-semibold text-foreground">
              Folder Files
            </Text>
            <View class="gap-1">
              {s.dirListing().entries.slice(0, 6).map((f) => (
                <View class="flex-row items-center justify-between">
                  <Text class="text-[11px] font-mono text-foreground">
                    {f.is_dir ? `${f.name}/` : f.name}
                  </Text>
                  <Text class="text-[10px] font-mono text-muted-foreground">
                    {f.is_dir ? "dir" : formatBytes(f.size_bytes)}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Section 5: Recent Engine Log */}
        {s.queryLogs().length > 0 && (
          <View class="pt-3 border-t border-border gap-1.5">
            <Text class="text-[11px] font-semibold text-foreground">
              Recent Activity
            </Text>
            <View class="gap-1.5">
              {s.queryLogs().slice(0, 3).map((entry) => (
                <View class="gap-0.5">
                  <View class="flex-row items-center justify-between">
                    <Text class="text-[10px] font-mono font-semibold text-primary">
                      {entry.kind}
                    </Text>
                    <Text class="text-[10px] font-mono text-muted-foreground">
                      {`${entry.elapsedMs.toFixed(1)} ms`}
                    </Text>
                  </View>
                  <Text class="text-[10px] font-mono text-muted-foreground">
                    {entry.statement.slice(0, 56)}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}
      </Scroll>
    </View>
  );
}
