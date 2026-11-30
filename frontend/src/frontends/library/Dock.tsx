// The way around the shelf, shared by every room. On a desktop it is one low
// bar across the foot of the room with every control named in plain words:
// the three rooms, search, the four categories, order and layout, and the
// room's own instrument. Each room finishes it in its own material: brass on
// walnut in the study, gilt on navy in the rotunda, glass and amber in
// gravity. On a phone it becomes a slim bar at the top that steps aside while
// you scroll down and comes back when you scroll up.
//
// Everything it sets lives in the address (q, focus, sort, layout, view),
// which every view already reads. A view lends it one instrument through
// <DockSlot>, and keeps clear of it with var(--fx-dock-h) (foot, desktop)
// and var(--fx-top-h) (top, phones).
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowDownUp,
  Check,
  Grid2x2,
  KeyRound,
  Lamp,
  Orbit,
  Rotate3d,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import "@fontsource-variable/dm-sans/wght.css";
import "@fontsource-variable/fraunces/opsz.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "@fontsource/cormorant-garamond/latin-500.css";
import "@fontsource/cormorant-garamond/latin-500-italic.css";
import {
  focuses,
  searchShelf,
  sorts,
  useShelf,
  type Focus,
  type Sort,
} from "../../shared/catalogue";
import { useShelfView } from "./ViewSwitch";
import { views, type ViewSlug } from "./views";
import "./dock.css";
import "./deck.css";

const icons = { lamp: Lamp, rotunda: Rotate3d, gravity: Orbit };
// Each room's own idea of a starting layout.
export const defaultLayout: Record<ViewSlug, "spines" | "covers"> = {
  lamp: "spines",
  rotunda: "spines",
  gravity: "covers",
};
const shortFocus: Record<Focus, string> = {
  "Identity + Discipline": "Identity",
  "Wealth + Execution": "Wealth",
  "Behavior + Mental Models": "Behavior",
  "Misc.": "Misc.",
};
const PHONE = "(max-width: 860px)";

// Where a view's own instrument goes.
const SlotContext = createContext<HTMLElement | null>(null);
export function DockSlotProvider({
  slot,
  children,
}: {
  slot: HTMLElement | null;
  children: ReactNode;
}) {
  return <SlotContext.Provider value={slot}>{children}</SlotContext.Provider>;
}
export function DockSlot({ children }: { children: ReactNode }) {
  const slot = useContext(SlotContext);
  return slot ? createPortal(children, slot) : null;
}

// For a view's "/" shortcut and its empty-search actions.
const SEARCH_EVENT = "fx-shelf-search";
export function focusShelfSearch() {
  window.dispatchEvent(new Event(SEARCH_EVENT));
}

function focusSearchMatch(input: HTMLInputElement) {
  const match = input.value.trim()
    ? document.querySelector<HTMLButtonElement>("[data-search-match]")
    : null;
  if (match) match.focus();
  else input.blur();
}

function useMedia(query: string) {
  const [on, setOn] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const m = matchMedia(query);
    const set = () => setOn(m.matches);
    set();
    m.addEventListener("change", set);
    return () => m.removeEventListener("change", set);
  }, [query]);
  return on;
}

