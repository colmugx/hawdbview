import { Canvas, Scroll, Text, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import { Badge, Button, Card } from "../ui";
import type { WorkspaceStore } from "../store/workspace";

const CLUSTER_COLORS: Record<string, string> = {
  Branch: "#d97706",
  Vector: "#7c3aed",
  "SQL/Opt": "#2563eb",
  Graph: "#059669",
};

export function VectorView(props: { store: WorkspaceStore }) {
  const s = props.store;

  const adjustWeight = (kind: "vec" | "graph" | "recency", delta: number) => {
    if (kind === "vec") s.weightVector.set(Math.max(0, Math.min(1, Number((s.weightVector() + delta).toFixed(2)))));
    if (kind === "graph") s.weightGraph.set(Math.max(0, Math.min(1, Number((s.weightGraph() + delta).toFixed(2)))));
    if (kind === "recency") s.weightRecency.set(Math.max(0, Math.min(1, Number((s.weightRecency() + delta).toFixed(2)))));
  };

  return (
    <Scroll class="flex-1 p-5 gap-4 bg-background">
      <View class="flex-row items-center justify-between">
        <View class="flex-row items-center gap-2">
          <Text class="text-base font-semibold text-foreground">
            {s.vectorColumns()[0]
              ? `${s.vectorColumns()[0].tableName}.${s.vectorColumns()[0].columnName}`
              : "note_embeddings_768d"}
          </Text>
          <Badge label="DiskANN (Vamana)" tone="vector" />
          <Badge label="RaBitQ 4-bit" tone="vector" />
          <Badge label="Rust 2D PCA" tone="ok" />
        </View>

        <View class="flex-row items-center gap-1">
          {["ALL", "Vector", "Branch", "Graph", "SQL/Opt"].map((cl) => (
            <Button
              label={cl}
              variant={s.vectorClusterFilter() === cl ? "primary" : "ghost"}
              size="xs"
              onPress={() => s.vectorClusterFilter.set(cl)}
            />
          ))}
        </View>
      </View>

      <Card
        title="2D Embedding Space Projection (PCA)"
        subtitle="Milvus-style interactive scatter plot projected via Rust power-iteration PCA + ScoringSpec rerank"
        rightSlot={
          <View class="flex-row items-center gap-1.5">
            <Badge label={`w_vec=${s.weightVector().toFixed(2)}`} tone="vector" />
            <Button label="-" variant="outline" size="xs" onPress={() => adjustWeight("vec", -0.1)} />
            <Button label="+" variant="outline" size="xs" onPress={() => adjustWeight("vec", 0.1)} />
            <Badge label={`w_graph=${s.weightGraph().toFixed(2)}`} tone="graph" />
            <Button label="-" variant="outline" size="xs" onPress={() => adjustWeight("graph", -0.1)} />
            <Button label="+" variant="outline" size="xs" onPress={() => adjustWeight("graph", 0.1)} />
            <Badge label={`Top-${s.topK()}`} tone="neutral" />
            <Button
              label="K±"
              variant="outline"
              size="xs"
              onPress={() => s.topK.set(s.topK() >= 8 ? 4 : s.topK() + 2)}
            />
          </View>
        }
      >
        <Canvas
          style={{ height: 260, borderRadius: 10 }}
          draw={(cx, { width, height }) => {
            if (width <= 0 || height <= 0) return;
            try {
            const ranked = s.rankedVectors();
            const selectedId = s.selectedVectorId();

            cx.fillStyle = "#0f172a";
            cx.fillRect(0, 0, width, height);

            // Coordinate grid
            cx.strokeStyle = "#1e293b";
            cx.lineWidth = 1;
            for (let i = 1; i < 6; i++) {
              const gx = (width / 6) * i;
              const gy = (height / 6) * i;
              cx.beginPath();
              cx.moveTo(gx, 12);
              cx.lineTo(gx, height - 12);
              cx.stroke();
              cx.beginPath();
              cx.moveTo(12, gy);
              cx.lineTo(width - 12, gy);
              cx.stroke();
            }

            // Query origin vector crosshair
            const qx = width * 0.5;
            const qy = height * 0.5;
            cx.strokeStyle = "#475569";
            cx.beginPath();
            cx.arc(qx, qy, Math.min(width, height) * 0.34, 0, Math.PI * 2);
            cx.stroke();

            // Draw projected vector points
            ranked.forEach((pt, idx) => {
              const px = 42 + pt.x * (width - 84);
              const py = 32 + pt.y * (height - 64);
              const color = CLUSTER_COLORS[pt.cluster] ?? "#a78bfa";
              const isSelected = pt.id === selectedId;

              // Line from query center to Top-3 hits
              if (idx < 3) {
                cx.strokeStyle = color;
                cx.lineWidth = 1;
                cx.beginPath();
                cx.moveTo(qx, qy);
                cx.lineTo(px, py);
                cx.stroke();
              }

              if (isSelected) {
                cx.strokeStyle = "#f8fafc";
                cx.lineWidth = 2;
                cx.beginPath();
                cx.arc(px, py, 12, 0, Math.PI * 2);
                cx.stroke();
              }

              cx.fillStyle = color;
              cx.beginPath();
              cx.arc(px, py, isSelected ? 8 : 6, 0, Math.PI * 2);
              cx.fill();

              cx.fillStyle = "#e2e8f0";
              cx.font = "11px sans-serif";
              cx.fillText(`#${idx + 1} ${pt.title}`, px + 10, py + 4);
            });

            // Query star point
            cx.fillStyle = "#fbbf24";
            cx.beginPath();
            cx.arc(qx, qy, 6, 0, Math.PI * 2);
            cx.fill();
            cx.fillStyle = "#fde68a";
            cx.font = "11px sans-serif";
            cx.fillText("Query Vector", qx + 10, qy + 4);
            } catch {
              // Ignore transient canvas errors.
            }
          }}
        />
      </Card>

      <Card title="Top-K Reranked Candidates" subtitle="Click any candidate to highlight it in the 2D PCA canvas">
        <View class="gap-2">
          {s.rankedVectors().map((c, idx) => (
            <BaseButton
              onPress={() => s.selectedVectorId.set(c.id)}
              class={`px-3 py-2 rounded-(--radius) border flex-row items-center justify-between ${
                s.selectedVectorId() === c.id
                  ? "border-model-vector bg-model-vector/10"
                  : "border-border bg-background"
              }`}
            >
              <View class="flex-row items-center gap-2">
                <Text class="text-xs font-mono text-muted-foreground">#{idx + 1}</Text>
                <Text class="text-xs font-semibold text-foreground">{c.title}</Text>
                <Badge label={c.cluster} tone="vector" />
              </View>
              <Text class="text-xs font-mono text-model-vector">
                {`score=${c.score.toFixed(3)} · cos=${c.cosine.toFixed(3)} · ${c.hops} hop · (${c.x.toFixed(2)}, ${c.y.toFixed(2)})`}
              </Text>
            </BaseButton>
          ))}
        </View>
      </Card>
    </Scroll>
  );
}
