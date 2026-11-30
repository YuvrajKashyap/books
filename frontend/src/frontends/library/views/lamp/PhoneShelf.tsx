import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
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

const wrap = (i: number, n: number) => ((i % n) + n) % n;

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
  // Position is measured in books. Only the catalogue lookup wraps, so a
  // gesture can cross either end repeatedly without moving a native scrollbar.
  const pos = useRef(0);
  const [position, setPosition] = useState(0);
  const frame = useRef(0);
  const wheelTimer = useRef(0);
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    last: number;
    time: number;
    speed: number;
    moved: boolean;
  } | null>(null);
  const suppressClick = useRef(false);
  const stride = layout === "covers" ? 132 : 32;
  const count = books.length;
  const center = Math.round(position);
  const current = count ? books[wrap(center, count)] : null;
  const lastBooks = useRef(books);
  const selected = useRef<string | undefined>(undefined);

  function move(value: number) {
    pos.current = value;
    setPosition(value);
  }
  function stop() {
    cancelAnimationFrame(frame.current);
    clearTimeout(wheelTimer.current);
  }
  function settle(target: number, speed = 0) {
    stop();
    if (count < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      move(count < 2 ? 0 : target);
      return;
    }
    const start = pos.current;
    const time = performance.now();
    const duration = Math.min(680, 240 + Math.abs(speed) * 25);
    const tick = (now: number) => {
      const t = Math.min(1, (now - time) / duration);
      move(target + (start - target) * (1 - t) ** 3);
      if (t < 1) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }
  useLayoutEffect(() => {
    stop();
    drag.current = null;
    const id =
      reading || (lastBooks.current === books ? selected.current : undefined);
    const index = id ? books.findIndex((b) => b.id === id) : 0;
    move(Math.max(0, index));
    lastBooks.current = books;
    return stop;
  }, [books, layout, reading]);
  useLayoutEffect(() => {
    selected.current = current?.id;
  }, [current]);
  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    const wheel = (event: WheelEvent) => {
      if (event.ctrlKey || count < 2) return;
      const dx = event.deltaX || (event.shiftKey ? event.deltaY : 0);
      if (!dx) return;
      event.preventDefault();
      stop();
      const scale =
        event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? width : 1;
      move(pos.current + (dx * scale) / stride);
      wheelTimer.current = window.setTimeout(
        () => settle(Math.round(pos.current)),
        110,
      );
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", wheel);
      stop();
    };
  }, [count, stride, width]);

  useLayoutEffect(() => {
    const lamp = lampRef.current;
    if (!lamp || !wood.current || !rail.current) return;
    lamp.setScene({
      root: rail.current,
      shelfH: 248,
      bookH: 196,
      boardH: 14,
      pad: 0,
      shelves: [],
    });
    const unfollow = lamp.follow(wood.current);
    return () => {
      unfollow();
      lamp.setScene(null);
    };
  }, [lampRef]);

  // Pack the projected widths. As the central book turns toward the viewer
  // its neighbors slide aside by precisely the room its jacket needs.
  const radius =
    count > 1
      ? Math.ceil(width / (2 * (layout === "covers" ? 92 : 21))) + 2
      : 0;
  const visible = [];
  let edge = 0;
  let origin = 0;
  const base = Math.floor(position);
  for (let i = base - radius; count && i <= base + radius; i++) {
    const book = books[wrap(i, count)];
    const art = arts.get(book.id)!;
    const height = Math.round(196 * art.heightScale);
    const jacket = Math.round(height * 0.665);
    const depth = Math.max(22, Math.min(38, art.depth));
    const distance = Math.abs(i - position);
    const reveal = Math.max(0, 1 - distance);
    const angle = layout === "spines" ? 88 - 73 * reveal : 23 - 12 * reveal;
    const radians = (angle * Math.PI) / 180;
    const slotWidth = jacket * Math.cos(radians) + depth * Math.sin(radians);
    const middle = edge + slotWidth / 2;
    if (i === base) origin += middle * (1 - (position - base));
    if (i === base + 1) origin += middle * (position - base);
    visible.push({
      i,
      book,
      art,
      height,
      jacket,
      depth,
      angle,
      slotWidth,
      middle,
      reveal,
    });
    edge += slotWidth + (layout === "spines" ? 2 : 6);
  }
  return (
    <div className="phone-case">
      <div className="phone-wall" ref={wood} aria-hidden="true">
        <Walnut seed={101} kind="wall" />
      </div>
      <div
        className="phone-rail"
        ref={rail}
        role="region"
        aria-label="Bookshelf, swipe sideways"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
          e.preventDefault();
          settle(Math.round(pos.current) + (e.key === "ArrowRight" ? 1 : -1));
        }}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return;
          stop();
          suppressClick.current = false;
          drag.current = {
            id: e.pointerId,
            x: e.clientX,
            y: e.clientY,
            last: e.clientX,
            time: e.timeStamp,
            speed: 0,
            moved: false,
          };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId || count < 2) return;
          if (!d.moved) {
            const dx = Math.abs(e.clientX - d.x),
              dy = Math.abs(e.clientY - d.y);
            if (dy > dx && dy > 6) {
              drag.current = null;
              settle(Math.round(pos.current));
              return;
            }
            if (dx < 5) return;
            d.moved = true;
            suppressClick.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
          }
          const step = (d.last - e.clientX) / stride;
          const dt = Math.max(8, e.timeStamp - d.time);
          d.speed = d.speed * 0.35 + (0.65 * step * 1000) / dt;
          move(pos.current + step);
          d.last = e.clientX;
          d.time = e.timeStamp;
        }}
        onPointerUp={(e) => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId) return;
          drag.current = null;
          const speed = e.timeStamp - d.time > 90 ? 0 : d.speed;
          const coast = Math.max(-12, Math.min(12, speed * 0.13));
          settle(Math.round(pos.current + (d.moved ? coast : 0)), speed);
        }}
        onPointerCancel={() => {
          drag.current = null;
          settle(Math.round(pos.current));
        }}
      >
        {visible.map(
          ({
            i,
            book,
            art,
            height,
            jacket,
            depth,
            angle,
            slotWidth,
            middle,
            reveal,
          }) => {
            const duplicate =
              Math.abs(i - center) > count / 2 ||
              (count % 2 === 0 && i - center === count / 2);
            return (
              <div
                key={i}
                className="phone-book"
                aria-hidden={duplicate || undefined}
                style={
                  {
                    width: slotWidth,
                    height,
                    left: width / 2 + middle - origin - slotWidth / 2,
                    "--jacket": jacket + "px",
                    "--depth": depth + "px",
                    "--turn": angle + "deg",
                    "--cloth": art.cloth,
                    "--pull": reveal * 7 + "px",
                  } as CSSProperties
                }
                ref={(el) => {
                  if (!el || duplicate) return;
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
                  aria-label={art.title + " by " + book.author}
                  data-search-match={i === center || undefined}
                  tabIndex={i === center ? 0 : -1}
                  onClick={(e) => {
                    if (suppressClick.current && e.detail) return;
                    bookEls.current.set(
                      book.id,
                      e.currentTarget.parentElement as HTMLDivElement,
                    );
                    onOpen(book.id);
                  }}
                >
                  <span className="phone-volume" aria-hidden="true">
                    <span className="phone-jacket">
                      {art.front || art.small ? (
                        <img
                          src={art.small ?? art.front}
                          alt=""
                          draggable={false}
                        />
                      ) : (
                        art.title
                      )}
                    </span>
                    <span className="phone-binding">
                      {art.spine ? (
                        <img src={art.spine} alt="" draggable={false} />
                      ) : (
                        art.title
                      )}
                    </span>
                    <span className="phone-pages" />
                  </span>
                </button>
              </div>
            );
          },
        )}
      </div>
      <div className="phone-board" aria-hidden="true">
        <Walnut seed={503} kind="rail" />
      </div>
      {current && (
        <div className="phone-selection">
          <button
            type="button"
            aria-label="Previous book on shelf"
            disabled={count < 2}
            onClick={() => settle(center - 1)}
          >
            <ChevronLeft />
          </button>
          <div>
            <strong>{arts.get(current.id)?.title}</strong>
            <small>{current.author}</small>
          </div>
          <button
            type="button"
            aria-label="Next book on shelf"
            disabled={count < 2}
            onClick={() => settle(center + 1)}
          >
            <ChevronRight />
          </button>
        </div>
      )}
    </div>
  );
}
