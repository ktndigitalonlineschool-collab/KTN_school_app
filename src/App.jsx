import { useState, useEffect, useRef } from "react";
import { Analytics } from "@vercel/analytics/react";
import Header from "./components/Header.jsx";
import Nav from "./components/Nav.jsx";
import Lightbox from "./components/Lightbox.jsx";
import PortalShell from "./components/PortalShell.jsx";
import Home from "./views/Home.jsx";
import About from "./views/About.jsx";
import Classes from "./views/Classes.jsx";
import Teachers from "./views/Teachers.jsx";
import Gallery from "./views/Gallery.jsx";
import News from "./views/News.jsx";
import Apply from "./views/Apply.jsx";
import Contact from "./views/Contact.jsx";
import Founders from "./views/Founders.jsx";
import Calendar from "./views/Calendar.jsx";
import Login from "./views/Login.jsx";
import Signup from "./views/Signup.jsx";
import Admin from "./views/Admin.jsx";
import Teacher from "./views/Teacher.jsx";
import Student from "./views/Student.jsx";
import Icon from "./data/icons.jsx";
import Mascot from "./components/Mascot.jsx";
import logo from "./assets/logo.png";
import { hasFirebase } from "./lib/firebase";
import { subscribeAuth, signOutUser, getDemoSession } from "./lib/auth";
import * as store from "./lib/store";
import { normRoll } from "./lib/util";
import { notifySchool, sendApplicantConfirmation } from "./lib/drive";
import { initGA, trackPage } from "./lib/analytics";

export default function App() {
  const [session, setSession] = useState(hasFirebase ? undefined : getDemoSession());
  const [screen, setScreen] = useState("site"); // "site" | "login" | "signup"

  useEffect(() => { initGA(); }, []);

  // Count a page view for sign-in / sign-up and for each portal (admin/teacher/
  // student). Public-site tabs are tracked inside PublicSite below.
  useEffect(() => {
    if (session === undefined) return;
    if (session && session.role) { trackPage("/portal/" + session.role, session.role + " portal"); return; }
    if (screen === "login") trackPage("/login", "Login");
    else if (screen === "signup") trackPage("/signup", "Sign up");
  }, [session, screen]);

  useEffect(() => {
    if (!hasFirebase) return;
    const unsub = subscribeAuth((s) => setSession(s));
    return unsub;
  }, []);

  if (session === undefined) return (
    <>
      <Splash />
      <Analytics />
    </>
  );

  // Signed in
  if (session) {
    const logout = async () => { await signOutUser(); setSession(null); setScreen("site"); };
    if (session.role === "pending" || session.role === "rejected" || session.role === "none" || session.role === "archived") {
      return (
        <>
          <StatusScreen role={session.role} email={session.email} uid={session.uid} onLogout={logout} />
          <Analytics />
        </>
      );
    }
    return (
      <>
        <PortalShell user={session} onLogout={logout}>
          {session.role === "admin" && <Admin />}
          {session.role === "teacher" && <Teacher user={session} />}
          {session.role === "student" && <StudentPortal session={session} onLogout={logout} />}
        </PortalShell>
        <Analytics />
      </>
    );
  }

  if (screen === "login") {
    return (
      <>
        <Login onBack={() => setScreen("site")} onSignup={() => setScreen("signup")} onLoggedIn={(u) => { setScreen("site"); setSession(u); }} />
        <Analytics />
      </>
    );
  }
  if (screen === "signup") {
    return (
      <>
        <Signup onBack={() => setScreen("login")} />
        <Analytics />
      </>
    );
  }
  return (
    <>
      <PublicSite onSignIn={() => setScreen("login")} />
      <Analytics />
    </>
  );
}

function Splash() {
  return (
    <div className="wrap" style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ textAlign: "center", opacity: 0.85 }}>
        <Mascot size={96} className="mascot-float" />
        <div style={{ marginTop: 8, fontSize: 13, color: "var(--inkSoft)", fontWeight: 600 }}>Loading…</div>
      </div>
    </div>
  );
}

