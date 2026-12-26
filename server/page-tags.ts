import type { Video } from "../shared/types.ts";

export const SITE_TITLE = "Dance Move Library";
export const SITE_DESCRIPTION =
  "A biblioteca de vídeos da escola de dança. Gravações de eventos e de aulas, com pesquisa por dança e por movimento, e cada movimento marcado com o seu tempo.";

export type PageTags = {
  title: string;
  description: string;
  image: string;
  url: string;
  youtubeVideoId?: string;
};

export const escapeHtml = (text: string): string =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

export const describeVideo = (video: Video, siteUrl: string): PageTags => {
  const description = video.description || `Vídeo de dança da ${SITE_TITLE}`;

  return {
    title: `${video.title || video.danceName} - ${SITE_TITLE}`,
    description: description.length > 200 ? description.substring(0, 197) + "..." : description,
    image: `https://img.youtube.com/vi/${video.youtubeVideoId}/maxresdefault.jpg`,
    url: `${siteUrl}/video/${video.id}`,
    youtubeVideoId: video.youtubeVideoId,
  };
};

const tag = (key: "name" | "property", name: string, content: string) =>
  `<meta ${key}="${name}" content="${escapeHtml(content)}" />`;

export const renderTags = ({ title, description, image, url, youtubeVideoId }: PageTags): string =>
  [
    `<title>${escapeHtml(title)}</title>`,
    tag("name", "description", description),
    tag("property", "og:type", youtubeVideoId ? "video.other" : "website"),
    tag("property", "og:site_name", SITE_TITLE),
    tag("property", "og:locale", "pt_PT"),
    tag("property", "og:url", url),
    tag("property", "og:title", title),
    tag("property", "og:description", description),
    tag("property", "og:image", image),
    ...(youtubeVideoId
      ? [
          tag("property", "og:image:width", "1280"),
          tag("property", "og:image:height", "720"),
          tag("property", "og:video", `https://www.youtube.com/embed/${youtubeVideoId}`),
          tag("property", "og:video:type", "text/html"),
          tag("property", "og:video:width", "1280"),
          tag("property", "og:video:height", "720"),
        ]
      : []),
    tag("name", "twitter:card", "summary_large_image"),
    tag("name", "twitter:title", title),
    tag("name", "twitter:description", description),
    tag("name", "twitter:image", image),
  ].join("\n    ");

/** Fills the space that index.html keeps between its two page-tags comments. */
export const fillPage = (html: string, tags: PageTags): string =>
  html.replace(
    /(<!--page-tags-->).*(<!--\/page-tags-->)/s,
    // A function, because a title may hold $& and the like, which mean something in a plain replacement.
    (_, open: string, close: string) => `${open}\n    ${renderTags(tags)}\n    ${close}`,
  );
