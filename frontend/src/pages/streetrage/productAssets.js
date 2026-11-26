const assets = {
  Hoodies: [
    "/assets/products/hoodies/sr-h001-shadow-core-hoodie.jpg",
    "/assets/products/hoodies/sr-h002-graffiti-muse-hoodie.jpg",
    "/assets/products/hoodies/sr-h003-cyber-flame-hoodie.jpg",
    "/assets/products/hoodies/sr-h004-urban-utility-hoodie.jpg",
    "/assets/products/hoodies/sr-h005-abstract-drift-hoodie.jpg",
  ],
  Tees: [
    "/assets/products/tees/sr-t001-minimal-core-tee.jpg",
    "/assets/products/tees/sr-t002-anime-drift-tee.jpg",
    "/assets/products/tees/sr-t003-chaos-script-tee.jpg",
    "/assets/products/tees/sr-t004-geo-tech-tee.jpg",
    "/assets/products/tees/sr-t005-retro-racer-tee.jpg",
  ],
  Bottoms: [
    "/assets/products/cargos/sr-c001-classic-black-cargo.jpg",
    "/assets/products/cargos/sr-c002-sand-utility-cargo.jpg",
    "/assets/products/cargos/sr-c003-tech-strap-cargo.jpg",
    "/assets/products/cargos/sr-c004-olive-combat-cargo.jpg",
    "/assets/products/cargos/sr-c005-contrast-panel-cargo.jpg",
  ],
  Outerwear: [
    "/assets/products/jackets/sr-j001-varsity-classic-jacket.jpg",
    "/assets/products/jackets/sr-j002-tech-windbreaker.jpg",
    "/assets/products/jackets/sr-j003-denim-street-jacket.jpg",
    "/assets/products/jackets/sr-j004-puffer-urban-jacket.jpg",
    "/assets/products/jackets/sr-j005-racing-moto-jacket.jpg",
  ],
};

export function categoryAsset(category, index = 0) {
  const key = String(category || "").toLowerCase();
  const normalized = key.includes("hood") ? "Hoodies"
    : key.includes("tee") || key.includes("shirt") ? "Tees"
    : key.includes("bottom") || key.includes("cargo") || key.includes("pant") ? "Bottoms"
    : key.includes("outer") || key.includes("jacket") || key.includes("wear") ? "Outerwear"
    : "Hoodies";
  const list = assets[normalized];
  return list[((Number(index) || 0) % list.length + list.length) % list.length];
}

export function productImage(product, index = 0) {
  // Never replace an actual image supplied by the backend.
  return product?.frontImageUrl || product?.imageUrl || product?.image || categoryAsset(product?.category?.name || product?.category || product?.cat || product?.categoryName, index);
}
