// Placeholder garment art (swap for real product photos later)
const shapes = {
  Hoodies: "M60 20 L40 30 L10 60 L25 80 L40 70 L40 170 L160 170 L160 70 L175 80 L190 60 L160 30 L140 20 Q100 55 60 20Z",
  Tees: "M65 20 L20 50 L35 80 L55 70 L55 165 L145 165 L145 70 L165 80 L180 50 L135 20 Q100 40 65 20Z",
  Bottoms: "M55 15 L145 15 L155 175 L108 175 L100 70 L92 175 L45 175Z",
  Outerwear: "M62 18 L30 35 L8 120 L30 125 L42 80 L42 170 L158 170 L158 80 L170 125 L192 120 L170 35 L138 18 L100 40Z",
};
export default function Garment({ cat, hue = 0 }) {
  const fills = ["#1C1E22", "#2a2d33", "#B51220", "#C5C8CE"];
  return (
    <svg viewBox="0 0 200 190" className="sr-garment" aria-hidden="true">
      <path d={shapes[cat] || shapes.Tees} fill={fills[hue % 4]} stroke="currentColor" strokeOpacity=".25" strokeWidth="1.5" />
      <rect x="88" y="62" width="24" height="12" fill="#B51220" opacity={hue === 2 ? 0 : 1} />
    </svg>
  );
}
