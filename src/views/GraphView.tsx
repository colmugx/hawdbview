import { Canvas, Scroll, Text, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import { Badge, Button, Card, Input } from "../ui";
import type { WorkspaceStore } from "../store/workspace";

const LABEL_COLORS: Record<string, string> = {
  Note: "#2563eb",
  Entity: "#059669",
  Agent: "#7c3aed",
  Session: "#d97706",
};

const COMMUNITY_COLORS = ["#06b6d4", "#f43f5e", "#a855f7", "#10b981", "#f59e0b"];

export function GraphView(props: { store: WorkspaceStore }) {
  const s = props.store;

  const selectedNode = () =>
    s.graphNodes().find((n) => n.id === s.selectedGraphNodeId()) ?? s.graphNodes()[0] ?? null;

  return (
    <Scroll class="flex-1 p-4 gap-3 bg-background">
      <View class="flex-row items-center justify-between">
        <View class="flex-row items-center gap-2">
          <Badge label="Canonical Property Graph (Cypher)" tone="graph" />
          <Text class="text-xs font-mono text-muted-foreground">
            {`${s.graphNodes().length} nodes · ${s.graphEdges().length} edges`}
          </Text>
        </View>
        <View class="flex-row gap-2">
          <Button
            label={s.sizeByPageRank() ? "PageRank Size: ON" : "PageRank Size: OFF"}
            variant={s.sizeByPageRank() ? "secondary" : "ghost"}
            size="xs"
            onPress={() => s.sizeByPageRank.update((v) => !v)}
          />
          <Button
            label={s.colorByLouvain() ? "Louvain Color: ON" : "Louvain Color: OFF"}
            variant={s.colorByLouvain() ? "secondary" : "ghost"}
            size="xs"
            onPress={() => s.colorByLouvain.update((v) => !v)}
          />
          <Button
            label="+ Add Graph Fact"
            variant="outline"
            size="xs"
            onPress={() =>
              s.runCypher(
                `CREATE (:Note {title: 'Insight #${s.commitEpoch()}'})-[:MENTIONS]->(:Entity {name: 'HawDB Graph'})`
              )
            }
          />
        </View>
      </View>

      <Card
        title="Cypher Query Console"
        subtitle="Executes live Cypher queries directly against embedded HawDB"
        rightSlot={
          <Button label="Run Cypher" variant="primary" size="xs" onPress={() => s.runCypher()} />
        }
      >
        <Input value={s.cypherQuery()} onChange={(v) => s.cypherQuery.set(v)} mono />
      </Card>

      <Card
        title="Interactive Graph Canvas"
        subtitle="Live nodes & directed relationships from HawDB (radius = PageRank, color = Label / Louvain)"
      >
        <Canvas
          style={{ height: 270, borderRadius: 10 }}
          draw={(cx, { width, height }) => {
            if (width <= 0 || height <= 0) return;
            try {
            const nodes = s.graphNodes();
            const edges = s.graphEdges();
            const usePR = s.sizeByPageRank();
            const useLouvain = s.colorByLouvain();
            const selId = s.selectedGraphNodeId();

            cx.fillStyle = "#0b1120";
            cx.fillRect(0, 0, width, height);

            const pos = new Map<string, { x: number; y: number }>();
            nodes.forEach((n) => {
              pos.set(n.id, {
                x: 64 + n.x * (width - 128),
                y: 44 + n.y * (height - 88),
              });
            });

            // Draw directed edges + relationship labels
            edges.forEach((e) => {
              const p1 = pos.get(e.source);
              const p2 = pos.get(e.target);
              if (!p1 || !p2) return;
              cx.strokeStyle = "#475569";
              cx.lineWidth = 1.5;
              cx.beginPath();
              cx.moveTo(p1.x, p1.y);
              cx.lineTo(p2.x, p2.y);
              cx.stroke();

              const mx = (p1.x + p2.x) / 2;
              const my = (p1.y + p2.y) / 2;
              cx.fillStyle = "#94a3b8";
              cx.font = "10px sans-serif";
              cx.fillText(e.relType, mx + 4, my - 4);
            });

            // Draw nodes
            nodes.forEach((n) => {
              const p = pos.get(n.id);
              if (!p) return;
              const radius = usePR ? 10 + n.pageRank * 10 : 13;
              const fill = useLouvain
                ? COMMUNITY_COLORS[(n.community - 1) % COMMUNITY_COLORS.length]
                : LABEL_COLORS[n.label] ?? "#38bdf8";

              if (n.id === selId) {
                cx.strokeStyle = "#f8fafc";
                cx.lineWidth = 2.5;
                cx.beginPath();
                cx.arc(p.x, p.y, radius + 5, 0, Math.PI * 2);
                cx.stroke();
              }

              cx.fillStyle = fill;
              cx.beginPath();
              cx.arc(p.x, p.y, radius, 0, Math.PI * 2);
              cx.fill();

              cx.fillStyle = "#f1f5f9";
              cx.font = "11px sans-serif";
              cx.fillText(`${n.title} (:${n.label})`, p.x + radius + 6, p.y + 4);
            });
            } catch {
              // Ignore transient canvas errors.
            }
          }}
        />
      </Card>

      <View class="flex-row gap-4">
        <View class="flex-1">
          <Card title="Interactive Graph Nodes" subtitle="Click a node to highlight it on the canvas">
            <View class="gap-2">
              {s.graphNodes().map((n) => (
                <BaseButton
                  onPress={() => s.selectedGraphNodeId.set(n.id)}
                  class={`px-3 py-2 rounded-(--radius) border flex-row items-center justify-between ${
                    s.selectedGraphNodeId() === n.id
                      ? "border-model-graph bg-model-graph/10"
                      : "border-border bg-background"
                  }`}
                >
                  <View class="flex-row items-center gap-2">
                    <Badge label={`:${n.label}`} tone="graph" />
                    <Text class="text-xs font-semibold text-foreground">{n.title}</Text>
                  </View>
                  <Text class="text-xs font-mono text-muted-foreground">
                    {`PR ${n.pageRank.toFixed(2)} · C${n.community}`}
                  </Text>
                </BaseButton>
              ))}
            </View>
          </Card>
        </View>

        <View class="flex-1">
          <Card
            title="Node Inspector & Cypher Output"
            subtitle={
              selectedNode()
                ? `Selected #${selectedNode()!.id} :${selectedNode()!.label}`
                : "Select a node or run Cypher"
            }
          >
            {s.cypherResult() ? (
              <View class="gap-1.5">
                {s.cypherResult()!.error ? (
                  <Text class="text-xs font-mono text-destructive">{s.cypherResult()!.error}</Text>
                ) : (
                  s.cypherResult()!.rows.slice(0, 8).map((r) => (
                    <View class="px-2.5 py-1.5 rounded-(--radius) border border-border bg-background flex-row gap-2">
                      {r.map((cell) => (
                        <Text class="text-[11px] font-mono text-foreground flex-1">{cell}</Text>
                      ))}
                    </View>
                  ))
                )}
              </View>
            ) : (
              <Text class="text-xs text-muted-foreground">
                Run Cypher or click "+ Add Graph Fact" to mutate and query the live graph.
              </Text>
            )}
          </Card>
        </View>
      </View>
    </Scroll>
  );
}
