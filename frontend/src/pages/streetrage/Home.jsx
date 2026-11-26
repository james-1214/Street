import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Garment from "./Garment.jsx";
import { catalog, categories, categoryLabel, inr } from "./data.js";
import { productImage } from "./productAssets.js";
import { api } from "../../lib/api.js";
import CartDrawer from "../../components/CartDrawer.jsx";
import "./streetrage.css";
// import CategorySection from "./components/CategorySection.js";
import CategorySection from "../../components/CategorySection.jsx";

gsap.registerPlugin(ScrollTrigger);

const HERO_IMG = "/assets/products/hoodies/hoodie-04.jpg";
const EDIT_IMG = "/streetrage/editorial.jpg";

function Photo({ src, alt, className }) {
  const [ok, setOk] = useState(true);
  return (
    <div className={`sr-photo ${className || ""}`}>
      {ok && <img src={src} alt={alt} onError={() => setOk(false)} loading="eager" />}
      {!ok && <div className="sr-photo-fallback"><span>{alt}</span></div>}
    </div>
  );
}

const SIZES = ["S", "M", "L", "XL", "XXL"];
const prefersReduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Only real backend photos; never invent views. Duplicated URLs are collapsed.
function getViews(p) {
  const fallback = productImage(p);
  const raw = [
    [p.frontImageUrl || p.imageUrl ? "FRONT VIEW" : "PRODUCT VIEW", p.frontImageUrl || p.imageUrl || fallback],
    ["LEFT VIEW", p.leftImageUrl],
    ["RIGHT VIEW", p.rightImageUrl],
    ["BACK VIEW", p.backImageUrl],
    ["SIDE VIEW", p.sideImageUrl],
  ];
  const seen = new Set();
  return raw.filter(([, src]) => src && !seen.has(src) && seen.add(src)).map(([label, src]) => ({ label, src }));
}

