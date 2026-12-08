import { Scroll, Text, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import { Badge, Button, Card } from "../ui";
import type { WorkspaceStore } from "../store/workspace";

export function DashboardView(props: { store: WorkspaceStore }) {
  const s = props.store;

  return (
    <Scroll class="flex-1 p-5 gap-4 bg-background">
      <View class="flex-row gap-3">
        <View class="flex-1">
          <Card title="Commit Epoch" subtitle={`Branch: ${s.activeBranch().name}`}>
            <View class="flex-row items-baseline justify-between">
              <Text class="text-2xl font-mono font-semibold text-foreground">
                #{s.commitEpoch()}
              </Text>
              <Badge label="0 Lag" tone="ok" />
            </View>
          </Card>
        </View>
        <View class="flex-1">
          <Card title="Relational Rows" subtitle="PostgreSQL SQL + strict_append">
            <View class="flex-row items-baseline justify-between">
              <Text class="text-2xl font-mono font-semibold text-model-sql">18,060</Text>
              <Badge label="SQL/PGQ" tone="sql" />
            </View>
          </Card>
        </View>
        <View class="flex-1">
          <Card title="Vector Projections" subtitle="DiskANN + RaBitQ 4-bit">
            <View class="flex-row items-baseline justify-between">
              <Text class="text-2xl font-mono font-semibold text-model-vector">42,850</Text>
              <Badge label="0 Stale" tone="vector" />
            </View>
          </Card>
        </View>
        <View class="flex-1">
          <Card title="Canonical Graph" subtitle="Nodes / Edges (CSR)">
            <View class="flex-row items-baseline justify-between">
              <Text class="text-2xl font-mono font-semibold text-model-graph">6.6k / 24.1k</Text>
              <Badge label="PageRank" tone="graph" />
            </View>
          </Card>
        </View>
      </View>

      <Card
        title="Agent Copy-on-Write Branches"
        subtitle="Zero-copy durable snapshots"
        rightSlot={
          <Button label="+ New Branch" variant="outline" size="xs" onPress={() => s.createBranch("")} />
        }
      >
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
                  from {b.parent} @ rev {b.baseRevision}
                </Text>
              </View>
              <Text class="text-[11px] font-mono text-muted-foreground">{b.walKb} KB WAL</Text>
            </BaseButton>
          ))}
        </View>
      </Card>
    </Scroll>
  );
}
