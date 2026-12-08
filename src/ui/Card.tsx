import { type JSX, Text, View } from "nsh";

export function Card(props: {
  title?: string;
  subtitle?: string;
  rightSlot?: JSX.Element;
  children?: JSX.Element | JSX.Element[];
}) {
  return (
    <View class="rounded-(--radius-card) border border-border bg-card p-4 gap-3">
      {props.title ? (
        <View class="flex-row items-center justify-between">
          <View class="gap-0.5">
            <Text class="text-sm font-semibold text-card-foreground">{props.title}</Text>
            {props.subtitle ? (
              <Text class="text-xs text-muted-foreground">{props.subtitle}</Text>
            ) : null}
          </View>
          {props.rightSlot}
        </View>
      ) : null}
      {props.children}
    </View>
  );
}