// Everything both shapes need: what is chosen, and how to change it.
function useControls() {
  const [params, setParams] = useSearchParams();
  const [view, setView] = useShelfView();
  const { books, state } = useShelf();
  const q = params.get("q") ?? "";
  const focus = focuses.find((f) => f === params.get("focus")) ?? null;
  const sort: Sort =
    sorts.find((s) => s.value === params.get("sort"))?.value ?? "shelf";
  const layoutParam = params.get("layout");
  const layout =
    layoutParam === "covers" || layoutParam === "spines"
      ? layoutParam
      : defaultLayout[view];

  // Typing stays in the field; the address follows it.
  const [typed, setTyped] = useState(q);
  const own = useRef(q);
  useEffect(() => {
    if (q !== own.current) setTyped(q);
    own.current = q;
  }, [q]);

  function write(change: (p: URLSearchParams) => void, push = false) {
    const next = new URLSearchParams(params);
    change(next);
    setParams(next, { replace: !push, preventScrollReset: true });
  }

  const found = useMemo(
    () => (q.trim() ? searchShelf(books, q) : books),
    [books, q],
  );
  const counts = useMemo(() => {
    const by = new Map<string, number>();
    for (const b of found) by.set(b.focus, (by.get(b.focus) ?? 0) + 1);
    return by;
  }, [found]);
  const matching = focus ? (counts.get(focus) ?? 0) : found.length;

  return {
    view,
    setView,
    reading: params.has("book"),
    ready: state === "ok",
    total: books.length,
    searching: Boolean(q.trim()),
    found: found.length,
    matching,
    counts,
    typed,
    setQuery(value: string) {
      setTyped(value);
      own.current = value;
      write((p) => (value ? p.set("q", value) : p.delete("q")));
    },
    focus,
    setFocus(f: Focus | null) {
      write((p) => (f ? p.set("focus", f) : p.delete("focus")), true);
    },
    sort,
    setSort(s: Sort) {
      write((p) => (s === "shelf" ? p.delete("sort") : p.set("sort", s)));
    },
    layout,
    setLayout(l: "spines" | "covers") {
      write((p) =>
        l === defaultLayout[view] ? p.delete("layout") : p.set("layout", l),
      );
    },
  };
}
type Controls = ReturnType<typeof useControls>;

export function Dock({
  skin,
  onSlot,
}: {
  skin: ViewSlug;
  onSlot: (el: HTMLElement | null) => void;
}) {
  const phone = useMedia(PHONE);
  const c = useControls();
  return phone ? (
    <TopBar c={c} skin={skin} onSlot={onSlot} />
  ) : (
    <Deck c={c} skin={skin} onSlot={onSlot} />
  );
}

// Publish how much room the nav takes, for the views to keep clear of.
function usePublish(left: string, top: string, foot = "0px") {
  useLayoutEffect(() => {
    const s = document.documentElement.style;
    s.setProperty("--fx-rail-w", left);
    s.setProperty("--fx-top-h", top);
    s.setProperty("--fx-dock-h", foot);
    return () => {
      s.removeProperty("--fx-rail-w");
      s.removeProperty("--fx-top-h");
      s.removeProperty("--fx-dock-h");
    };
  }, [left, top, foot]);
}

function Mats() {
  return (
    <>
      {views.map((v) => (
        <span key={v.slug} className="fx-nav-mat" data-k={v.slug} />
      ))}
    </>
  );
}

