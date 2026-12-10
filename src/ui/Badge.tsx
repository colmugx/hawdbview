import { Text, View } from "nsh";

export type BadgeTone = "neutral" | "sql" | "vector" | "graph" | "branch" | "ok" | "warn";

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-muted text-muted-foreground border-border/80",
  sql: "bg-model-sql/12 text-model-sql border-model-sql/25",
  vector: "bg-model-vector/12 text-model-vector border-model-vector/25",
  graph: "bg-model-graph/12 text-model-graph border-model-graph/25",
  branch: "bg-model-branch/12 text-model-branch border-model-branch/25",
  ok: "bg-status-ok/12 text-status-ok border-status-ok/25",
  warn: "bg-status-warn/12 text-status-warn border-status-warn/25",
};

export function Badge(props: { label: string; tone?: BadgeTone }) {
  return (
    <View class={`px-1.5 py-0.5 rounded-[5px] border ${TONE_CLASSES[props.tone ?? "neutral"]}`}>
      <Text class="text-[10px] font-medium">{props.label}</Text>
    </View>
  );
}
