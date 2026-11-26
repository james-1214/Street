import React from 'react';

import {X,Minus,Plus,Trash2,ArrowRight} from 'lucide-react';
import ProductImage from './ProductImage';
export default function CartDrawer({open,onClose,cart,onQty,onRemove,onCheckout}){
 const lineKey=x=>x.lineId||x._id;
 const total=cart.reduce((s,x)=>s+x.price*x.quantity,0);
 if(!open)return null;
 return <div className="overlay" onMouseDown={e=>e.target===e.currentTarget&&onClose()}><aside className="cart-drawer"><div className="drawer-head"><div><span className="eyebrow">YOUR SELECTION</span><h2>Shopping bag <sup>{cart.reduce((n,x)=>n+x.quantity,0)}</sup></h2></div><button className="icon-btn" onClick={onClose}><X/></button></div>{cart.length===0?<div className="empty-state"><ShoppingBagIcon/><h3>Your bag is waiting.</h3><p>Discover pieces made for everyday living.</p><button className="btn dark" onClick={onClose}>CONTINUE SHOPPING</button></div>:<><div className="cart-items">{cart.map((item,i)=><div className="cart-line" key={lineKey(item)}><ProductImage src={item.frontImageUrl||item.imageUrl} name={item.name} index={i}/><div className="cart-info"><strong>{item.name}</strong>{(item.selectedSize||item.selectedColor) && <small className="cart-size">{item.selectedSize?`SIZE: ${item.selectedSize}`:""}{item.selectedSize&&item.selectedColor?" · ":""}{item.selectedColor?`COLOUR: ${item.selectedColor}`:""}</small>}<span>₹{Number(item.price || 0).toLocaleString('en-IN')}</span><div className="qty-control"><button onClick={()=>onQty(lineKey(item),-1)}><Minus size={13}/></button><span>{item.quantity}</span><button onClick={()=>onQty(lineKey(item),1)}><Plus size={13}/></button></div></div><button className="remove-btn" onClick={()=>onRemove(lineKey(item))} aria-label="Remove"><Trash2 size={16}/></button></div>)}</div><div className="cart-bottom"><div className="subtotal"><span>Subtotal</span><strong>₹{total.toLocaleString('en-IN')}</strong></div><p>Shipping and final availability are confirmed by the store.</p><button className="btn dark full" onClick={onCheckout}>CONTINUE TO ORDER <ArrowRight size={16}/></button></div></>}</aside></div>
}
function ShoppingBagIcon(){return <div className="empty-bag">♡</div>}
