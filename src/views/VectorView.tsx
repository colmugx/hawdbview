import { Scroll, Text, View } from "nsh";
import { Badge, Card } from "../ui";
import type { WorkspaceStore } from "../store/workspace";

export function VectorView(props: { store: WorkspaceStore }) {
  const s = props.store;

  return (
    <Scroll class="flex-1 p-5 gap-4 bg-background">
      <View class="flex-row items-center gap-2">
        <Text class="text-base font-semibold text-foreground">note_embeddings_768d</Text>
        <Badge label="DiskANN (Vamana)" tone="vector" />
        <Badge label="RaBitQ 4-bit" tone="vector" />
        <Badge label="Cosine" tone="neutral" />
      </View>

      <Card
        title="2D Embedding Space Projection (PCA)"
        subtitle="Milvus-style Top-K candidates with retrieve_knowledge ScoringSpec"
      >
        <View class="gap-2">
          {s.vectorCandidates.map((c, idx) => (
            <View
              key={c.id}
              class="px-3 py-2 rounded-(--radius) border border-border bg-background flex-row items-center justify-between"
            >
              <View class="flex-row items-center gap-2">
                <Text class="text-xs font-mono text-muted-foreground">#{idx + 1}</Text>
                <Text class="text-xs font-semibold text-foreground">{c.title}</Text>
                <Badge label={c.cluster} tone="vector" />
              </View>
              <Text class="text-xs font-mono text-model-vector">
                cos={c.cosine.toFixed(3)} · {c.hops} hop
              </Text>
            </View>
          ))}
        </View>
      </Card>
    </Scroll>
  );
}
