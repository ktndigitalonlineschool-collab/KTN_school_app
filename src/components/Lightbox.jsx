import { useEffect, useState } from "react";
import Icon from "../data/icons.jsx";

// Full-screen image viewer. Pass the whole list of photos + the clicked index
// so the viewer can page through them with on-screen arrows (and ← / → keys)
// without closing. Clicking the dark backdrop (not the image or arrows) closes.
export default function Lightbox({ items, index = 0, onClose }) {
  const list = Array.isArray(items) ? items.filter(Boolean) : (items ? [items] : []);
  const [i, setI] = useState(index);

  useEffect(() => { setI(index); }, [index, items]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight" && list.length > 1) setI((n) => (n + 1) % list.length);
      else if (e.key === "ArrowLeft" && list.length > 1) setI((n) => (n - 1 + list.length) % list.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, list.length]);

  if (!list.length) return null;
  const photo = list[Math.min(i, list.length - 1)];
  const multi = list.length > 1;
  const step = (d) => (e) => { if (e) e.stopPropagation(); setI((n) => (n + d + list.length) % list.length); };
  const arrow = {
    position: "absolute", top: "50%", transform: "translateY(-50%)",
    background: "rgba(255,255,255,.92)", border: "none", borderRadius: "50%",
    width: 46, height: 46, display: "flex", alignItems: "center", justifyContent: "center",
    cursor: "pointer", zIndex: 2, boxShadow: "0 4px 14px rgba(0,0,0,.35)",
  };

  return (
    <div className="lbox" onClick={onClose} onContextMenu={(e) => e.preventDefault()}>
      {multi && (
        <button aria-label="Previous photo" onClick={step(-1)} style={{ ...arrow, left: 16 }}>
          <span style={{ display: "inline-flex", transform: "rotate(180deg)" }}><Icon name="chev" size={22} color="#1A2238" sw={2.5} /></span>
        </button>
      )}
      <img src={photo.src} alt={photo.cap} draggable={false} onClick={(e) => e.stopPropagation()} />
      <div style={{ color: "#fff", fontSize: 13, fontWeight: 600 }}>
        {photo.cap}{multi ? `${photo.cap ? "  ·  " : ""}${i + 1} / ${list.length}` : ""}
      </div>
      {multi && (
        <button aria-label="Next photo" onClick={step(1)} style={{ ...arrow, right: 16 }}>
          <Icon name="chev" size={22} color="#1A2238" sw={2.5} />
        </button>
      )}
    </div>
  );
}
