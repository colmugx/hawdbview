import { Scroll, Text, View } from "nsh";
import { Badge, Button, Card, Input } from "../ui";
import type { WorkspaceStore } from "../store/workspace";

export function GraphView(props: { store: WorkspaceStore }) {
  const s = props.store;

  return (
    <Scroll class="flex-1 p-4 gap-3 bg-background">
      <View class="flex-row items-center justify-between">
        <Badge label="Canonical Property Graph (Cypher)" tone="graph" />
        <View class="flex-row gap-2">
          <Button
            label={s.sizeByPageRank() ? "PageRank: ON" : "PageRank: OFF"}
            variant={s.sizeByPageRank() ? "secondary" : "ghost"}
            size="xs"
            onPress={() => s.sizeByPageRank.update((v) => !v)}
          />
          <Button
            label={s.colorByLouvain() ? "Louvain: ON" : "Louvain: OFF"}
            variant={s.colorByLouvain() ? "secondary" : "ghost"}
            size="xs"
            onPress={() => s.colorByLouvain.update((v) => !v)}
          />
        </View>
      </View>

      <Input value={s.cypherQuery} onChange={(v) => s.cypherQuery.set(v)} mono />

      <Card title="Interactive Graph Nodes" subtitle="PageRank & Louvain analytics projection">
        <View class="gap-2">
          {s.graphNodes.map((n) => (
            <View
              key={n.id}
              class="px-3 py-2 rounded-(--radius) border border-border bg-background flex-row items-center justify-between"
            >
              <View class="flex-row items-center gap-2">
                <Badge label={`:${n.label}`} tone="graph" />
                <Text class="text-xs font-semibold text-foreground">{n.title}</Text>
              </View>
              <Text class="text-xs font-mono text-muted-foreground">
                PR {n.pageRank.toFixed(2)} · C{n.community}
              </Text>
            </View>
          ))}
        </View>
      </Card>
    </Scroll>
  );
}
