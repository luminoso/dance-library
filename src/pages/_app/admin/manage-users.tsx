import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Check, KeyRound, Search, Trash2, UserRoundMinus, UserRoundPlus, X } from "lucide-react";
import { useState } from "react";
import type { AccessInput, DeletedResponse, Status, User } from "@shared/types";
import { LoadError } from "@/components/load-error";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/field";
import { RowMenu, type MenuItem } from "@/components/ui/menu";
import { Badge, Panel } from "@/components/ui/panel";
import { Select } from "@/components/ui/select";
import { CELL_CLASS, ROW_CLASS, SortHeader, TableSkeleton, TH_CLASS } from "@/components/ui/table";
import { Tabs } from "@/components/ui/tabs";
import { toast } from "@/lib/toast";
import { api } from "@/lib/api";
import { errorKey } from "@/lib/errors";
import { useI18n } from "@/lib/i18n";
import { useTitle } from "@/lib/page";
import { taxonomyQuery, usersQuery, useWrite } from "@/lib/queries";
import { useUser } from "@/lib/session";
import { listUsers, type UserFilter, type UserSort } from "@/lib/user-list";

export const Route = createFileRoute("/_app/admin/manage-users")({ component: ManageUsers });

const TABS = ["pending", "approved", "rejected", "all"] as const;
const STATUS_TONE = { pending: "neutral", approved: "ok", rejected: "error" } as const;
const MAX_VISIBLE_CLASSES = 2;

// Below lg the table scrolls sideways, so the actions column stays pinned to the right edge.
const STICKY_ACTIONS_CLASS =
  "sticky right-0 bg-surface pl-2 shadow-[inset_1px_0_0_var(--color-hairline)] lg:static lg:pl-0 lg:shadow-none";

/** The changes that ask first. The path is what the library calls each of them. */
const QUESTIONS = {
  promote: { path: "promote", destructive: false },
  demote: { path: "demote", destructive: true },
  reject: { path: "reject", destructive: true },
  revoke: { path: "reject", destructive: true },
} as const;
type Question = keyof typeof QUESTIONS;

type OpenDialog =
  { action: Question | "access"; user: User } | { action: "deleteRejected"; count: number };

