import { useQuery } from "@tanstack/react-query";
import { Merge, Pencil, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { fold } from "@shared/fold";
import type { AffectedResponse, Facets } from "@shared/types";
import { LoadError } from "@/components/load-error";
import { Button, IconButton } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/field";
import { Badge, Bar } from "@/components/ui/panel";
import { Select } from "@/components/ui/select";
import { toast } from "@/lib/toast";
import { ApiError } from "@/lib/errors";
import { useI18n } from "@/lib/i18n";
import {
  deleteName,
  isTag,
  mergeName,
  renameName,
  taxonomyQuery,
  useWrite,
  type Name,
  type NameKind,
} from "@/lib/queries";

const FACET = { dance: "dances", move: "moves", class: "classLevels", event: "events" } as const;
const namesOf = (taxonomy: Facets | undefined, kind: NameKind): Name[] =>
  taxonomy?.[FACET[kind]] ?? [];

type OpenDialog = { action: "rename" | "merge" | "delete"; item: Name };

/** Dances, moves, class levels or events, each with how often it is used, to rename, merge or delete. */
export function NameManager({ kind }: { kind: NameKind }) {
  const { t } = useI18n();
  const { data: taxonomy, error, refetch, isFetching } = useQuery(taxonomyQuery);
  const [text, setText] = useState("");
  const [dance, setDance] = useState("");
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const texts = isTag(kind) ? "manageTags" : "manageCategories";

  const names = namesOf(taxonomy, kind);
  const shown = names.filter(
    (item) => fold(item.name).includes(fold(text.trim())) && (!dance || item.dance === dance),
  );

  if (!taxonomy && error) {
    return <LoadError error={error} onRetry={() => void refetch()} isRetrying={isFetching} />;
  }

  const DialogOf =
    dialog && { rename: RenameDialog, merge: MergeDialog, delete: DeleteDialog }[dialog.action];

  return (
    <>
      <div className={`mb-6 grid gap-4 ${kind === "move" ? "md:grid-cols-2" : ""}`}>
        <Input
          type="search"
          aria-label={t(`${texts}.filter_${kind}`)}
          placeholder={t(`${texts}.filter_${kind}`)}
          value={text}
          onChange={(event) => setText(event.target.value)}
          className="w-full"
        />
        {kind === "move" && (
          <Select
            aria-label={t("filter.danceTypeLabel")}
            value={dance}
            onChange={(event) => setDance(event.target.value)}
            className="w-full"
          >
            <option value="">{t("manageTags.filterByDance")}</option>
            {[...new Set(names.map((move) => move.dance))].sort().map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </Select>
        )}
      </div>

      {!taxonomy ? (
        <div>
          <output className="sr-only">{t("common.loading")}</output>
          {Array.from({ length: 3 }, (_, index) => (
            <Row key={index}>
              <Bar className="h-6 w-40" />
              <Bar className="h-6 w-24" />
            </Row>
          ))}
        </div>
      ) : shown.length > 0 ? (
        <ul className="transition duration-entrance lg:max-h-[60vh] lg:overflow-y-auto lg:pr-2 starting:opacity-0">
          {shown.map((item) => (
            <Row key={`${item.name}|${item.dance ?? ""}`} as="li">
              <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1">
                <span className="min-w-0 text-body wrap-anywhere text-ink">{item.name}</span>
                <span className="flex items-center gap-4">
                  {item.dance && <span className="text-small text-ink-muted">{item.dance}</span>}
                  <Badge className="tabular-nums">
                    {item.count}
                    <span className="sr-only"> {t("auditLog.units.videos")}</span>
                  </Badge>
                </span>
              </div>
              <div className="flex shrink-0 items-center lg:gap-2">
                <IconButton
                  label={`${t("common.rename")}: ${item.name}`}
                  onClick={() => setDialog({ action: "rename", item })}
                >
                  <Pencil className="size-5" />
                </IconButton>
                <IconButton
                  label={`${t("common.merge")}: ${item.name}`}
                  onClick={() => setDialog({ action: "merge", item })}
                >
                  <Merge className="size-5" />
                </IconButton>
                <IconButton
                  label={`${t("common.delete")}: ${item.name}`}
                  destructive
                  className="ml-4"
                  onClick={() => setDialog({ action: "delete", item })}
                >
                  <Trash2 className="size-5" />
                </IconButton>
              </div>
            </Row>
          ))}
        </ul>
      ) : (
        <output className="block py-4 text-body text-ink-muted">
          {t(
            names.length === 0
              ? `${texts}.empty`
              : isTag(kind)
                ? "manageTags.noTags"
                : "manageCategories.noCategories",
          )}
        </output>
      )}

      {dialog && DialogOf && (
        <DialogOf
          // Merge instead of delete is another dialog, with nothing left over from the first.
          key={dialog.action}
          kind={kind}
          item={dialog.item}
          others={names
            .filter(({ name, dance: of }) => name !== dialog.item.name && of === dialog.item.dance)
            .map(({ name }) => name)}
          onMerge={() => setDialog({ action: "merge", item: dialog.item })}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
}

const Row = ({ as: Tag = "div", children }: { as?: "div" | "li"; children: ReactNode }) => (
  <Tag className="flex items-center justify-between gap-4 border-t border-hairline py-2 first:border-t-0">
    {children}
  </Tag>
);

const focusOnOpen = (field: HTMLInputElement | null) => field?.focus();

type DialogProps = {
  kind: NameKind;
  item: Name;
  /** The names it can merge into: for a move, those of its dance. */
  others: string[];
  onMerge: () => void;
  onClose: () => void;
};

/** Tags and categories have their own texts, which name the item each their own way. */
const useTexts = (kind: NameKind, item: Name) => {
  const { t } = useI18n();
  return (key: string, values?: Record<string, string | number>) =>
    t(`${isTag(kind) ? "manageTags" : "manageCategories"}.${key}`, {
      tag: item.name,
      category: item.name,
      ...values,
    });
};

/** A move keeps to its dance, which the list alone does not promise. */
function DanceScope({ item }: { item: Name }) {
  const { t } = useI18n();
  return (
    item.dance && (
      <p className="mt-2 text-small text-ink-muted">
        {t("manageTags.danceScope", { dance: item.dance })}
      </p>
    )
  );
}

function RenameDialog({ kind, item, others, onClose }: DialogProps) {
  const { t } = useI18n();
  const text = useTexts(kind, item);
  const [name, setName] = useState(item.name);
  // The lists are read again before the dialog closes, and have the new name by then.
  const [inUse] = useState(others);
  const rename = useWrite(() => renameName(kind, item, name.trim()));
  return (
    <ConfirmDialog
      title={text("renameModal.title")}
      confirmLabel={t("common.rename")}
      canConfirm={name.trim() !== "" && name.trim() !== item.name}
      onClose={onClose}
      onConfirm={async () => {
        await rename.mutateAsync();
        toast.success(t("toasts.saved"));
      }}
    >
      {kind === "class" && (
        <p className="mb-4 text-small text-ink-muted">{text("renameModal.access")}</p>
      )}
      <Label htmlFor="new-name">{text(`renameModal.inputLabel_${kind}`)}</Label>
      <Input
        id="new-name"
        value={name}
        maxLength={200}
        autoComplete="off"
        onFocus={(event) => event.target.select()}
        onChange={(event) => setName(event.target.value)}
        className="mt-1 w-full"
      />
      <DanceScope item={item} />
      {inUse.includes(name.trim()) && (
        <div role="alert">
          <p className="mt-4 text-body wrap-anywhere text-ink">
            {text("renameModal.joins", { name: name.trim() })}
          </p>
          <p className="mt-4 text-body font-semibold text-error">{t("common.undoneWarning")}</p>
        </div>
      )}
    </ConfirmDialog>
  );
}

function MergeDialog({ kind, item, others, onClose }: DialogProps) {
  const { t } = useI18n();
  const text = useTexts(kind, item);
  const [target, setTarget] = useState("");
  const merge = useWrite(() => mergeName(kind, item, target));
  return (
    <ConfirmDialog
      title={text("mergeModal.title")}
      confirmLabel={t("common.merge")}
      canConfirm={target !== ""}
      onClose={onClose}
      onConfirm={async () => {
        await merge.mutateAsync();
        toast.success(t("toasts.saved"));
      }}
    >
      {others.length > 0 ? (
        <>
          <p className="text-body text-ink-muted">{text("mergeModal.description")}</p>
          {kind === "class" && (
            <p className="mt-2 text-small text-ink">{text("mergeModal.access")}</p>
          )}
          <DanceScope item={item} />
          <Label htmlFor="merge-target" className="mt-4">
            {text(`mergeModal.inputLabel_${kind}`)}
          </Label>
          <Select
            id="merge-target"
            value={target}
            onChange={(event) => setTarget(event.target.value)}
            className="mt-1 w-full"
          >
            <option value="" disabled>
              {t("common.chooseName")}
            </option>
            {others.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </Select>
          <p className="mt-4 text-body font-semibold text-error">{t("common.undoneWarning")}</p>
        </>
      ) : (
        <p className="text-body text-ink-muted">{t("manageTags.nothingToMerge")}</p>
      )}
    </ConfirmDialog>
  );
}

function DeleteDialog({ kind, item, others, onMerge, onClose }: DialogProps) {
  const { t } = useI18n();
  const text = useTexts(kind, item);
  const [typed, setTyped] = useState("");
  /** How many videos the delete would make public, once the library has refused it for that. */
  const [becomesPublic, setBecomesPublic] = useState(0);
  const remove = useWrite(async (makePublic: boolean) => {
    try {
      (await deleteName(kind, item, makePublic)) as AffectedResponse;
      return 0;
    } catch (error) {
      // A question to answer, not a failure.
      if (error instanceof ApiError && error.code === "would_publish") return error.becomesPublic;
      throw error;
    }
  });
  // Deleting a dance deletes its videos, and some deletes open videos to everyone. Both ask for the name.
  const asksName = (kind === "dance" && item.count > 0) || becomesPublic > 0;

  return (
    <ConfirmDialog
      title={text("deleteModal.title")}
      confirmLabel={t("common.delete")}
      destructive
      canConfirm={!asksName || typed.trim() === item.name.trim()}
      onClose={onClose}
      onConfirm={async () => {
        const wouldPublish = await remove.mutateAsync(becomesPublic > 0);
        if (wouldPublish > 0) {
          setBecomesPublic(wouldPublish);
          return "stay";
        }
        toast.success(t("toasts.saved"));
      }}
    >
      <p className="text-body text-ink-muted">
        {text(
          isTag(kind)
            ? `deleteModal.description_${kind}${kind === "dance" && item.count === 1 ? "One" : ""}`
            : "deleteModal.description",
          { count: item.count },
        )}
        {kind === "class" && ` ${text("deleteModal.access")}`}
      </p>
      <DanceScope item={item} />
      {becomesPublic > 0 && (
        <p role="alert" className="mt-2 text-body text-ink">
          {text(
            `deleteModal.${becomesPublic === 1 ? "becomesPublicOne" : "becomesPublic"}_${kind}`,
            {
              count: becomesPublic,
            },
          )}
        </p>
      )}
      <p className="mt-2 text-body font-semibold text-error">{t("common.undoneWarning")}</p>
      {asksName && (
        <>
          <Label htmlFor="typed-name" className="mt-4">
            {text("deleteModal.typeToConfirm")}
          </Label>
          <Input
            id="typed-name"
            // Here it appears after Delete was pressed, which it then switches off. In a dialog that opens with it,
            // the dialog moves the focus itself, or it would not know where to put it back.
            ref={becomesPublic > 0 ? focusOnOpen : undefined}
            value={typed}
            autoComplete="off"
            onChange={(event) => setTyped(event.target.value)}
            className="mt-1 w-full"
          />
          {others.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
              <p className="text-small text-ink-muted">
                {text(isTag(kind) ? "deleteModal.mergeHint" : `deleteModal.mergeHint_${kind}`)}
              </p>
              <Button
                variant="secondary"
                size="sm"
                icon={<Merge className="size-5" />}
                onClick={onMerge}
              >
                {text("deleteModal.mergeInstead")}
              </Button>
            </div>
          )}
        </>
      )}
    </ConfirmDialog>
  );
}
