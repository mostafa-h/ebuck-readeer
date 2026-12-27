import type BookModel from "../../models/Book";
import CoverUtil from "../file/coverUtil";
import DatabaseService from "../storage/databaseService";
import { httpFetch } from "../opds/httpFetch";
import { authorSurnames, isSameBook, toIsbn13 } from "./matching";
import { fetchDescription, hasDescription } from "./description";
import { OpenLibraryResult, searchOpenLibrary } from "./openLibrary";

/** Finds covers and descriptions of books on Open Library. */

export type CoverSearch = (
  query: string,
  limit?: number
) => Promise<OpenLibraryResult[]>;

export interface CoverTarget {
  name?: string;
  author?: string;
  isbn?: string;
}

/** The same picture in Open Library's large size, or a 404 if it is gone. */
export const largeCover = (url: string) =>
  url
    .replace(/^http:/, "https:")
    .replace(
      /^(https:\/\/covers\.openlibrary\.org\/b\/id\/\d+)-[SM]\.jpg$/,
      "$1-L.jpg?default=false"
    );

/**
 * The book on Open Library, or undefined. Looks by ISBN first, then by title
 * and author. A title alone is never enough: it would put another book's cover
 * on this one.
 */
const findResult = async (
  book: CoverTarget,
  search: CoverSearch,
  isUseful: (result: OpenLibraryResult) => boolean
): Promise<OpenLibraryResult | undefined> => {
  const isbn = toIsbn13(book.isbn);
  if (isbn) {
    const byIsbn = (await search(isbn, 5)).find(isUseful);
    if (byIsbn) return byIsbn;
  }
  const title = (book.name || "").trim();
  if (!title || !authorSurnames(book.author).length) return undefined;
  // "Moby-Dick; or, The Whale" is "Moby-Dick".
  const mainTitle = (value: string) => value.split(";")[0];
  const wanted = { title: mainTitle(title), author: book.author };
  const found = await search(`${title} ${book.author}`, 10);
  // ISBNs are left out: another edition of the same book is fine.
  return found.find(
    (result) =>
      isUseful(result) &&
      authorSurnames(result.author).length > 0 &&
      isSameBook(wanted, {
        title: mainTitle(result.title),
        author: result.author,
      })
  );
};

/** The cover address for a book, or undefined. */
export const findCoverUrl = async (
  book: CoverTarget,
  search: CoverSearch = searchOpenLibrary
): Promise<string | undefined> =>
  (await findResult(book, search, (result) => !!result.cover))?.cover;

/** The description of a book, or "". A known work id saves the search. */
export const findDescription = async (
  book: CoverTarget & { sourceId?: string },
  search: CoverSearch = searchOpenLibrary,
  load: typeof fetchDescription = fetchDescription
): Promise<string> =>
  load(
    book.sourceId?.startsWith("/works/")
      ? book.sourceId
      : (await findResult(book, search, () => true))?.sourceId
  );

/** A picture from the web as a data URL. */
export const downloadPicture = async (url: string): Promise<string> => {
  const response = await httpFetch(url);
  if (!response.ok) throw new Error(`Cover: ${response.status}`);
  const blob = await response.blob();
  if (!blob.type.startsWith("image/") || blob.size < 500)
    throw new Error("Not a picture");
  return CoverUtil.blobToBase64(blob);
};

/** The large picture as a data URL, or the size given when it can't be had. */
export const downloadCover = async (url: string): Promise<string> => {
  const large = largeCover(url);
  try {
    return await downloadPicture(large);
  } catch (error) {
    if (large === url) throw error;
    return downloadPicture(url);
  }
};

/** Stores a cover picture (data URL) for a library book. */
export const saveBookCover = async (book: BookModel, dataUrl: string) => {
  book.cover = dataUrl;
  await CoverUtil.addCover(book);
  await DatabaseService.updateRecord(book, "books");
};

/** A book to look up, and how to keep what is found. */
export interface CoverJob extends CoverTarget {
  name: string;
  /** Open Library's id of the work, when it is known. */
  sourceId?: string;
  hasCover: boolean;
  hasDescription: boolean;
  save: (url: string) => Promise<void>;
  saveDescription: (text: string) => Promise<void>;
}

/** Jobs for library books, which keep a copy of the picture. */
export const libraryCoverJobs = async (keys: string[]): Promise<CoverJob[]> => {
  const books: BookModel[] = await DatabaseService.getRecordsByKeys(
    keys,
    "books"
  );
  return Promise.all(
    books.map(async (book) => ({
      name: book.name,
      author: book.author,
      isbn: book.isbn,
      hasCover: await CoverUtil.isCoverExist(book),
      hasDescription: hasDescription(book.description),
      save: async (url: string) => {
        const picture = await downloadCover(url);
        // The book may have changed since the list was made.
        const current = await DatabaseService.getRecord(book.key, "books");
        if (current) await saveBookCover(current, picture);
      },
      saveDescription: async (description: string) => {
        const current = await DatabaseService.getRecord(book.key, "books");
        if (current && !hasDescription(current.description))
          await DatabaseService.updateRecord({ ...current, description }, "books");
      },
    }))
  );
};

export type CoverOutcome = "added" | "kept" | "missing" | "failed";

export interface CoverRun {
  isCancelled: () => boolean;
  onDone: (
    job: CoverJob,
    outcome: CoverOutcome,
    hasNewDescription: boolean
  ) => void;
  /** Covers only: a description is never replaced. */
  replace: boolean;
  search?: CoverSearch;
  loadDescription?: typeof fetchDescription;
}

/** Asks only once for the same thing: a cover and a description need one search. */
const askOnce = (search: CoverSearch): CoverSearch => {
  const answers = new Map<string, Promise<OpenLibraryResult[]>>();
  return (query, limit) => {
    const answer = answers.get(query) || search(query, limit);
    answers.set(query, answer);
    return answer;
  };
};

/** One book after the other, to go easy on Open Library. */
export const getCovers = async (jobs: CoverJob[], run: CoverRun) => {
  for (const job of jobs) {
    if (run.isCancelled()) return;
    const search = askOnce(run.search || searchOpenLibrary);
    let outcome: CoverOutcome = "kept";
    let hasNewDescription = false;
    if (run.replace || !job.hasCover) {
      try {
        const url = await findCoverUrl(job, search);
        if (run.isCancelled()) return;
        if (url) await job.save(url);
        outcome = url ? "added" : "missing";
      } catch (error) {
        console.error("Could not get a cover", error);
        outcome = "failed";
      }
    }
    if (!job.hasDescription) {
      try {
        const text = await findDescription(job, search, run.loadDescription);
        if (run.isCancelled()) return;
        if (text) await job.saveDescription(text);
        hasNewDescription = !!text;
      } catch (error) {
        console.error("Could not get a description", error);
        if (outcome === "kept") outcome = "failed";
      }
    }
    run.onDone(job, outcome, hasNewDescription);
  }
};
