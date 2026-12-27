import { httpFetch } from "../opds/httpFetch";

/** Descriptions of books, from Open Library. */

/** Lists are kept in localStorage, which has little room. */
const MAX_LENGTH = 3000;

/** Whether a description says anything, once its tags are gone. */
export const hasDescription = (text?: string) =>
  !!text && text.replace(/<[^>]*>|&nbsp;/g, "").trim().length > 0;

/**
 * Open Library's descriptions are Markdown written by many people. This leaves
 * plain text: no marks, links, lists of other editions or sources.
 */
export const cleanDescription = (raw: string): string => {
  const text = raw
    .replace(/\r\n?/g, "\n")
    // What comes after a line is about other books: "See also", "Contains".
    .replace(/(\S[^]*?)\n\s*(?:-{3,}|\*{3,}|_{3,})\s*\n[^]*$/, "$1")
    // Addresses of links: [1]: https://…
    .replace(/^[ \t]*\[[^\]\n]+\]:\s*\S+.*$/gm, "")
    .replace(/<[^>]*>/g, "")
    // Where the text comes from: "([source][1])", "From [wikipedia](…):".
    .replace(/\(\s*\[(?:source|wikipedia)\](?:\([^)]*\)|\[[^\]]*\])\s*\)/gi, "")
    .replace(/^\s*(?:from|source:?) \[[^\]\n]+\](?:\([^)\n]*\)|\[[^\]\n]*\]):?\s*$/gim, "")
    // Links keep their words.
    .replace(/!?\[([^\]\n]+)\](?:\([^)\n]*\)|\[[^\]\n]*\])/g, "$1")
    .replace(/^[ \t]*(?:#{1,6}|>)[ \t]+/gm, "")
    // Twice: a title in italics can be inside bold text.
    .replace(/\*{1,3}(?=\S)([^*\n]*[^*\s])\*{1,3}/g, "$1")
    .replace(/\*{1,3}(?=\S)([^*\n]*[^*\s])\*{1,3}/g, "$1")
    .replace(/(^|[\s("“])_{1,2}(?=\S)([^_\n]*[^_\s])_{1,2}(?=$|[\s).,;:!?"”])/gm, "$1$2")
    // Footnotes "\[2\]", then other escaped signs.
    .replace(/\\\[\d+\\\]/g, "")
    .replace(/\\([[\]()*_#>~`.!-])/g, "$1")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (text.length <= MAX_LENGTH) return text;
  return text.slice(0, MAX_LENGTH).replace(/\s+\S*$/, "") + "…";
};

/**
 * The description of a work ("/works/OL27482W"), or "" when Open Library has
 * none. The search doesn't return it, so it takes a request of its own.
 */
export const fetchDescription = async (
  workId?: string,
  fetch: (url: string, init?: RequestInit) => Promise<Response> = httpFetch
): Promise<string> => {
  if (!/^\/works\/OL\d+W$/.test(workId || "")) return "";
  const response = await fetch(`https://openlibrary.org${workId}.json`, {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new Error(`Open Library: ${response.status}`);
  const { description } = await response.json();
  const text = typeof description === "string" ? description : description?.value;
  return typeof text === "string" ? cleanDescription(text) : "";
};