function Spines(props: { size?: number }) {
  const s = props.size ?? 16;
  return (
    <svg
      width={s}
      height={s}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M2.5 2.5v11M5.5 2.5v11M8.5 3.5v10M11.2 3.2l2.6 10"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function countText(c: Controls) {
  if (!c.ready) return "";
  if (c.searching || c.focus) return `${c.matching} of ${c.total}`;
  return `${c.total} books`;
}

/* ----------------------------------------------------------------- deck */

// The desktop nav: one low bar across the foot of the room, every control
// named in plain words. Rooms, search, the four categories, order and layout.
function Deck({
  c,
  skin,
  onSlot,
}: {
  c: Controls;
  skin: ViewSlug;
  onSlot: (el: HTMLElement | null) => void;
}) {
  usePublish("0px", "0px", "96px");
  const root = useRef<HTMLElement>(null);
  const sortBtn = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [sorting, setSorting] = useState(false);

  useEffect(() => {
    const go = () => {
      input.current?.focus();
      input.current?.select();
    };
    window.addEventListener(SEARCH_EVENT, go);
    return () => window.removeEventListener(SEARCH_EVENT, go);
  }, []);
  useEffect(() => {
    if (!sorting) return;
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setSorting(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [sorting]);
  useEffect(() => {
    if (c.reading) setSorting(false);
  }, [c.reading]);

  const cats: { f: Focus | null; name: string; n: number | undefined }[] = [
    { f: null, name: "All", n: c.searching ? c.found : c.total },
    ...focuses.map((f) => ({ f, name: shortFocus[f], n: c.counts.get(f) })),
  ];
  const sortLabel = sorts.find((s) => s.value === c.sort)!.label;

  return (
    <nav
      ref={root}
      className={"fx-deck" + (c.reading ? " is-away" : "")}
      data-skin={skin}
      aria-label="Shelf"
      inert={c.reading}
      onKeyDown={(e) => {
        if (e.key === "Escape" && sorting) {
          e.stopPropagation();
          setSorting(false);
          sortBtn.current?.focus();
        }
      }}
    >
      <div className="fx-deck-bar">
        <div className="fx-deck-rooms" role="group" aria-label="Room">
          {views.map((v) => {
            const Icon = icons[v.slug];
            return (
              <button
                key={v.slug}
                type="button"
                aria-pressed={v.slug === c.view}
                title={v.hint}
                aria-label={v.name}
                onClick={() => c.setView(v.slug)}
              >
                <Icon size={16} strokeWidth={1.6} aria-hidden="true" />
                <span>{v.name}</span>
              </button>
            );
          })}
        </div>

        <label className="fx-deck-search" data-on={c.searching || undefined}>
          <Search size={15} strokeWidth={1.7} aria-hidden="true" />
          <input
            ref={input}
            type="search"
            value={c.typed}
            placeholder="Search title or author"
            aria-label="Search title or author"
            enterKeyHint="search"
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => c.setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                e.stopPropagation();
                focusSearchMatch(e.currentTarget);
              }
              if (e.key === "Escape" && c.typed) {
                e.stopPropagation();
                c.setQuery("");
              }
            }}
          />
          {c.typed ? (
            <>
              <output aria-live="polite">{c.ready ? c.matching : ""}</output>
              <button
                type="button"
                className="fx-deck-clear"
                aria-label="Clear search"
                onClick={() => {
                  c.setQuery("");
                  input.current?.focus();
                }}
              >
                <X size={14} aria-hidden="true" />
              </button>
            </>
          ) : (
            <kbd aria-hidden="true">/</kbd>
          )}
        </label>

        <div className="fx-deck-cats" role="group" aria-label="Category">
          {cats.map((b) => (
            <button
              key={b.name}
              type="button"
              aria-pressed={c.focus === b.f}
              aria-label={`${b.f ?? "Every book"}${c.ready ? `, ${b.n ?? 0}` : ""}`}
              title={b.f ?? "Every book"}
              data-empty={(c.ready && !b.n) || undefined}
              onClick={() => c.setFocus(b.f)}
            >
              <span>{b.name}</span>
              <em>{c.ready ? (b.n ?? 0) : ""}</em>
            </button>
          ))}
        </div>

        <div className="fx-deck-tools">
          <button
            ref={sortBtn}
            type="button"
            className="fx-deck-sort"
            aria-label={`Order: ${sortLabel}`}
            aria-haspopup="listbox"
            aria-expanded={sorting}
            data-on={c.sort !== "shelf" || undefined}
            onClick={() => setSorting((o) => !o)}
          >
            <ArrowDownUp size={15} strokeWidth={1.6} aria-hidden="true" />
            <span>{sortLabel}</span>
          </button>
          <div className="fx-deck-layout" role="group" aria-label="Layout">
            {(["spines", "covers"] as const).map((l) => (
              <button
                key={l}
                type="button"
                aria-pressed={c.layout === l}
                aria-label={l === "spines" ? "Spines" : "Covers"}
                title={l === "spines" ? "Spines" : "Covers"}
                onClick={() => c.setLayout(l)}
              >
                {l === "spines" ? (
                  <Spines size={15} />
                ) : (
                  <Grid2x2 size={15} strokeWidth={1.6} aria-hidden="true" />
                )}
                <span>{l === "spines" ? "Spines" : "Covers"}</span>
              </button>
            ))}
          </div>
          <div className="fx-dock-slot fx-deck-slot" ref={onSlot} />
          <Link
            className="fx-deck-owner"
            to="/admin"
            aria-label="Owner sign in"
            title="Owner sign in"
          >
            <KeyRound size={15} strokeWidth={1.6} aria-hidden="true" />
          </Link>
        </div>
      </div>

      {sorting && (
        <SortList
          className="fx-deck-pop"
          value={c.sort}
          onPick={(s) => {
            c.setSort(s);
            setSorting(false);
            sortBtn.current?.focus();
          }}
          onClose={() => setSorting(false)}
        />
      )}
    </nav>
  );
}

