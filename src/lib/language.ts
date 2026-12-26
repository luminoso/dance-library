export const LANGUAGES = ["pt-PT", "en-US"] as const;
export type Language = (typeof LANGUAGES)[number];

export type Translate = (key: string, values?: Record<string, string | number>) => string;

/** The saved language, else English when the browser puts it before Portuguese, else Portuguese. */
export function pickLanguage(saved: string | null, preferred: readonly string[]): Language {
  const known = LANGUAGES.find((language) => language === saved);
  if (known) return known;
  const first = preferred.find((language) => /^(pt|en)\b/i.test(language));
  return first?.toLowerCase().startsWith("en") ? "en-US" : "pt-PT";
}

type Texts = { [key: string]: string | Texts };

/** Answers the key itself when the locale has no text for it. */
export function translate(
  texts: Texts,
  key: string,
  values: Record<string, string | number> = {},
): string {
  const text = key
    .split(".")
    .reduce<string | Texts | undefined>(
      (node, part) => (typeof node === "object" ? node[part] : undefined),
      texts,
    );
  if (typeof text !== "string") return key;
  return text.replace(/{{(\w+)}}/g, (placeholder, name: string) =>
    name in values ? String(values[name]) : placeholder,
  );
}
