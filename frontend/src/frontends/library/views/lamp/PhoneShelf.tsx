import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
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
const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));

// How the shelf coasts after a flick. The time constant is the one a phone's
// own scrolling uses, so a swipe here carries as far as a swipe anywhere else.
const GLIDE = 0.46; // seconds for a glide to lose about two thirds of its way
const FASTEST = 150; // books per second
const SAMPLE = 110; // ms of finger history a release speed is read from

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
  const [railH, setRailH] = useState(248);
  const frame = useRef(0);
  const paint = useRef(0);
  const wheelTimer = useRef(0);
  const pitch = useRef(32); // px of shelf one book takes, away from the centre
  const drag = useRef<{
    id: number;
    x: number;
    last: number;
    moved: boolean;
    trail: { t: number; x: number }[];
  } | null>(null);
  const suppressClick = useRef(false);
  const count = books.length;
  const center = Math.round(position);
  const current = count ? books[wrap(center, count)] : null;
  const lastBooks = useRef(books);
  const selected = useRef<string | undefined>(undefined);

  // Books stand as tall as the shelf allows, so a tall phone gets large
  // jackets and a short one still fits everything on one screen.
  // Face-out covers are capped lower, so more than two fit across the screen.
  const bookH = clamp(railH - 46, 120, layout === "covers" ? 236 : 292);
  const scale = bookH / 196;

  // Many pointer events can arrive inside one frame; the shelf is drawn once.
  function move(value: number) {
    pos.current = value;
    if (paint.current) return;
    paint.current = requestAnimationFrame(() => {
      paint.current = 0;
      setPosition(pos.current);
    });
  }
  function place(value: number) {
    cancelAnimationFrame(paint.current);
    paint.current = 0;
    pos.current = value;
    setPosition(value);
  }
  function stop() {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    clearTimeout(wheelTimer.current);
  }
  // Glide to rest on a whole book. `speed` is in books per second: a flick
  // carries as far as its speed deserves, and the landing place is chosen
  // first so the shelf decelerates smoothly onto it with no late correction.
  function settle(to: number | null, speed = 0) {
    stop();
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (count < 2) return place(0);
    const from = pos.current;
    const v = clamp(speed, -FASTEST, FASTEST);
    const target = to ?? Math.round(from + v * GLIDE);
    if (still || Math.abs(target - from) < 0.001) return place(target);
    // Match the glide to the finger's own speed where there is one, so the
    // shelf leaves the hand at exactly the pace it was moving.
    const tau =
      Math.abs(v) > 0.5 && Math.sign(target - from) === Math.sign(v)
        ? clamp((target - from) / v, 0.2, 0.75)
        : 0.16;
    const began = performance.now();
    const tick = (now: number) => {
      const left = (target - from) * Math.exp(-(now - began) / 1000 / tau);
      if (Math.abs(left) < 0.004) {
        frame.current = 0;
        place(target);
        return;
      }
      move(target - left);
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }

  useLayoutEffect(() => {
    stop();
    drag.current = null;
    const id =
      reading || (lastBooks.current === books ? selected.current : undefined);
    const index = id ? books.findIndex((b) => b.id === id) : 0;
    place(Math.max(0, index));
    lastBooks.current = books;
    return stop;
  }, [books, layout, reading]);
  useLayoutEffect(() => {
    selected.current = current?.id;
  }, [current]);
  useEffect(() => () => cancelAnimationFrame(paint.current), []);

  useLayoutEffect(() => {
    const el = rail.current;
    if (!el) return;
    const read = () => setRailH(Math.round(el.getBoundingClientRect().height));
    read();
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    const wheel = (event: WheelEvent) => {
      if (event.ctrlKey || count < 2) return;
      const dx = event.deltaX || event.deltaY;
      if (!dx) return;
      event.preventDefault();
      stop();
      const unit =
        event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? width : 1;
      move(pos.current + (dx * unit) / pitch.current);
      wheelTimer.current = window.setTimeout(() => settle(null), 110);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", wheel);
      stop();
    };
  }, [count, width]);

  useLayoutEffect(() => {
    const lamp = lampRef.current;
    if (!lamp || !wood.current || !rail.current) return;
    lamp.setScene({
      root: rail.current,
      shelfH: railH,
      bookH,
      boardH: 14,
      pad: 0,
      shelves: [],
    });
    const unfollow = lamp.follow(wood.current);
    return () => {
      unfollow();
      lamp.setScene(null);
    };
  }, [lampRef, railH, bookH]);

  // Pack the projected widths. As the central book turns toward the viewer
  // its neighbors slide aside by precisely the room its jacket needs.
  const covers = layout === "covers";
  const gap = covers ? 6 : 2;
  const radius =
    count > 1 ? Math.ceil(width / (2 * (covers ? 92 : 21) * scale)) + 2 : 0;
  const visible = [];
  let edge = 0;
  let origin = 0;
  let resting = 0;
  let restingN = 0;
  const base = Math.floor(position);
  for (let i = base - radius; count && i <= base + radius; i++) {
    const book = books[wrap(i, count)];
    const art = arts.get(book.id)!;
    const height = Math.round(bookH * art.heightScale);
    const jacket = Math.round(height * 0.665);
    const depth = Math.round(clamp(art.depth, 22, 38) * scale);
    const distance = Math.abs(i - position);
    const reveal = Math.max(0, 1 - distance);
    const angle = covers ? 23 - 12 * reveal : 88 - 73 * reveal;
    const radians = (angle * Math.PI) / 180;
    const slotWidth = jacket * Math.cos(radians) + depth * Math.sin(radians);
    const middle = edge + slotWidth / 2;
    if (i === base) origin += middle * (1 - (position - base));
    if (i === base + 1) origin += middle * (position - base);
    if (distance >= 1) {
      resting += slotWidth + gap;
      restingN++;
    }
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
    edge += slotWidth + gap;
  }
  // One book of travel is one resting book's width of finger, so the shelf
  // stays under the thumb while it is dragged.
  if (restingN) pitch.current = Math.max(16, resting / restingN);

  function down(e: ReactPointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button !== 0) return;
    // A touch catches a gliding shelf where it is.
    stop();
    suppressClick.current = false;
    drag.current = {
      id: e.pointerId,
      x: e.clientX,
      last: e.clientX,
      moved: false,
      trail: [{ t: e.timeStamp, x: e.clientX }],
    };
  }
  function slide(e: ReactPointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId || count < 2) return;
    if (!d.moved) {
      if (Math.abs(e.clientX - d.x) < 4) return;
      d.moved = true;
      suppressClick.current = true;
      d.last = e.clientX;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    move(pos.current + (d.last - e.clientX) / pitch.current);
    d.last = e.clientX;
    d.trail.push({ t: e.timeStamp, x: e.clientX });
    while (d.trail.length > 2 && e.timeStamp - d.trail[0].t > SAMPLE)
      d.trail.shift();
  }
  function lift(e: ReactPointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (!d.moved) return settle(Math.round(pos.current));
    // Speed over the last moments of the swipe. A finger that paused before
    // lifting has no speed to give.
    const first = d.trail[0];
    const span = e.timeStamp - first.t;
    const paused = e.timeStamp - d.trail[d.trail.length - 1].t > 70;
    const speed =
      paused || span < 12
        ? 0
        : ((first.x - e.clientX) / pitch.current / span) * 1000;
    settle(null, speed);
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
        onPointerDown={down}
        onPointerMove={slide}
        onPointerUp={lift}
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
            const x = width / 2 + middle - origin - slotWidth / 2;
            return (
              <div
                key={i}
                className="phone-book"
                aria-hidden={duplicate || undefined}
                style={
                  {
                    width: slotWidth,
                    height,
                    "--x": x.toFixed(2) + "px",
                    "--jacket": jacket + "px",
                    "--depth": depth + "px",
                    "--turn": angle.toFixed(2) + "deg",
                    "--cloth": art.cloth,
                    "--pull": (reveal * 7).toFixed(2) + "px",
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
                    // A tap on a book to one side brings it to the middle; a
                    // tap on the book in the middle opens it. A keyboard or
                    // a screen reader opens whichever it activates.
                    if (e.detail && i !== center) return settle(i);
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
                          src={
                            scale > 1.15
                              ? (art.front ?? art.small)
                              : (art.small ?? art.front)
                          }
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
          <div className="phone-title">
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
          {count > 1 && (
            <label className="phone-scrub">
              <input
                type="range"
                min={0}
                max={count - 1}
                step={1}
                value={wrap(center, count)}
                aria-label="Place on the shelf"
                aria-valuetext={`${wrap(center, count) + 1} of ${count}`}
                style={
                  {
                    "--at": wrap(center, count) / (count - 1),
                  } as CSSProperties
                }
                onChange={(e) => {
                  // Stay on the lap of the shelf the reader is already on.
                  const lap = Math.floor(center / count) * count;
                  stop();
                  place(lap + Number(e.target.value));
                }}
              />
              <span aria-hidden="true">
                {wrap(center, count) + 1} <i>of</i> {count}
              </span>
            </label>
          )}
        </div>
      )}
    </div>
  );
}