// The list of orders. Arrows move, Enter picks, Escape closes.
function SortList({
  className,
  style,
  value,
  onPick,
  onClose,
}: {
  className: string;
  style?: CSSProperties;
  value: Sort;
  onPick: (s: Sort) => void;
  onClose: () => void;
}) {
  const list = useRef<HTMLUListElement>(null);
  const [at, setAt] = useState(
    Math.max(
      0,
      sorts.findIndex((s) => s.value === value),
    ),
  );
  useEffect(() => list.current?.focus(), []);
  return (
    <ul
      ref={list}
      className={className}
      style={style}
      role="listbox"
      aria-label="Order"
      tabIndex={-1}
      aria-activedescendant={`fx-sort-${at}`}
      onKeyDown={(e) => {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          setAt((i) => Math.min(sorts.length - 1, i + 1));
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          setAt((i) => Math.max(0, i - 1));
        } else if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onPick(sorts[at].value);
        } else if (e.key === "Tab") {
          onClose();
        }
      }}
    >
      <li className="fx-nav-head" role="presentation">
        Order
      </li>
      {sorts.map((s, i) => (
        <li
          key={s.value}
          id={`fx-sort-${i}`}
          role="option"
          aria-selected={s.value === value}
          data-at={i === at || undefined}
          onPointerEnter={() => setAt(i)}
          onClick={() => onPick(s.value)}
        >
          <Check className="fx-nav-tick" size={13} aria-hidden="true" />
          <span>{s.label}</span>
        </li>
      ))}
    </ul>
  );
}

/* -------------------------------------------------------------- top bar */

