// The case: books packed onto shelves as real boxes with a cloth spine, a
// jacket on the side and a shadow thrown on the wall behind. Shelves far
// from the viewport keep only bare buttons so tab order survives.
import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";
import {
  warmNote,
  type BookArt,
  type ShelfBook,
} from "../../../../shared/catalogue";
import type { Lamp, SceneShelf } from "./lamp";
import type { PullHandle } from "./Pull";
import { Walnut } from "./Walnut";

export type Layout = "spines" | "covers";
export type Placed = {
  book: ShelfBook;
  art: BookArt;
  x: number; // left edge inside the row
  w: number; // the slot it stands in
  h: number;
  t: number; // spine thickness
  cw: number; // cover width
  set: number; // how far it is pushed back
  col: number;
  fs: number; // spine lettering size
};
export type Packing = {
  rows: Placed[][];
  shelfH: number;
  bookH: number;
  boardH: number;
  pad: number; // clear space between a case side and the first book
  width: number;
};

const setbacks = [0, 0, 5, 9, 13, 2, 0, 7];
function hash(id: string) {
  let n = 0;
  for (let i = 0; i < id.length; i++) n = (n * 31 + id.charCodeAt(i)) >>> 0;
  return n;
}

// Stand every book on a shelf. Positions are worked out here, not by the
// browser, so the lamp can light each book without measuring it.
export function pack(
  order: ShelfBook[],
  arts: Map<string, BookArt>,
  width: number,
  layout: Layout,
): Packing {
  const wide = width >= 1000;
  const mid = width >= 640;
  const covers = layout === "covers";
  const bookH = covers
    ? wide
      ? 226
      : mid
        ? 190
        : 128
    : wide
      ? 250
      : mid
        ? 210
        : 164;
  const pad = mid ? 16 : 8;
  const boardH = mid ? 18 : 14;
  const head = mid ? 30 : 22;
  const shelfH = Math.round(bookH * 1.1) + head + boardH;
  const minGap = covers ? (mid ? 14 : 8) : 1;
  const minDepth = mid ? 13 : covers ? 11 : 20;
  const maxGap = covers ? 46 : 5;
  const avail = Math.max(120, width - pad * 2);
  const rows: Placed[][] = [];
  let row: Placed[] = [];
  let used = 0;
  for (const book of order) {
    const art = arts.get(book.id);
    if (!art) continue;
    const h = Math.round(bookH * art.heightScale);
    const t = Math.max(minDepth, Math.round((art.depth * bookH) / 190));
    const cw = Math.round(h * 0.665);
    const w = covers ? cw : t;
    if (row.length && used + minGap + w > avail) {
      rows.push(row);
      row = [];
      used = 0;
    }
    used += (row.length ? minGap : 0) + w;
    row.push({
      book,
      art,
      x: 0,
      w,
      h,
      t,
      cw,
      set: covers ? 0 : setbacks[hash(book.id) % setbacks.length],
      col: row.length,
      fs: Math.max(7, Math.min(mid ? 18 : 14, Math.round(t * 0.52))),
    });
  }
  if (row.length) rows.push(row);
  rows.forEach((r, i) => {
    const sum = r.reduce((n, p) => n + p.w, 0);
    const slack = avail - sum;
    const last = i === rows.length - 1 && rows.length > 1;
    const gap =
      r.length > 1
        ? Math.min(maxGap, last ? minGap : slack / (r.length - 1))
        : 0;
    const span = sum + gap * (r.length - 1);
    let x = pad + (last ? 0 : (avail - span) / 2);
    for (const p of r) {
      p.x = Math.round(x * 10) / 10;
      x += p.w + gap;
    }
  });
  return { rows, shelfH, bookH, boardH, pad, width };
}

// A side jacket can be revealed between lamp frames on pointer or focus.
function copySpineLight(el: HTMLSpanElement | null) {
  const source = el
    ?.closest(".bk-box")
    ?.querySelector<HTMLElement>(".f-spine .glint");
  if (!el || !source) return;
  for (const key of ["--gl", "--dx"])
    el.style.setProperty(key, source.style.getPropertyValue(key));
}

