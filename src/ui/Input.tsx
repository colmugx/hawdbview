import { Input as BaseInput } from "nsh/base";

export function Input(props: {
  value: string | (() => string);
  onChange: (value: string) => void;
  placeholder?: string;
  mono?: boolean;
}) {
  const resolvedValue = () =>
    typeof props.value === "function" ? props.value() : props.value;

  return (
    <BaseInput
      value={resolvedValue()}
      onChange={({ value }) => props.onChange(value)}
      placeholder={props.placeholder}
      desktop={{ windowDrag: false }}
      class={`h-7 rounded-[6px] border border-input bg-background px-2 text-[12px] text-foreground ${
        props.mono ? "font-mono" : "font-sans"
      }`}
    />
  );
}