function TopBar({
  c,
  skin,
  onSlot,
}: {
  c: Controls;
  skin: ViewSlug;
  onSlot: (el: HTMLElement | null) => void;
}) {
  const root = useRef<HTMLElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [sheet, setSheet] = useState(false);
  const [tucked, setTucked] = useState(false);
  const [height, setHeight] = useState(64);
  usePublish("0px", height + "px");

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const ro = new ResizeObserver(() =>
      setHeight(
        Math.ceil(
          el.querySelector(".fx-bar-main")!.getBoundingClientRect().height + 16,
        ),
      ),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Step aside while scrolling down; come back on the way up.
  useEffect(() => {
    let last = window.scrollY;
    const on = () => {
      const y = window.scrollY;
      const d = y - last;
      if (Math.abs(d) < 6) return;
      const busy = sheet || root.current?.contains(document.activeElement);
      setTucked(!busy && d > 0 && y > 120);
      last = y;
    };
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, [sheet]);

  useEffect(() => {
    const go = () => {
      setTucked(false);
      input.current?.focus();
      input.current?.select();
    };
    window.addEventListener(SEARCH_EVENT, go);
    return () => window.removeEventListener(SEARCH_EVENT, go);
  }, []);
  useEffect(() => {
    if (!sheet) return;
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setSheet(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [sheet]);
  useEffect(() => {
    if (c.reading) setSheet(false);
  }, [c.reading]);

  const tuned =
    (c.focus ? 1 : 0) +
    (c.sort !== "shelf" ? 1 : 0) +
    (c.view === "gravity" && c.layout !== defaultLayout[c.view] ? 1 : 0);

  const layoutSwitch = (
    <div className="fx-bar-layout" role="group" aria-label="Layout">
      {(["spines", "covers"] as const).map((l) => (
        <button
          key={l}
          type="button"
          aria-pressed={c.layout === l}
          onClick={() => c.setLayout(l)}
        >
          {l === "spines" ? (
            <Spines />
          ) : (
            <Grid2x2 size={16} strokeWidth={1.5} aria-hidden="true" />
          )}
          <span>{l === "spines" ? "Spines" : "Covers"}</span>
        </button>
      ))}
    </div>
  );
  return (
    <header
      ref={root}
      className={
        "fx-bar" +
        (c.reading ? " is-away" : "") +
        (tucked ? " is-tucked" : "") +
        (sheet ? " is-open" : "")
      }
      data-skin={skin}
      inert={c.reading}
      onKeyDown={(e) => {
        if (e.key === "Escape" && sheet) {
          e.stopPropagation();
          setSheet(false);
        }
      }}
    >
      <div className="fx-bar-main">
        <Mats />
        <div className="fx-bar-row">
          <div className="fx-bar-rooms" role="group" aria-label="Room">
            {views.map((v) => {
              const Icon = icons[v.slug];
              return (
                <button
                  key={v.slug}
                  type="button"
                  aria-pressed={v.slug === c.view}
                  aria-label={v.name}
                  onClick={() => c.setView(v.slug)}
                >
                  <Icon size={15} strokeWidth={1.5} aria-hidden="true" />
                  <span>{v.name}</span>
                </button>
              );
            })}
          </div>
          <label className="fx-bar-search">
            <Search size={16} strokeWidth={1.5} aria-hidden="true" />
            <input
              ref={input}
              type="search"
              value={c.typed}
              placeholder="Search"
              aria-label="Search title or author"
              enterKeyHint="search"
              autoComplete="off"
              spellCheck={false}
              onChange={(e) => c.setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  e.stopPropagation();
                  focusSearchMatch(e.currentTarget);
                }
              }}
            />
            {c.typed ? (
              <button
                type="button"
                className="fx-nav-clear"
                aria-label="Clear search"
                onClick={() => c.setQuery("")}
              >
                <X size={14} aria-hidden="true" />
              </button>
            ) : null}
          </label>
          <button
            type="button"
            className="fx-bar-tune"
            aria-label={c.view === "gravity" ? "Category, order and layout" : "Category and order"}
            aria-expanded={sheet}
            onClick={() => setSheet((s) => !s)}
          >
            <SlidersHorizontal size={17} strokeWidth={1.5} aria-hidden="true" />
            {tuned > 0 && <em aria-hidden="true">{tuned}</em>}
          </button>
        </div>
        <div className="fx-bar-under">
          {c.view !== "gravity" && layoutSwitch}
          <span className="fx-bar-count" aria-live="polite">
            {c.focus ? shortFocus[c.focus] + " · " : ""}
            {countText(c)}
          </span>
          <div className="fx-dock-slot fx-bar-slot" ref={onSlot} />
        </div>
      </div>

      {sheet && (
        <div className="fx-bar-sheet">
          <Mats />
          <p className="fx-nav-head">Category</p>
          <div className="fx-bar-cats">
            {[null, ...focuses].map((f) => (
              <button
                key={f ?? "all"}
                type="button"
                aria-pressed={c.focus === f}
                onClick={() => c.setFocus(f)}
              >
                <span>{f ?? "Every book"}</span>
                <em>
                  {c.ready
                    ? f
                      ? (c.counts.get(f) ?? 0)
                      : c.searching
                        ? c.found
                        : c.total
                    : ""}
                </em>
              </button>
            ))}
          </div>
          <p className="fx-nav-head">Order</p>
          <div className="fx-bar-chips">
            {sorts.map((s) => (
              <button
                key={s.value}
                type="button"
                aria-pressed={c.sort === s.value}
                onClick={() => c.setSort(s.value)}
              >
                {s.label}
              </button>
            ))}
          </div>
          <div className="fx-bar-sheet-foot">
            {c.view === "gravity" && layoutSwitch}
            <Link className="fx-bar-owner" to="/admin">
              <KeyRound size={14} strokeWidth={1.5} aria-hidden="true" />
              Owner
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
