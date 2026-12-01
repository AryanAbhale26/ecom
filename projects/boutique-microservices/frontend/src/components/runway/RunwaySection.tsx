import React, { useCallback, useEffect, useMemo, useState } from 'react';
import useMediaQuery from '@mui/material/useMediaQuery';
import { LOOKS } from '../../data/looks';
import { resolveLookProducts } from '../../data/lookProducts';
import { useCatalog } from '../../hooks/useCatalog';
import RunwayStage from './RunwayStage';
import ProductPanel from './ProductPanel';
import { useFlash, usePrefersReducedMotion } from './utils';
import './runway.css';

/** Phone frame = 109% of the viewport height, re-latched only on real resizes (not URL-bar jitter). */
const usePhoneFrameHeight = () => {
  const [h, setH] = useState(() => Math.round(window.innerHeight * 1.09));
  useEffect(() => {
    let w = window.innerWidth;
    let vh = window.innerHeight;
    const onResize = () => {
      if (window.innerWidth !== w || Math.abs(window.innerHeight - vh) >= 160) {
        w = window.innerWidth;
        vh = window.innerHeight;
        setH(Math.round(vh * 1.09));
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return h;
};

const RunwaySection: React.FC = () => {
  const { catalog } = useCatalog();
  const reduced = usePrefersReducedMotion();
  const compact = useMediaQuery('(max-width: 749.95px)');
  const phoneFrameH = usePhoneFrameHeight();

  const [index, setIndex] = useState(0);
  const [hot, setHot] = useState<string | null>(null);
  const [reveal, setReveal] = useState<{ key: string; nonce: number } | null>(null);
  const [playing, setPlaying] = useState(!reduced);
  const [panelHover, setPanelHover] = useState(false);
  const [revealed, setRevealed] = useState(reduced);
  const [toast, flashToast] = useFlash<string>(2500);

  useEffect(() => {
    if (reduced) setPlaying(false);
  }, [reduced]);

  // Intro reveal: two frames after mount so the hidden state paints first.
  useEffect(() => {
    if (revealed) return;
    let r2 = 0;
    const r1 = requestAnimationFrame(() => {
      r2 = requestAnimationFrame(() => setRevealed(true));
    });
    return () => {
      cancelAnimationFrame(r1);
      cancelAnimationFrame(r2);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const look = LOOKS[index];
  const items = useMemo(() => (look ? resolveLookProducts(look, catalog) : []), [look, catalog]);

  const engage = useCallback(() => setPlaying(false), []);
  const onIndexChange = useCallback((i: number) => {
    setIndex(i);
    setHot(null);
  }, []);
  const onPin = useCallback(
    (key: string) => {
      engage();
      setHot(key);
      setReveal({ key, nonce: Date.now() });
    },
    [engage]
  );

  if (!look) return null;

  return (
    <section
      className={`rw ${revealed ? 'is-revealed' : ''}`}
      aria-label="Try the Look"
      style={compact ? { height: phoneFrameH } : undefined}
    >
      <div className="rw-grid">
        <RunwayStage
          looks={LOOKS}
          activeItems={items}
          hotKey={hot}
          onIndexChange={onIndexChange}
          onPin={onPin}
          playing={playing}
          onPlayingChange={setPlaying}
          hold={panelHover}
          onEngage={engage}
        />
        <aside className="rw-panel rw-in-fade" aria-label="In this look">
          <ProductPanel
            key={look.id}
            look={look}
            items={items}
            hotKey={hot}
            onHot={setHot}
            onEngage={engage}
            onHover={setPanelHover}
            compact={compact}
            onToast={flashToast}
            reveal={reveal}
          />
        </aside>
      </div>
      <div className={`rw-toast ${toast ? 'is-on' : ''}`} role="status" aria-live="polite">
        {toast}
      </div>
    </section>
  );
};

export default RunwaySection;
