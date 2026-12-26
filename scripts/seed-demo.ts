// Fills the Firebase emulators with an invented school. `npm run dev:demo` runs it.
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import type { AuditKind, AuditOperands } from "../shared/types.ts";

const { FIRESTORE_EMULATOR_HOST, FIREBASE_AUTH_EMULATOR_HOST } = process.env;
const projectId = process.env.FIREBASE_PROJECT_ID ?? process.env.GCLOUD_PROJECT ?? "";
if (!FIRESTORE_EMULATOR_HOST || !FIREBASE_AUTH_EMULATOR_HOST || !projectId.startsWith("demo-")) {
  console.error(
    "This writes invented data, so it only runs with FIRESTORE_EMULATOR_HOST, FIREBASE_AUTH_EMULATOR_HOST and a project ID that starts with demo-.",
  );
  process.exit(1);
}

initializeApp({ projectId });
const db = getFirestore();
const day = (n: number) => new Date(Date.UTC(2026, 0, 10 + n, 18));

const approved = { status: "approved", role: "user", allowed_classes: [] };
const users = [
  { uid: "demo-ana", name: "Ana Duarte", ...approved, role: "admin" },
  { uid: "demo-joao", name: "João Vale", ...approved, role: "admin" },
  { uid: "demo-rui", name: "Rui Matos", ...approved, allowed_classes: ["Iniciação"] },
  {
    uid: "demo-sofia",
    name: "Sofia Leal",
    ...approved,
    allowed_classes: ["Intermédio", "Avançado"],
  },
  { uid: "demo-tiago", name: "Tiago Nunes", ...approved, status: "pending" },
  { uid: "demo-ines", name: "Inês Prata", ...approved, status: "pending" },
  { uid: "demo-marta", name: "Marta Reis", ...approved, status: "rejected" },
].map((user) => ({ ...user, email: `${user.uid.slice(5)}@example.com` }));

// Open films by the Blender Foundation (CC BY), so the player has something to play.
const films = [
  { id: "aqz-KE-bpKQ", length: 635 },
  { id: "eRsGyueVLvQ", length: 888 },
  { id: "R6MlUcmOul8", length: 734 },
  { id: "WhWc3b3KhnY", length: 464 },
  { id: "_cMxraX_5RE", length: 630 },
];

const dances = [
  {
    name: "Salsa",
    moves: ["Básico", "Cross body lead", "Copa", "Enchufla", "Setenta", "Giro à direita"],
  },
  { name: "Bachata", moves: ["Básico", "Onda", "Sombra", "Cambré", "Giro à direita"] },
  { name: "Kizomba", moves: ["Básico", "Saída", "Estrela", "Vírgula"] },
  { name: "Samba", moves: ["Básico", "Volta", "Passo cruzado", "Gancho"] },
  { name: "Lindy hop", moves: ["Swing out", "Lindy circle", "Charleston", "Sugar push"] },
];

const categories = [
  { class_level: "Iniciação", event: "" },
  { class_level: "Intermédio", event: "" },
  { class_level: "Avançado", event: "" },
  { class_level: "", event: "Festival de Primavera" },
  { class_level: "Iniciação", event: "Festa de Verão" },
  { class_level: "", event: "" },
];
/** The day in 2026 on which each of them started. */
const eventDays: Record<string, number> = { "Festival de Primavera": 91, "Festa de Verão": 189 };

/** Events of their own, each with the dance of every video. */
const events: [name: string, date: string, dances: number[]][] = [
  ["Noite de Salsa", "2026-09-26", [0, 0]],
  ["Maratona de Lindy Hop", "2026-03-14", [4, 4, 4]],
  ["Baile de Carnaval", "2026-02-14", [3, 0, 1]],
  ["Gala de Natal", "2025-12-13", [1]],
  ["Encontro de Outono", "2025-10-04", [0, 1, 3, 4]],
  ["Noite na Praia", "2025-07-19", [1, 0]],
  ["Encontro da Escola", "2024-05-25", [0, 4]],
  ["Festa de Aniversário", "", [3]],
];

const videoOf = (
  i: number,
  dance: (typeof dances)[number],
  category: (typeof categories)[number],
  date: Date,
  session: number,
) => {
  const film = films[(i * 2) % films.length]!;
  const taught = 2 + (i % 5);
  const context = category.event || category.class_level || "Demonstração";
  const nextDay = Timestamp.fromMillis(date.getTime() + 86_400_000);
  return {
    id: `demo-video-${i + 1}`,
    data: {
      youtube_video_id: film.id,
      youtube_title: `${dance.name}: ${context}, sessão ${session}`,
      dance_name: dance.name,
      date: date.toISOString(),
      video_length: film.length,
      ...category,
      description: i % 3 === 0 ? "Repetimos cada passo devagar e depois com música." : "",
      uploaded_by: "demo-ana",
      created_at: nextDay,
      updated_at: nextDay,
    } as Record<string, unknown>,
    moves: Array.from({ length: taught }, (_, m) => ({
      name: dance.moves[(i + m) % dance.moves.length]!,
      timestamp: Math.floor((film.length * (m + 0.2)) / taught),
    })),
  };
};

