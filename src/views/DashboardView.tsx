import { Canvas, Scroll, signal, Text, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import { Badge, Button, Card, Input } from "../ui";
import { formatBytes, type WorkspaceStore } from "../store/workspace";

export function DashboardView(props: { store: WorkspaceStore }) {
  const s = props.store;
  const newBranchName = signal("");
  const newDbName = signal("");

  return (
    <Scroll class="flex-1 bg-background">
      {/* Compact hairline 4-column summary strip (Finder/TablePro Inspector style) */}
      <View class="flex-row border-b border-border bg-card">
        <View class="flex-1 px-4 py-2.5 border-r border-border">
          <Text class="text-[11px] text-muted-foreground">Commit Epoch</Text>
          <View class="flex-row items-baseline justify-between mt-0.5">
            <Text class="text-[18px] font-mono font-semibold text-foreground">#{s.commitEpoch()}</Text>
            <Badge label={s.connected() ? "Live" : "Offline"} tone={s.connected() ? "ok" : "warn"} />
          </View>
        </View>
        <View class="flex-1 px-4 py-2.5 border-r border-border">
          <Text class="text-[11px] text-muted-foreground">Relational Tables</Text>
          <View class="flex-row items-baseline justify-between mt-0.5">
            <Text class="text-[18px] font-mono font-semibold text-model-sql">
              {`${s.tables().length} / ${s.totalRows()}`}
            </Text>
            <Badge label="SQL" tone="sql" />
          </View>
        </View>
        <View class="flex-1 px-4 py-2.5 border-r border-border">
          <Text class="text-[11px] text-muted-foreground">Storage Footprint</Text>
          <View class="flex-row items-baseline justify-between mt-0.5">
            <Text class="text-[18px] font-mono font-semibold text-model-vector">
              {s.dirListing().exists ? formatBytes(s.dirListing().total_size_bytes) : "RAM"}
            </Text>
            <Badge label={s.dirListing().exists ? `${s.dirListing().file_count} files` : ":memory:"} tone="vector" />
          </View>
        </View>
        <View class="flex-1 px-4 py-2.5">
          <Text class="text-[11px] text-muted-foreground">Canonical Graph</Text>
          <View class="flex-row items-baseline justify-between mt-0.5">
            <Text class="text-[18px] font-mono font-semibold text-model-graph">
              {`${s.graphNodes().length} / ${s.graphEdges().length}`}
            </Text>
            <Badge label="Cypher" tone="graph" />
          </View>
        </View>
      </View>

      <View class="p-3.5 gap-3">
        {/* Connection & Folder Bar */}
        <Card
          title="HawDB Engine Connection & Workspace Manager"
          rightSlot={
            <View class="flex-row gap-1.5">
              <Button label="Choose Folder…" variant="primary" size="xs" onPress={() => s.chooseFolderAndConnect()} />
              <Button
                label={s.durability()}
                variant="outline"
                size="xs"
                onPress={() =>
                  s.durability.set(
                    s.durability() === "SyncOnEveryWrite" ? "SyncOnCheckpoint" : "SyncOnEveryWrite"
                  )
                }
              />
              <Button label="Import .sql…" variant="outline" size="xs" onPress={() => s.importSqlScriptFromDisk()} />
              <Button label="Seed Sample DB" variant="secondary" size="xs" onPress={() => s.seedSampleData()} />
            </View>
          }
        >
          <View class="flex-row items-center gap-1.5">
            <View class="flex-1">
              <Input
                value={s.dbPathInput()}
                onChange={(v) => s.dbPathInput.set(v)}
                placeholder=":memory: or /Users/you/my-project.hawdb"
                mono
              />
            </View>
            <Button label="Connect" variant="primary" size="xs" onPress={() => s.connectDatabase()} />
            <Button label="Save Workspace" variant="outline" size="xs" onPress={() => s.saveCurrentWorkspace()} />
          </View>

          <View class="flex-row items-center gap-1.5">
            <View class="flex-1">
              <Input
                value={newDbName()}
                onChange={(v) => newDbName.set(v)}
                placeholder="New local HawDB folder name (e.g. knowledge-v2)"
                mono
              />
            </View>
            <Button
              label="+ Create Local DB"
              variant="secondary"
              size="xs"
              onPress={() => {
                s.createNewLocalDatabase(newDbName());
                newDbName.set("");
              }}
            />
          </View>
        </Card>

        <View class="flex-row gap-3">
          {/* Saved Workspaces & Finder Directory Listing */}
          <View class="flex-1">
            <Card title="Saved Workspaces & Directory Files">
              <View class="gap-1.5">
                {s.workspaces().length === 0 ? (
                  <Text class="text-[12px] text-muted-foreground">
                    No saved disk workspaces yet. Choose a folder or create a new local DB above.
                  </Text>
                ) : (
                  s.workspaces().map((ws) => (
                    <View class="px-2.5 py-1.5 rounded-[5px] border border-border/80 bg-card/50 flex-row items-center justify-between gap-2">
                      <View class="flex-1">
                        <Text class="text-[12px] font-mono font-medium text-foreground">{ws.name}</Text>
                        <Text class="text-[10px] font-mono text-muted-foreground">{ws.path}</Text>
                      </View>
                      <View class="flex-row gap-1">
                        <Button label="Open" variant="outline" size="xs" onPress={() => s.connectDatabase(ws.path, ws.name)} />
                        <Button label="Remove" variant="ghost" size="xs" onPress={() => s.removeWorkspace(ws.id)} />
                      </View>
                    </View>
                  ))
                )}

                {s.dirListing().exists && s.dirListing().entries.length > 0 ? (
                  <View class="gap-0.5 pt-2 border-t border-border/80">
                    <Text class="text-[11px] font-semibold text-muted-foreground mb-1">
                      {`Folder Contents (${s.dirListing().entries.length})`}
                    </Text>
                    {s.dirListing().entries.slice(0, 6).map((ent, idx) => (
                      <View
                        class={`px-2 py-1 rounded-[4px] flex-row items-center justify-between ${
                          idx % 2 === 1 ? "bg-muted/40" : ""
                        }`}
                      >
                        <Text class="text-[11px] font-mono text-foreground">
                          {ent.is_dir ? `[dir] ${ent.name}` : ent.name}
                        </Text>
                        <Text class="text-[11px] font-mono text-muted-foreground">
                          {formatBytes(ent.size_bytes)}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>
            </Card>
          </View>

          {/* CoW Branches */}
          <View class="flex-1">
            <Card title="Agent Copy-on-Write Branches">
              <View class="flex-row items-center gap-1.5">
                <View class="flex-1">
                  <Input
                    value={newBranchName()}
                    onChange={(v) => newBranchName.set(v)}
                    placeholder="agent/experiment-01"
                    mono
                  />
                </View>
                <Button
                  label="+ New Branch"
                  variant="outline"
                  size="xs"
                  onPress={() => {
                    s.createBranch(newBranchName());
                    newBranchName.set("");
                  }}
                />
              </View>
              <View class="gap-1">
                {s.branches().map((b) => (
                  <BaseButton
                    onPress={() => s.switchBranch(b.id)}
                    class={`px-2.5 py-1.5 rounded-[5px] border flex-row items-center justify-between ${
                      b.id === s.activeBranchId()
                        ? "border-model-branch bg-model-branch/10"
                        : "border-border/80 bg-background"
                    }`}
                  >
                    <View>
                      <Text class="text-[12px] font-mono font-medium text-foreground">{b.name}</Text>
                      <Text class="text-[10px] text-muted-foreground">
                        {`from ${b.parent} @ rev ${b.baseRevision}`}
                      </Text>
                    </View>
                    <Badge label={b.id === s.activeBranchId() ? "Active" : b.status} tone="branch" />
                  </BaseButton>
                ))}
              </View>
            </Card>
          </View>
        </View>

        <View class="flex-row gap-3">
          <View class="flex-1">
            <Card title="Multi-Model Storage Distribution">
              <Canvas
                style={{ height: 128, borderRadius: 6 }}
                draw={(cx, { width, height }) => {
                  if (width <= 0 || height <= 0) return;
                  try {
                    const items = [
                      { label: "SQL Rows", val: Math.max(s.totalRows(), 1), color: "#007aff" },
                      { label: "Vectors", val: Math.max(s.vectorCandidates().length, 1), color: "#af52de" },
                      { label: "Nodes", val: Math.max(s.graphNodes().length, 1), color: "#34c759" },
                      { label: "Edges", val: Math.max(s.graphEdges().length, 1), color: "#ff9500" },
                    ];
                    const maxVal = Math.max(...items.map((i) => i.val), 1);
                    cx.fillStyle = "#f6f6f7";
                    cx.fillRect(0, 0, width, height);

                    const padX = 20;
                    const barAreaW = Math.max(width - padX * 2, 100);
                    const slotW = barAreaW / items.length;
                    const barW = Math.min(48, slotW * 0.5);

                    items.forEach((item, idx) => {
                      const x = padX + idx * slotW + (slotW - barW) / 2;
                      const barH = Math.max(10, (item.val / maxVal) * (height - 46));
                      const y = height - 24 - barH;
                      cx.fillStyle = item.color;
                      cx.fillRect(x, y, barW, barH);
                      cx.fillStyle = "#1d1d1f";
                      cx.font = "11px sans-serif";
                      cx.fillText(String(item.val), x + 4, y - 5);
                      cx.fillStyle = "#6e6e73";
                      cx.fillText(item.label, x - 2, height - 7);
                    });
                  } catch {
                    // Ignore transient canvas errors.
                  }
                }}
              />
            </Card>
          </View>

          <View class="flex-1">
            <Card title="Engine & File I/O Log">
              <View class="gap-1">
                {s.queryLogs().length === 0 ? (
                  <Text class="text-[12px] text-muted-foreground">No operations logged yet.</Text>
                ) : (
                  s.queryLogs().slice(0, 5).map((log) => (
                    <View class="px-2 py-1 rounded-[4px] border border-border/60 bg-card/40 flex-row items-center justify-between gap-2">
                      <View class="flex-row items-center gap-1.5 flex-1">
                        <Badge label={log.kind} tone={log.ok ? "ok" : "warn"} />
                        <Text class="text-[11px] font-mono text-foreground">{log.statement}</Text>
                      </View>
                      <Text class="text-[10px] font-mono text-muted-foreground">
                        {`${log.elapsedMs.toFixed(1)}ms`}
                      </Text>
                    </View>
                  ))
                )}
              </View>
            </Card>
          </View>
        </View>
      </View>
    </Scroll>
  );
}