function StatusScreen({ role, email, uid, onLogout }) {
  const map = {
    pending: { ic: "clock", col: "#B76A0E", tint: "#FDEEDA", title: "Waiting for approval", body: "Your registration has been received. An admin will approve your account soon, then you can sign in and see your portal." },
    rejected: { ic: "x", col: "#FF6B5E", tint: "#FCEDEC", title: "Account not approved", body: "This account wasn't approved. Please contact the school if you think this is a mistake." },
    none: { ic: "info", col: "#52617A", tint: "#EEF1F7", title: "Account not set up", body: "This account isn't linked to a role yet. To make it an admin, create a document in the Firestore “users” collection whose ID is exactly the code below, with a field role = admin." },
    archived: { ic: "heart", col: "#B76A0E", tint: "#FDEEDA", title: "With gratitude", body: "This teaching account is no longer active. Thank you for your dedication and service to KTN Digital Online School. If you think this is a mistake, please contact the school." },
  };
  const m = map[role] || map.none;
  return (
    <div className="wrap">
      <main className="content" style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div className="card" style={{ padding: 26, textAlign: "center", maxWidth: 360 }}>
          {role === "pending"
            ? <Mascot size={90} className="mascot-float" style={{ margin: "0 auto 6px" }} />
            : <div style={{ width: 60, height: 60, borderRadius: "50%", background: m.tint, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 14px" }}><Icon name={m.ic} size={30} color={m.col} sw={2} /></div>}
          <h2 style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 19, fontWeight: 800, color: "var(--ink)", margin: "0 0 8px" }}>{m.title}</h2>
          <p className="para" style={{ margin: "0 0 14px" }}>{m.body}</p>
          {email && <div style={{ fontSize: 12, color: "var(--inkSoft)", marginBottom: role === "none" ? 8 : 16 }}>Signed in as {email}</div>}
          {role === "none" && uid && (
            <div style={{ background: "var(--bg)", borderRadius: 12, padding: 12, marginBottom: 16 }}>
              <div style={{ fontSize: 10.5, color: "var(--inkSoft)", fontWeight: 700, marginBottom: 6, letterSpacing: ".4px" }}>YOUR ACCOUNT ID, use as the users document ID</div>
              <div style={{ fontFamily: "monospace", fontSize: 12.5, wordBreak: "break-all", color: "var(--ink)", marginBottom: 8 }}>{uid}</div>
              <button className="btnP" onClick={() => { try { navigator.clipboard.writeText(uid); } catch (e) { /* ignore */ } }} style={{ margin: "0 auto", padding: "8px 14px", fontSize: 12.5 }}>Copy ID</button>
            </div>
          )}
          <button className="btnGhost" onClick={onLogout} style={{ margin: "0 auto", padding: "10px 18px", fontWeight: 600 }}>Log out</button>
        </div>
      </main>
    </div>
  );
}

// One parent login can own several children. Show a "pick a child" entry page;
// choosing one opens that child's full dashboard, with a "Switch child" button
// to come back. A single-child parent goes straight to the dashboard.
function StudentPortal({ session, onLogout }) {
  const [kids, setKids] = useState(null);
  const [sel, setSel] = useState(null);
  const [todayMap, setTodayMap] = useState({}); // childId -> number of classes today
  useEffect(() => {
    let live = true;
    const ids = (session.childIds && session.childIds.length) ? session.childIds : (session.id ? [session.id] : []);
    const fallback = [{ id: session.id, name: session.name, grade: session.grade, rollNumber: session.rollNumber }];
    store.listChildren(ids).then((list) => {
      if (!live) return;
      const safe = (list && list.length) ? list : fallback;
      setKids(safe);
      setSel(safe.length === 1 ? safe[0].id : null);
    }).catch(() => { if (live) { setKids(fallback); setSel(fallback[0].id); } });
    return () => { live = false; };
  }, [session.uid]);

  // How many classes each child has today (grade timetable + their extra classes),
  // so the picker can flag who has a class without opening each child.
  useEffect(() => {
    if (!kids || kids.length < 1) return;
    let live = true;
    const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const today = DAYS[new Date().getDay()];
    const nrm = (x) => String(x || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    (async () => {
      const grades = [...new Set(kids.map((k) => k.grade).filter(Boolean))];
      const [extraTt, ...gradeTts] = await Promise.all([
        store.getTimetable("Extra Classes").catch(() => []),
        ...grades.map((g) => store.getTimetable(g).catch(() => [])),
      ]);
      const byGrade = {}; grades.forEach((g, i) => { byGrade[g] = gradeTts[i] || []; });
      const map = {};
      kids.forEach((k) => {
        if (k.status === "inactive") { map[k.id] = 0; return; }
        const rows = byGrade[k.grade] || [];
        const ne = (Array.isArray(k.extra) ? k.extra : []).map(nrm).filter(Boolean);
        const extraRows = (extraTt || []).filter((r) => { const ns = nrm(r.subject); return ns && ne.some((e) => e === ns || e.startsWith(ns) || ns.startsWith(e)); });
        map[k.id] = [...rows, ...extraRows].filter((r) => r.day === today).length;
      });
      if (live) setTodayMap(map);
    })();
    return () => { live = false; };
  }, [kids]);

  if (!kids) return <p className="para" style={{ marginTop: 20 }}>Loading…</p>;

  if (!sel) {
    return (
      <div style={{ marginTop: 6 }}>
        <h2 style={{ fontFamily: "'Plus Jakarta Sans',sans-serif", fontSize: 21, fontWeight: 800, color: "var(--ink)", margin: "0 0 4px" }}>Who's learning today?</h2>
        <p className="para" style={{ margin: "0 0 16px" }}>Choose a child to open their page. You can switch any time.</p>
        <div style={{ display: "grid", gap: 12 }}>
          {kids.map((k) => (
            <button key={k.id} onClick={() => setSel(k.id)} className="card" style={{ textAlign: "left", display: "flex", alignItems: "center", gap: 14, padding: 16, cursor: "pointer", border: "1px solid var(--line)", background: "#fff" }}>
              {k.photo
                ? <img src={k.photo} alt={k.name} style={{ width: 54, height: 54, borderRadius: 16, objectFit: "cover", flexShrink: 0 }} />
                : <div style={{ width: 54, height: 54, borderRadius: 16, background: "var(--tintBlue)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--azure)", fontFamily: "'Plus Jakarta Sans',sans-serif", fontWeight: 800, fontSize: 18, flexShrink: 0 }}>{(k.name || "?").split(" ").slice(0, 2).map((w) => w[0]).join("")}</div>}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontFamily: "'Plus Jakarta Sans',sans-serif", fontWeight: 800, fontSize: 16 }}>{k.name}</div>
                <div style={{ fontSize: 12.5, color: "var(--inkSoft)", marginTop: 2 }}>{k.grade || "—"}{(k.rollNumber || k.code) ? ` · Roll ${normRoll(k.rollNumber || k.code)}` : ""}{k.status === "inactive" ? " · not re-registered" : ""}</div>
                {k.status !== "inactive" && todayMap[k.id] > 0 && (
                  <div style={{ display: "inline-flex", alignItems: "center", gap: 5, marginTop: 7, background: "#E9F8EF", color: "#1E7A45", fontSize: 11.5, fontWeight: 800, padding: "3px 9px", borderRadius: 999 }}>
                    <Icon name="book" size={12} color="#1E9E5A" sw={2.4} /> {todayMap[k.id]} class{todayMap[k.id] === 1 ? "" : "es"} today
                  </div>
                )}
                {k.status !== "inactive" && todayMap[k.id] === 0 && (
                  <div style={{ fontSize: 11.5, color: "var(--inkSoft)", marginTop: 7 }}>No class today</div>
                )}
              </div>
              <Icon name="chev" size={18} color="#2F6BFF" sw={2.4} />
            </button>
          ))}
        </div>
        <button className="btnGhost" onClick={onLogout} style={{ marginTop: 18, padding: "10px 18px", fontWeight: 600 }}>Log out</button>
      </div>
    );
  }

  const cur = kids.find((k) => k.id === sel) || kids[0];
  const childUser = { ...session, id: cur.id, name: cur.name || session.name, grade: cur.grade || session.grade, rollNumber: cur.rollNumber || cur.code || "", role: "student" };
  return (
    <>
      {kids.length > 1 && (
        <button className="btnGhost" onClick={() => setSel(null)} style={{ marginBottom: 12, color: "var(--azure)", fontWeight: 700, fontSize: 13, display: "inline-flex", alignItems: "center", gap: 4 }}>
          <span style={{ display: "inline-flex", transform: "rotate(180deg)" }}><Icon name="chev" size={14} color="#2F6BFF" sw={2.5} /></span> Switch child
        </button>
      )}
      <Student key={cur.id} user={childUser} onLogout={onLogout} />
    </>
  );
}

