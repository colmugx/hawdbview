import { Canvas, Scroll, signal, Text, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import { Badge, Button, Card, Input } from "../ui";
import { formatBytes, type WorkspaceStore } from "../store/workspace";

export function DashboardView(props: { store: WorkspaceStore }) {
  const s = props.store;
  const newBranchName = signal("");
  const newDbName = signal("");

  return (
    <Scroll class="flex-1 p-5 gap-4 bg-background">
      <Card
        title="HawDB Engine Connection & Workspace Manager"
        subtitle="Pick any local folder via native OS dialog, create a persistent .hawdb directory, or run in-memory"
        rightSlot={
          <View class="flex-row gap-1.5">
            <Button
              label="Choose Folder…"
              variant="primary"
              size="xs"
              onPress={() => s.chooseFolderAndConnect()}
            />
            <Button
              label={s.durability()}
              variant="outline"
              size="xs"
              onPress={() =>
                s.durability.set(
                  s.durability() === "SyncOnEveryWrite"
                    ? "SyncOnCheckpoint"
                    : "SyncOnEveryWrite"
                )
              }
            />
            <Button label="Import .sql…" variant="outline" size="xs" onPress={() => s.importSqlScriptFromDisk()} />
            <Button label="Seed Sample DB" variant="secondary" size="xs" onPress={() => s.seedSampleData()} />
          </View>
        }
      >
        <View class="gap-2.5">
          <View class="flex-row items-center gap-2">
            <View class="flex-1">
              <Input
                value={s.dbPathInput()}
                onChange={(v) => s.dbPathInput.set(v)}
                placeholder=":memory: or /Users/you/my-project.hawdb"
                mono
              />
            </View>
            <Button label="Connect Path" variant="primary" size="sm" onPress={() => s.connectDatabase()} />
            <Button
              label="Save Workspace"
              variant="outline"
              size="sm"
              onPress={() => s.saveCurrentWorkspace()}
            />
          </View>

          <View class="flex-row items-center gap-2">
            <View class="flex-1">
              <Input
                value={newDbName()}
                onChange={(v) => newDbName.set(v)}
                placeholder="New persistent DB name (e.g. knowledge-prod)"
                mono
              />
            </View>
            <Button
              label="+ Create Local DB"
              variant="secondary"
              size="sm"
              onPress={() => {
                s.createNewLocalDatabase(newDbName());
                newDbName.set("");
              }}
            />
          </View>
        </View>
      </Card>

      <View class="flex-row gap-3">
        <View class="flex-1">
          <Card title="Commit Epoch" subtitle={`Branch: ${s.activeBranch().name}`}>
            <View class="flex-row items-baseline justify-between">
              <Text class="text-2xl font-mono font-semibold text-foreground">
                #{s.commitEpoch()}
              </Text>
              <Badge label={s.connected() ? "Live Engine" : "Offline"} tone="ok" />
            </View>
          </Card>
        </View>
        <View class="flex-1">
          <Card title="Relational Tables" subtitle="Live PostgreSQL-dialect catalog">
            <View class="flex-row items-baseline justify-between">
              <Text class="text-2xl font-mono font-semibold text-model-sql">
                {`${s.tables().length} / ${s.totalRows()} rows`}
              </Text>
              <Badge label="SQL/PGQ" tone="sql" />
            </View>
          </Card>
        </View>
        <View class="flex-1">
          <Card title="On-Disk Footprint" subtitle={s.dirListing().exists ? `${s.dirListing().file_count} files` : "In-memory mode"}>
            <View class="flex-row items-baseline justify-between">
              <Text class="text-2xl font-mono font-semibold text-model-vector">
                {s.dirListing().exists ? formatBytes(s.dirListing().total_size_bytes) : "RAM"}
              </Text>
              <Badge label={s.dirListing().exists ? "Persistent" : ":memory:"} tone="vector" />
            </View>
          </Card>
        </View>
        <View class="flex-1">
          <Card title="Canonical Graph" subtitle="Live Cypher nodes / edges">
            <View class="flex-row items-baseline justify-between">
              <Text class="text-2xl font-mono font-semibold text-model-graph">
                {`${s.graphNodes().length} / ${s.graphEdges().length}`}
              </Text>
              <Badge label="PageRank" tone="graph" />
            </View>
          </Card>
        </View>
      </View>

      <View class="flex-row gap-4">
        <View class="flex-1">
          <Card
            title="Saved Workspaces & Directory Files"
            subtitle="Persisted in app data_dir/workspaces.json + live folder listing"
          >
            <View class="gap-2">
              {s.workspaces().length === 0 ? (
                <Text class="text-xs text-muted-foreground">
                  No saved disk workspaces yet. Click "Choose Folder…" or "+ Create Local DB" above.
                </Text>
              ) : (
                s.workspaces().map((ws) => (
                  <View class="px-3 py-2 rounded-(--radius) border border-border bg-background flex-row items-center justify-between gap-2">
                    <View class="flex-1 gap-0.5">
                      <Text class="text-xs font-mono font-semibold text-foreground">{ws.name}</Text>
                      <Text class="text-[11px] font-mono text-muted-foreground">{ws.path}</Text>
                    </View>
                    <View class="flex-row gap-1">
                      <Button
                        label="Open"
                        variant="outline"
                        size="xs"
                        onPress={() => s.connectDatabase(ws.path, ws.name)}
                      />
                      <Button
                        label="Remove"
                        variant="ghost"
                        size="xs"
                        onPress={() => s.removeWorkspace(ws.id)}
                      />
                    </View>
                  </View>
                ))
              )}

              {s.dirListing().exists && s.dirListing().entries.length > 0 ? (
                <View class="gap-1 pt-2 border-t border-border">
                  <Text class="text-[11px] font-semibold text-muted-foreground uppercase">
                    {`Directory Files (${s.dirListing().entries.length})`}
                  </Text>
                  {s.dirListing().entries.slice(0, 6).map((ent) => (
                    <View class="px-2.5 py-1 rounded-(--radius) bg-muted/50 flex-row items-center justify-between">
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

        <View class="flex-1">
          <Card
            title="Agent Copy-on-Write Branches"
            subtitle="Zero-copy durable snapshots via CREATE BRANCH / USE BRANCH"
          >
            <View class="flex-row items-center gap-2">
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
                size="sm"
                onPress={() => {
                  s.createBranch(newBranchName());
                  newBranchName.set("");
                }}
              />
            </View>
            <View class="gap-2">
              {s.branches().map((b) => (
                <BaseButton
                  onPress={() => s.switchBranch(b.id)}
                  class={`p-2.5 rounded-(--radius) border flex-row items-center justify-between ${
                    b.id === s.activeBranchId()
                      ? "border-model-branch bg-model-branch/10"
                      : "border-border bg-background"
                  }`}
                >
                  <View class="gap-0.5">
                    <Text class="text-xs font-mono font-semibold text-foreground">{b.name}</Text>
                    <Text class="text-[11px] text-muted-foreground">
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

      <View class="flex-row gap-4">
        <View class="flex-1">
          <Card title="Multi-Model Storage Distribution" subtitle="Live object counts across SQL, Vector, and Graph">
            <Canvas
              style={{ height: 140, borderRadius: 8 }}
              draw={(cx, { width, height }) => {
                if (width <= 0 || height <= 0) return;
                try {
                const items = [
                  { label: "SQL Rows", val: Math.max(s.totalRows(), 1), color: "#2563eb" },
                  { label: "Vectors", val: Math.max(s.vectorCandidates().length, 1), color: "#7c3aed" },
                  { label: "Graph Nodes", val: Math.max(s.graphNodes().length, 1), color: "#059669" },
                  { label: "Graph Edges", val: Math.max(s.graphEdges().length, 1), color: "#d97706" },
                ];
                const maxVal = Math.max(...items.map((i) => i.val), 1);
                cx.fillStyle = "#f8fafc";
                cx.fillRect(0, 0, width, height);

                const padX = 24;
                const barAreaW = Math.max(width - padX * 2, 100);
                const slotW = barAreaW / items.length;
                const barW = Math.min(54, slotW * 0.55);

                items.forEach((item, idx) => {
                  const x = padX + idx * slotW + (slotW - barW) / 2;
                  const barH = Math.max(12, (item.val / maxVal) * (height - 52));
                  const y = height - 26 - barH;
                  cx.fillStyle = item.color;
                  cx.fillRect(x, y, barW, barH);
                  cx.fillStyle = "#334155";
                  cx.font = "11px sans-serif";
                  cx.fillText(String(item.val), x + 4, y - 6);
                  cx.fillStyle = "#64748b";
                  cx.fillText(item.label, x - 4, height - 8);
                });
                } catch {
                  // Ignore transient headless/canvas drawing errors.
                }
              }}
            />
          </Card>
        </View>

        <View class="flex-1">
          <Card title="Live Engine & File I/O Log" subtitle="Recent SQL, Cypher, DDL, and disk I/O operations">
            <View class="gap-1.5">
              {s.queryLogs().length === 0 ? (
                <Text class="text-xs text-muted-foreground">No statements executed yet.</Text>
              ) : (
                s.queryLogs().slice(0, 5).map((log) => (
                  <View class="px-2.5 py-1.5 rounded-(--radius) border border-border bg-background flex-row items-center justify-between gap-2">
                    <View class="flex-row items-center gap-2 flex-1">
                      <Badge label={log.kind} tone={log.ok ? "ok" : "warn"} />
                      <Text class="text-[11px] font-mono text-foreground">{log.statement}</Text>
                    </View>
                    <Text class="text-[10px] font-mono text-muted-foreground">
                      {`${log.elapsedMs.toFixed(1)} ms · ${log.detail}`}
                    </Text>
                  </View>
                ))
              )}
            </View>
          </Card>
        </View>
      </View>
    </Scroll>
  );
}
