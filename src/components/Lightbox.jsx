import { useEffect } from "react";

export default function Lightbox({ photo, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (!photo) return null;
  return (
    <div className="lbox" onClick={onClose} onContextMenu={(e) => e.preventDefault()}>
      <img src={photo.src} alt={photo.cap} draggable={false} />
      <div style={{ color: "#fff", fontSize: 13, fontWeight: 600 }}>{photo.cap}</div>
    </div>
  );
}