type Props = {
  packing: Packing;
  layout: Layout;
  matchIds: Set<string> | null; // null when nothing is being searched
  leaving: string | null; // the category about to be the only one left
  outId: string | null; // the book that is off the shelf, in the reader
  lampRef: RefObject<Lamp | null>;
  bookEls: RefObject<Map<string, HTMLDivElement>>;
  rootRef: RefObject<HTMLDivElement | null>;
  pullRef: RefObject<PullHandle | null>;
  onOpen: (id: string) => void;
};

export const Bookcase = memo(function Bookcase({
  packing,
  layout,
  matchIds,
  leaving,
  outId,
  lampRef,
  bookEls,
  rootRef,
  pullRef,
  onOpen,
}: Props) {
  const { rows, shelfH, bookH, boardH, pad } = packing;
  // One hover at a time: a short wait so sweeping the pointer along a row
  // does not drag every book out on the way.
  const intent = useRef(0);
  const lastPointer = useRef("mouse");
  const leftAt = useRef(0); // when the pointer last left a pulled book
  useEffect(() => () => window.clearTimeout(intent.current), []);
  const [near, setNear] = useState<Set<number>>(() => new Set());
  const shelfEls = useRef<(HTMLDivElement | null)[]>([]);

  // Measure the actual case before paint, including restored scroll positions.
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const top = root.getBoundingClientRect().top;
    const buffer = window.innerHeight * 0.55;
    const first = Math.max(0, Math.floor((-top - buffer) / shelfH));
    const last = Math.min(
      rows.length - 1,
      Math.floor((window.innerHeight + buffer - top) / shelfH),
    );
    const visible = new Set<number>();
    for (let i = first; i <= last; i++) visible.add(i);
    setNear(visible);
  }, [rootRef, rows.length, shelfH]);

  // Which shelves are close enough to deserve real books.
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") {
      setNear(new Set(Array.from({ length: rows.length }, (_, i) => i)));
      return;
    }
    let io: IntersectionObserver;
    const observe = () => {
      io?.disconnect();
      io = new IntersectionObserver(
        (entries) => {
          setNear((old) => {
            const next = new Set(old);
            let changed = false;
            for (const e of entries) {
              const i = Number((e.target as HTMLElement).dataset.shelf);
              if (e.isIntersecting && !next.has(i)) {
                next.add(i);
                changed = true;
              } else if (!e.isIntersecting && next.has(i)) {
                next.delete(i);
                changed = true;
              }
            }
            return changed ? next : old;
          });
        },
        { rootMargin: Math.round(window.innerHeight * 0.55) + "px 0px" },
      );
      shelfEls.current
        .slice(0, rows.length)
        .forEach((el) => el && io.observe(el));
    };
    observe();
    window.addEventListener("resize", observe);
    return () => {
      window.removeEventListener("resize", observe);
      io.disconnect();
    };
  }, [rows.length, shelfH]);

  // Preserve the light values for rows that stay mounted as a neighbour enters.
  const sceneRows = useRef(new WeakMap<Placed[], SceneShelf>());
  // Hand the lamp the books it may light.
  useEffect(() => {
    const lamp = lampRef.current;
    const root = rootRef.current;
    if (!lamp || !root) return;
    const shelves: SceneShelf[] = [];
    rows.forEach((row, index) => {
      const el = shelfEls.current[index];
      if (!el || !near.has(index)) return;
      const rowEl = el.querySelector<HTMLElement>(".row");
      if (!rowEl) return;
      const existing = sceneRows.current.get(row);
      if (existing?.row === rowEl && existing.books[0]?.shadow.isConnected) {
        shelves.push(existing);
        return;
      }
      const shelf: SceneShelf = {
        row: rowEl,
        litStart: 0,
        litEnd: 0,
        shadeEl: el.querySelector<HTMLElement>(".shelf-shade"),
        glintEl: el.querySelector<HTMLElement>(".board-glint"),
        index,
        up: -1,
        shade: -1,
        bx: -9999,
        bi: -1,
        books: row.flatMap((p, i) => {
          const b = bookEls.current.get(p.book.id);
          const shadow = b?.querySelector<HTMLElement>(".bk-cast");
          if (!b || !shadow) return [];
          return [
            {
              shadow,
              glints: b.getElementsByClassName(
                "glint",
              ) as HTMLCollectionOf<HTMLElement>,
              surface: b.querySelector<HTMLElement>(
                p.art.spine ? ".warm" : ".gilt",
              ),
              nook: b.querySelector<HTMLElement>(".nook"),
              cx: p.x + p.w / 2,
              set: p.set,
              l: i ? row[i - 1].set : -8,
              r: i < row.length - 1 ? row[i + 1].set : -8,
              dx: 9,
              gl: -1,
              sa: -1,
              sd: 0,
              lit: true,
            },
          ];
        }),
      };
      shelf.litEnd = shelf.books.length;
      sceneRows.current.set(row, shelf);
      shelves.push(shelf);
    });
    lamp.setScene({ root, shelfH, bookH, boardH, pad, shelves });
    return () => lamp.setScene(null);
  }, [
    rows,
    near,
    layout,
    shelfH,
    bookH,
    boardH,
    pad,
    lampRef,
    rootRef,
    bookEls,
  ]);

  return (
    <div
      className="shelves"
      ref={rootRef}
      style={
        {
          "--shelf-h": shelfH + "px",
          "--board-h": boardH + "px",
        } as CSSProperties
      }
    >
      {rows.map((row, index) => (
        <ShelfRow
          key={index}
          {...{
            row,
            index,
            layout,
            matchIds,
            leaving,
            outId,
            bookEls,
            pullRef,
            onOpen,
            shelfH,
            boardH,
            intent,
            lastPointer,
            leftAt,
            shelfEls,
          }}
          real={near.has(index)}
          width={packing.width}
        />
      ))}
    </div>
  );
});

