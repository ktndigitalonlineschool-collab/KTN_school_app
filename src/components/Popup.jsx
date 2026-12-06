import { useState, useEffect } from "react";
import Icon from "../data/icons.jsx";

// Home-page notice popup. Admin sets it in Admin → Content (site.popup):
//   { on, title, body, link }  where link is a tab key ("news", "apply", …)
//   or a full https:// URL. Clicking the card goes there; the X (or the
//   backdrop) closes it and hides it for 24h. The dismissal is keyed to the
//   message text, so editing the message makes it show again.
const DAY = 24 * 60 * 60 * 1000;
const WINDOW = 5 * DAY; // a notice shows for at most 5 days after it's set
function hashStr(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h.toString(36);
}

export default function Popup({ popup, onGo }) {
  const [show, setShow] = useState(false);
  const hasContent = !!(popup && popup.on && (popup.title || popup.body));
  // Stops showing 5 days after it was set, regardless of whether anyone closed it.
  const expired = !!(popup && popup.createdAt && Date.now() - popup.createdAt >= WINDOW);
  const key = hasContent ? "ktn_popup_" + hashStr((popup.title || "") + "|" + (popup.body || "")) : "";

  useEffect(() => {
    if (!hasContent || expired) { setShow(false); return; }
    let dismissed = 0;
    try { dismissed = Number(localStorage.getItem(key)) || 0; } catch (e) { /* ignore */ }
    setShow(Date.now() - dismissed > DAY);
  }, [hasContent, expired, key]);

  if (!show) return null;

  function close(e) {
    if (e) e.stopPropagation();
    try { localStorage.setItem(key, String(Date.now())); } catch (e) { /* ignore */ }
    setShow(false);
  }
  function go() {
    const link = (popup.link || "").trim();
    close();
    if (!link) return;
    if (/^https?:\/\//i.test(link)) { try { window.open(link, "_blank", "noopener"); } catch (e) { /* ignore */ } }
    else if (onGo) onGo(link);
  }
  const clickable = !!(popup.link && popup.link.trim());

  return (
    <div onClick={close} style={{ position: "fixed", inset: 0, background: "rgba(10,16,30,.5)", zIndex: 80, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div onClick={(e) => e.stopPropagation()} className="card" style={{ maxWidth: 360, width: "100%", padding: 0, overflow: "hidden", position: "relative" }}>
        <button onClick={close} aria-label="Close" style={{ position: "absolute", top: 8, right: 8, background: "rgba(255,255,255,.92)", border: "1px solid var(--line)", borderRadius: "50%", width: 30, height: 30, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", zIndex: 2 }}>
          <Icon name="x" size={16} color="#52617A" />
        </button>
        <div onClick={clickable ? go : undefined} style={{ padding: 20, cursor: clickable ? "pointer" : "default" }}>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: ".5px", color: "var(--azure)", marginBottom: 6 }}>ANNOUNCEMENT</div>
          {popup.title && <h3 style={{ fontFamily: "'Plus Jakarta Sans',sans-serif", fontSize: 18, fontWeight: 800, color: "var(--ink)", margin: "0 0 8px" }}>{popup.title}</h3>}
          {popup.body && <p className="para" style={{ margin: 0, whiteSpace: "pre-wrap" }}>{popup.body}</p>}
          {clickable && (
            <div style={{ marginTop: 12, color: "var(--azure)", fontWeight: 700, fontSize: 13, display: "inline-flex", alignItems: "center", gap: 4 }}>
              Learn more <Icon name="chev" size={14} color="#2F6BFF" sw={2.6} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
