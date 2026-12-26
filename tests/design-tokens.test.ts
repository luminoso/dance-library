import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const frontmatter = read("DESIGN.md").split("---\n")[1]!;
const css = read("src/styles.css");

/** The two levels of keys under one heading of the frontmatter. */
function tokens(section: string): Record<string, Record<string, string>> {
  const body = frontmatter.match(new RegExp(`^${section}:\\n((?:  .*\\n)+)`, "m"))![1]!;
  const found: Record<string, Record<string, string>> = {};
  let group = "";
  for (const line of body.trimEnd().split("\n")) {
    const [, indent, key, value] = line.match(/^( +)"?([\w-]+)"?: ?(.*)$/)!;
    if (indent!.length === 2) group = key!;
    (found[group] ??= {})[indent!.length === 2 ? "" : key!] = value!.replace(/^"|"$/g, "");
  }
  return found;
}

const variables = (prefix: string): Record<string, string> =>
  Object.fromEntries(
    [...css.matchAll(new RegExp(`^  --${prefix}-([\\w-]+): (.+);$`, "gm"))].map((match) => [
      match[1]!,
      match[2]!,
    ]),
  );

test("DESIGN.md names the colours of the theme", () => {
  const documented = Object.fromEntries(
    Object.entries(tokens("colors")).map(([name, value]) => [name, value[""]!.toLowerCase()]),
  );
  assert.deepEqual(documented, variables("color"));
});

test("DESIGN.md names the type scale of the theme", () => {
  const { timestamp, ...documented } = tokens("typography");
  const scale: Record<string, string> = {};
  for (const [name, style] of Object.entries(documented)) {
    scale[name] = style.fontSize!;
    scale[`${name}--line-height`] = style.lineHeight!;
    scale[`${name}--font-weight`] = style.fontWeight!;
  }
  assert.deepEqual(scale, variables("text"));
  // Not a token of its own: small text with tabular figures.
  assert.equal(timestamp!.fontSize, documented.small!.fontSize);
  assert.equal(timestamp!.lineHeight, documented.small!.lineHeight);
});

test("DESIGN.md names the radius of the theme", () => {
  assert.equal(tokens("rounded").control![""], variables("radius").control);
});
