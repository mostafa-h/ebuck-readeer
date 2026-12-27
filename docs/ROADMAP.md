# ebuck readeer: design notes and ideas

## Ideas for later

Suggest these when planning the next improvements.

### Sync (WebDAV)

Reading data syncs today. Test it with a real provider (e.g. Koofr) on phone and
PC before adding more.

1. **Covers and book details.** Upload each cover once as `covers/<md5>.jpg` and
   sync edited title, author and other details. Small and quick; do this first.
2. **Book files** as `books/<md5>.<ext>`, uploaded once per file. Settings:
   download everything (PC), or only when a book is opened, showing "in the
   cloud" in the library (phone); only on Wi-Fi. Deleting a book asks whether to
   delete the cloud copy too. EPUBs are 0.5–5 MB; PDFs and comics 20–200 MB.
3. **Import books from the WebDAV folder.**
4. **Custom backgrounds and fonts** as files in the sync folder.
5. **Reader look** (font, size, theme, margins) as an optional setting, since
   some people want different sizes on phone and PC.
6. **Router FTP** (Huawei EG8145V5 USB storage) as a home-only backend.

Known limit: if two devices start from the same backup, the shared reading-time
history is counted twice on the first sync.

### Reader

- Brightness, auto-scroll, a reading ruler, bionic reading, PDF crop, comics with
  two pages or right to left, drawing on pages, OCR of scanned pages.
- CBR and CB7 comics with libarchive.js.
- An app-wide Content-Security-Policy in the Tauri build. Old MOBI files (MOBI6)
  have none for their pages, and WebKit frames must allow scripts.

### App

- Sign the Windows installer, so SmartScreen shows a publisher (SignPath
  Foundation is free for open-source projects that it accepts).
- Windows 11's snap layouts when hovering over Maximize. The web view covers that
  button, so it needs native code.
- A glass look for Android, browsers and Linux, drawn over a picture of our own.
- `ebuck-readeer://` links to books and notes (Tauri deep-link plugin).
- A few free backgrounds, and more fonts to pick from.
- Native speakers should read the translations.

## The book engine

- `src/engine/` opens books with foliate-js (EPUB, MOBI/AZW/AZW3, FB2/FBZ, CBZ)
  and pdf.js (`pdfjs-dist`, loaded only when needed). TXT, Markdown, HTML and DOCX
  become a simple book in `documentBook.ts`: chapters come from headings, long
  chapters are cut into parts, and text is decoded by BOM, UTF-8, the stored
  charset or a guess.
- Books in the library in other formats stay listed, and say so when opened.
- Book scripts never run: pages are sandboxed frames with a
  Content-Security-Policy. Converted pages are cleaned, so a book never loads
  anything from the web.
- The page in the book is estimated from the text length, and exact for PDF and
  comics.

### Positions, highlights and bookmarks

`src/engine/reader/legacy.ts` reads and writes the formats below. Existing
libraries hold them, so don't change them.

- **Position:** the first 200 characters of a block (`text`), the block's place in
  the chapter (`count`) and the chapter (`chapterDocIndex`), or a page number
  inside very long blocks. The reader's own CFI is under `open`, with a signature
  of those fields; when they were changed elsewhere, they are converted instead.
- **Highlights and notes:** text highlights store a rangy 1.3.0 character range in
  the chapter, PDF highlights store rectangles in page coordinates. A highlight is
  found by its range, or by its text near it. The CFI is in the note's `cfi` JSON.
- **Bookmarks:** their `cfi` holds the position as JSON
  (`pages/openReader/bookmarks.ts`).
- Comics and fixed-layout EPUBs have no highlights, and search finds nothing in
  comics.

### Reader page

`src/pages/openReader/`, at `/read/:key`.

- The progress bar splits the book into chapters and draws the current one at
  least a quarter of the width. Dragging or keys seek.
- Pages turn with the arrow keys, the mouse wheel or a trackpad swipe (one turn
  per swipe), the page buttons, and on touch screens with swipes and taps on the
  left or right third. Mouse clicks never turn the page. Ctrl+Right/Left go to the
  next/previous chapter.
- Page turn effects use the browser's View Transitions (`pageTurn.ts`,
  `turnEffects.ts`); browsers without them change the page plainly.
- Read aloud (`readAloud.ts`) uses the device's voices.
- Ask AI (`askAI/`) shows only once an AI model is set up.

## Where things are

- **Tables:** `utils/storage/databaseService.ts`; as SQLite files: `tableFile.ts`.
  Changes to a table are made one after another, also between tabs, and fail
  without touching anything when the table can't be read.
- **Library folder:** `utils/file/localFile.ts`. Sync doesn't run while the folder
  can't be opened: the library would look deleted.
- **Backup, restore, exports, notes, import:** `utils/file/`. Exports and their
  messages: `exportFrom.ts`.
- **Note export** (Notion, Yuque, Readwise, IMA, SiYuan, Markdown) and **word
  export** (Eudic, Anki, MaiMemo): `utils/sync/`. In a browser only services that
  allow it (CORS) work.
- **Covers of Wishlist and Read entries:** `utils/catalog/keptCovers.ts`.
  Covers and descriptions from Open Library: `bookCovers.ts` and `description.ts` beside it.
- **Library:** `pages/manager/`, `components/libraryTile/`,
  `components/collectionItem/`, `containers/lists/`. `tileList/` draws only the
  rows in sight; `bookList/listing.ts` says what is listed.
- **Settings:** `components/dialogs/settingDialog/` (`sections.ts` lists the
  pages) and `containers/settings/`. Plain switches: `switches.ts`.
- **Shortcuts:** `constants/shortcuts.ts`, `utils/reader/shortcuts.ts` and
  `pages/openReader/shortcutKeys.ts`.
- **Menus:** `components/ui/menu/`, `utils/ui/menuPosition.ts`.
- **Deleting books:** `utils/storage/removeBooks.ts`.
- **Reading Stats:** `pages/stats/`. **Note editor:** `components/dialogs/noteDialog/`.
- **Store:** `store/useAppStore.ts`; order of the library: `librarySort.ts`.
- **AI requests:** `utils/request/`; the models: `utils/ai/assistants.ts`. They are
  kept in the "plugins" table.
- **Own translations:** `utils/ownLanguages/`.
- **Settings of removed features** are cleared on start: `utils/storage/oldServices.ts`
  and `removedFeatures.ts`.

## The installed app

- The page draws the title bar on Windows and Linux (`components/titleBar`). Every
  page leaves `--titlebar-h` free at its top.
- Web links open in the user's browser after a message (`utils/desktop/externalLinks.ts`).
- The app answers the web view's permission questions (`src-tauri/src/window.rs`),
  and asks in its own name first.
- The Windows installer has our artwork and texts (`src-tauri/tauri.windows.conf.json`,
  `src-tauri/windows/`). After a Tauri upgrade, compare `windows/English.nsh` with
  Tauri's file: every name has to be there.
- Frosted glass (`src-tauri/src/glass.rs`, `assets/styles/glass.css`) is Windows
  only. Changing it restarts the app: the window must be created see-through.
