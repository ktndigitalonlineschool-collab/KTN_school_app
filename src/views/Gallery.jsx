import { useState, useEffect } from "react";
import SectionTitle from "../components/SectionTitle.jsx";
import Mascot from "../components/Mascot.jsx";
import { GALLERY } from "../data/gallery";
import * as store from "../lib/store";

// Public photo gallery. Shows the same photos as the home "Life at KTN" strip:
// the built-in set plus any images an admin adds (Firestore "gallery"). Images
// are download-deterred (no drag, no right-click save, no long-press menu) via
// the .gcard rules in index.css and the context-menu guard below.
export default function Gallery({ onLightbox }) {
  const [extra, setExtra] = useState([]);
  useEffect(() => { store.listGalleryExtra().then(setExtra).catch(() => {}); }, []);
  // Newest admin-added photos first, then the built-in set.
  const recent = [...extra].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const photos = [...recent, ...GALLERY];

  return (
    <>
      <SectionTitle eyebrow="Life at KTN" title="Photo gallery" />
      <p className="para" style={{ margin: "-6px 0 14px" }}>
        Moments from our classes, events and celebrations. Tap a photo to view it.
      </p>
      {photos.length === 0 ? (
        <div className="card" style={{ padding: 24, textAlign: "center", color: "var(--inkSoft)", fontSize: 14 }}>
          <Mascot size={70} style={{ margin: "0 auto 6px" }} />
          <div>No photos yet. Check back soon!</div>
        </div>
      ) : (
        <div className="ggrid" onContextMenu={(e) => e.preventDefault()}>
          {photos.map((p, i) => (
            <div key={i} className="gcard" onClick={() => onLightbox(photos, i)}>
              <img src={p.src} alt={p.cap || "KTN photo"} draggable={false} />
              {p.cap && <div className="cap">{p.cap}</div>}
            </div>
          ))}
        </div>
      )}
      <div style={{ height: 8 }} />
    </>
  );
}
