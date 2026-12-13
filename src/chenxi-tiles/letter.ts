type Line = {
  who?: string;
  text: string;
  protagonist?: boolean;
  partner?: boolean;
};

export function letterRuns(
  lines: readonly Line[],
): { start: number; end: number }[] {
  const runs: ReturnType<typeof letterRuns> = [];
  for (const [index, { who, protagonist, partner }] of lines.entries()) {
    if (who !== "信" || protagonist || partner) continue;
    const previous = runs.at(-1);
    if (previous?.end === index - 1) previous.end = index;
    else runs.push({ start: index, end: index });
  }
  return runs;
}

export function letterSheet(lines: readonly Line[]): {
  paragraphs: string[];
  signature?: string;
} {
  const paragraphs = lines.map(({ text }) => text);
  const last = paragraphs.at(-1) ?? "";
  const match = /(?:─{1,2}|—{1,2}|－{1,2})([^\s，。！？]{1,8})$/.exec(last);
  if (!match) return { paragraphs };
  paragraphs[paragraphs.length - 1] = last.slice(0, match.index).trimEnd();
  return { paragraphs, signature: `——${match[1]}` };
}