function PublicSite({ onSignIn }) {
  const [tab, setTab] = useState("home");
  const [news, setNews] = useState([]);
  const [grade, setGrade] = useState("Grade 1");
  const [lightbox, setLightbox] = useState(null);
  const [site, setSite] = useState(null);
  const mainRef = useRef(null);

  useEffect(() => {
    store.listNews().then(setNews).catch(() => {});
    store.getSiteContent().then(setSite).catch(() => {});
  }, []);

  // Count a page view each time the public tab changes (Home, About, Classes…).
  useEffect(() => { trackPage(tab === "home" ? "/" : "/" + tab, tab); }, [tab]);

  function go(next) { setTab(next); if (mainRef.current) mainRef.current.scrollTop = 0; }
  async function submitApply(record) {
    await store.addApp(record);
    notifySchool(
      `New application: ${record.student || record.name || "student"} (${record.grade || "?"})`,
      `A new admission application was submitted.\n\nStudent: ${record.student || record.name || ""}\nClass: ${record.grade || ""}\nParent: ${record.parent || ""}\nMobile: ${record.phone || record.mobile || ""}\nEmail: ${record.email || ""}\n\nOpen Admin → Admissions to review and enrol.`
    );
    if (record.email) sendApplicantConfirmation({ toEmail: record.email, toName: record.parent || record.student, grade: record.grade });
  }

  // Open the image viewer on a whole list at the clicked index (enables arrows).
  const openLightbox = (items, index = 0) => setLightbox({ items, index });

  function view() {
    switch (tab) {
      case "home": return <Home news={news} site={site} onGo={go} onLightbox={openLightbox} />;
      case "about": return <About site={site} />;
      case "classes": return <Classes grade={grade} onGrade={setGrade} />;
      case "teachers": return <Teachers />;
      case "gallery": return <Gallery onLightbox={openLightbox} />;
      case "news": return <News news={news} staff={false} onPublish={() => {}} onDelete={() => {}} />;
      case "apply": return <Apply onSubmit={submitApply} site={site} />;
      case "contact": return <Contact />;
      case "founders": return <Founders site={site} />;
      case "calendar": return <Calendar site={site} />;
      default: return <Home news={news} site={site} onGo={go} onLightbox={openLightbox} />;
    }
  }

  // Bottom nav highlights Home for the extra (non-tab) pages
  const navTab = ["contact", "founders", "calendar"].includes(tab) ? "home" : tab;

  return (
    <div className="wrap">
      <Header onSignIn={onSignIn} />
      <main className="content" ref={mainRef}>{view()}</main>
      <Nav tab={navTab} staff={false} onGo={go} />
      {lightbox && <Lightbox items={lightbox.items} index={lightbox.index} onClose={() => setLightbox(null)} />}
    </div>
  );
}
