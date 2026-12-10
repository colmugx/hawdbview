import { Canvas, Text, View } from "nsh";
import { DataTable, type DataTableColumn } from "nsh/base";
import { Button } from "../ui";
import type { WorkspaceStore } from "../store/workspace";

const CLUSTER_COLORS: Record<string, string> = {
  Branch: "#ff9500",
  Vector: "#af52de",
  "SQL/Opt": "#007aff",
  Graph: "#34c759",
};

const VECTOR_COLUMNS: DataTableColumn[] = [
  { key: "id", title: "ID", width: 70 },
  { key: "title", title: "Document / Concept", width: 220, grow: 1 },
  { key: "cluster", title: "Cluster", width: 95 },
  { key: "cosine", title: "Cosine", width: 85, align: "end" },
  { key: "hops", title: "Hops", width: 70, align: "end" },
  { key: "score", title: "Hybrid Score", width: 105, align: "end" },
];

export function VectorView(props: { store: WorkspaceStore }) {
  const s = props.store;

  const adjustWeight = (kind: "vec" | "graph", delta: number) => {
    if (kind === "vec") {
      s.weightVector.set(
        Math.max(0, Math.min(1, Number((s.weightVector() + delta).toFixed(2))))
      );
    }
    if (kind === "graph") {
      s.weightGraph.set(
        Math.max(0, Math.min(1, Number((s.weightGraph() + delta).toFixed(2))))
      );
    }
  };

  const rankedRows = () =>
    s.rankedVectors().map((c) => ({
      id: c.id,
      title: c.title,
      cluster: c.cluster,
      cosine: c.cosine.toFixed(3),
      hops: String(c.hops),
      score: c.score.toFixed(3),
    }));

  return (
    <View class="flex-1 bg-background flex-col">
      {/* Compact native sub-toolbar */}
      <View class="border-b border-border bg-card/60 px-3 py-2 flex-row items-center justify-between gap-2">
        <View class="flex-row items-center gap-1.5">
          <Text class="text-[12px] font-semibold text-foreground">
            {s.vectorColumns()[0]
              ? `${s.vectorColumns()[0].tableName}.${s.vectorColumns()[0].columnName}`
              : "note_embeddings_768d"}
          </Text>
          <Text class="text-[11px] font-mono text-muted-foreground">
            DiskANN · RaBitQ 4-bit · Rust PCA
          </Text>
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

      {/* Weight controls bar */}
      <View class="border-b border-border bg-card/35 px-3 py-1.5 flex-row items-center justify-between">
        <Text class="text-[11px] font-medium text-muted-foreground">
          2D Embedding Space Projection (PCA)
        </Text>
        <View class="flex-row items-center gap-1.5">
          <Text class="text-[11px] font-mono text-muted-foreground">
            {`w_vec=${s.weightVector().toFixed(2)}`}
          </Text>
          <Button label="-" variant="outline" size="xs" onPress={() => adjustWeight("vec", -0.1)} />
          <Button label="+" variant="outline" size="xs" onPress={() => adjustWeight("vec", 0.1)} />
          <Text class="text-[11px] font-mono text-muted-foreground pl-1">
            {`w_graph=${s.weightGraph().toFixed(2)}`}
          </Text>
          <Button label="-" variant="outline" size="xs" onPress={() => adjustWeight("graph", -0.1)} />
          <Button label="+" variant="outline" size="xs" onPress={() => adjustWeight("graph", 0.1)} />
          <Button
            label={`Top-${s.topK()}`}
            variant="secondary"
            size="xs"
            onPress={() => s.topK.set(s.topK() >= 8 ? 4 : s.topK() + 2)}
          />
        </View>
      </View>

      {/* PCA Scatter Canvas */}
      <View class="border-b border-border bg-card/20 p-2.5">
        <Canvas
          style={{ height: 220, borderRadius: 8 }}
          draw={(cx, { width, height }) => {
            if (width <= 0 || height <= 0) return;
            try {
              const ranked = s.rankedVectors();
              const selectedId = s.selectedVectorId();

              cx.fillStyle = "#14161a";
              cx.fillRect(0, 0, width, height);

              cx.strokeStyle = "#262a33";
              cx.lineWidth = 1;
              for (let i = 1; i < 6; i++) {
                const gx = (width / 6) * i;
                const gy = (height / 6) * i;
                cx.beginPath();
                cx.moveTo(gx, 10);
                cx.lineTo(gx, height - 10);
                cx.stroke();
                cx.beginPath();
                cx.moveTo(10, gy);
                cx.lineTo(width - 10, gy);
                cx.stroke();
              }

              for (const pt of ranked) {
                const px = 48 + pt.x * (width - 96);
                const py = 28 + pt.y * (height - 56);
                const color = CLUSTER_COLORS[pt.cluster] ?? "#007aff";
                const isSel = pt.id === selectedId;

                cx.beginPath();
                cx.arc(px, py, isSel ? 9 : 6, 0, Math.PI * 2);
                cx.fillStyle = color;
                cx.fill();
                if (isSel) {
                  cx.strokeStyle = "#ffffff";
                  cx.lineWidth = 2;
                  cx.stroke();
                }

                cx.fillStyle = "#e5e7eb";
                cx.font = "11px sans-serif";
                cx.fillText(pt.title, px + 11, py + 4);
              }
            } catch {
              // ignore transient zero-size canvas frames
            }
          }}
        />
      </View>

      {/* Top-K Reranked Candidates Native DataTable */}
      <DataTable
        columns={VECTOR_COLUMNS}
        data={rankedRows()}
        stripe
        rowHeight={30}
        headerHeight={30}
        fontSize={12}
        resizableColumns
        rowSelectable
        columnSelectable={false}
        onSelectionChange={({ selection }) => {
          if (selection && typeof selection.row === "number") {
            const item = s.rankedVectors()[selection.row];
            if (item) s.selectedVectorId.set(item.id);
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
    </View>
  );
}
