import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import useMediaQuery from '@mui/material/useMediaQuery';
import { Look } from '../../data/looks';
import { ResolvedLookProduct } from '../../data/lookProducts';
import { usePrefersReducedMotion } from './utils';

/*
 * The runway stage: a 3D ring of models on desktop, a diagonal walking line on
 * phones. Positions follow the runway spec (section 7). Per-frame transforms
 * are written to element styles through refs inside requestAnimationFrame —
 * the usual React pattern for 60fps motion; all UI is still rendered by React.
 */

const K = 95;                 // spring stiffness ("balanced" feel)
const C = 2 * Math.sqrt(K);   // critical damping: no overshoot
const ENTRANCE = 1.15;        // ring turns this many steps into place on first view
const POPUP_MS = 950;

type Mode = 'ring' | 'classic';

const mod = (a: number, m: number) => ((a % m) + m) % m;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const pad2 = (i: number) => String(i).padStart(2, '0');
const cssVars = (vars: Record<string, string | number>) => vars as React.CSSProperties;

interface RunwayStageProps {
  looks: Look[];
  activeItems: ResolvedLookProduct[];
  hotKey: string | null;
  onIndexChange: (index: number) => void;
  onPin: (key: string) => void;
  playing: boolean;
  onPlayingChange: (playing: boolean) => void;
  /** Hold the autoplay clock (e.g. pointer is over the product panel). */
  hold: boolean;
  onEngage: () => void;
}

