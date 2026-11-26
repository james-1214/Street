import React, { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowRight, ChevronDown, Grid2X2, List, Search, SlidersHorizontal, Heart, X } from "lucide-react";
import Header from "../../components/Header";
import Footer from "../../components/Footer";
import ProductImage from "../../components/ProductImage";
import CartDrawer from "../../components/CartDrawer";
import { api } from "../../lib/api";
import "./shop.css";

const money = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const slugify = (s = "") => String(s).toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const categoryName = (p) => typeof p.category === "string" ? p.category : p.category?.name || "Uncategorized";
const categorySlug = (p) => typeof p.category === "object" ? p.category?.slug || slugify(p.category?.name) : slugify(p.category);

export default function ShopPage() {
  const { slug } = useParams();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sort, setSort] = useState("newest");
  const [layout, setLayout] = useState("grid");
  const [search, setSearch] = useState("");
  const [minPrice, setMinPrice] = useState(0);
  const [maxPrice, setMaxPrice] = useState(10000);
  const [sizes, setSizes] = useState([]);
  const [colors, setColors] = useState([]);
  const [discounts, setDiscounts] = useState([]);
  const [cart, setCart] = useState(() => {
    try { return JSON.parse(localStorage.getItem("streetrage-shop-cart") || "[]"); } catch { return []; }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [selectedSize, setSelectedSize] = useState("M");
  const [toast, setToast] = useState("");
  const [headerSearchOpen, setHeaderSearchOpen] = useState(false);
  const [wishes, setWishes] = useState([]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([api("/products?limit=100"), api("/categories")])
      .then(([p, c]) => {
        if (!active) return;
        setProducts(p.data?.products || p.data?.items || []);
        setCategories(c.data?.categories || []);
        setError("");
      })
      .catch((e) => active && setError(e.message || "Unable to load products."))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);

  useEffect(() => { localStorage.setItem("streetrage-shop-cart", JSON.stringify(cart)); }, [cart]);
  useEffect(() => {
    const openBag = () => setCartOpen(true);
    document.addEventListener("streetrage:cart", openBag);
    return () => document.removeEventListener("streetrage:cart", openBag);
  }, []);

  const currentCategory = categories.find(c => c.slug === slug) || null;
  const categoryProducts = useMemo(() => {
    if (!slug) return products;
    return products.filter(p => categorySlug(p) === slug || slugify(categoryName(p)) === slug);
  }, [products, slug]);

  const visible = useMemo(() => {
    let list = categoryProducts.filter(p => {
      const term = `${p.name} ${p.description || ""} ${categoryName(p)}`.toLowerCase();
      const original = Number(p.compareAtPrice || p.originalPrice || 0);
      const discount = original > Number(p.price) ? Math.round((original - Number(p.price)) / original * 100) : 0;
      return term.includes(search.toLowerCase()) &&
        Number(p.price || 0) >= minPrice && Number(p.price || 0) <= maxPrice &&
        (!sizes.length || sizes.some(s => (p.sizes || []).includes(s))) &&
        (!colors.length || colors.some(c => (p.colors || []).map(x => String(x).toLowerCase()).includes(c.toLowerCase()))) &&
        (!discounts.length || discounts.some(d => discount >= d));
    });
    if (sort === "price-low") list = [...list].sort((a,b) => a.price-b.price);
    if (sort === "price-high") list = [...list].sort((a,b) => b.price-a.price);
    if (sort === "popular") list = [...list].sort((a,b) => (b.reviewCount||0)-(a.reviewCount||0));
    if (sort === "newest") list = [...list].sort((a,b) => new Date(b.createdAt||0)-new Date(a.createdAt||0));
    return list;
  }, [categoryProducts, search, minPrice, maxPrice, sizes, colors, discounts, sort]);

  const count = cart.reduce((n, item) => n + item.quantity, 0);
  const addToBag = (product, size = "M") => {
    if (Number(product.stock || 0) < 1) { setToast("This product is currently out of stock."); return; }
    if (cart.length && !cart.some(x => x._id === product._id)) {
      setToast("This store currently supports one product per order. Finish your current bag first.");
      return;
    }
    setCart(old => {
      const found = old.find(x => x._id === product._id && x.selectedSize === size);
      return found
        ? old.map(x => x._id === product._id && x.selectedSize === size ? { ...x, quantity: Math.min(20, x.quantity + 1) } : x)
        : [...old, { ...product, lineId: `${product._id}-${size}`, selectedSize: size, quantity: 1 }];
    });
    setSelected(null);
    setToast(`${product.name} added to your bag.`);
    setCartOpen(true);
    window.setTimeout(() => setToast(""), 2600);
  };
  const updateQty = (id, delta) => setCart(old => old.map(x => (x.lineId || x._id) === id ? { ...x, quantity: Math.max(1, Math.min(20, x.quantity + delta)) } : x));
  const removeItem = (id) => setCart(old => old.filter(x => (x.lineId || x._id) !== id));
  const toggle = (list, setList, value) => setList(old => old.includes(value) ? old.filter(x => x !== value) : [...old, value]);
  const clearFilters = () => { setSearch(""); setMinPrice(0); setMaxPrice(10000); setSizes([]); setColors([]); setDiscounts([]); };

  return <div className="sr-shop-page">
    <Header cartCount={count} onSearch={setSearch} searchOpen={headerSearchOpen} setSearchOpen={setHeaderSearchOpen} />
    <div className="sr-shop-breadcrumb"><Link to="/">HOME</Link><span>/</span><Link to="/shop">COLLECTIONS</Link><span>/</span><b>{currentCategory?.name?.toUpperCase() || "ALL PRODUCTS"}</b></div>
    <section className="sr-shop-hero">
      <div className="sr-shop-hero-copy"><span className="sr-shop-kicker">/ {currentCategory ? "CATEGORY EDIT" : "ALL PRODUCTS"}</span><h1>{currentCategory ? currentCategory.name : <>ALL <em>PRODUCTS</em></>}</h1><p>{currentCategory?.description || "Explore the complete STREETRAGE collection. Find your fit. Own your street."}</p><i /></div>
      <div className="sr-shop-hero-art"><span>SR</span><img src="/assets/lifestyle/hero-01-hoodie-model.jpg" alt="STREETRAGE collection campaign"/></div>
    </section>

    <main className="sr-shop-layout">
      <aside className="sr-shop-filters">
        <div className="sr-filter-heading"><SlidersHorizontal size={17}/><strong>FILTERS</strong><button onClick={clearFilters}>CLEAR</button></div>
        <details open><summary>CATEGORY <ChevronDown size={15}/></summary>
          <label className="sr-check"><input type="radio" checked={!slug} onChange={() => window.location.assign("/shop")}/> All Products <span>({products.length})</span></label>
          {categories.map(c => <label className="sr-check" key={c._id}><input type="radio" checked={slug === c.slug} onChange={() => window.location.assign(`/collections/${c.slug}`)}/>{c.name}<span>({products.filter(p => categorySlug(p) === c.slug || slugify(categoryName(p)) === c.slug).length})</span></label>)}
        </details>
        <details open><summary>PRICE RANGE <ChevronDown size={15}/></summary>
          <div className="sr-price-inputs"><label>MIN <input type="number" min="0" value={minPrice} onChange={e=>setMinPrice(Number(e.target.value))}/></label><label>MAX <input type="number" min={minPrice} value={maxPrice} onChange={e=>setMaxPrice(Number(e.target.value))}/></label></div>
          <p className="sr-filter-note">{money(minPrice)} — {money(maxPrice)}</p>
        </details>
        <details><summary>SIZE <ChevronDown size={15}/></summary><div className="sr-filter-chips">{["XS","S","M","L","XL","XXL"].map(s=><button className={sizes.includes(s)?"active":""} key={s} onClick={()=>toggle(sizes,setSizes,s)}>{s}</button>)}</div></details>
        <details><summary>COLOUR <ChevronDown size={15}/></summary><div className="sr-color-options">{[["Black","#111"],["White","#f4f4f4"],["Red","#e5092b"],["Grey","#777"],["Olive","#65734a"],["Blue","#1454c5"]].map(([n,v])=><button key={n} title={n} className={colors.includes(n)?"active":""} style={{"--swatch":v}} onClick={()=>toggle(colors,setColors,n)}/>)}</div><p className="sr-filter-note">Colour filters apply when product colour data is available.</p></details>
        <details><summary>DISCOUNT <ChevronDown size={15}/></summary>{[10,20,40].map(n=><label className="sr-check" key={n}><input type="checkbox" checked={discounts.includes(n)} onChange={()=>toggle(discounts,setDiscounts,n)}/>{n}% and above</label>)}</details>
      </aside>

      <section className="sr-shop-results">
        <div className="sr-shop-toolbar"><div><span className="sr-shop-kicker">THE COMPLETE DROP</span><h2>{currentCategory?.name || "ALL PRODUCTS"} <small>({visible.length})</small></h2></div><div className="sr-shop-tools"><label className="sr-shop-search"><Search size={15}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search products"/></label><label className="sr-sort">SORT BY <select value={sort} onChange={e=>setSort(e.target.value)}><option value="newest">Newest first</option><option value="popular">Popularity</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option></select></label><button className={layout==="grid"?"selected":""} onClick={()=>setLayout("grid")} aria-label="Grid view"><Grid2X2 size={17}/></button><button className={layout==="list"?"selected":""} onClick={()=>setLayout("list")} aria-label="List view"><List size={17}/></button></div></div>
        {error && <div className="sr-shop-error">{error}</div>}
        {loading ? <div className="sr-shop-empty">LOADING THE DROP…</div> : visible.length ? <div className={`sr-shop-grid ${layout==="list"?"is-list":""}`}>
          {visible.map((p,i) => {
            const original = Number(p.compareAtPrice || p.originalPrice || 0);
            const discount = original > Number(p.price) ? Math.round((original-Number(p.price))/original*100) : 0;
            return <article className="sr-shop-card" key={p._id}>
              <div className="sr-shop-card-image" onClick={()=>{setSelected(p);setSelectedSize("M")}} role="button" tabIndex={0} onKeyDown={e=>e.key==="Enter"&&(setSelected(p),setSelectedSize("M"))}>
                {p.isNewArrival && <span className="sr-shop-tag">NEW</span>}{p.isBestSeller && <span className="sr-shop-tag bestseller">BESTSELLER</span>}{discount>0 && <span className="sr-shop-tag sale">SALE</span>}
                <button className="sr-shop-wish" onClick={e=>{e.stopPropagation();toggle(wishes,setWishes,p._id)}} aria-label="Wishlist"><Heart size={18} fill={wishes.includes(p._id)?"#f20d35":"none"}/></button>
                <ProductImage src={p.frontImageUrl || p.imageUrl || p.images?.[0]?.url} name={p.name} index={i}/>
              </div>
              <div className="sr-shop-card-info"><span className="sr-shop-category">{categoryName(p)}</span><button className="sr-shop-product-name" onClick={()=>{setSelected(p);setSelectedSize("M")}}>{p.name}</button><div className="sr-shop-price"><strong>{money(p.salePrice || p.price)}</strong>{original>Number(p.price)&&<del>{money(original)}</del>}{discount>0&&<b>-{discount}%</b>}</div><button className="sr-shop-add" disabled={p.stock<1} onClick={()=>addToBag(p)}>{p.stock>0?"＋ ADD TO BAG":"SOLD OUT"}</button></div>
            </article>;
          })}
        </div> : <div className="sr-shop-empty"><strong>NO PIECES FOUND</strong><p>Try adjusting your filters or browse all products.</p><button onClick={clearFilters}>CLEAR FILTERS</button></div>}
      </section>
    </main>
    <Footer/>
    {selected && <div className="sr-shop-modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&setSelected(null)}><section className="sr-shop-modal"><button className="sr-shop-modal-close" onClick={()=>setSelected(null)}><X/></button><ProductImage src={selected.frontImageUrl||selected.imageUrl} name={selected.name}/><div><span className="sr-shop-kicker">{categoryName(selected)}</span><h2>{selected.name}</h2><strong>{money(selected.salePrice||selected.price)}</strong><p>{selected.description}</p><label>SELECT SIZE<select value={selectedSize} onChange={e=>setSelectedSize(e.target.value)}>{(selected.sizes?.length?selected.sizes:["S","M","L","XL","XXL"]).map(s=><option key={s}>{s}</option>)}</select></label><button className="sr-shop-add" disabled={selected.stock<1} onClick={()=>addToBag(selected,selectedSize)}>ADD TO BAG</button></div></section></div>}
    <CartDrawer open={cartOpen} onClose={()=>setCartOpen(false)} cart={cart} onQty={updateQty} onRemove={removeItem} onCheckout={()=>{setCartOpen(false);setCheckoutOpen(true)}}/>
    {checkoutOpen && <ShopCheckout cart={cart} onClose={()=>setCheckoutOpen(false)} onSuccess={(url)=>{setCheckoutOpen(false);setCart([]);window.location.href=url;}}/>}
    {toast && <div className="sr-shop-toast">{toast}</div>}
  </div>;
}

function ShopCheckout({cart,onClose,onSuccess}){
  const [form,setForm]=useState({name:"",phone:"",email:"",shippingAddress:"",paymentMethod:"cod"});
  const [busy,setBusy]=useState(false),[error,setError]=useState("");
  async function submit(e){e.preventDefault();if(cart.length!==1){setError("Please place one product per order.");return;}setBusy(true);setError("");try{const r=await api("/orders",{method:"POST",body:{...form,productId:cart[0]._id,quantity:cart[0].quantity}});if(!r.data?.whatsappUrl)throw new Error("Order saved, but the store WhatsApp number is not configured.");onSuccess(r.data.whatsappUrl);}catch(err){setError(err.message);}finally{setBusy(false);}}
  return <div className="sr-shop-modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&onClose()}><section className="sr-shop-checkout"><button className="sr-shop-modal-close" onClick={onClose}><X/></button><span className="sr-shop-kicker">ALMOST YOURS</span><h2>Complete your order</h2><div className="sr-shop-checkout-summary"><span>{cart[0]?.name} × {cart[0]?.quantity}</span><strong>{money((cart[0]?.price||0)*(cart[0]?.quantity||0))}</strong></div><form onSubmit={submit}><label>Full name<input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label><label>Phone number<input required value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})}/></label><label>Email <small>(optional)</small><input type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></label><label>Delivery address<textarea required minLength="8" rows="3" value={form.shippingAddress} onChange={e=>setForm({...form,shippingAddress:e.target.value})}/></label><label>Payment preference<select value={form.paymentMethod} onChange={e=>setForm({...form,paymentMethod:e.target.value})}><option value="cod">Cash on delivery</option><option value="upi">UPI</option><option value="other">Other</option></select></label>{error&&<p className="sr-shop-error">{error}</p>}<button className="sr-shop-add" disabled={busy}>{busy?"PLACING ORDER…":"PLACE ORDER & OPEN WHATSAPP"}</button></form></section></div>;
}
