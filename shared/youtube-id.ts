/** Videos from the first versions can hold something that is no YouTube ID. */
export const isYoutubeVideoId = (id: string): boolean => /^[\w-]{11}$/.test(id);