const RunwayStage: React.FC<RunwayStageProps> = ({
  looks,
  activeItems,
  hotKey,
  onIndexChange,
  onPin,
  playing,
  onPlayingChange,
  hold,
  onEngage,
}) => {
  const n = looks.length;
  const N = n * Math.ceil(8 / n); // bodies on the ring (looks repeat to fill it)
  const reduced = usePrefersReducedMotion();
  const fine = useMediaQuery('(hover: hover) and (pointer: fine)');

  const stageRef = useRef<HTMLDivElement>(null);
  const bodyRefs = useRef<(HTMLDivElement | null)[]>([]);
  const looksRef = useRef(looks);
  looksRef.current = looks;
  const NRef = useRef(N);
  NRef.current = N;
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;

  // Mutable engine state — changes every frame, so it lives outside React state.
  const eng = useRef({
    cur: reduced ? 0 : -ENTRANCE,
    target: 0,
    vel: 0,
    W: 0,
    H: 0,
    modelH: 560,
    fs: 1.08,
    mode: 'ring' as Mode,
    raf: 0,
    last: 0,
    dragging: false,
    blur: [] as number[],
  }).current;

  const [index, setIndex] = useState(0);
  const [front, setFront] = useState(0);
  const [cycle, setCycle] = useState(0);
  const [still, setStill] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [sweep, setSweep] = useState(0);
  const [live, setLive] = useState('');
  const [zoom, setZoom] = useState<'closed' | 'open' | 'closing'>('closed');
  const [docHidden, setDocHidden] = useState(false);
  const frontRef = useRef(front);
  frontRef.current = front;
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;

  /* ---------- placement ---------- */

  const put = (a: number, el: HTMLDivElement, w: number, x: number, bottom: number, scale: number, op: number, blur: number, z: number) => {
    if (x + (w * scale) / 2 < -4 || x - (w * scale) / 2 > eng.W + 4) op = 0;
    el.style.transform = `translate3d(${x.toFixed(2)}px, ${(-bottom).toFixed(2)}px, 0) translateX(-50%) scale(${scale.toFixed(4)})`;
    el.style.opacity = op.toFixed(3);
    el.style.zIndex = String(z);
    el.style.visibility = op < 0.01 ? 'hidden' : 'visible';
    el.style.pointerEvents = op < 0.5 ? 'none' : 'auto';
    const b = Math.round(blur * 10) / 10;
    if (eng.blur[a] !== b) {
      el.style.filter = b > 0.05 ? `blur(${b}px)` : '';
      eng.blur[a] = b;
    }
  };

  const renderAll = () => {
    const L = looksRef.current;
    const nn = L.length;
    const NN = NRef.current;
    const { W, H, modelH, fs, mode } = eng;
    if (!W || !H || !nn) return;

    for (let a = 0; a < NN; a++) {
      const el = bodyRefs.current[a];
      if (!el) continue;
      const w = modelH * (L[a % nn].aspect ?? 2 / 3);

      if (mode === 'ring') {
        const step = (2 * Math.PI) / NN;
        const phi = mod((a - eng.cur) * step + Math.PI, 2 * Math.PI) - Math.PI;
        const R = 0.62 * W;
        const P = 1.65 * W;
        const floor = H - 34;
        const horizon = 0.36 * H;
        const depth = R * (1 - Math.cos(phi));
        const persp = P / (P + depth);
        const sl = Math.abs(phi) / step;
        const scale = persp * (1 + (fs - 1) * clamp(1 - sl, 0, 1));
        const x = 0.5 * W + R * Math.sin(phi) * persp;
        const feet = horizon + (floor - horizon) * persp;
        const blur = sl <= 1 ? 1.8 * sl : Math.min(1.8 + (sl - 1) * 2, 6.5);
        const op = clamp((Math.cos(phi) + 0.55) / 0.3, 0, 1);
        put(a, el, w, x, H - feet, scale, op, blur, Math.round(scale * 1000));
      } else {
        // Phone: diagonal line. k = place in line; k < 0 walks out past the camera.
        const k = mod(a - eng.cur + 1, NN) - 1;
        const ax = 0.3, ay = 22, sx = 0.32, sy = 22, sr = 0.76, ex = 0.55, d = 4;
        if (k < 0) {
          const e = Math.min(-k, 1.4);
          put(a, el, w, W * (ax - ex * e), ay - 22 * e, 1 + 0.14 * e, Math.max(0, 1 - 1.05 * e), 4 * Math.min(e, 1), 1100);
        } else {
          const op = k <= d - 1 ? 1 - 0.13 * k : Math.max(0, 0.61 * (d - k));
          put(a, el, w, W * (ax + sx * k), ay + sy * k, Math.pow(sr, k), op, Math.min(0.9 * k, 3.2), 1000 - Math.round(10 * k));
        }
      }
    }
  };

  const measure = () => {
    const st = stageRef.current;
    if (!st) return;
    const r = st.getBoundingClientRect();
    eng.W = r.width;
    eng.H = r.height;
    eng.mode = window.innerWidth <= 749 ? 'classic' : 'ring';
    eng.fs = eng.mode === 'ring' ? 1.08 : 1;
    eng.modelH =
      eng.mode === 'ring'
        ? Math.max(200, Math.round((eng.H - 34 - 18) / 1.08))
        : Math.max(200, Math.round(eng.H - 24 - 18));
    st.style.setProperty('--rw-model-h', `${eng.modelH}px`);
    renderAll();
  };

  /* ---------- spring loop ---------- */

  const frame = useRef<(t: number) => void>(() => {});
  frame.current = (t: number) => {
    const dt = eng.last ? Math.min(0.034, (t - eng.last) / 1000) : 1 / 60;
    eng.last = t;
    if (reducedRef.current && !eng.dragging) {
      eng.cur = eng.target;
      eng.vel = 0;
    } else {
      const h = dt / 3;
      for (let i = 0; i < 3; i++) {
        const acc = -K * (eng.cur - eng.target) - C * eng.vel;
        eng.vel += acc * h;
        eng.cur += eng.vel * h;
      }
    }
    const settled = !eng.dragging && Math.abs(eng.cur - eng.target) <= 0.0005 && Math.abs(eng.vel) <= 0.0005;
    if (settled) {
      eng.cur = eng.target;
      eng.vel = 0;
    }
    renderAll();
    if (settled) {
      eng.raf = 0;
      eng.last = 0;
      setStill(true);
    } else {
      eng.raf = requestAnimationFrame(tt => frame.current(tt));
    }
  };

  const kick = useCallback(() => {
    setStill(false);
    if (!eng.raf) {
      eng.last = 0;
      eng.raf = requestAnimationFrame(t => frame.current(t));
    }
  }, [eng]);

  /* ---------- navigation ---------- */

  const moveTo = useCallback(
    (T: number) => {
      eng.target = T;
      kick();
      setIndex(mod(T, looksRef.current.length));
      setFront(mod(T, NRef.current));
      setCycle(c => c + 1);
    },
    [eng, kick]
  );
  const next = useCallback(() => moveTo(Math.round(eng.target) + 1), [eng, moveTo]);
  const prev = useCallback(() => moveTo(Math.round(eng.target) - 1), [eng, moveTo]);
  const go = (i: number) => {
    let d = mod(i - index, n);
    if (d > n / 2) d -= n;
    moveTo(Math.round(eng.target) + d);
  };
  const nav = useRef({ next, prev });
  nav.current = { next, prev };

  /* ---------- lifecycle ---------- */

  useLayoutEffect(() => {
    measure();
    kick();
    const st = stageRef.current!;
    let t = 0;
    const ro = new ResizeObserver(() => {
      window.clearTimeout(t);
      t = window.setTimeout(() => {
        measure();
        kick();
      }, 120);
    });
    ro.observe(st);
    const onVis = () => setDocHidden(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      ro.disconnect();
      window.clearTimeout(t);
      document.removeEventListener('visibilitychange', onVis);
      cancelAnimationFrame(eng.raf);
      eng.raf = 0;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A new number of looks changes the body count — re-place everything.
  useLayoutEffect(() => {
    eng.blur = [];
    measure();
    kick();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [N]);

  /* ---------- popup ("View look") ---------- */

  const lbStageRef = useRef<HTMLDivElement>(null);
  const lbModelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const flipFrom = useRef<DOMRect | null>(null);
  const closeTimer = useRef(0);
  const [lbH, setLbH] = useState(0);
  const activeLook = looks[index];
  const activeAr = activeLook?.aspect ?? 2 / 3;

  const frontFigure = () => bodyRefs.current[frontRef.current]?.querySelector('.rw-figure') ?? null;

  const openZoom = () => {
    flipFrom.current = frontFigure()?.getBoundingClientRect() ?? null;
    window.clearTimeout(closeTimer.current);
    onEngage();
    setLbH(0);
    setZoom('open');
  };

  const closeZoom = useCallback(() => {
    if (zoomRef.current !== 'open') return;
    const m = lbModelRef.current;
    const a = frontFigure()?.getBoundingClientRect();
    const fig = m?.querySelector('.rw-figure');
    if (m && a && fig && !reducedRef.current) {
      const b = fig.getBoundingClientRect();
      m.style.transform = `translate3d(${a.left - b.left}px, ${a.bottom - b.bottom}px, 0) scale(${a.height / b.height})`;
    }
    setZoom('closing');
    closeTimer.current = window.setTimeout(() => setZoom('closed'), reducedRef.current ? 0 : POPUP_MS);
    if (stageRef.current && lbStageRef.current?.parentElement?.contains(document.activeElement)) {
      stageRef.current.focus({ preventScroll: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  // Size the popup model to its stage.
  useLayoutEffect(() => {
    if (zoom !== 'open' || lbH) return;
    const st = lbStageRef.current;
    if (!st) return;
    const r = st.getBoundingClientRect();
    setLbH(Math.max(160, Math.min(r.height, r.width / activeAr)));
  }, [zoom, lbH, activeAr]);

  // FLIP: grow from her spot on the runway into the popup.
  useLayoutEffect(() => {
    if (zoom !== 'open' || !lbH) return;
    const m = lbModelRef.current;
    const fig = m?.querySelector('.rw-figure');
    const a = flipFrom.current;
    if (m && fig && a && !reduced) {
      const b = fig.getBoundingClientRect();
      m.style.transition = 'none';
      m.style.transform = `translate3d(${a.left - b.left}px, ${a.bottom - b.bottom}px, 0) scale(${a.height / b.height})`;
      void m.offsetWidth; // commit the start position before animating
      m.style.transition = '';
      m.style.transform = '';
    }
    closeRef.current?.focus({ preventScroll: true });
  }, [zoom, lbH, reduced]);

  /* ---------- look change side effects ---------- */

  const firstIndex = useRef(true);
  useEffect(() => {
    if (firstIndex.current) {
      firstIndex.current = false;
      return;
    }
    onIndexChange(index);
    setLive(`Look ${index + 1}: ${looksRef.current[index]?.title ?? ''}`);
    if (!reducedRef.current) setSweep(s => s + 1);
    closeZoom();
  }, [index, onIndexChange, closeZoom]);

  /* ---------- drag / swipe ---------- */

  const drag = useRef({
    active: false,
    dragging: false,
    x: 0,
    y: 0,
    t: 0,
    id: 0,
    samples: [] as { x: number; time: number }[],
    suppressUntil: 0,
  }).current;

  const unit = () => (eng.mode === 'ring' ? Math.max(120, 0.3 * eng.W) : Math.max(90, eng.W * 0.32 * 1.6));

  const endDrag = (clientX: number) => {
    if (!drag.dragging) {
      drag.active = false;
      return;
    }
    const s = drag.samples;
    const first = s[0];
    const last = s[s.length - 1];
    const vx = first && last && last.time > first.time ? (last.x - first.x) / (last.time - first.time) : 0;
    const dx = clientX - drag.x;
    const from = Math.round(drag.t);
    eng.dragging = false;
    drag.active = false;
    drag.dragging = false;
    setDragging(false);
    drag.suppressUntil = performance.now() + 60;

    if (eng.mode === 'classic') {
      moveTo(Math.abs(dx) > 30 || Math.abs(vx) > 0.3 ? from + (dx > 0 ? -1 : 1) : from);
    } else {
      let i = Math.round(eng.target - (vx * 160) / unit());
      if (i === from && Math.abs(vx) > 0.3) i = from + (vx > 0 ? -1 : 1);
      moveTo(clamp(i, from - 2, from + 2));
    }
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    Object.assign(drag, {
      active: true,
      dragging: false,
      x: e.clientX,
      y: e.clientY,
      t: eng.target,
      id: e.pointerId,
      samples: [{ x: e.clientX, time: performance.now() }],
    });
  };

  const onPointerMove = (e: React.PointerEvent) => {
    moveCursor(e);
    if (!drag.active || e.pointerId !== drag.id) return;
    if (e.pointerType === 'mouse' && e.buttons === 0) {
      endDrag(e.clientX);
      return;
    }
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!drag.dragging) {
      if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) {
        drag.active = false; // vertical gesture: let the page scroll
        return;
      }
      if (Math.abs(dx) > 8 && Math.abs(dx) > 1.2 * Math.abs(dy)) {
        drag.dragging = true;
        eng.dragging = true;
        setDragging(true);
        stageRef.current?.setPointerCapture(e.pointerId);
      } else {
        return;
      }
    }
    drag.samples.push({ x: e.clientX, time: performance.now() });
    if (drag.samples.length > 6) drag.samples.shift();
    eng.target = drag.t - dx / unit();
    kick();
  };

  const onPointerUp = (e: React.PointerEvent) => {
    if (e.pointerId === drag.id) endDrag(e.clientX);
  };

  // Horizontal trackpad swipes. Needs a non-passive listener to preventDefault.
  useEffect(() => {
    const st = stageRef.current;
    if (!st) return;
    let acc = 0;
    let lockUntil = 0;
    const onWheel = (ev: WheelEvent) => {
      if (Math.abs(ev.deltaX) <= Math.abs(ev.deltaY)) return;
      ev.preventDefault();
      if (performance.now() < lockUntil) return;
      acc += ev.deltaX;
      if (Math.abs(acc) > 45) {
        if (acc > 0) nav.current.next();
        else nav.current.prev();
        acc = 0;
        lockUntil = performance.now() + 520;
      }
    };
    st.addEventListener('wheel', onWheel, { passive: false });
    return () => st.removeEventListener('wheel', onWheel);
  }, []);

  const onStageKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      next();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      prev();
    }
  };

  const onBody = (a: number) => {
    const base = Math.round(eng.target);
    const k = mod(a - base + Math.floor(N / 2), N) - Math.floor(N / 2);
    if (k === 0) openZoom();
    else if (Math.abs(k) < 6) moveTo(base + k);
  };

  /* ---------- custom cursor ---------- */

  const cursorRef = useRef<HTMLSpanElement>(null);
  const cur = useRef({ x: 0, y: 0, tx: 0, ty: 0, raf: 0, on: false }).current;
  const [cursor, setCursor] = useState({ on: false, view: false, link: false });

  const cursorFrame = useRef<() => void>(() => {});
  cursorFrame.current = () => {
    const f = reducedRef.current ? 1 : 0.18;
    cur.x += (cur.tx - cur.x) * f;
    cur.y += (cur.ty - cur.y) * f;
    if (cursorRef.current) cursorRef.current.style.transform = `translate3d(${cur.x}px, ${cur.y}px, 0)`;
    cur.raf = Math.hypot(cur.tx - cur.x, cur.ty - cur.y) > 0.2 ? requestAnimationFrame(() => cursorFrame.current()) : 0;
  };
  useEffect(() => () => cancelAnimationFrame(cur.raf), [cur]);

  const moveCursor = (e: React.PointerEvent) => {
    if (!fine || e.pointerType !== 'mouse' || !stageRef.current) return;
    const r = stageRef.current.getBoundingClientRect();
    cur.tx = e.clientX - r.left;
    cur.ty = e.clientY - r.top;
    if (!cur.on) {
      cur.x = cur.tx;
      cur.y = cur.ty;
      cur.on = true;
    }
    const t = e.target as Element;
    const view = !!t.closest('[data-rw-zoom]');
    const link = !view && !!t.closest('[data-rw-hit]');
    setCursor(c => (c.on && c.view === view && c.link === link ? c : { on: true, view, link }));
    if (!cur.raf) cur.raf = requestAnimationFrame(() => cursorFrame.current());
  };

  const leaveStage = () => {
    cur.on = false;
    setCursor({ on: false, view: false, link: false });
  };

  /* ---------- autoplay ---------- */

  const blocked = !playing || dragging || hold || zoom !== 'closed' || docHidden;

  /* ---------- render ---------- */

  const leftClass = [
    'rw-left',
    playing ? 'is-playing' : '',
    playing && blocked ? 'is-held' : '',
    zoom === 'open' ? 'rw--zoom' : '',
    fine ? 'has-cursor' : '',
    dragging ? 'is-dragging' : '',
  ].join(' ');

  return (
    <div
      className={leftClass}
      onKeyDown={e => {
        if (e.key === 'Escape') closeZoom();
      }}
    >
      <div className="rw-head">
        <div className="rw-intro">
          <h2 className="rw-title rw-in-up">Try the Look.</h2>
          <p className="rw-sub rw-in-up">
            {n === 1 ? 'One look' : `${n} looks`}, styled head to toe. Tap a pin to see the piece.
          </p>
        </div>
        <span className="rw-sr" aria-live="polite" aria-atomic="true">
          {live}
        </span>
      </div>

      <div
        ref={stageRef}
        className="rw-stage rw-in-fade"
        tabIndex={0}
        role="region"
        aria-roledescription="carousel"
        aria-label="Try the Look. — use arrow keys or swipe to change look"
        onKeyDown={onStageKey}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={leaveStage}
        onClickCapture={e => {
          if (performance.now() < drag.suppressUntil) {
            e.stopPropagation();
            e.preventDefault();
          }
        }}
      >
        <div className="rw-actors">
          {Array.from({ length: N }, (_, a) => {
            const look = looks[a % n];
            const isFront = a === front;
            const hitProps = isFront ? { 'data-rw-zoom': '' } : { 'data-rw-hit': '' };
            return (
              <div
                key={a}
                ref={el => {
                  bodyRefs.current[a] = el;
                }}
                className="rw-body"
                aria-hidden={!isFront}
              >
                <span className="rw-shadow" />
                <div className="rw-figure" style={cssVars({ '--rw-ar': look.aspect ?? 2 / 3 })}>
                  <div className="rw-art">
                    <img
                      src={look.modelImage}
                      alt={isFront ? look.modelAlt : ''}
                      draggable={false}
                      loading={a < n ? 'eager' : 'lazy'}
                      decoding="async"
                    />
                    <button
                      type="button"
                      className="rw-hit"
                      {...hitProps}
                      aria-label={isFront ? `View look: ${look.title}` : `Look ${(a % n) + 1}: ${look.title}`}
                      tabIndex={isFront && still ? 0 : -1}
                      onClick={() => onBody(a)}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <span key={sweep} className={`rw-sweep ${sweep ? 'is-run' : ''}`} aria-hidden="true" />

        {fine && (
          <span
            ref={cursorRef}
            className={[
              'rw-cursor',
              cursor.on ? 'is-on' : '',
              cursor.view && !dragging ? 'is-view' : '',
              cursor.link && !dragging ? 'is-link' : '',
              dragging ? 'is-drag' : '',
            ].join(' ')}
            aria-hidden="true"
          >
            <span className="rw-cursor-in">
              <span className="rw-cursor-label rw-cursor-drag">Drag</span>
              <span className="rw-cursor-label rw-cursor-view">View</span>
            </span>
          </span>
        )}

        <span className="rw-walk" aria-hidden="true">
          <span className="rw-walk-line" style={cssVars({ '--rw-progress': ((index + 1) / n).toFixed(3) })} />
        </span>
      </div>

      <div className="rw-controls rw-in-fade">
        <button type="button" className="rw-icon rw-prev" aria-label="Previous look" onClick={prev}>
          <svg width="26" height="14" viewBox="0 0 26 14" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M25 7H1M7 1L1 7l6 6" />
          </svg>
        </button>

        <div className="rw-ticks">
          {looks.map((look, i) => {
            const isCurrent = i === index;
            return (
              <button
                key={look.id}
                type="button"
                className={`rw-tick ${i < index ? 'is-past' : ''} ${isCurrent ? 'is-run' : ''}`}
                aria-current={isCurrent ? 'true' : 'false'}
                aria-label={`Look ${i + 1}: ${look.title}`}
                onClick={() => go(i)}
              >
                <span
                  key={isCurrent ? `run-${cycle}` : 'idle'}
                  className="rw-tick-bar"
                  onAnimationEnd={e => {
                    if (isCurrent && e.animationName === 'rw-fill') next();
                  }}
                />
                <span className="rw-tick-label">
                  {pad2(i + 1)}
                  <span className="rw-tick-name">
                    {'  '}
                    {look.title}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          className="rw-icon rw-auto"
          aria-pressed={playing}
          aria-label="Autoplay"
          onClick={() => onPlayingChange(!playing)}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d={playing ? 'M6.5 4.5h3.5v15H6.5zM14 4.5h3.5v15H14z' : 'M7 4.5v15l12.5-7.5z'} />
          </svg>
        </button>

        <button type="button" className="rw-icon rw-next" aria-label="Next look" onClick={next}>
          <svg width="26" height="14" viewBox="0 0 26 14" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M1 7h24M19 1l6 6-6 6" />
          </svg>
        </button>
      </div>

      <div className={`rw-lb ${zoom === 'open' ? 'is-open' : ''}`} role="region" aria-label="View look" aria-hidden={zoom !== 'open'}>
        {zoom !== 'closed' && activeLook && (
          <>
            <div
              ref={lbStageRef}
              className="rw-lb-stage"
              onClick={e => {
                if (e.target === e.currentTarget) closeZoom();
              }}
            >
              {lbH > 0 && (
                <div ref={lbModelRef} className="rw-lb-model" style={cssVars({ '--rw-model-h': `${lbH}px` })}>
                  <span className="rw-shadow" />
                  <div className="rw-figure" style={cssVars({ '--rw-ar': activeAr })}>
                    <div className="rw-art">
                      <img src={activeLook.modelImage} alt={activeLook.modelAlt} draggable={false} decoding="async" />
                      <div className="rw-pins">
                        {activeItems.map(({ def, product }, i) => (
                          <button
                            key={def.key}
                            type="button"
                            className={`rw-pin ${hotKey === def.key ? 'is-hot' : ''}`}
                            data-tip={product.name}
                            style={cssVars({ left: `${def.pin.x}%`, top: `${def.pin.y}%`, '--pi': i + 1 })}
                            aria-label={`${i + 1}: ${product.name}`}
                            onClick={() => onPin(def.key)}
                          >
                            <span className="rw-pin-dot">{i + 1}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
            <div className="rw-lb-top">
              <p className="rw-lb-cap">
                <span className="rw-lb-kicker">Look {pad2(index + 1)}</span>
                <span className="rw-lb-name">{activeLook.title}</span>
              </p>
              <button ref={closeRef} type="button" className="rw-lb-close" aria-label="Close" onClick={closeZoom}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
                  <path d="M5 5l14 14M19 5L5 19" />
                </svg>
              </button>
            </div>
            <p className="rw-lb-hint">Tap a dot to shop the piece</p>
          </>
        )}
      </div>
    </div>
  );
};

export default RunwayStage;
