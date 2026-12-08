import { Text } from "nsh";
import { Button as BaseButton } from "nsh/base";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "destructive" | "outline";
export type ButtonSize = "xs" | "sm" | "md";

export interface ButtonProps {
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  onPress: () => void;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: "bg-primary text-primary-foreground active:opacity-80",
  secondary: "bg-secondary text-secondary-foreground active:opacity-80",
  outline: "border border-border bg-card text-foreground active:opacity-80",
  ghost: "bg-transparent text-muted-foreground active:opacity-80",
  destructive: "bg-destructive text-destructive-foreground active:opacity-80",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  xs: "px-2 py-1 rounded-md",
  sm: "px-3 py-1.5 rounded-(--radius)",
  md: "px-4 py-2 rounded-(--radius)",
};

export function Button(props: ButtonProps) {
  return (
    <BaseButton
      disabled={props.disabled}
      onPress={props.onPress}
      class={`flex-row items-center justify-center gap-1.5 ${
        VARIANT_CLASSES[props.variant ?? "secondary"]
      } ${SIZE_CLASSES[props.size ?? "sm"]} ${props.disabled ? "opacity-50" : ""}`}
    >
      <Text class="text-xs font-medium text-inherit">{props.label}</Text>
    </BaseButton>
  );
}
