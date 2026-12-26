import { Fragment } from "react";
import { useI18n } from "@/lib/i18n";
import { LANGUAGES } from "@/lib/language";

export function LanguageSwitcher() {
  const { language, setLanguage } = useI18n();
  return (
    <div className="flex w-fit items-center rounded-control bg-raised text-small">
      {LANGUAGES.map((code, index) => (
        <Fragment key={code}>
          {index > 0 && <div className="h-4 w-px bg-hairline" />}
          <button
            type="button"
            onClick={() => setLanguage(code)}
            aria-pressed={language === code}
            lang={code}
            className={`min-h-11 rounded-control px-4 py-2 transition lg:min-h-0 ${
              language === code ? "font-semibold text-ink" : "text-ink-muted hover:text-ink"
            }`}
          >
            {code.slice(0, 2).toUpperCase()}
          </button>
        </Fragment>
      ))}
    </div>
  );
}