const videos = Array.from({ length: 30 }, (_, i) => {
  const category = categories[i % categories.length]!;
  const eventDay = eventDays[category.event];
  const date = day(eventDay === undefined ? i * 9 : eventDay + (i % 2));
  return videoOf(i, dances[i % dances.length]!, category, date, Math.floor(i / 5) + 1);
});
for (const [event, date, danced] of events) {
  danced.forEach((dance, session) => {
    const recorded = date ? new Date(`${date}T21:00:00Z`) : day(0);
    const category = { class_level: "", event };
    videos.push(videoOf(videos.length, dances[dance]!, category, recorded, session + 1));
  });
}
// Shapes that older versions left behind and every reader still has to accept.
videos[28]!.data.date = Timestamp.fromDate(day(189));
delete videos[29]!.data.date;
delete videos[29]!.data.youtube_title;
const undated = videos.at(-1)!.data;
delete undated.date;
undated.youtube_video_id = "";

const event = <K extends AuditKind>(user_name: string, kind: K, operands: AuditOperands[K]) => ({
  user_name,
  kind,
  operands,
});
const audit = [
  { user_name: "Ana Duarte", action: "Uploaded video for dance: Salsa." },
  event("Rui Matos", "newUser", { userName: "Rui Matos", email: "rui@example.com" }),
  event("Ana Duarte", "approvedUser", {
    userName: "Rui Matos",
    email: "rui@example.com",
    fromStatus: "pending",
  }),
  event("Ana Duarte", "updatedUserAccess", {
    userName: "Rui Matos",
    allowedClasses: ["Iniciação"],
  }),
  event("Ana Duarte", "uploadedVideo", { danceName: "Lindy hop" }),
  event("João Vale", "updatedVideo", {
    danceName: "Bachata",
    changes: [
      { field: "classLevel", from: "Iniciação", to: "Intermédio" },
      { field: "moveRetimed", from: "Onda (90s)", to: "Onda (96s)" },
    ],
  }),
  event("João Vale", "renamedTag", {
    tagType: "move",
    oldName: "Volta à direita",
    newName: "Giro à direita",
    affectedCount: 4,
    affectedUnit: "moves",
    dance: "Salsa",
  }),
  event("Ana Duarte", "mergedCategory", {
    categoryType: "class",
    sourceName: "Principiantes",
    targetName: "Iniciação",
    affectedCount: 3,
    affectedUnit: "videos",
  }),
  event("Ana Duarte", "promotedUser", { userName: "João Vale" }),
  event("Sofia Leal", "loggedOut", { userName: "Sofia Leal" }),
];

// An import refuses users that are already there.
await getAuth().deleteUsers(users.map(({ uid }) => uid));
const { errors } = await getAuth().importUsers(
  users.map(({ uid, email, name }) => ({
    uid,
    email,
    emailVerified: true,
    displayName: name,
    providerData: [{ uid, email, displayName: name, providerId: "google.com" }],
  })),
);
if (errors[0]) throw errors[0].error;

const batch = db.batch();
users.forEach(({ uid, ...user }, i) =>
  batch.set(db.doc(`users/${uid}`), {
    ...user,
    id: uid,
    firebase_uid: uid,
    created_at: Timestamp.fromDate(day(i)),
    updated_at: Timestamp.fromDate(day(i)),
  }),
);
batch.set(db.doc("users/1700000000000-demo"), {
  ...approved,
  firebase_uid: "demo-carla",
  name: "Carla Pinto",
  email: "carla@example.com",
});
for (const { id, data, moves } of videos) {
  batch.set(db.doc(`videos/${id}`), { ...data, id, number_of_moves: moves.length });
  moves.forEach((move, i) =>
    batch.set(db.doc(`videos/${id}/moves/m${i + 1}`), { ...move, id: `m${i + 1}` }),
  );
}
audit.forEach((entry, i) =>
  batch.set(db.doc(`audit_logs/demo-${i + 1}`), {
    ...entry,
    id: `demo-${i + 1}`,
    timestamp: Timestamp.fromDate(day(260 + i)),
  }),
);
await batch.commit();
await db.terminate();

console.log(
  "Demo data is in. Sign in as Ana Duarte (admin), Rui Matos (first class level), Sofia Leal (the other levels), Tiago Nunes (pending) or Marta Reis (rejected).",
);
