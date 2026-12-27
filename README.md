# Yuvraj’s Bookshelf

Yuvraj’s Bookshelf is a public catalogue with a private reading room at [books.yuvrajkashyap.com](https://books.yuvrajkashyap.com). Read [northstar.md](northstar.md) for the product goals. These two Markdown files are the project’s agent reading list.

## Code and development

One repository and one Vercel deployment. Vite builds the React interface in `frontend/src/`. React Router preserves book links and view state. TanStack Table powers the database layout. The cover shelf, spine shelf and timeline have custom presentations. Hono serves the HTTP API in `backend/app.ts` through the Node function in `api/index.ts`. The Vite dev server mounts that same Hono app. Shared field definitions and rotation rules live in `shared/model.ts`.

The site can wear any frontend listed in `frontend/src/frontends/registry.ts`. Each one lives in its own folder there, and they share data and sign-in logic from `frontend/src/shared/`. The live site wears the one named by `ACTIVE` in that file, or by `VITE_FRONTEND` at build time. `/directions` lists them all and `/d/<slug>/` previews one. `current` is the frontend that existed before the others were added.

Use Node 24, `npm ci`, then `npm run dev`. Run `npm test` and `npm run build` before release. Vite can load local server settings from `private/books.env`. Set BOOKS_DATABASE_URL, BOOKS_OWNER_ID, BOOKS_OWNER_EMAIL (server-only address for the `yuvraj` login), SUPABASE_URL and SUPABASE_KEY. SUPABASE_KEY is the publishable key. AGENT_READ and AGENT_WRITE are optional server-only bearer credentials. Private files and environment values stay outside Git, builds and browser bundles.

## Supabase and ownership

Books uses the books schema in the shared yk-platform project. Only the existing owner’s Supabase Auth UUID is accepted. The browser signs in using email and password. This flow needs no OAuth callback or change to the shared project’s redirect configuration. The backend validates the access token with Supabase. Its pooler connection uses the dedicated books_runtime login with TLS, row-level security and transaction-local owner scope. The runtime and importer verify the pooler hostname and certificate against the [Supabase database CA](https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt) in `backend/supabase-ca.json`. Update that public trust anchor when Supabase rotates it. Tables are private and do not require Data API exposure. Credentials for other applications and the Supabase service role are unnecessary at runtime.

The Books migrations in `supabase/migrations/` own its schema and the dedicated database role. Supply the role password separately during provisioning. Initialize the single owner row using the correct auth UUID. The initial migration copied the live prototype’s editable library and the complete Notion export into Postgres. The one-time importer requires explicit temporary insert privileges and an insert policy on the archive, both removed after verification. Production reads and writes use Postgres. Private source snapshots remain available for recovery.

## Runtime contract for agents

Send an Authorization Bearer credential over HTTPS. Use the read key for research and the write key only for authorized changes. Local credentials are in `private/agent-read.key` and `private/agent-write.key`. To revoke one, rotate its Vercel value and redeploy. Do not include keys in prompts, URLs, Git, or exports.

- GET /api/library returns version, revision, books, saved views and the rotation cursor. Array order is manual shelf order. Within a category, sort To Read entries by queuePosition for the queue. Use the rotation cursor across Wealth, Identity and Behavior, skipping empty queues.
- GET /api/archive returns the original Notion database definition, source rows and individual page responses. Linked files or resources remain references.
- POST /api/command accepts JSON with revision (from the latest read) and action. The commands are save, remove, move, shelfMove, rotation, view, removeView and restore. Consult the command union in backend/app.ts and the schemas in shared/model.ts for exact fields.
- For save, pass a complete editable book record and its existing id when updating. Omit id when adding. The server records history. Moving a book into Completed sets a missing finish date and records 100% progress. Existing undated completions stay undated.
- For move or shelfMove, pass id and target. The book moves to the target’s previous position. move operates inside one unread queue. shelfMove updates the cover order independently.
- For example, after reading revision 17, send `{"revision":17,"action":{"op":"move","id":"BOOK_ID","target":"TARGET_ID"}}`. A 409 means a newer revision exists. Read again and reconsider the intended change before retrying.
- Each command runs under a database transaction and a library revision lock. Successful responses return the next revision. A read-only key receives 403 on writes.

## Portability and release

Library settings exports a portable versioned JSON backup with books, history, both orders, views and rotation. Restore validates the backup and replaces the editable library atomically. The original Notion archive is independently downloadable. The source database had no completion-date field. Known dates sort oldest first, with undated completions shown separately in the timeline.

Deploy to the existing yk-reading-room project. Test a staged production build before promotion. Verify the custom domain, anonymous rejection, authenticated reads, role separation, stale writes, data reconciliation, reversible edits and view rendering. Keep the original import archive when changing storage.

Visitors can browse titles, authors, covers and the four categories through GET /api/shelf. This read-only catalogue uses separate public book identifiers. Reading activity, notes, queue order, backups and mutations require authorized private access. The owner signs in at /admin.

Public book notes live in `frontend/src/shared/synopses.json`. Each entry has a readable title and byline plus the book's stable public ID from `/api/shelf`. The build publishes one small file per book. When adding a title, write one sentence for the closed view, a short synopsis, and a separate note about the author's relationship to the work. For uncertain attributions, identify the uncertainty and link the source.

The Vite client lives in frontend/, the Hono service in backend/, the deployment entry point in api/, and portable types and library rules in shared/. The public room loads more shelves as you scroll. Jacket source records live in frontend/src/shared/jackets.json. Files in jackets/, shelf-covers/ and bindings/ are cached for a year, so give replacement art a new filename. Original library jackets are identified in the book inspector. The oak material comes from the three.js example texture collection.

An authorized command may request the updated library with the header `Prefer: return=representation`. The response includes the committed revision, optional book ID and library snapshot. Omitting the header returns the compact receipt.

## Adding a book to the collection

Yuvraj can use **Add a book** in the signed-in reading room or ask Codex, for example, “Add *The Creative Act* by Rick Rubin.” An ISBN or edition link helps when the translation, volume or cover matters. Agents handling that request should follow the same procedure each time.

1. **Identify the book.** Search the collection by title and author first. Check alternate spellings, subtitles and translations. If the intended book already exists, return its shelf entry. Ask about the edition only when the distinction affects the request.
2. **Prepare the record.** Use the supplied category or infer the best fit among the four in northstar.md. Default a new addition to To Read unless Yuvraj gives a status. Leave unknown personal details blank. Verify edition details before filling them in. The cover field accepts a 13-digit ISBN or an empty string. Personal reading notes belong in the private record.
3. **Add it once.** In the reading room, choose Add a book, fill in the fields and save. In Codex, read GET /api/library and use the authorized save command documented above with its revision, all fields from shared/model.ts and no id. After a conflict or an uncertain response, reread and check for the intended book before retrying. Record the returned private ID for subsequent edits.
4. **Check the public entry.** Find the title and author in GET /api/shelf, capture its public ID and open the entry from the shelf. A database save makes the catalogue entry available independently of a frontend release. Check the category and the cover that actually renders.
5. **Finish the public presentation.** For a collection-ready addition, prepare the public brief, synopsis and author background in frontend/src/shared/synopses.json under the displayed title and byline, using the public ID. Use a publisher, author or edition source and write original copy. Inspect frontend/src/shared/jackets.json and the existing artwork assets for the matching edition. Verify the jacket, attribution and edition link, or report which remain outstanding. A private note or an ISBN alone does not supply this public material.
6. **Verify and hand back.** Run npm test and npm run build for editorial or artwork changes. Open the book in the public reader and check the collapsed and expanded text, jacket and edition link. Report the title, category, reading status and whether the public presentation is live or awaiting release. Follow the project's release process for build-time changes.

### Requests in this chat

- **“Check my Notion bookshelf.”** Read the current Notion collection, including all result pages, and compare it with the current Books library. The original import archive is historical. Report missing books, ambiguous matches and existing entries that appear unfinished. A check is read-only.
- **“Sync my Notion additions.”** Run the same comparison and add each confidently identified missing book using the procedure above. Prepare the edition, artwork and copy before saving when practical. Recheck the library before each addition. Existing matches keep their shelf IDs, personal fields and order. Report possible duplicates, conflicting personal details and missing enrichment separately. Sync runs on request and flows from Notion into Books.
- **“Add [book].”** Start from the title directly and prepare the same complete entry. If a title already has a partial shelf entry, finish it under its existing ID. If several works plausibly match, ask about that title and continue with the others.

Use the connected live Notion bookshelf when requested. If its identity is unclear, ask for the collection link. Carry over explicitly supplied reading details where Books can represent them faithfully. Check how the save command handles completion dates before adding a historically completed book with an unknown date. Flag any case that would invent a date. Treat personal notes as private.

### Copy and artwork for every addition

Read a few comparable entries in frontend/src/shared/synopses.json and preserve Yuvraj's edits. Use the following house style as the starting point.

| Reader element | What to prepare |
| --- | --- |
| Closed-book brief | One original sentence identifying the central question, premise or tension. Give the reader a reason to open this particular book. |
| Expanded synopsis | Usually two short paragraphs. Start with what the author actually follows, argues or depicts. Develop one concrete idea, example or conflict that shows how the book works. Keep fiction spoiler-light. |
| Context | Where it adds something distinct, explain the historical setting, practical problem or conversation behind the work. |
| About the author | Explain the author's connection to this specific work. Verify biographical details and unusual attributions. Keep promotional claims and imagined personal reactions out of the copy. |
| Edition and jacket | Match the credited author, translator or volume where relevant. Check the edition link, ISBN and page count against the chosen edition. Follow frontend/src/shared/jackets.json for the full jacket, shelf thumbnail, spine and source. Check the rendered art at both sizes. Identify an original library jacket or an unresolved cover explicitly. |

Use publisher, author, library or edition sources. Paraphrase in the shelf's voice. When reporting a batch, distinguish existing entries, new entries verified live, entries awaiting release, and specific unresolved items. For each new release, check the public ID, rendered copy and art after deployment. A successful save or build alone verifies only that stage.

### Role of admin

Use this chat for collection curation and the owner room for direct additions and everyday changes such as reading status, progress and notes. Revisit admin improvements around the tasks Yuvraj actually wants to do there after using the chat workflow. An MCP adapter is optional if an additional agent client needs access.