type RowProps = Pick<
  Props,
  "layout" | "matchIds" | "leaving" | "outId" | "bookEls" | "pullRef" | "onOpen"
> & {
  row: Placed[];
  index: number;
  real: boolean;
  width: number;
  shelfH: number;
  boardH: number;
  intent: RefObject<number>;
  lastPointer: RefObject<string>;
  leftAt: RefObject<number>;
  shelfEls: RefObject<(HTMLDivElement | null)[]>;
};

const ShelfRow = memo(function ShelfRow({
  row,
  index,
  layout,
  matchIds,
  leaving,
  outId,
  bookEls,
  pullRef,
  onOpen,
  shelfH,
  boardH,
  intent,
  lastPointer,
  leftAt,
  shelfEls,
  real,
  width,
}: RowProps) {
  const covers = layout === "covers";
  // React keeps the same slot when its detailed faces mount or unmount.
  // Register only when the slot node itself changes.
  const registerBook = useCallback(
    (el: HTMLDivElement | null) => {
      if (!el) return;
      const id = el.dataset.bookId!;
      bookEls.current.set(id, el);
      return () => {
        bookEls.current.delete(id);
      };
    },
    [bookEls],
  );
  const [prepared, setPrepared] = useState<Set<string>>(() => new Set());
  // Keep jackets on the visible side of the perspective origin and during turns.
  const hadCovers = useRef(covers);
  useLayoutEffect(() => {
    if (covers) hadCovers.current = true;
  }, [covers]);
  const prepare = (id: string) =>
    setPrepared((old) => (old.has(id) ? old : new Set(old).add(id)));
  return (
    <div
      className="shelf"
      data-shelf={index}
      ref={(el) => {
        shelfEls.current[index] = el;
      }}
    >
      <div className="shelf-wall" aria-hidden="true">
        {real && <Walnut seed={101 + index * 7919} kind="wall" />}
      </div>
      <div className="row">
        {row.map((p) => {
          const { book, art } = p;
          const dim = matchIds !== null && !matchIds.has(book.id);
          const cls =
            "bk" +
            (dim ? " is-dim" : matchIds ? " is-match" : "") +
            (leaving !== null && book.focus !== leaving ? " is-leaving" : "") +
            (outId === book.id ? " is-out" : "");
          const turning = covers || hadCovers.current || prepared.has(book.id);
          const showJacket = turning || p.x + p.t <= width / 2 + 8;
          const showBack = turning || p.x >= width / 2 - 8;
          const src =
            covers && p.cw >= 130 ? art.front : (art.small ?? art.front);
          const pull = (slot: HTMLElement, keyed: boolean, touch = false) =>
            pullRef.current?.pull({
              id: book.id,
              slot,
              title: art.title,
              author: book.author,
              art,
              h: p.h,
              t: p.t,
              layout,
              keyed,
              touch,
            });
          return (
            <div
              key={book.id}
              className={cls}
              data-book-id={book.id}
              ref={registerBook}
              style={
                {
                  left: p.x,
                  width: p.w,
                  height: p.h,
                  "--t": p.t + "px",
                  "--cw": p.cw + "px",
                  "--set": p.set + "px",
                  "--i": p.col,
                  "--fs": p.fs + "px",
                  "--cloth": art.cloth,
                  "--head": shelfH - boardH - p.h + "px",
                } as CSSProperties
              }
              onPointerEnter={(e) => {
                if (e.pointerType !== "mouse") return;
                const slot = e.currentTarget;
                if (!turning) prepare(book.id);
                window.clearTimeout(intent.current);
                // Sweeping along a row hands the light from book to
                // book quickly; arriving from elsewhere waits a beat.
                const sweeping =
                  pullRef.current?.current() ||
                  performance.now() - leftAt.current < 260;
                intent.current = window.setTimeout(
                  () => {
                    warmNote(book.id);
                    pull(slot, false);
                  },
                  sweeping ? 55 : 120,
                );
              }}
              onPointerLeave={(e) => {
                if (e.pointerType !== "mouse") return;
                window.clearTimeout(intent.current);
                if (pullRef.current?.current() === book.id)
                  leftAt.current = performance.now();
                pullRef.current?.release(book.id);
              }}
            >
              {real ? (
                <>
                  <span className="bk-cast" />
                  <span className="bk-box">
                    <span
                      className={"f f-spine" + (art.spine ? " has-art" : "")}
                    >
                      {art.spine && (
                        <img
                          className="sp"
                          src={art.spine}
                          alt=""
                          decoding="async"
                          draggable={false}
                        />
                      )}
                      <span className="warm" />
                      <span className="gilt">
                        <span className="gt">{art.title}</span>
                        {p.t >= 22 && <span className="ga">{book.author}</span>}
                      </span>
                      <span className="glint" />
                      <span className="nook" />
                    </span>
                    {showJacket && (
                      <span className="f f-cover">
                        {src ? (
                          <img
                            src={src}
                            alt=""
                            decoding="async"
                            draggable={false}
                          />
                        ) : (
                          <span className="f-plain">{art.title}</span>
                        )}
                        <span className="glint" ref={copySpineLight} />
                      </span>
                    )}
                    {covers ? (
                      <span className="f f-edge" />
                    ) : (
                      showBack && <span className="f f-back" />
                    )}
                  </span>
                </>
              ) : (
                <span className="bk-flat" />
              )}
              {/* The 3D box is drawn by spans; this flat button in
                        front of it takes the click, the focus and the name. */}
              <button
                type="button"
                className="bk-hit"
                inert={dim}
                data-search-match={matchIds && !dim ? true : undefined}
                aria-label={art.title + " by " + book.author}
                onPointerDown={(e) => {
                  lastPointer.current = e.pointerType;
                }}
                onKeyDown={() => {
                  lastPointer.current = "key";
                }}
                onClick={(e) => {
                  const slot = e.currentTarget.parentElement;
                  // A finger has no hover: the first tap draws the
                  // book out, the second opens it.
                  if (
                    slot &&
                    lastPointer.current !== "mouse" &&
                    lastPointer.current !== "key" &&
                    pullRef.current?.current() !== book.id
                  ) {
                    if (!turning) prepare(book.id);
                    warmNote(book.id);
                    pull(slot, false, true);
                    return;
                  }
                  window.clearTimeout(intent.current);
                  onOpen(book.id);
                }}
                onFocus={(e) => {
                  const hit = e.currentTarget;
                  const slot = hit.parentElement;
                  // Focus put back by the reader closing stays quiet.
                  if (hit.dataset.quiet) {
                    delete hit.dataset.quiet;
                    return;
                  }
                  if (slot && hit.matches(":focus-visible")) {
                    if (!turning) prepare(book.id);
                    warmNote(book.id);
                    pull(slot, true);
                  }
                }}
                onBlur={() => pullRef.current?.release(book.id)}
              />
            </div>
          );
        })}
      </div>
      <div className="shelf-shade" aria-hidden="true" />
      <div className="board" aria-hidden="true">
        {real && <Walnut seed={503 + index * 104729} kind="rail" />}
        <span className="board-glint" />
        <span className="board-no">{String(index + 1).padStart(2, "0")}</span>
      </div>
    </div>
  );
});
