import { useState, useEffect } from "react";
import Icon from "../data/icons.jsx";

// Home-page notice popup — a carousel of notices set in Admin → Content.
// Each notice: { id, on, image, title, body, link, createdAt }. image optional
// poster; title/body optional; link is a tab key ("news") or a full https URL.
// The top-left X closes it for now (reappears next visit); "Don't show again
// today" hides the whole popup for 24h. A notice auto-stops 5 days after it's
// set. The 24h dismissal is keyed to the current set of notices, so adding or
// editing one makes the popup show again.
const DAY = 24 * 60 * 60 * 1000;
const WINDOW = 5 * DAY;
function hashStr(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h.toString(36);
}

export default function Popup({ notices, onGo }) {
  const active = (notices || []).filter((n) => n && n.on !== false && (n.image || n.title || n.body) && !(n.createdAt && Date.now() - n.createdAt >= WINDOW));
  const key = active.length ? "ktn_popups_" + hashStr(active.map((n) => (n.image || "") + "|" + (n.title || "") + "|" + (n.body || "")).join("~")) : "";

  const [show, setShow] = useState(false);
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    if (!active.length) { setShow(false); return; }
    let dismissed = 0;
    try { dismissed = Number(localStorage.getItem(key)) || 0; } catch (e) { /* ignore */ }
    setShow(Date.now() - dismissed > DAY);
    setIdx(0);
  }, [key, active.length]);

  if (!show || !active.length) return null;

  const n = active[Math.min(idx, active.length - 1)];
  const multi = active.length > 1;

  function closeTemp(e) { if (e) e.stopPropagation(); setShow(false); }
  function closeForDay(e) { if (e) e.stopPropagation(); try { localStorage.setItem(key, String(Date.now())); } catch (e) { /* ignore */ } setShow(false); }
  function go() {
    const link = (n.link || "").trim();
    if (!link) return;
    setShow(false);
    if (/^https?:\/\//i.test(link)) { try { window.open(link, "_blank", "noopener"); } catch (e) { /* ignore */ } }
    else if (onGo) onGo(link);
  }
  function step(e, d) { if (e) e.stopPropagation(); setIdx((i) => (i + d + active.length) % active.length); }

  const clickable = !!(n.link && n.link.trim());
  const hasText = !!(n.title || n.body);
  const arrowBtn = { background: "rgba(255,255,255,.92)", border: "1px solid var(--line)", borderRadius: "50%", width: 30, height: 30, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" };

  return (
    <div onClick={closeTemp} style={{ position: "fixed", inset: 0, background: "rgba(10,16,30,.5)", zIndex: 80, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div onClick={(e) => e.stopPropagation()} className="card" style={{ maxWidth: 360, width: "100%", padding: 0, overflow: "hidden", position: "relative" }}>
        <button onClick={closeTemp} aria-label="Close" style={{ position: "absolute", top: 8, left: 8, zIndex: 2, ...arrowBtn }}>
          <Icon name="x" size={16} color="#52617A" />
        </button>

        <div onClick={clickable ? go : undefined} style={{ cursor: clickable ? "pointer" : "default" }}>
          {n.image && <img src={n.image} alt={n.title || "Announcement"} draggable={false} style={{ width: "100%", display: "block" }} />}
          {hasText && (
            <div style={{ padding: 20 }}>
              {!n.image && <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: ".5px", color: "var(--azure)", marginBottom: 6 }}>ANNOUNCEMENT</div>}
              {n.title && <h3 style={{ fontFamily: "'Plus Jakarta Sans',sans-serif", fontSize: 18, fontWeight: 800, color: "var(--ink)", margin: "0 0 8px" }}>{n.title}</h3>}
              {n.body && <p className="para" style={{ margin: 0, whiteSpace: "pre-wrap" }}>{n.body}</p>}
              {clickable && <div style={{ marginTop: 12, color: "var(--azure)", fontWeight: 700, fontSize: 13, display: "inline-flex", alignItems: "center", gap: 4 }}>Learn more <Icon name="chev" size={14} color="#2F6BFF" sw={2.6} /></div>}
            </div>
          )}
          {n.image && !hasText && clickable && (
            <div style={{ padding: "11px 16px", color: "var(--azure)", fontWeight: 700, fontSize: 13, display: "flex", alignItems: "center", justifyContent: "center", gap: 4 }}>Learn more <Icon name="chev" size={14} color="#2F6BFF" sw={2.6} /></div>
          )}
        </div>

        {multi && (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 14, padding: "6px 12px" }}>
            <button onClick={(e) => step(e, -1)} aria-label="Previous" style={arrowBtn}><span style={{ display: "inline-flex", transform: "rotate(180deg)" }}><Icon name="chev" size={15} color="#52617A" sw={2.4} /></span></button>
            <div style={{ display: "inline-flex", gap: 6 }}>
              {active.map((_, i) => <span key={i} onClick={(e) => { e.stopPropagation(); setIdx(i); }} style={{ width: 7, height: 7, borderRadius: "50%", background: i === idx ? "var(--azure)" : "var(--line)", cursor: "pointer" }} />)}
            </div>
            <button onClick={(e) => step(e, 1)} aria-label="Next" style={arrowBtn}><Icon name="chev" size={15} color="#52617A" sw={2.4} /></button>
          </div>
        )}

        <div style={{ padding: "9px 12px", borderTop: "1px solid var(--line)", textAlign: "center" }}>
          <button onClick={closeForDay} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--inkSoft)", fontSize: 12.5, fontWeight: 600 }}>Don't show again today</button>
        </div>
      </div>
    </div>
  );
}
