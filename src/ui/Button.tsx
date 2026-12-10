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

const BG_CLASSES: Record<ButtonVariant, string> = {
  primary: "bg-primary active:opacity-80",
  secondary: "bg-secondary border border-border/70 active:opacity-80",
  outline: "border border-border bg-background active:opacity-80",
  ghost: "bg-transparent active:opacity-70",
  destructive: "bg-destructive active:opacity-80",
};

const TEXT_CLASSES: Record<ButtonVariant, string> = {
  primary: "text-primary-foreground",
  secondary: "text-secondary-foreground",
  outline: "text-foreground",
  ghost: "text-muted-foreground",
  destructive: "text-destructive-foreground",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  xs: "px-2 py-1 rounded-[5px]",
  sm: "px-2.5 py-1 rounded-[6px]",
  md: "px-3 py-1.5 rounded-[6px]",
};

export function Button(props: ButtonProps) {
  const variant = () => props.variant ?? "secondary";
  const size = () => props.size ?? "sm";
  return (
    <BaseButton
      disabled={props.disabled}
      onPress={props.onPress}
      desktop={{ windowDrag: false }}
      class={`flex-row items-center justify-center gap-1 ${BG_CLASSES[variant()]} ${SIZE_CLASSES[size()]} disabled:opacity-40`}
    >
      <Text class={`text-[12px] font-medium ${TEXT_CLASSES[variant()]}`}>{props.label}</Text>
    </BaseButton>
  );
}