function QuickView({ product, mode = "details", onClose, onAdd, onBrowse }) {
  const views = useMemo(() => getViews(product), [product]);
  const sizes = Array.isArray(product.sizes) && product.sizes.length ? product.sizes : SIZES;
  const stock = Number(product.stock) || 0;
  const maxQty = Math.max(1, Math.min(20, stock));
  const [active, setActive] = useState(0);
  const colors = Array.isArray(product.colors) ? product.colors : [];
  const [size, setSize] = useState(null);
  const [color, setColor] = useState(colors[0] || null);
  const [qty, setQty] = useState(1);
  const [msg, setMsg] = useState(null);
  const [added, setAdded] = useState(false);
  const overlay = useRef(null), panel = useRef(null), img = useRef(null), closeBtn = useRef(null);
  const closing = useRef(false), firstImg = useRef(true), dir = useRef(1), touchX = useRef(null), timer = useRef(0);
  const opener = useRef(typeof document !== "undefined" ? document.activeElement : null);

  const requestClose = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    if (prefersReduced()) return onClose();
    gsap.to(panel.current, { scale: 0.96, opacity: 0, duration: 0.28, ease: "power2.in" });
    gsap.to(overlay.current, { opacity: 0, duration: 0.3, onComplete: onClose });
  }, [onClose]);

  const go = useCallback((d) => {
    if (views.length < 2) return;
    dir.current = d;
    setActive((i) => (i + d + views.length) % views.length);
  }, [views.length]);

  // entrance, scroll lock, focus
  useLayoutEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const from = opener.current;
    closeBtn.current?.focus();
    const ctx = gsap.context(() => {
      if (prefersReduced()) return;
      gsap.from(overlay.current, { opacity: 0, duration: 0.3 });
      gsap.from(panel.current, { scale: 0.94, opacity: 0, duration: 0.5, ease: "power3.out" });
      gsap.fromTo(".sr-qv-stage", { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)", duration: 0.9, ease: "expo.out", delay: 0.12 });
      gsap.from(".sr-qv-info > *", { x: 40, opacity: 0, stagger: 0.06, duration: 0.6, delay: 0.22, ease: "power3.out" });
    }, panel);
    return () => {
      ctx.revert();
      clearTimeout(timer.current);
      document.body.style.overflow = prev;
      from?.focus?.();
    };
  }, []);

  // keyboard: Esc, arrows, focus trap
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") { e.preventDefault(); requestClose(); }
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "Tab" && panel.current) {
        const f = panel.current.querySelectorAll('button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])');
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [requestClose, go]);

  // smooth photo transition
  useLayoutEffect(() => {
    if (firstImg.current) { firstImg.current = false; return; }
    if (prefersReduced() || !img.current) return;
    const t = gsap.fromTo(img.current, { opacity: 0, x: dir.current * 40, scale: 1.03 }, { opacity: 1, x: 0, scale: 1, duration: 0.5, ease: "power3.out" });
    return () => t.kill();
  }, [active]);

  const pick = (i) => { dir.current = i > active ? 1 : -1; setActive(i); };
  const onTouchEnd = (e) => {
    if (touchX.current == null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    touchX.current = null;
    if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
  };

  const submit = () => {
    const fail = (text) => {
      setMsg({ type: "error", text });
      if (!prefersReduced()) gsap.fromTo(".sr-qv-msg", { x: -8 }, { x: 0, duration: 0.5, ease: "elastic.out(1,.3)" });
    };
    if (stock < 1) return fail("This piece is currently unavailable.");
    if (!size) return fail("Select a size to continue.");
    if (!Number.isInteger(qty) || qty < 1 || qty > maxQty) return fail(`Choose a quantity between 1 and ${maxQty}.`);
    const res = onAdd(product, { size, color, quantity: qty });
    if (!res.ok) return fail(res.message);
    setAdded(true);
    setMsg({ type: "ok", text: "Added to your bag." });
    if (!prefersReduced()) gsap.fromTo(".sr-qv-add", { scale: 0.96 }, { scale: 1, duration: 0.6, ease: "elastic.out(1,.4)" });
    timer.current = window.setTimeout(requestClose, 500);
  };

  return (
    <div className="sr-qv" ref={overlay} onMouseDown={(e) => e.target === e.currentTarget && requestClose()}>
      <section className="sr-qv-panel" ref={panel} role="dialog" aria-modal="true" aria-label={`${product.name} ${mode === "quick" ? "quick add" : "details"}`}>
        <button className="sr-qv-close" ref={closeBtn} onClick={requestClose} aria-label="Close quick view">✕</button>
        <div className="sr-qv-gallery">
          <div className="sr-qv-stage" onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }} onTouchEnd={onTouchEnd}>
            {views.length ? <img ref={img} src={views[active].src} alt={`${product.name} — ${views[active].label.toLowerCase()}`} draggable="false" /> : <div className="sr-qv-empty">{product.name}</div>}
            {views.length > 0 && <span className="sr-qv-label">{views[active].label} · {active + 1}/{views.length}</span>}
            {views.length > 1 && (<>
              <button className="sr-qv-nav prev" onClick={() => go(-1)} aria-label="Previous view">‹</button>
              <button className="sr-qv-nav next" onClick={() => go(1)} aria-label="Next view">›</button>
            </>)}
          </div>
          {views.length > 1 && (
            <div className="sr-qv-thumbs">
              {views.map((v, i) => (
                <button key={v.src} className={i === active ? "on" : ""} onClick={() => pick(i)} aria-label={v.label} aria-current={i === active}>
                  <img src={v.src} alt="" loading="lazy" draggable="false" /><span>{v.label.replace(" VIEW", "")}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="sr-qv-info">
          <p className="sr-eyebrow">STREETRAGE / BEAT THE TREND</p>
          <h3 className="sr-qv-title">{product.name}</h3>
          <p className="sr-qv-price">{inr(product.price)}</p>
          <p className="sr-qv-desc">{product.description || "Heavyweight streetwear, cut for the street and built to last."}</p>
          <p className={`sr-qv-stock ${stock > 0 ? "in" : "out"}`}>{stock > 0 ? `${stock} in stock` : "Currently unavailable"}</p>
          {colors.length > 0 && (
            <div className="sr-qv-block">
              <span className="sr-qv-k">Colour{color ? ` — ${color}` : ""}</span>
              <div className="sr-qv-sizes" role="radiogroup" aria-label="Colour">
                {colors.map((x) => (<button key={x} role="radio" aria-checked={color === x} className={color === x ? "on" : ""} onClick={() => setColor(x)}>{x}</button>))}
              </div>
            </div>
          )}
          <div className="sr-qv-block">
            <span className="sr-qv-k">Select size</span>
            <div className="sr-qv-sizes" role="radiogroup" aria-label="Size">
              {sizes.map((x) => (<button key={x} role="radio" aria-checked={size === x} className={size === x ? "on" : ""} onClick={() => { setSize(x); setMsg(null); }}>{x}</button>))}
            </div>
          </div>
          <div className="sr-qv-buy">
            <div className="sr-qv-qty" aria-label="Quantity">
              <button onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1} aria-label="Decrease quantity">−</button>
              <output>{String(qty).padStart(2, "0")}</output>
              <button onClick={() => setQty((q) => Math.min(maxQty, q + 1))} disabled={qty >= maxQty} aria-label="Increase quantity">+</button>
            </div>
            <button className="sr-btn sr-btn-red sr-qv-add" onClick={submit} disabled={stock < 1 || added}>{added ? "ADDED ✓" : stock < 1 ? "UNAVAILABLE" : "ADD TO BAG"}</button>
          </div>
          {mode === "details" && <button type="button" className="sr-qv-browse" onClick={onBrowse}>BROWSE COLLECTION <span aria-hidden="true">↗</span></button>}
          <p className={`sr-qv-msg ${msg?.type || ""}`} role="status" aria-live="polite">{msg?.text || ""}</p>
        </div>
      </section>
    </div>
  );
}

const SEP = "—";
function Marquee({ items, dur, reverse = false, variant = "bar" }) {
  // two identical copies, each long enough to exceed the viewport; track moves -50% => seamless loop
  const run = Array.from({ length: 3 }).flatMap(() => items.flatMap((t) => [t, SEP]));
  return (
    <div className={`sr-marquee sr-marquee--${variant}${reverse ? " is-rev" : ""}`} style={{ "--dur": `${dur}s` }} aria-hidden="true">
      <div className="sr-marquee-track">
        {[0, 1].map((k) => (<div key={k}>{run.map((t, i) => <span key={i}>{t}</span>)}</div>))}
      </div>
    </div>
  );
}

const HLine = ({ children, cls = "" }) => (
  <span className={`sr-h-line ${cls}`}><span className="sr-h-in">{children}</span></span>
);

export default function Home() {
  const root = useRef(null);
  const [theme, setTheme] = useState(() => localStorage.getItem("sr-theme") || "dark");
  const [menu, setMenu] = useState(false);
  const [live, setLive] = useState({ status: "loading", items: [], message: "" });
  const [selected, setSelected] = useState(null);
  const [selectedMode, setSelectedMode] = useState("details");
  const [collectionCat, setCollectionCat] = useState(null);
  const [railPage, setRailPage] = useState(0);
  const openProduct = useCallback((p, m = "details") => { setSelectedMode(m); setSelected(p); }, []);
  const [arrivalPage, setArrivalPage] = useState(0);
  const [cart, setCart] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("sr-cart") || "[]");
      return Array.isArray(saved) ? saved.filter((x) => x && x._id && x.lineId && x.quantity > 0) : [];
    } catch { return []; }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [toast, setToast] = useState("");
  const categoryRail = useRef(null);
  const toastTimer = useRef(0);

  // Real products from the existing backend (same api() helper as App.jsx)
  useEffect(() => {
    let off = false;
    api("/products")
      .then((r) => { if (!off) { const items = r.data?.products || r.data?.items || r.data?.data?.products || []; setLive({ status: "ok", items: Array.isArray(items) ? items : [], message: "" }); } })
      .catch((e) => { if (!off) setLive({ status: "error", items: [], message: e.message }); });
    return () => { off = true; };
  }, []);

  // 30-item frontend catalogue; where the backend returns the same product (SKU or name), use its id/stock/price
  const products = useMemo(() => catalog.map((c) => {
    const b = live.items.find((x) => (x.sku && x.sku === c.sku) || String(x.name || "").toLowerCase() === c.name.toLowerCase());
    if (!b) return c;
    const stock = Number(b.stock), price = Number(b.price);
    return { ...c, _id: b._id ?? c._id, stock: Number.isFinite(stock) ? stock : c.stock, price: price > 0 ? price : c.price };
  }), [live.items]);
  // Interleave categories so the first 10 (New Collection) show a mix; the next 10 feed New Arrivals
  const ordered = useMemo(() => {
    const groups = categories.map((c) => products.filter((p) => p.category === c.name));
    const out = [];
    for (let i = 0; groups.some((g) => i < g.length); i++) groups.forEach((g) => g[i] && out.push(g[i]));
    return out;
  }, [products]);
  const collectionItems = useMemo(() => collectionCat && collectionCat !== "All" ? products.filter((p) => p.category === collectionCat) : products, [products, collectionCat]);
  const openCollection = useCallback((cat) => {
    setCollectionCat(cat);
    window.setTimeout(() => document.getElementById("collection-view")?.scrollIntoView({ behavior: prefersReduced() ? "auto" : "smooth", block: "start" }), 40);
  }, []);
  useEffect(() => { try { localStorage.setItem("sr-cart", JSON.stringify(cart)); } catch { /* storage unavailable */ } }, [cart]);

  // Same rules as App.jsx add(): one product per WhatsApp order, qty capped at 20; plus stock validation
  const addToBag = useCallback((item, { size, color, quantity }) => {
    const cap = Math.min(20, Number(item.stock) || 0);
    if (cap < 1) return { ok: false, message: "This piece is sold out." };
    if (!size) return { ok: false, message: "Select a size to continue." };
    if (cart.length && !cart.some((x) => x._id === item._id)) return { ok: false, message: "Your bag already contains another product. Complete or clear that order before adding a different piece." };
    const lineId = `${item._id}|${size}|${color || ""}`;
    const inBag = cart.reduce((n, x) => n + x.quantity, 0);
    if (inBag + quantity > cap) return { ok: false, message: `Only ${cap} available${inBag ? ` — you already have ${inBag} in your bag` : ""}.` };
    setCart((old) => old.some((x) => x.lineId === lineId)
      ? old.map((x) => x.lineId === lineId ? { ...x, quantity: x.quantity + quantity } : x)
      : [...old, { ...item, lineId, selectedSize: size, selectedColor: color, quantity }]);
    setToast(`${item.name} added to your bag`);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 2600);
    return { ok: true };
  }, [cart]);
  const bagCount = cart.reduce((n, x) => n + x.quantity, 0);

  useEffect(() => {
    if (!bagCount || prefersReduced()) return;
    const t = gsap.fromTo(".sr-cart b", { scale: 1.7 }, { scale: 1, duration: 0.55, ease: "back.out(3)" });
    return () => t.kill();
  }, [bagCount]);
  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  // Hanger sway (needs the DOM nodes that exist only after products load) + refresh triggers for new height
  useEffect(() => {
    const ctx = gsap.context(() => {
      if (!prefersReduced()) {
        gsap.utils.toArray(".sr-hanger").forEach((el, i) => {
          gsap.set(el, { transformOrigin: "50% 0%" });
          gsap.to(el, { rotate: i % 2 ? 2.2 : -2.2, duration: 2.4 + (i % 3) * 0.4, ease: "sine.inOut", repeat: -1, yoyo: true, delay: i * 0.15 });
        });
      }
    }, root);
    ScrollTrigger.refresh();
    return () => ctx.revert();
  }, [railPage]);

  // Auto-scroll the category cards visually from left to right. Pause on hover,
  // keyboard focus, drag, or reduced-motion preference; keep manual scrolling enabled.
  useEffect(() => {
    const el = categoryRail.current;
    if (!el) return;
    const groups = el.querySelectorAll(".sr-cats-group");
    if (groups.length !== 2 || prefersReduced()) return;
    let frame = 0;
    let previous = 0;
    let paused = false;
    const speed = 22; // pixels per second
    const loopWidth = groups[0].getBoundingClientRect().width + 14;
    el.scrollLeft = loopWidth;
    const pause = () => { paused = true; };
    const resume = () => { paused = false; previous = 0; };
    const tick = (time) => {
      if (previous && !paused) {
        const delta = Math.min((time - previous) / 1000, 0.05);
        el.scrollLeft -= speed * delta;
        if (el.scrollLeft <= 0) el.scrollLeft = loopWidth;
      }
      previous = time;
      frame = requestAnimationFrame(tick);
    };
    el.addEventListener("mouseenter", pause);
    el.addEventListener("mouseleave", resume);
    el.addEventListener("focusin", pause);
    el.addEventListener("focusout", resume);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("mouseenter", pause);
      el.removeEventListener("mouseleave", resume);
      el.removeEventListener("focusin", pause);
      el.removeEventListener("focusout", resume);
    };
  }, []);

  // Drag-to-scroll category cards (mouse only; touch keeps native horizontal scrolling).
  useEffect(() => {
    const el = categoryRail.current;
    if (!el) return;
    let down = false, moved = false, startX = 0, startScroll = 0;
    const onDown = (e) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      down = true;
      moved = false;
      startX = e.clientX;
      startScroll = el.scrollLeft;
    };
    const onMove = (e) => {
      if (!down) return;
      const dx = e.clientX - startX;
      if (!moved && Math.abs(dx) > 5) {
        moved = true;
        el.classList.add("is-drag");
      }
      if (moved) el.scrollLeft = startScroll - dx;
    };
    const onUp = () => {
      if (!down) return;
      down = false;
      el.classList.remove("is-drag");
      if (moved) window.setTimeout(() => { moved = false; }, 0);
    };
    const onClick = (e) => {
      if (moved) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    el.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    el.addEventListener("click", onClick, true);
    return () => {
      el.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      el.removeEventListener("click", onClick, true);
    };
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-sr-theme", theme);
    localStorage.setItem("sr-theme", theme);
  }, [theme]);

  useLayoutEffect(() => {
    const mm = gsap.matchMedia();
    const ctx = gsap.context(() => {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduce) { gsap.set(".sr-hide", { clearProps: "all" }); return; }

      // ---------- Intro timeline ----------
      const tl = gsap.timeline({ defaults: { ease: "power4.out" } });
      tl.from(".sr-announce", { yPercent: -100, duration: 0.6 })
        .from(".sr-nav", { y: -40, opacity: 0, duration: 0.7 }, "<0.1")
        .fromTo(".sr-hero-img", { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)", duration: 1.4, ease: "expo.inOut" }, 0.2)
        .from(".sr-hero-img img, .sr-hero-img .sr-photo-fallback", { scale: 1.35, duration: 1.8 }, 0.2)
        .from(".sr-h-line .sr-h-in", { yPercent: 115, duration: 1.1, stagger: 0.12 }, 0.7)
        .from(".sr-kicker", { x: -50, opacity: 0, duration: 0.8 }, 0.9)
        .from(".sr-hero-sub", { y: 40, opacity: 0, duration: 0.8 }, 1.15)
        .from(".sr-hero-cta > *", { y: 30, opacity: 0, stagger: 0.12, duration: 0.7 }, 1.3)
        .from(".sr-label", { x: (i) => (i % 2 ? 60 : -60), opacity: 0, stagger: 0.15, duration: 0.8 }, 1.4)
        .from(".sr-gfx", { scale: 0, opacity: 0, rotate: -45, stagger: 0.1, duration: 0.9, ease: "back.out(2)" }, 1.1)
        .from(".sr-scroll-cue", { opacity: 0, y: 20, duration: 0.6 }, 1.8);

      // ---------- Floating graphics ----------
      gsap.utils.toArray(".sr-gfx").forEach((el, i) => {
        gsap.to(el, { y: i % 2 ? 14 : -14, x: i % 2 ? -8 : 8, rotate: i % 2 ? 4 : -4, duration: 3 + i * 0.4, ease: "sine.inOut", repeat: -1, yoyo: true });
      });
      gsap.utils.toArray(".sr-label").forEach((el, i) => {
        gsap.to(el, { y: i % 2 ? -8 : 8, duration: 2.6 + i * 0.3, ease: "sine.inOut", repeat: -1, yoyo: true, delay: 2 });
      });

      // ---------- Scroll-linked hero ----------
      gsap.to(".sr-hero-img-inner", { scale: 1.18, yPercent: 8, ease: "none", scrollTrigger: { trigger: ".sr-hero", start: "top top", end: "bottom top", scrub: true } });
      gsap.to(".sr-hero-bg", { yPercent: 22, ease: "none", scrollTrigger: { trigger: ".sr-hero", start: "top top", end: "bottom top", scrub: true } });
      gsap.to(".sr-hero-type", { yPercent: -14, opacity: 0.2, ease: "none", scrollTrigger: { trigger: ".sr-hero", start: "55% top", end: "bottom top", scrub: true } });
      gsap.to(".sr-gfx-p", { yPercent: (i) => -30 - i * 20, ease: "none", scrollTrigger: { trigger: ".sr-hero", start: "top top", end: "bottom top", scrub: true } });

      // ---------- Section transitions ----------
      gsap.utils.toArray(".sr-reveal").forEach((el) => {
        gsap.from(el, { y: 70, opacity: 0, duration: 1, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 85%" } });
      });
      gsap.utils.toArray(".sr-split").forEach((el) => {
        gsap.from(el.querySelectorAll(".sr-h-in"), { yPercent: 115, duration: 1, stagger: 0.1, ease: "power4.out", scrollTrigger: { trigger: el, start: "top 85%" } });
      });
      gsap.from(".sr-cat", { y: 16, opacity: 0, stagger: 0.08, duration: 0.7, ease: "power3.out", scrollTrigger: { trigger: ".sr-cats", start: "top 88%" } });
      gsap.from(".sr-arrival", { y: 60, opacity: 0, stagger: 0.08, duration: 0.8, scrollTrigger: { trigger: ".sr-arrivals-grid", start: "top 80%" } });
      gsap.from(".sr-stat", { y: 40, opacity: 0, stagger: 0.12, scrollTrigger: { trigger: ".sr-stats", start: "top 85%" } });

      // Editorial parallax + clip reveal
      gsap.fromTo(".sr-edit-main", { clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0 0 0% 0)", ease: "none", scrollTrigger: { trigger: ".sr-editorial", start: "top 75%", end: "top 25%", scrub: true } });
      gsap.to(".sr-edit-main img, .sr-edit-main .sr-photo-fallback", { yPercent: 12, ease: "none", scrollTrigger: { trigger: ".sr-editorial", start: "top bottom", end: "bottom top", scrub: true } });
      gsap.to(".sr-edit-big", { xPercent: -18, ease: "none", scrollTrigger: { trigger: ".sr-editorial", start: "top bottom", end: "bottom top", scrub: true } });

      // Scroll progress indicator (transform only)
      gsap.to(".sr-progress i", { scaleX: 1, ease: "none", scrollTrigger: { start: 0, end: "max", scrub: 0.2 } });

      // Nav state on scroll
      ScrollTrigger.create({ start: 80, onUpdate: (s) => document.querySelector(".sr-nav")?.classList.toggle("is-stuck", s.scroll() > 80) });

      // Featured 3D rotate on scroll
      gsap.to(".sr-3d-obj", { rotateY: 360, ease: "none", scrollTrigger: { trigger: ".sr-featured", start: "top bottom", end: "bottom top", scrub: 1 } });
    }, root);

    // Desktop pointer only: mouse-responsive hero image + red graphics (no listeners on touch/reduced-motion)
    mm.add("(hover: hover) and (min-width: 768px) and (prefers-reduced-motion: no-preference)", () => {
      const hero = root.current.querySelector(".sr-hero");
      const img = hero.querySelector(".sr-hero-img-inner");
      const gfx = hero.querySelectorAll(".sr-gfx-c, .sr-gfx-d");
      const ix = gsap.quickTo(img, "x", { duration: 0.9, ease: "power3.out" });
      const iy = gsap.quickTo(img, "y", { duration: 0.9, ease: "power3.out" });
      const gx = gsap.quickTo(gfx, "xPercent", { duration: 1.2, ease: "power3.out" });
      const move = (e) => {
        const r = hero.getBoundingClientRect();
        const nx = (e.clientX - r.left) / r.width - 0.5, ny = (e.clientY - r.top) / r.height - 0.5;
        ix(nx * -26); iy(ny * -18); gx(nx * 60);
      };
      hero.addEventListener("pointermove", move);
      return () => hero.removeEventListener("pointermove", move);
    }, root);
    return () => { ctx.revert(); mm.revert(); };
  }, []);

  // Featured 3D pointer tilt
  const stage = useRef(null);
  const onMove = (e) => {
    const r = stage.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    gsap.to(".sr-3d-tilt", { rotateX: -y * 18, rotateZ: x * 6, duration: 0.6, ease: "power2.out" });
  };
  const onLeave = () => gsap.to(".sr-3d-tilt", { rotateX: 0, rotateZ: 0, duration: 0.9, ease: "elastic.out(1,.5)" });

  return (
    <div className="sr-root" ref={root}>
      <div className="sr-progress" aria-hidden="true"><i /></div>
      {/* 1. Announcement */}
      <div className="sr-announce">
        <span>FREE SHIPPING ABOVE ₹2,999</span><i />
        <span>DROP 04 — LIVE NOW</span><i className="sr-hide-sm" />
        <span className="sr-hide-sm">COD AVAILABLE</span>
      </div>

      {/* 2. Nav */}
      <header className="sr-nav">
        <a className="sr-logo" href="#top" aria-label="Streetrage home">
          <svg viewBox="0 0 32 32" width="28" height="28"><path d="M4 4h24v8H12v4h16v12H4v-8h16v-4H4z" fill="var(--sr-red)" /></svg>
          <b>STREET<em>RAGE</em></b>
        </a>
        <nav className={`sr-links ${menu ? "open" : ""}`}>
          {["New In", "Shop", "Collections", "Lookbook", "Journal"].map((l) => (
            <a key={l} href={`#${l.toLowerCase().replace(" ", "")}`} onClick={() => setMenu(false)}><span>{l}</span></a>
          ))}
        </nav>
        <div className="sr-actions">
          <button className="sr-icon" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label="Toggle theme">
            {theme === "dark" ? "☀" : "☾"}
          </button>
          <button className="sr-icon sr-cart" aria-label="Open shopping bag" onClick={() => setCartOpen(true)}>BAG <b>{bagCount}</b></button>
          <button className={`sr-burger ${menu ? "x" : ""}`} onClick={() => setMenu(!menu)} aria-label="Menu"><i /><i /></button>
        </div>
      </header>

      {/* 3. Hero */}
      <section className="sr-hero" id="top">
        <div className="sr-hero-bg">
          <div className="sr-grid" />
          <div className="sr-noise" />
        </div>
        <span className="sr-gfx sr-gfx-p sr-gfx-a" />
        <span className="sr-gfx sr-gfx-p sr-gfx-b" />
        <span className="sr-gfx sr-gfx-c" />
        <span className="sr-gfx sr-gfx-d" />

        <div className="sr-hero-inner">
          <div className="sr-hero-type">
            <p className="sr-kicker"><i /> AW/26 · SYSTEM OVERRIDE</p>
            <h1 className="sr-h1" aria-label="Beat the trend">
              <HLine>BEAT</HLine>
              <HLine cls="sr-outline">THE</HLine>
              <HLine cls="sr-red">TREND.</HLine>
            </h1>
            <p className="sr-hero-sub">Engineered for those who build culture, not follow it. Brutal form. Raw function. Made for the streets.</p>
            <div className="sr-hero-cta">
              <a className="sr-btn sr-btn-red" href="#shop">Shop Now <span>→</span></a>
              <a className="sr-btn sr-btn-ghost" href="#collections">Explore Collection</a>
            </div>
          </div>

          <div className="sr-hero-visual">
            <div className="sr-hero-img">
              <div className="sr-hero-img-inner"><Photo src={HERO_IMG} alt="Campaign — Drop 04" /></div>
              <div className="sr-vignette" />
            </div>
            <div className="sr-label sr-label-1"><b>N°04</b> OBSIDIAN HOODIE</div>
            <div className="sr-label sr-label-2"><b>₹3,499</b> LIMITED RUN</div>
            <div className="sr-label sr-label-3">BLR / 12.9716° N</div>
          </div>
        </div>
        <div className="sr-scroll-cue"><span>SCROLL</span><i /></div>
      </section>

      <Marquee variant="bar" dur={30} items={["STREETRAGE", "BEAT THE TREND", "OWN YOUR STREET."]} />
      <Marquee variant="red" dur={22} reverse items={["NEW DROP", "PREMIUM STREETWEAR", "BUILT TO LAST"]} />
      <Marquee variant="bar" dur={36} items={["HOODIES", "JACKETS", "T-SHIRTS", "CARGO"]} />
      <Marquee variant="outline" dur={48} reverse items={["STREETRAGE"]} />

      {/* 4. Hanger rail */}
      <section className="sr-section sr-rail-sec sr-framed-section" id="newin">
        <div className="sr-head sr-split">
          <p className="sr-eyebrow">/ 01 — New Collection</p>
          <h2 className="sr-h2"><span className="sr-h-line"><span className="sr-h-in">ON THE RAIL</span></span></h2>
        </div>
        <div className="sr-rail-wrap">
          <div className="sr-rail-bar" />
          {(() => {
            const railItems = ordered.slice(0, 10);
            const railPages = Math.ceil(railItems.length / 5);
            return <>
              <div className="sr-rail sr-rail--paged" aria-live="polite">
                {railItems.slice(railPage * 5, railPage * 5 + 5).map((p) => (
                  <article key={p._id} className="sr-hanger">
                    <button type="button" className="sr-hanger-btn" onClick={() => openProduct(p, "details")} aria-label={`View ${p.name}, ${inr(p.price)}`}>
                      <svg className="sr-hook" viewBox="0 0 60 50" width="34" height="28" aria-hidden="true"><path d="M30 0v14M30 14c-10 0-14 6-14 12M30 14c10 0 14 6 14 12M10 40L30 26l20 14" fill="none" stroke="currentColor" strokeWidth="2.5" /></svg>
                      <span className="sr-hanger-card">
                        <img src={productImage(p)} alt="" loading="lazy" decoding="async" draggable="false" />
                        {p.stock < 1 && <span className="sr-tag">Sold out</span>}
                      </span>
                      <span className="sr-hanger-name">{p.name}</span>
                      <span className="sr-hanger-price">{inr(p.price)}</span>
                    </button>
                  </article>
                ))}
              </div>
              {railPages > 1 && <div className="sr-arrivals-controls sr-rail-controls" aria-label="New collection pages">
                <span>{String(railPage * 5 + 1).padStart(2, "0")}–{String(Math.min((railPage + 1) * 5, railItems.length)).padStart(2, "0")} <i>/</i> {String(railItems.length).padStart(2, "0")}</span>
                <div>
                  <button type="button" onClick={() => setRailPage((x) => Math.max(0, x - 1))} disabled={railPage === 0} aria-label="Previous five products">&lt;</button>
                  <button type="button" onClick={() => setRailPage((x) => Math.min(railPages - 1, x + 1))} disabled={railPage >= railPages - 1} aria-label="Next five products">&gt;</button>
                </div>
              </div>}
            </>;
          })()}
        </div>
      </section>

      {/* 5. Featured 3D */}
      <section className="sr-section sr-featured" id="shop">
        <div className="sr-feat-grid">
          <div className="sr-feat-copy sr-reveal">
            <p className="sr-eyebrow">/ 02 — Featured</p>
            <h2 className="sr-h2">THE RAGE<br />HOODIE</h2>
            <p className="sr-body">600 GSM brushed fleece. Dropped shoulders. Double-layer hood. Move your cursor — it moves with you.</p>
            <ul className="sr-specs"><li><b>600</b>GSM</li><li><b>OS</b>Fit</li><li><b>04</b>Colours</li></ul>
            <a className="sr-btn sr-btn-red" href="#shop">Add to bag — {inr(3499)}</a>
          </div>
          <div className="sr-3d-stage" ref={stage} onMouseMove={onMove} onMouseLeave={onLeave}>
            <div className="sr-3d-ring" />
            <div className="sr-3d-tilt">
              <div className="sr-3d-obj">
                <div className="sr-3d-face front"><img className="sr-3d-photo" src="/assets/products/hoodies/hoodie-01.jpg" alt="The Rage Hoodie — front view" /></div>
                <div className="sr-3d-face back"><img className="sr-3d-photo" src="/assets/products/hoodies/hoodie-01.jpg" alt="The Rage Hoodie — reverse view" /></div>
              </div>
            </div>
            <span className="sr-3d-shadow" />
          </div>
        </div>
      </section>

      {/* 6. Editorial */}
      <section className="sr-editorial" id="lookbook">
        <div className="sr-edit-big" aria-hidden="true">NO RULES · NO FILTER · NO RULES ·</div>
        <div className="sr-edit-grid">
          <div className="sr-edit-main"><Photo src={EDIT_IMG} alt="Lookbook — Drop 04" /></div>
          <div className="sr-edit-copy sr-reveal">
            <p className="sr-eyebrow">/ 03 — Campaign</p>
            <h2 className="sr-h2">AFTER HOURS.<br /><span className="sr-red">NO PERMISSION.</span></h2>
            <p className="sr-body">Shot after midnight across concrete, steel and sodium light. The Drop 04 campaign is a love letter to the city that never asks you to be normal.</p>
            <a className="sr-link" href="#lookbook">View the lookbook →</a>
          </div>
        </div>
      </section>

      {/* 7. Categories — cards are rendered by CategorySection; selecting one
          opens the matching collection using the existing collection state. */}
      <CategorySection onSelectCategory={openCollection} />

      {/* 7b. Category collection (opens when a category card / Browse Collection is used) */}
      {collectionCat && (
        <section className="sr-section sr-framed-section sr-collection-section" id="collection-view" aria-label="Collection">
          <div className="sr-head">
            <p className="sr-eyebrow">/ 04 — Collection</p>
            <h2 className="sr-h2">{collectionCat === "All" ? "ALL PIECES" : categoryLabel(collectionCat).toUpperCase()}</h2>
          </div>
          <div className="sr-coll-bar">
            <div className="sr-coll-tabs" role="tablist" aria-label="Filter collection">
              {["All", ...categories.map((c) => c.name)].map((name) => (
                <button key={name} type="button" role="tab" aria-selected={collectionCat === name} className={collectionCat === name ? "on" : ""} onClick={() => setCollectionCat(name)}>{name === "All" ? "All" : categoryLabel(name)}</button>
              ))}
            </div>
            <button type="button" className="sr-coll-close" onClick={() => setCollectionCat(null)}>CLOSE ✕</button>
          </div>
          <p className="sr-coll-count" role="status">{collectionItems.length} pieces</p>
          <div className="sr-arrivals-grid sr-coll-grid">
            {collectionItems.map((p) => (
              <article key={p._id} className="sr-arrival">
                <button type="button" className="sr-arrival-img" onClick={() => openProduct(p, "details")} aria-label={`View ${p.name}`}>
                  <img className="sr-arrival-photo" src={productImage(p)} alt={p.name} loading="lazy" />
                  {p.stock < 1 && <span className="sr-tag">SOLD OUT</span>}
                  <span className="sr-arrival-view">VIEW PIECE ↗</span>
                </button>
                <button type="button" className="sr-arrival-title" onClick={() => openProduct(p, "details")}>{p.name}</button>
                <p><span>{categoryLabel(p.category)}</span><b>{inr(Number(p.price) || 0)}</b></p>
                <button type="button" className="sr-arrival-quick" disabled={p.stock < 1} onClick={() => openProduct(p, "quick")}>QUICK ADD <span>＋</span></button>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* 8. New arrivals */}
      <section className="sr-section sr-framed-section sr-arrivals-section" id="arrivals">
        <div className="sr-head sr-split">
          <p className="sr-eyebrow">/ 05 — Just landed</p>
          <h2 className="sr-h2"><span className="sr-h-line"><span className="sr-h-in">NEW ARRIVALS</span></span></h2>
        </div>
        {(() => {
          const arrivalItems = ordered.slice(10, 20);
          const pageCount = Math.ceil(arrivalItems.length / 5);
          const visibleItems = arrivalItems.slice(arrivalPage * 5, arrivalPage * 5 + 5);
          return <>
            <div className="sr-arrivals-grid" aria-live="polite">
              {visibleItems.map((p) => (
                <article key={p._id} className="sr-arrival">
                  <button type="button" className="sr-arrival-img" onClick={() => openProduct(p, "details")} aria-label={`View ${p.name}`}>
                    <img className="sr-arrival-photo" src={productImage(p)} alt={p.name} loading="lazy" />
                    <span className="sr-tag">NEW</span>
                    <span className="sr-arrival-view">VIEW PIECE ↗</span>
                  </button>
                  <button type="button" className="sr-arrival-title" onClick={() => openProduct(p, "details")}>{p.name}</button>
                  <p><span>{categoryLabel(p.category)}</span><b>{inr(Number(p.price) || 0)}</b></p>
                  <button type="button" className="sr-arrival-quick" disabled={p.stock < 1} onClick={() => openProduct(p, "quick")}>QUICK ADD <span>＋</span></button>
                </article>
              ))}
            </div>
            {pageCount > 1 && <div className="sr-arrivals-controls" aria-label="New arrivals pages">
              <span>{String(arrivalPage * 5 + 1).padStart(2, "0")}–{String(Math.min((arrivalPage + 1) * 5, arrivalItems.length)).padStart(2, "0")} <i>/</i> {String(arrivalItems.length).padStart(2, "0")}</span>
              <div>
                <button type="button" onClick={() => setArrivalPage((page) => Math.max(0, page - 1))} disabled={arrivalPage === 0} aria-label="Previous five products">‹</button>
                <button type="button" onClick={() => setArrivalPage((page) => Math.min(pageCount - 1, page + 1))} disabled={arrivalPage >= pageCount - 1} aria-label="Next five products">›</button>
              </div>
            </div>}
          </>;
        })()}
      </section>

      {/* 9. Brand story */}
      <section className="sr-section sr-story">
        <div className="sr-story-grid">
          <div className="sr-reveal">
            <p className="sr-eyebrow">/ 06 — The brand</p>
            <h2 className="sr-h2">BUILT IN<br />THE STREETS.</h2>
          </div>
          <div className="sr-reveal">
            <p className="sr-body sr-body-lg">Streetrage started with one belief: trends are borrowed, identity is built. Every piece is cut heavy, finished raw and made to outlast the season it launched in.</p>
            <div className="sr-stats">
              <div className="sr-stat"><b>2021</b><span>Founded</span></div>
              <div className="sr-stat"><b>60+</b><span>Drops shipped</span></div>
              <div className="sr-stat"><b>100%</b><span>Heavyweight cotton</span></div>
            </div>
          </div>
        </div>
      </section>

      {/* 10. Newsletter */}
      <section className="sr-news">
        <div className="sr-news-in sr-reveal">
          <h2 className="sr-h2">JOIN THE RIOT.</h2>
          <p className="sr-body">First access to drops, restocks and private sales.</p>
          <form onSubmit={(e) => { e.preventDefault(); e.target.reset(); }}>
            <input type="email" required placeholder="YOUR EMAIL" aria-label="Email" />
            <button className="sr-btn sr-btn-red" type="submit">Subscribe</button>
          </form>
        </div>
      </section>

      {/* 11. Footer */}
      <footer className="sr-footer" id="journal">
        <div className="sr-foot-grid">
          <div><div className="sr-logo"><b>STREET<em>RAGE</em></b></div><p>BEAT THE TREND.</p></div>
          <div><h4>Shop</h4><a href="#shop">New In</a><a href="#shop">Hoodies</a><a href="#shop">Tees</a><a href="#shop">Bottoms</a></div>
          <div><h4>Help</h4><a href="#top">Shipping</a><a href="#top">Returns</a><a href="#top">Size guide</a><a href="#top">Contact</a></div>
          <div><h4>Follow</h4><a href="#top">Instagram</a><a href="#top">YouTube</a><a href="#top">X</a></div>
        </div>
        <div className="sr-foot-bot"><span>© 2026 STREETRAGE. ALL RIGHTS RESERVED.</span><span>MADE IN INDIA</span></div>
        <div className="sr-foot-giant" aria-hidden="true">STREETRAGE</div>
      </footer>
      {selected && <QuickView
        key={`${selected._id}-${selectedMode}`}
        product={selected}
        mode={selectedMode}
        onClose={() => setSelected(null)}
        onAdd={addToBag}
        onBrowse={() => {
          const cat = selected.category;
          setSelected(null);
          openCollection(cat);
        }}
      />}
      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} cart={cart} onQty={(id, delta) => setCart(old => { const line = old.find(x => x.lineId === id); if (!line) return old; const others = old.filter(x => x.lineId !== id).reduce((n, x) => n + x.quantity, 0); const cap = Math.min(20, Number(line.stock) || 20) - others; return old.map(x => x.lineId === id ? { ...x, quantity: Math.max(1, Math.min(cap, x.quantity + delta)) } : x); })} onRemove={(id) => setCart(old => old.filter(item => item.lineId !== id))} onCheckout={() => { setCartOpen(false); setCheckoutOpen(true); }} />
      {checkoutOpen && <StreetrageCheckout cart={cart} onClose={() => setCheckoutOpen(false)} onSuccess={(url) => { setCheckoutOpen(false); setCart([]); window.location.assign(url); }} />}
      {toast && <div className="sr-toast" role="status">✓ {toast}</div>}
    </div>
  );
}


function StreetrageCheckout({ cart, onClose, onSuccess }) {
  const [form, setForm] = useState({ name: "", phone: "", email: "", shippingAddress: "", paymentMethod: "cod" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [complete, setComplete] = useState(false);
  const item = cart[0];
  const totalQty = cart.reduce((n, x) => n + x.quantity, 0);
  async function submit(e) {
    e.preventDefault();
    if (!item) return setError("Your bag is empty.");
    if (cart.some((x) => x._id !== item._id)) return setError("Please place one product per WhatsApp order.");
    setBusy(true); setError("");
    try {
      const response = await api("/orders", { method: "POST", body: { ...form, productId: item._id, quantity: totalQty } });
      const url = response.data?.whatsappUrl;
      if (!url) throw new Error("Order saved, but the WhatsApp link was not returned. Please contact the store.");
      setComplete(true);
      window.setTimeout(() => onSuccess(url), 900);
    } catch (err) { setError(err.message || "Unable to place your order."); }
    finally { setBusy(false); }
  }
  return (
    <div className="sr-checkout-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <section className="sr-checkout-panel" role="dialog" aria-modal="true" aria-labelledby="sr-checkout-title">
        <button type="button" className="sr-qv-close" onClick={onClose} aria-label="Close checkout">✕</button>
        <p className="sr-eyebrow">STREETRAGE / ALMOST YOURS</p>
        <h2 id="sr-checkout-title">Complete your order</h2>
        {complete ? <div className="sr-checkout-success"><h3>Your order is ready.</h3><p>Opening WhatsApp so you can send the order to the store.</p></div> : <>
          <div className="sr-checkout-summary"><span>{item?.name} × {totalQty}</span><strong>{inr(cart.reduce((n, x) => n + (Number(x.price) || 0) * x.quantity, 0))}</strong></div>
          <form onSubmit={submit} className="sr-checkout-form">
            <label>Full name<input required minLength="2" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></label>
            <label>Phone number<input required inputMode="tel" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="9876543210" /></label>
            <label>Email (optional)<input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></label>
            <label>Delivery address<textarea required minLength="8" rows="3" value={form.shippingAddress} onChange={e => setForm({ ...form, shippingAddress: e.target.value })} /></label>
            <label>Payment preference<select value={form.paymentMethod} onChange={e => setForm({ ...form, paymentMethod: e.target.value })}><option value="cod">Cash on delivery</option><option value="upi">UPI (confirm with store)</option><option value="other">Other (confirm with store)</option></select></label>
            {error && <p className="sr-checkout-error" role="alert">{error}</p>}
            <button className="sr-btn sr-btn-red" type="submit" disabled={busy}>{busy ? "PLACING ORDER…" : "PLACE ORDER & OPEN WHATSAPP"}</button>
          </form>
        </>}
      </section>
    </div>
  );
}
