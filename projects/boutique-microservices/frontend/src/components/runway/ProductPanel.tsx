import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { Look } from '../../data/looks';
import { ResolvedLookProduct } from '../../data/lookProducts';
import { getSizesForCategory } from '../../config/sizes';
import { useCart } from '../../contexts/CartContext';
import { formatPrice, useEscapeKey, usePrefersReducedMotion } from './utils';

interface ProductPanelProps {
  look: Look;
  items: ResolvedLookProduct[];
  hotKey: string | null;
  onHot: (key: string | null) => void;
  onEngage: () => void;
  onHover: (hovering: boolean) => void;
  compact: boolean;
  onToast: (message: string) => void;
  /** Set by a pin click: scroll that row into view. */
  reveal: { key: string; nonce: number } | null;
}

const sizesOf = (it: ResolvedLookProduct) => getSizesForCategory(it.product.category);
const legendOf = (it: ResolvedLookProduct) =>
  it.product.category?.toLowerCase() === 'shoes' ? 'Shoe size' : 'Size';

/**
 * "In this look". Mounted with key={look.id}, so all row state resets — and the
 * row entrance replays — whenever the look changes.
 */
const ProductPanel: React.FC<ProductPanelProps> = ({
  look,
  items,
  hotKey,
  onHot,
  onEngage,
  onHover,
  compact,
  onToast,
  reveal,
}) => {
  const { addItem } = useCart();
  const reduced = usePrefersReducedMotion();
  const [open, setOpen] = useState<string[]>([]);
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState<Set<string>>(() => new Set());
  const [added, setAdded] = useState<Set<string>>(() => new Set());
  const [msg, setMsg] = useState('');
  const listRef = useRef<HTMLUListElement>(null);
  const rowRefs = useRef<Record<string, HTMLLIElement | null>>({});

  const total = useMemo(() => items.reduce((sum, { product }) => sum + Number(product.price), 0), [items]);
  const complete = items.length > 0 && items.every(it => added.has(it.def.key));
  const sizeFor = (it: ResolvedLookProduct) => selected[it.def.key] ?? sizesOf(it)?.[0];
  const pickerId = (key: string) => `picker-${look.id}-${key}`;

  const vibrate = () => {
    if (!reduced && typeof navigator.vibrate === 'function') navigator.vibrate(12);
  };
  const markAdded = (keys: string[]) => setAdded(prev => new Set([...Array.from(prev), ...keys]));
  const markTouched = (key: string) => setTouched(prev => new Set([...Array.from(prev), key]));
  const closePicker = (key: string) => setOpen(o => o.filter(k => k !== key));

  const onPlus = (it: ResolvedLookProduct) => {
    const key = it.def.key;
    if (added.has(key)) return;
    if (!sizesOf(it)) {
      addItem(it.product);
      markAdded([key]);
      onToast('Piece saved to your bag');
      vibrate();
      return;
    }
    setOpen(o => (o.includes(key) ? o.filter(k => k !== key) : compact ? [key] : [...o, key]));
  };

  const onConfirm = (it: ResolvedLookProduct) => {
    const size = sizeFor(it);
    if (!size) return;
    addItem(it.product, size);
    markTouched(it.def.key);
    markAdded([it.def.key]);
    closePicker(it.def.key);
    setMsg('');
    onToast('Piece saved to your bag');
    vibrate();
  };

  const onAddAll = () => {
    if (complete) return;
    setMsg('');
    const remaining = items.filter(it => !added.has(it.def.key));
    // Sizes are never guessed: a pre-selected size counts only once the shopper picked or confirmed it.
    const ready = remaining.filter(it => !sizesOf(it) || touched.has(it.def.key));
    const pending = remaining.filter(it => sizesOf(it) && !touched.has(it.def.key));

    if (ready.length) {
      ready.forEach(it => addItem(it.product, sizesOf(it) ? sizeFor(it) : undefined));
      markAdded(ready.map(it => it.def.key));
      ready.forEach(it => closePicker(it.def.key));
      onToast(ready.length > 1 ? 'Look saved to your bag' : 'Piece saved to your bag');
      vibrate();
    }
    if (pending.length) {
      const keys = pending.map(it => it.def.key);
      setOpen(o => (compact ? [keys[0]] : Array.from(new Set([...o, ...keys]))));
      setMsg(`Pick a size for: ${pending.map(it => it.product.name).join(', ')}`);
      if (!compact) rowRefs.current[keys[0]]?.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
    }
  };

  // Pin click → reveal the matching row.
  useEffect(() => {
    if (!reveal) return;
    const list = listRef.current;
    const card = rowRefs.current[reveal.key];
    if (!list || !card) return;
    const behavior: ScrollBehavior = reduced ? 'auto' : 'smooth';
    const lr = list.getBoundingClientRect();
    const cr = card.getBoundingClientRect();
    if (list.scrollWidth > list.clientWidth + 1) {
      list.scrollTo({ left: list.scrollLeft + cr.left - lr.left - 20, behavior });
    } else if (list.scrollHeight > list.clientHeight + 1) {
      list.scrollTo({ top: list.scrollTop + cr.top - lr.top - 12, behavior });
    } else if (cr.top < 0 || cr.bottom > window.innerHeight - 140) {
      window.scrollBy({ top: cr.top - 0.3 * window.innerHeight, behavior });
    }
  }, [reveal, reduced]);

  const sheetItem = compact ? items.find(it => it.def.key === open[0]) : undefined;
  useEscapeKey(!!sheetItem, () => sheetItem && closePicker(sheetItem.def.key));

  const renderPicker = (it: ResolvedLookProduct, sheet: boolean) => {
    const sizes = sizesOf(it)!;
    const value = sizeFor(it);
    return (
      <Picker
        key={`${it.def.key}-${sheet ? 'sheet' : 'inline'}`}
        id={pickerId(it.def.key)}
        it={it}
        sizes={sizes}
        legend={legendOf(it)}
        value={value}
        sheet={sheet}
        onChange={size => {
          setSelected(s => ({ ...s, [it.def.key]: size }));
          markTouched(it.def.key);
          onEngage();
        }}
        onConfirm={() => onConfirm(it)}
        onClose={() => closePicker(it.def.key)}
      />
    );
  };

  return (
    <div
      className="rw-panel-inner"
      onPointerEnter={e => e.pointerType === 'mouse' && onHover(true)}
      onPointerLeave={e => e.pointerType === 'mouse' && onHover(false)}
      onClickCapture={e => {
        if ((e.target as Element).closest('button, a, input, label')) onEngage();
      }}
    >
      <div className="rw-panel-head rw-in-up">
        <h3 className="rw-panel-title">In this look</h3>
        <span className="rw-label">{items.length} pieces</span>
      </div>
      <div className="rw-mhead">
        <span className="rw-mhead-title">{look.title}</span>
        <span className="rw-label">{items.length} pieces</span>
      </div>

      <ul ref={listRef} className="rw-items is-in">
        {items.map((it, i) => {
          const { def, product } = it;
          const sizes = sizesOf(it);
          const isOpen = open.includes(def.key);
          const isAdded = added.has(def.key);
          return (
            <li
              key={def.key}
              ref={el => {
                rowRefs.current[def.key] = el;
              }}
              data-rw-card={i + 1}
              style={{ '--i': i + 1 } as React.CSSProperties}
              className={`rw-item ${hotKey === def.key ? 'is-hot' : ''} ${isOpen ? 'is-picking' : ''} ${isAdded ? 'is-added' : ''}`}
              onPointerEnter={e => e.pointerType === 'mouse' && onHot(def.key)}
              onPointerLeave={e => e.pointerType === 'mouse' && onHot(null)}
            >
              {product.isNew && (
                <span className="rw-tag">
                  <span className="rw-tag-text">New</span>
                </span>
              )}
              <Link to={`/products/${product.id}`} className="rw-media" tabIndex={-1} aria-hidden="true">
                <img src={product.imageUrl} alt="" loading="lazy" decoding="async" />
                <span className="rw-num">{i + 1}</span>
              </Link>
              <div className="rw-info">
                <span className="rw-type">{product.brand || product.category}</span>
                <Link to={`/products/${product.id}`} className="rw-name">
                  {product.name}
                </Link>
                <span className="rw-price">
                  <span>{formatPrice(product.price)}</span>
                </span>
              </div>
              <button
                type="button"
                className="rw-add"
                aria-expanded={sizes && !isAdded ? isOpen : undefined}
                aria-controls={sizes && !isAdded ? pickerId(def.key) : undefined}
                aria-label={isAdded ? `Added to bag: ${product.name}` : `Add to bag: ${product.name}`}
                onClick={() => onPlus(it)}
              >
                <svg className="rw-add-plus" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" aria-hidden="true">
                  <path d="M12 4v16M4 12h16" />
                </svg>
                <svg className="rw-add-check" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4.5 12.5l5 5L19.5 7" />
                </svg>
              </button>
              {sizes && isOpen && !compact && !isAdded && renderPicker(it, false)}
            </li>
          );
        })}
      </ul>

      <div className="rw-bundle">
        <p className="rw-msg" role="status" aria-live="polite" hidden={!msg || complete}>
          {complete ? '' : msg}
        </p>
        <div className="rw-bundle-row">
          <div className="rw-bundle-copy">
            <span className="rw-bundle-title">Complete the look</span>
            <span className="rw-bundle-note">All {items.length} pieces, each at its own price</span>
          </div>
          <div className="rw-bundle-price">
            <span>{formatPrice(total)}</span>
          </div>
        </div>
        <button type="button" className={`rw-cta ${complete ? 'is-complete' : ''}`} onClick={onAddAll} aria-disabled={complete}>
          {complete ? (
            <span className="rw-cta-done">Full look in your bag</span>
          ) : (
            <>
              <span className="rw-cta-add">Add full look to bag</span>
              <span className="rw-cta-m">Add full look — {formatPrice(total)}</span>
              <svg className="rw-cta-arrow" width="22" height="12" viewBox="0 0 26 14" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M1 7h24M19 1l6 6-6 6" />
              </svg>
            </>
          )}
        </button>
      </div>

      {sheetItem &&
        sizesOf(sheetItem) &&
        !added.has(sheetItem.def.key) &&
        createPortal(
          <div className="rw rw-sheet-host">
            <button type="button" className="rw-pick-scrim" tabIndex={-1} aria-hidden="true" onClick={() => closePicker(sheetItem.def.key)} />
            {renderPicker(sheetItem, true)}
          </div>,
          document.body
        )}
    </div>
  );
};

