
import React from "react";
import "./CategorySection.css";

const categories = [
  {
    name: "HOODIES",
    count: "8 Styles",
    image: "/images/category-hoodie.png",
    color: "green",
    link: "/collections/hoodies",
  },
  {
    name: "TEES",
    count: "8 Styles",
    image: "/images/category-tee.png",
    color: "orange",
    link: "/collections/tees",
  },
  {
    name: "CARGO",
    count: "7 Styles",
    image: "/images/category-cargo.png",
    color: "purple",
    link: "/collections/cargo",
  },
  {
    name: "OUTERWEAR",
    count: "7 Styles",
    image: "/images/category-jacket.png",
    color: "blue",
    link: "/collections/outerwear",
  },
];

const tickerItems = [
  "HOODIES",
  "TEES",
  "CARGO",
  "OUTERWEAR",
  "FIND YOUR FIT",
];

export default function CategorySection() {
  return (
    <section className="sr-category">

      <div className="sr-category-label">
        / 04 — SHOP BY CATEGORY
      </div>

      <h2 className="sr-category-heading">
        PICK YOUR <span>ARMOUR</span>
        <span className="sr-hanger">♧</span>
      </h2>

      <div className="sr-category-divider" />

      <div className="sr-ticker">
        <div className="sr-ticker-track">
          {[...tickerItems, ...tickerItems, ...tickerItems].map(
            (item, index) => (
              <React.Fragment key={index}>
                <span>{item}</span>
                <b>—</b>
              </React.Fragment>
            )
          )}
        </div>
      </div>

      <div className="sr-category-grid">
        {categories.map((category, index) => (
          <a
            href={category.link}
            className={`sr-category-card ${category.color}`}
            key={category.name}
          >
            <div className="sr-category-number">
              0{index + 1}
            </div>

            <div className="sr-category-icon">
              {category.name === "CARGO" ? "▥" : "♧"}
            </div>

            <div className="sr-category-image">
              <img
                src={category.image}
                alt={category.name}
                loading="lazy"
              />
            </div>

            <div className="sr-category-content">
              <h3>{category.name}</h3>
              <p>{category.count}</p>
            </div>

            <span className="sr-category-arrow">→</span>
          </a>
        ))}
      </div>

    </section>
  );
}
