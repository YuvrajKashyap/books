import { useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import type { BookArt, ShelfBook } from "../../../../shared/catalogue";
import type { Layout } from "./Bookcase";
import type { Lamp } from "./lamp";
import { Walnut } from "./Walnut";

type Props = {
  books: ShelfBook[];
  arts: Map<string, BookArt>;
  width: number;
  layout: Layout;
  reading: string | null;
  bookEls: RefObject<Map<string, HTMLDivElement>>;
  lampRef: RefObject<Lamp | null>;
  onOpen: (id: string) => void;
};

export function PhoneShelf({
  books,
  arts,
  width,
  layout,
  reading,
  bookEls,
  lampRef,
  onOpen,
}: Props) {
  const rail = useRef<HTMLDivElement>(null);
  const wood = useRef<HTMLDivElement>(null);
  const anchor = useRef({ id: "", fraction: 0 });
  const previousBooks = useRef(books);
  const run = useMemo(() => {
    let length = 0;
    const items = books.map((book) => {
      const art = arts.get(book.id)!;
      const height = Math.round(174 * art.heightScale);
      const size =
        layout === "covers"
          ? Math.round(height * 0.665)
          : Math.max(23, art.depth);
      const item = { book, art, height, size, x: length };
      length += size + (layout === "covers" ? 5 : 1);
      return item;
    });
    // A short apron on each end lets a fling pass the seam at native speed.
    const buffer = width * 2;
    const loop = length > width && items.length > 1;
    const head = loop
      ? items.filter((item) => item.x + item.size >= length - buffer)
      : [];
    const tail = loop ? items.filter((item) => item.x < buffer) : [];
    return {
      items,
      length,
      head,
      tail,
      start: head.length ? length - head[0].x : 0,
    };
  }, [books, arts, width, layout]);

  useLayoutEffect(() => {
    const el = rail.current!;
    const kept =
      previousBooks.current === books
        ? run.items.find((item) => item.book.id === anchor.current.id)
        : undefined;
    el.scrollLeft =
      run.start + (kept ? kept.x + kept.size * anchor.current.fraction : 0);
    previousBooks.current = books;
    const track = (settled: boolean) => {
      if (!run.length) return;
      let x = el.scrollLeft - run.start;
      if (run.head.length) {
        const local = ((x % run.length) + run.length) % run.length;
        const nearEdge =
          el.scrollLeft < 2 ||
          el.scrollWidth - el.clientWidth - el.scrollLeft < 2;
        if ((settled || nearEdge) && (x < 0 || x >= run.length))
          el.scrollLeft = run.start + local;
        x = local;
      }
      const first =
        run.items.find((item) => item.x + item.size > x) ?? run.items[0];
      anchor.current = {
        id: first.book.id,
        fraction: Math.max(0, (x - first.x) / first.size),
      };
    };
    const moving = () => track(false);
    const stopped = () => track(true);
    stopped();
    el.addEventListener("scroll", moving, { passive: true });
    el.addEventListener("scrollend", stopped);
    return () => {
      el.removeEventListener("scroll", moving);
      el.removeEventListener("scrollend", stopped);
    };
  }, [books, run]);

  useLayoutEffect(() => {
    if (!reading) return;
    const el = rail.current!;
    const item = run.items.find((item) => item.book.id === reading);
    if (!item) return;
    const existing = bookEls.current.get(reading);
    const box = existing?.getBoundingClientRect();
    const bounds = el.getBoundingClientRect();
    if (box && box.right > bounds.left && box.left < bounds.right) return;
    el.scrollLeft = run.start + item.x;
  }, [reading, run, bookEls]);

  useLayoutEffect(() => {
    const lamp = lampRef.current;
    if (!lamp || !wood.current || !rail.current) return;
    lamp.setScene({
      root: rail.current,
      shelfH: 224,
      bookH: 174,
      boardH: 14,
      pad: 0,
      shelves: [],
    });
    const stop = lamp.follow(wood.current);
    return () => {
      stop();
      lamp.setScene(null);
    };
  }, [lampRef]);

  return (
    <div className="phone-case">
      <div className="phone-wall" ref={wood} aria-hidden="true">
        <Walnut seed={101} kind="wall" />
      </div>
      {run.head.length > 0 && (
        <span className="phone-swipe" aria-hidden="true">
          Swipe to browse ↔
        </span>
      )}
      <div
        className="phone-rail"
        ref={rail}
        role="region"
        aria-label="Bookshelf, swipe sideways"
        tabIndex={0}
      >
        {[run.head, run.items, run.tail].map((group, side) => (
          <div
            className="phone-run"
            key={side}
            aria-hidden={side !== 1 || undefined}
          >
            {group.map(({ book, art, height, size }, index) => {
              const src =
                layout === "covers" ? (art.small ?? art.front) : art.spine;
              return (
                <div
                  key={book.id}
                  className="phone-book"
                  style={{ width: size, height, backgroundColor: art.cloth }}
                  ref={(el) => {
                    if (side !== 1 || !el) return;
                    bookEls.current.set(book.id, el);
                    return () => {
                      if (bookEls.current.get(book.id) === el)
                        bookEls.current.delete(book.id);
                    };
                  }}
                >
                  <button
                    type="button"
                    className="bk-hit"
                    data-search-match={side === 1 && index === 0 ? true : undefined}
                    tabIndex={side === 1 ? 0 : -1}
                    aria-label={art.title + " by " + book.author}
                    onClick={(e) => {
                      bookEls.current.set(
                        book.id,
                        e.currentTarget.parentElement as HTMLDivElement,
                      );
                      onOpen(book.id);
                    }}
                  >
                    {src ? (
                      <img
                        key={src}
                        src={src}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        draggable={false}
                      />
                    ) : (
                      <span>{art.title}</span>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <div className="phone-board" aria-hidden="true">
        <Walnut seed={503} kind="rail" />
      </div>
    </div>
  );
}
