import React, {useState} from 'react';
const fallbacks = [
 'https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=900&q=85',
 'https://images.unsplash.com/photo-1578681994506-b8f463449011?auto=format&fit=crop&w=900&q=85',
 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=85',
 'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=900&q=85'
];
export function fallbackImage(index=0){return fallbacks[index % fallbacks.length];}
export default function ProductImage({src,name,index=0,className=''}){
 const [failed,setFailed]=useState(false);
 return <img className={className} src={!failed && src ? src : fallbackImage(index)} alt={name || 'StyleLuxe clothing'} onError={()=>setFailed(true)} loading="lazy"/>;
}
