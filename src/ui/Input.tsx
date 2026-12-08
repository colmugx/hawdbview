import { Input as BaseInput } from "nsh/base";

export function Input(props: {
  value: () => string;
  onChange: (value: string) => void;
  placeholder?: string;
  mono?: boolean;
}) {
  return (
    <BaseInput
      value={props.value()}
      onChange={({ value }) => props.onChange(value)}
      placeholder={props.placeholder}
      class={`h-8 rounded-(--radius) border border-input bg-background px-2.5 text-xs text-foreground ${
        props.mono ? "font-mono" : "font-sans"
      }`}
    />
  );
}