function ManageUsers() {
  const { t, language } = useI18n();
  useTitle(t("manageUsers.title"));
  const me = useUser();
  const { data: taxonomy } = useQuery(taxonomyQuery);
  // The header has asked for the users since the session began, so opening this page asks again.
  const { data, error, refetch, isFetching } = useQuery({
    ...usersQuery,
    refetchOnMount: "always",
  });
  const users = data?.data ?? [];

  const [filter, setFilter] = useState<UserFilter>({
    status: "pending",
    search: "",
    access: "all",
  });
  const [sort, setSort] = useState<UserSort>({ key: "name", ascending: true });
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const [approving, setApproving] = useState<string[]>([]);
  const shown = listUsers(users, filter, sort, language);
  const count = (status: Status) => users.filter((user) => user.status === status).length;
  const rejected = count("rejected");

  const approval = useWrite((user: User) => api(`/users/${user.id}/approve`, { method: "PUT" }));
  // Awaited, because callbacks passed to mutate only run for the last of several quick approvals.
  const approve = async (user: User) => {
    if (approving.includes(user.id)) return;
    setApproving((ids) => [...ids, user.id]);
    try {
      await approval.mutateAsync(user);
      toast.success(t("toasts.approved", { name: user.name }));
      // An approved account sees no class videos until somebody says which classes it is for.
      setDialog((open) => open ?? { action: "access", user });
    } catch (failure) {
      toast.error(t(errorKey(failure)));
    } finally {
      setApproving((ids) => ids.filter((id) => id !== user.id));
    }
  };

  const actionsFor = (user: User): MenuItem[] => {
    const ask = (action: Question, label: string, Icon: typeof X): MenuItem => ({
      label,
      icon: <Icon className="size-5" aria-hidden="true" />,
      onSelect: () => setDialog({ action, user }),
      destructive: QUESTIONS[action].destructive,
    });
    if (user.status !== "approved") {
      const approveItem: MenuItem = {
        label: t("manageUsers.approve"),
        icon: <Check className="size-5" aria-hidden="true" />,
        onSelect: () => void approve(user),
      };
      return user.status === "pending"
        ? [approveItem, ask("reject", t("manageUsers.reject"), X)]
        : [approveItem];
    }
    // Nobody changes their own role or access, or the library could end up without an admin.
    if (user.id === me.id) return [];
    return [
      {
        label: t("manageUsers.access"),
        icon: <KeyRound className="size-5" aria-hidden="true" />,
        onSelect: () => setDialog({ action: "access", user }),
      },
      user.role === "admin"
        ? ask("demote", t("manageUsers.demote"), UserRoundMinus)
        : ask("promote", t("manageUsers.promote"), UserRoundPlus),
      ask("revoke", t("manageUsers.revoke"), X),
    ];
  };

  const sortHeader = (key: UserSort["key"], className?: string) => (
    <SortHeader
      className={className}
      direction={sort.key === key ? (sort.ascending ? "ascending" : "descending") : undefined}
      onSort={() => setSort({ key, ascending: sort.key === key ? !sort.ascending : true })}
    >
      {t(`manageUsers.columns.${key}`)}
    </SortHeader>
  );

  return (
    <Panel>
      <h1 className="mb-6 text-display">{t("manageUsers.title")}</h1>

      <div className="mb-4 flex flex-col gap-4 sm:flex-row">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <Input
            type="search"
            aria-label={t("manageUsers.filters.searchNameEmail")}
            placeholder={t("manageUsers.filters.searchNameEmail")}
            value={filter.search}
            onChange={(event) => setFilter({ ...filter, search: event.target.value })}
            className="w-full pl-12"
          />
        </div>
        <Select
          aria-label={t("manageUsers.columns.access")}
          value={filter.access}
          onChange={(event) => setFilter({ ...filter, access: event.target.value })}
          className="shrink-0 sm:w-56"
        >
          <option value="all">{t("manageUsers.filters.allPermissions")}</option>
          <option value="admin">{t("manageUsers.filters.adminOnly")}</option>
          {taxonomy?.classLevels.map(({ name }) => (
            <option key={name} value={`class:${name}`}>
              {name}
            </option>
          ))}
        </Select>
      </div>

      <Tabs
        label={t("manageUsers.columns.status")}
        value={filter.status}
        onChange={(status) => setFilter({ ...filter, status })}
        tabs={TABS.map((status) => ({
          value: status,
          label: `${t(`manageUsers.filters.${status}`)} (${status === "all" ? users.length : count(status)})`,
        }))}
      >
        {!data && error ? (
          <LoadError error={error} onRetry={() => void refetch()} isRetrying={isFetching} />
        ) : (
          <>
            {filter.status === "rejected" && rejected > 0 && (
              <div className="mb-4 flex justify-end">
                <Button
                  variant="danger"
                  size="sm"
                  icon={<Trash2 className="size-5" />}
                  onClick={() => setDialog({ action: "deleteRejected", count: rejected })}
                >
                  {t("manageUsers.deleteAllRejected")}
                </Button>
              </div>
            )}
            {(!data || shown.length > 0) && (
              // relative keeps the sr-only header inside the scroll box.
              <div className="relative overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr>
                      {sortHeader("name")}
                      {sortHeader("email", "max-md:hidden")}
                      {sortHeader("status")}
                      <th scope="col" className={`${TH_CLASS} ${CELL_CLASS}`}>
                        {t("manageUsers.columns.role")}
                      </th>
                      <th scope="col" className={`${TH_CLASS} ${CELL_CLASS}`}>
                        {t("manageUsers.columns.access")}
                      </th>
                      {sortHeader("joined")}
                      <th scope="col" className={`${TH_CLASS} py-2 ${STICKY_ACTIONS_CLASS}`}>
                        <span className="sr-only">{t("manageUsers.actions")}</span>
                      </th>
                    </tr>
                  </thead>
                  {data ? (
                    <tbody key="rows" className="transition duration-entrance starting:opacity-0">
                      {shown.map((user) => {
                        const actions = actionsFor(user);
                        const isApproving = approving.includes(user.id);
                        return (
                          <tr
                            key={user.id}
                            aria-busy={isApproving}
                            className={`${ROW_CLASS} text-small text-ink-muted`}
                          >
                            <td className={`${CELL_CLASS} text-ink max-md:min-w-40`}>
                              {user.name}
                              <span className="block wrap-anywhere text-ink-muted md:hidden">
                                {user.email}
                              </span>
                            </td>
                            <td
                              className={`${CELL_CLASS} wrap-anywhere whitespace-nowrap max-md:hidden lg:whitespace-normal`}
                            >
                              {user.email}
                            </td>
                            <td className={CELL_CLASS}>
                              {/* Lower case in the texts, because the audit log uses them mid-sentence. */}
                              <Badge
                                tone={STATUS_TONE[user.status]}
                                className="first-letter:uppercase"
                              >
                                {t(`manageUsers.status.${user.status}`)}
                              </Badge>
                            </td>
                            <td className={CELL_CLASS}>
                              {user.status === "approved" && t(`manageUsers.role.${user.role}`)}
                            </td>
                            <td className={CELL_CLASS}>
                              <AccessBadges user={user} />
                            </td>
                            <td className={`${CELL_CLASS} whitespace-nowrap tabular-nums`}>
                              {user.createdAt &&
                                new Date(user.createdAt).toLocaleDateString(language)}
                            </td>
                            <td className={`py-2 ${STICKY_ACTIONS_CLASS}`}>
                              <div className="flex items-center justify-end">
                                {isApproving && (
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    pending
                                    aria-label={t("common.loading")}
                                  />
                                )}
                                {/* The menu stays, because the focus goes back to its button. */}
                                {actions.length > 0 && (
                                  <RowMenu
                                    label={t("manageUsers.rowActions", { userName: user.name })}
                                    items={actions}
                                  />
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  ) : (
                    <TableSkeleton
                      rows={3}
                      widths={["w-24", "w-40", "w-20", "w-16", "w-24", "w-20", "w-6"]}
                    />
                  )}
                </table>
              </div>
            )}
            <output
              className={
                data && shown.length === 0 ? "block py-4 text-body text-ink-muted" : "sr-only"
              }
            >
              {!data
                ? t("common.loading")
                : shown.length === 0 &&
                  t(
                    filter.status === "pending" && count("pending") === 0
                      ? "manageUsers.nobodyPending"
                      : "manageUsers.noUsers",
                  )}
            </output>
          </>
        )}
      </Tabs>

      {dialog?.action === "access" && (
        <AccessDialog key={dialog.user.id} user={dialog.user} onClose={() => setDialog(null)} />
      )}
      {dialog?.action === "deleteRejected" && (
        <DeleteRejectedDialog count={dialog.count} onClose={() => setDialog(null)} />
      )}
      {dialog && dialog.action in QUESTIONS && "user" in dialog && (
        <QuestionDialog
          question={dialog.action as Question}
          user={dialog.user}
          onClose={() => setDialog(null)}
        />
      )}
    </Panel>
  );
}

function AccessBadges({ user }: { user: User }) {
  const { t } = useI18n();
  const hidden = user.allowedClasses.length - MAX_VISIBLE_CLASSES;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {user.allowedClasses.slice(0, MAX_VISIBLE_CLASSES).map((level) => (
        <Badge key={level} className="whitespace-nowrap">
          {level}
        </Badge>
      ))}
      {hidden > 0 && (
        <Badge className="whitespace-nowrap tabular-nums">
          {t("manageUsers.tags.moreClasses", { count: hidden })}
        </Badge>
      )}
    </div>
  );
}

function QuestionDialog({
  question,
  user,
  onClose,
}: {
  question: Question;
  user: User;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const { path, destructive } = QUESTIONS[question];
  const change = useWrite(() => api(`/users/${user.id}/${path}`, { method: "PUT" }));
  return (
    <ConfirmDialog
      title={t(`manageUsers.${question}Modal.title`, { userName: user.name })}
      confirmLabel={t(`manageUsers.${question}`)}
      destructive={destructive}
      onClose={onClose}
      onConfirm={async () => {
        await change.mutateAsync();
        toast.success(t("toasts.saved"));
      }}
    >
      <p className="text-body text-ink-muted">{t(`manageUsers.${question}Modal.description`)}</p>
    </ConfirmDialog>
  );
}

function DeleteRejectedDialog({ count, onClose }: { count: number; onClose: () => void }) {
  const { t } = useI18n();
  const remove = useWrite(() => api<DeletedResponse>("/users/rejected", { method: "DELETE" }));
  return (
    <ConfirmDialog
      title={t("manageUsers.deleteAllRejectedModal.title")}
      confirmLabel={t("common.delete")}
      destructive
      onClose={onClose}
      onConfirm={async () => {
        const { deletedCount } = await remove.mutateAsync();
        toast.success(
          t(deletedCount === 1 ? "toasts.rejectedDeletedOne" : "toasts.rejectedDeleted", {
            count: deletedCount,
          }),
        );
      }}
    >
      <p className="text-body text-ink">
        {t(`manageUsers.deleteAllRejectedModal.${count === 1 ? "countOne" : "count"}`, { count })}
      </p>
      <p className="mt-2 text-body text-ink-muted">
        {t("manageUsers.deleteAllRejectedModal.description")}
      </p>
      <p className="mt-2 text-body font-semibold text-error">{t("common.undoneWarning")}</p>
    </ConfirmDialog>
  );
}

const CHECKBOX_CLASS = "size-4 shrink-0 accent-signal";
const CHECK_ROW_CLASS = "flex min-h-11 items-center gap-2 text-ink lg:min-h-0 lg:py-1";

function AccessDialog({ user, onClose }: { user: User; onClose: () => void }) {
  const { t } = useI18n();
  const { data: taxonomy, error, refetch, isFetching } = useQuery(taxonomyQuery);
  const [allowedClasses, setAllowedClasses] = useState(user.allowedClasses);
  const save = useWrite(() =>
    api(`/users/${user.id}/access`, {
      method: "PUT",
      body: { allowedClasses } satisfies AccessInput,
    }),
  );
  const classLevels = taxonomy?.classLevels.map(({ name }) => name) ?? [];
  // A level the user has stays on the list after its last video is gone, or it could never be taken away.
  const levels = [...new Set([...classLevels, ...user.allowedClasses])];

  return (
    <ConfirmDialog
      title={t("manageUsers.accessModal.title", { userName: user.name })}
      confirmLabel={t("common.save")}
      onClose={onClose}
      onConfirm={async () => {
        await save.mutateAsync();
        toast.success(t("toasts.saved"));
      }}
    >
      <fieldset className="space-y-4">
        <legend className="mb-2 text-small font-medium text-ink-muted">
          {t("manageUsers.accessModal.allowedClasses")}
        </legend>
        {!taxonomy &&
          (error ? (
            <LoadError error={error} onRetry={() => void refetch()} isRetrying={isFetching} />
          ) : (
            <output className="block text-small text-ink-muted">{t("common.loading")}</output>
          ))}
        {levels.length > 0 ? (
          <div className="grid max-h-60 grid-cols-2 gap-x-4 overflow-y-auto rounded-control bg-base px-4 py-2 lg:py-3">
            {levels.map((level) => (
              <label key={level} className={`${CHECK_ROW_CLASS} text-small`}>
                <input
                  type="checkbox"
                  checked={allowedClasses.includes(level)}
                  onChange={(event) =>
                    setAllowedClasses(
                      event.target.checked
                        ? [...allowedClasses, level]
                        : allowedClasses.filter((name) => name !== level),
                    )
                  }
                  className={CHECKBOX_CLASS}
                />
                <span className="min-w-0 wrap-anywhere">{level}</span>
              </label>
            ))}
          </div>
        ) : (
          taxonomy && (
            <p className="text-small text-ink-muted">{t("manageUsers.accessModal.noClasses")}</p>
          )
        )}
      </fieldset>
    </ConfirmDialog>
  );
}
