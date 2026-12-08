import { Text, View } from "nsh";

export type BadgeTone = "neutral" | "sql" | "vector" | "graph" | "branch" | "ok" | "warn";

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-muted text-muted-foreground border-border",
  sql: "bg-model-sql/15 text-model-sql border-model-sql/30",
  vector: "bg-model-vector/15 text-model-vector border-model-vector/30",
  graph: "bg-model-graph/15 text-model-graph border-model-graph/30",
  branch: "bg-model-branch/15 text-model-branch border-model-branch/30",
  ok: "bg-status-ok/15 text-status-ok border-status-ok/30",
  warn: "bg-status-warn/15 text-status-warn border-status-warn/30",
};

export function Badge(props: { label: string; tone?: BadgeTone }) {
  return (
    <View class={`px-2 py-0.5 rounded-(--radius-pill) border ${TONE_CLASSES[props.tone ?? "neutral"]}`}>
      <Text class="text-[11px] font-medium">{props.label}</Text>
    </View>
  );
}
