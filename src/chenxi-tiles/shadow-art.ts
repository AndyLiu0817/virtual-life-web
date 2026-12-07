export type ShadowExpression =
  "calm" | "mock" | "shaken" | "annoyed" | "awake1" | "awake2";

const portraits = import.meta.glob<string>("./shadow-art/shadow-*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});

export function shadowPortrait(
  expression: ShadowExpression,
): string | undefined {
  return portraits[`./shadow-art/shadow-${expression}.webp`];
}

export function shadowExpression(
  awakened = false,
  expression?: ShadowExpression,
): ShadowExpression {
  if (!expression) return awakened ? "awake1" : "calm";
  const awakeExpression = expression === "awake1" || expression === "awake2";
  return awakened === awakeExpression
    ? expression
    : awakened
      ? "awake1"
      : "calm";
}