interface PickerProps {
  id: string;
  it: ResolvedLookProduct;
  sizes: string[];
  legend: string;
  value?: string;
  sheet: boolean;
  onChange: (size: string) => void;
  onConfirm: () => void;
  onClose: () => void;
}

const Picker: React.FC<PickerProps> = ({ id, it, sizes, legend, value, sheet, onChange, onConfirm, onClose }) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    ref.current?.querySelector<HTMLInputElement>('input:checked')?.focus({ preventScroll: true });
  }, []);

  return (
    <div
      ref={ref}
      id={id}
      className={`rw-picker ${sheet ? 'is-sheet' : ''}`}
      role={sheet ? 'dialog' : undefined}
      aria-modal={sheet ? true : undefined}
      aria-label={sheet ? `Choose a size for ${it.product.name}` : undefined}
    >
      <div className="rw-picker-head">
        <img src={it.product.imageUrl} alt="" />
        <div>
          <p className="rw-picker-title">{it.product.name}</p>
          <p className="rw-picker-price">{formatPrice(it.product.price)}</p>
        </div>
        <button type="button" className="rw-picker-close" aria-label="Close" onClick={onClose}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
            <path d="M5 5l14 14M19 5L5 19" />
          </svg>
        </button>
      </div>
      <fieldset className="rw-opt">
        <legend className="rw-opt-name">{legend}</legend>
        <div className="rw-pills">
          {sizes.map(s => (
            <label key={s} className="rw-pill">
              <input type="radio" name={`${id}-size`} value={s} checked={value === s} onChange={() => onChange(s)} />
              <span className="rw-pill-label">{s}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <button type="button" className="rw-confirm" onClick={onConfirm}>
        <span>Add to bag</span>
        <span className="rw-sr"> — {it.product.name}</span>
      </button>
    </div>
  );
};

export default ProductPanel;
