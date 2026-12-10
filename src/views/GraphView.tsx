import { Canvas, Text, View } from "nsh";
import { DataTable, type DataTableColumn } from "nsh/base";
import { Button, Input } from "../ui";
import type { WorkspaceStore } from "../store/workspace";

const LABEL_COLORS: Record<string, string> = {
  Note: "#007aff",
  Entity: "#34c759",
  Agent: "#af52de",
  Session: "#ff9500",
};

const COMMUNITY_COLORS = ["#06b6d4", "#ff3b30", "#af52de", "#34c759", "#ff9500"];

const GRAPH_NODE_COLUMNS: DataTableColumn[] = [
  { key: "id", title: "Node ID", width: 110 },
  { key: "label", title: "Label", width: 100 },
  { key: "title", title: "Title / Name", width: 240, grow: 1 },
  { key: "pageRank", title: "PageRank", width: 95, align: "end" },
  { key: "community", title: "Community", width: 95, align: "end" },
];

export function GraphView(props: { store: WorkspaceStore }) {
  const s = props.store;

  const nodeRows = () =>
    s.graphNodes().map((n) => ({
      id: n.id,
      label: `:${n.label}`,
      title: n.title,
      pageRank: n.pageRank.toFixed(2),
      community: `C${n.community}`,
    }));

  return (
    <View class="flex-1 bg-background flex-col">
      {/* Compact Cypher + Controls bar */}
      <View class="border-b border-border bg-card/60 px-3 py-2 gap-2">
        <View class="flex-row items-center justify-between">
          <Text class="text-[11px] font-mono text-muted-foreground">
            {`Canonical Property Graph · ${s.graphNodes().length} nodes · ${s.graphEdges().length} edges`}
          </Text>
          <View class="flex-row items-center gap-1.5">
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
            <Button
              label="+ Add Fact"
              variant="outline"
              size="xs"
              onPress={() =>
                s.runCypher(
                  `CREATE (:Note {title: 'Insight #${s.commitEpoch()}'})-[:MENTIONS]->(:Entity {name: 'HawDB Graph'})`
                )
              }
            />
            <Button
              label="Run Cypher"
              variant="primary"
              size="xs"
              onPress={() => s.runCypher()}
            />
          </View>
        </View>

        <Input
          value={s.cypherQuery()}
          onChange={(v) => s.cypherQuery.set(v)}
          placeholder="MATCH (a)-[r]->(b) RETURN a.title, type(r), b.name LIMIT 25"
          mono
        />
      </View>

      {/* Interactive Graph Canvas */}
      <View class="border-b border-border bg-card/20 p-2.5">
        <Canvas
          style={{ height: 220, borderRadius: 8 }}
          draw={(cx, { width, height }) => {
            if (width <= 0 || height <= 0) return;
            try {
              const nodes = s.graphNodes();
              const edges = s.graphEdges();
              const usePR = s.sizeByPageRank();
              const useLouvain = s.colorByLouvain();
              const selId = s.selectedGraphNodeId();

              cx.fillStyle = "#14161a";
              cx.fillRect(0, 0, width, height);

              const pos = new Map<string, { x: number; y: number }>();
              nodes.forEach((n) => {
                pos.set(n.id, {
                  x: 64 + n.x * (width - 128),
                  y: 36 + n.y * (height - 72),
                });
              });

              cx.strokeStyle = "#3a404d";
              cx.lineWidth = 1.5;
              for (const e of edges) {
                const a = pos.get(e.source);
                const b = pos.get(e.target);
                if (!a || !b) continue;
                cx.beginPath();
                cx.moveTo(a.x, a.y);
                cx.lineTo(b.x, b.y);
                cx.stroke();
              }

              for (const n of nodes) {
                const p = pos.get(n.id);
                if (!p) continue;
                const radius = usePR ? 6 + n.pageRank * 8 : 9;
                const color = useLouvain
                  ? COMMUNITY_COLORS[(n.community - 1) % COMMUNITY_COLORS.length]
                  : LABEL_COLORS[n.label] ?? "#007aff";

                cx.beginPath();
                cx.arc(p.x, p.y, radius, 0, Math.PI * 2);
                cx.fillStyle = color;
                cx.fill();
                if (n.id === selId) {
                  cx.strokeStyle = "#ffffff";
                  cx.lineWidth = 2;
                  cx.stroke();
                }

                cx.fillStyle = "#e5e7eb";
                cx.font = "11px sans-serif";
                cx.fillText(`${n.title}`, p.x + radius + 6, p.y + 4);
              }
            } catch {
              // ignore transient zero-size canvas frames
            }
          }}
        />
      </View>

      {/* Graph Nodes Native DataTable */}
      <DataTable
        columns={GRAPH_NODE_COLUMNS}
        data={nodeRows()}
        stripe
        rowHeight={30}
        headerHeight={30}
        fontSize={12}
        resizableColumns
        rowSelectable
        columnSelectable={false}
        onSelectionChange={({ selection }) => {
          if (selection && typeof selection.row === "number") {
            const item = s.graphNodes()[selection.row];
            if (item) s.selectedGraphNodeId.set(item.id);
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
