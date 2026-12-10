import { type JSX, Text, View } from "nsh";

export function Card(props: {
  title?: string;
  subtitle?: string;
  rightSlot?: JSX.Element;
  children?: JSX.Element;
}) {
  return (
    <View class="rounded-(--radius-card) border border-border bg-card overflow-hidden">
      {props.title ? (
        <View class="px-3 py-2 border-b border-border/80 flex-row items-center justify-between gap-2">
          <View class="gap-0.5">
            <Text class="text-[12px] font-semibold text-card-foreground">{props.title}</Text>
            {props.subtitle ? (
              <Text class="text-[11px] text-muted-foreground">{props.subtitle}</Text>
            ) : null}
          </View>
          {props.rightSlot}
        </View>
      ) : null}
      <View class="p-3 gap-2.5 bg-background">{props.children}</View>
    </View>
  );
}
