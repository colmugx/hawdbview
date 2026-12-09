import { Canvas, Scroll, signal, Text, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import { Badge, Button, Card, Input } from "../ui";
import type { WorkspaceStore } from "../store/workspace";

export function DashboardView(props: { store: WorkspaceStore }) {
  const s = props.store;
  const newBranchName = signal("");

  return (
    <Scroll class="flex-1 p-5 gap-4 bg-background">
      <Card
        title="HawDB Engine Connection"
        subtitle="Open any local .hawdb project directory or run an in-memory instance"
        rightSlot={
          <View class="flex-row gap-2">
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
            <Button label="Seed Sample DB" variant="secondary" size="xs" onPress={() => s.seedSampleData()} />
            <Button label="Refresh Catalog" variant="outline" size="xs" onPress={() => s.refreshCatalog()} />
          </View>
        }
      >
        <View class="flex-row items-center gap-2">
          <View class="flex-1">
            <Input
              value={s.dbPathInput}
              onChange={(v) => s.dbPathInput.set(v)}
              placeholder=":memory: or /Users/you/project.hawdb"
              mono
            />
          </View>
          <Button label="Open Database" variant="primary" size="sm" onPress={() => s.connectDatabase()} />
          <Button
            label="Use :memory:"
            variant="ghost"
            size="sm"
            onPress={() => {
              s.dbPathInput.set(":memory:");
              s.connectDatabase(":memory:");
            }}
          />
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
          <Card title="Vector Projections" subtitle="Rust PCA + DiskANN / RaBitQ">
            <View class="flex-row items-baseline justify-between">
              <Text class="text-2xl font-mono font-semibold text-model-vector">
                {`${Math.max(s.vectorColumns().length, 1)} idx · ${s.vectorCandidates().length} vec`}
              </Text>
              <Badge label="PCA Live" tone="vector" />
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
            title="Agent Copy-on-Write Branches"
            subtitle="Zero-copy durable snapshots via CREATE BRANCH / USE BRANCH"
          >
            <View class="flex-row items-center gap-2">
              <View class="flex-1">
                <Input
                  value={newBranchName}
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

        <View class="flex-1">
          <Card title="Multi-Model Storage Distribution" subtitle="Live object counts across SQL, Vector, and Graph">
            <Canvas
              style={{ height: 150, borderRadius: 8 }}
              draw={(cx, { width, height }) => {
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
                  const barH = Math.max(12, (item.val / maxVal) * (height - 56));
                  const y = height - 28 - barH;
                  cx.fillStyle = item.color;
                  cx.fillRect(x, y, barW, barH);
                  cx.fillStyle = "#334155";
                  cx.font = "11px sans-serif";
                  cx.fillText(String(item.val), x + 4, y - 6);
                  cx.fillStyle = "#64748b";
                  cx.fillText(item.label, x - 4, height - 10);
                });
              }}
            />
          </Card>
        </View>
      </View>

      <Card title="Live Engine Execution Log" subtitle="Recent SQL, Cypher, and DDL statements executed on HawDB">
        <View class="gap-1.5">
          {s.queryLogs().length === 0 ? (
            <Text class="text-xs text-muted-foreground">No statements executed yet.</Text>
          ) : (
            s.queryLogs().slice(0, 6).map((log) => (
              <View class="px-3 py-1.5 rounded-(--radius) border border-border bg-background flex-row items-center justify-between gap-2">
                <View class="flex-row items-center gap-2 flex-1">
                  <Badge label={log.kind} tone={log.ok ? "ok" : "warn"} />
                  <Text class="text-xs font-mono text-foreground">{log.statement}</Text>
                </View>
                <Text class="text-[11px] font-mono text-muted-foreground">
                  {`${log.elapsedMs.toFixed(1)} ms · ${log.detail}`}
                </Text>
              </View>
            ))
          )}
        </View>
      </Card>
    </Scroll>
  );
}
