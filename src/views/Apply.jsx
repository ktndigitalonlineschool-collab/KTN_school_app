import { useState } from "react";
import Icon from "../data/icons.jsx";
import SectionTitle from "../components/SectionTitle.jsx";
import StudentFields, { EMPTY_STUDENT } from "../components/StudentFields.jsx";
import Mascot from "../components/Mascot.jsx";

// The single admission form. Collects the full registration up front so the
// student record is complete on Accept. (After login, a parent can update only
// a few contact fields; identity fields stay frozen.)
// Admissions window: the Apply form stays closed until this date (local time),
// then it reopens by itself. Set APPLY_REOPEN to a past date to open immediately.
const APPLY_REOPEN = "2027-01-01";          // reopens in January 2027
const APPLY_REOPEN_LABEL = "January 2027";  // shown to parents on the closed screen
function applyClosed() {
  try { return new Date() < new Date(APPLY_REOPEN + "T00:00:00"); } catch (e) { return false; }
}

export default function Apply({ onSubmit }) {
  const [f, setF] = useState(EMPTY_STUDENT);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [lastName, setLastName] = useState("");

  async function submit() {
    const need = [];
    if (!f.name.trim()) need.push("full name");
    if (!f.gender) need.push("gender");
    if (!f.dob) need.push("date of birth");
    if (!f.grade) need.push("class");
    if (!f.mobile.trim()) need.push("mobile number");
    if (!f.email.trim()) need.push("email address");
    if (!f.fatherName.trim() && !f.motherName.trim()) need.push("a parent's name");
    if (need.length) { setErr("Please fill in: " + need.join(", ") + "."); return; }
    setErr(""); setBusy(true);
    try {
      await onSubmit({
        ...f,
        name: f.name.trim(),
        student: f.name.trim(),
        parent: (f.fatherName || f.motherName || "").trim(),
        phone: f.mobile.trim(),
        message: f.comments.trim(),
        date: new Date().toISOString(),
      });
      setLastName(f.name.trim());
      setF(EMPTY_STUDENT);
      setDone(true);
    } finally { setBusy(false); }
  }

  if (done) {
    return (
      <div style={{ paddingTop: 30, textAlign: "center" }}>
        <Mascot size={96} className="mascot-float" style={{ margin: "0 auto 12px" }} />
        <h2 style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 21, fontWeight: 800, color: "var(--ink)", margin: "0 0 8px" }}>Application received</h2>
        <p className="para" style={{ maxWidth: 320, margin: "0 auto 14px" }}>
          Thank you! Our volunteer team will review {lastName}'s application. Once accepted, you'll get an email with a link to set your password and sign in. Remember, KTN is completely free.
        </p>
        <div className="card" style={{ maxWidth: 340, margin: "0 auto 22px", padding: 14, background: "var(--tintAmber)", border: "none", textAlign: "left" }}>
          <div style={{ fontSize: 13, fontWeight: 800, color: "#8A5A12", marginBottom: 4 }}>📩 Please check your Spam folder</div>
          <div style={{ fontSize: 12.5, color: "#6B4409", lineHeight: 1.5 }}>
            Our emails (confirmation, welcome, and the "set your password" link) may land in <b>Spam / Junk</b> at first. If you find one there, please open it and tap <b>"Not spam"</b> so future emails reach your inbox.
          </div>
        </div>
        <button className="btnP" onClick={() => setDone(false)} style={{ margin: "0 auto" }}>Submit another application</button>
      </div>
    );
  }

  if (applyClosed()) {
    return (
      <>
        <SectionTitle eyebrow="Admissions" title="Applications closed" />
        <div className="card" style={{ padding: 26, textAlign: "center" }}>
          <Mascot size={92} style={{ margin: "0 auto 10px" }} />
          <h3 style={{ fontFamily: "'Plus Jakarta Sans',sans-serif", fontWeight: 800, fontSize: 20, margin: "4px 0 10px" }}>Admissions are closed for now</h3>
          <p className="para" style={{ margin: "0 auto 10px", maxWidth: 380 }}>
            Thank you for your interest in KTN Digital Online School! New admissions are paused at the moment and will reopen in <b>{APPLY_REOPEN_LABEL}</b>.
          </p>
          <p className="para" style={{ margin: "0 auto", maxWidth: 380, fontSize: 13, color: "var(--inkSoft)" }}>
            Please check back then. For any questions, write to us at ktndigitalonlineschool@gmail.com.
          </p>
        </div>
      </>
    );
  }

  return (
    <>
      <SectionTitle eyebrow="Admissions" title="Apply, it's free" />
      <p className="para" style={{ margin: "-6px 0 12px" }}>
        Fill in your child's details to apply. Fields marked * are required. After the school accepts the application, you'll receive an email to set your password and access the portal.
      </p>
      <div className="card" style={{ padding: 16 }}>
        <StudentFields form={f} setForm={setF} />
        {err && <div style={{ color: "#FF6B5E", fontSize: 12.5, fontWeight: 600, marginBottom: 8 }}>{err}</div>}
        <p style={{ fontSize: 11.5, color: "var(--inkSoft)", lineHeight: 1.45, margin: "2px 0 12px" }}>
          By submitting, you agree we may contact you about admission. We only use this information to run the school.
        </p>
        <button className="btnP" onClick={submit} disabled={busy} style={{ width: "100%", justifyContent: "center", opacity: busy ? 0.7 : 1 }}>
          <Icon name="send" size={16} color="#fff" sw={2.4} /> {busy ? "Submitting…" : "Submit application"}
        </button>
      </div>
      <div style={{ height: 8 }} />
    </>
  );
}
