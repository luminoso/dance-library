export const LANGUAGES = ["pt-PT", "en-GB"] as const;
export type Language = (typeof LANGUAGES)[number];

export type Translate = (key: string, values?: Record<string, string | number>) => string;

/** The saved language, else Portuguese, whatever the browser prefers. */
export const pickLanguage = (saved: string | null): Language =>
  LANGUAGES.find((language) => language === saved) ?? "pt-PT";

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
