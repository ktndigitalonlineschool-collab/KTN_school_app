import { useState } from "react";
import Icon from "../data/icons.jsx";
import SectionTitle from "../components/SectionTitle.jsx";
import StudentFields, { EMPTY_STUDENT } from "../components/StudentFields.jsx";
import Mascot from "../components/Mascot.jsx";
import { hasDrive, lookupStudent } from "../lib/drive";

// The single admission form. Everyone — new AND returning — applies here.
//
// One page, roll-first: a returning student enters their roll number + date of
// birth; the Apps Script backend verifies BOTH (the public app can't read the
// students collection) and prefills their saved details. The application carries
// the roll so enrolment UPDATES the same record — old student ID kept, never a
// duplicate. A new student ticks "I don't have a roll number" and fills a blank
// form. (Date of birth is required for the lookup so a stranger can't pull a
// child's record by guessing roll numbers.)
//
// Admissions window: the form stays closed until APPLY_REOPEN, then reopens by
// itself. A local .env can override it (VITE_APPLY_REOPEN=2020-01-01) to preview
// before then; production has no such var, so the live site stays closed.
const APPLY_REOPEN = import.meta.env.VITE_APPLY_REOPEN || "2027-01-01";
const APPLY_REOPEN_LABEL = "January 2027";  // shown to parents on the closed screen
// Admins can open/close the Apply page from Admin → Content (site.admissionsOpen).
// That switch wins; if it was never set, fall back to the date above.
function applyClosed(site) {
  if (site && typeof site.admissionsOpen === "boolean") return !site.admissionsOpen;
  try { return new Date() < new Date(APPLY_REOPEN + "T00:00:00"); } catch (e) { return false; }
}

export default function Apply({ onSubmit, site }) {
  const [f, setF] = useState(EMPTY_STUDENT);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [lastName, setLastName] = useState("");

  const [isNew, setIsNew] = useState(false);     // "I don't have a roll number"
  const [lookRoll, setLookRoll] = useState("");
  const [lookDob, setLookDob] = useState("");
  const [looking, setLooking] = useState(false);
  const [lookErr, setLookErr] = useState("");
  const [found, setFound] = useState(false);     // a returning record was matched
  const [matchedRoll, setMatchedRoll] = useState("");

  // The returning lookup needs the Drive backend. Without it (e.g. local dev
  // with no VITE_DRIVE_ENDPOINT), skip the gate and show the new-student form.
  const canLookup = hasDrive;
  const showForm = !canLookup || isNew || found;

  function reset() {
    setF(EMPTY_STUDENT); setErr(""); setIsNew(false);
    setLookRoll(""); setLookDob(""); setLookErr(""); setFound(false); setMatchedRoll("");
  }

  async function findMe() {
    setLookErr("");
    if (!lookRoll.trim() || !lookDob) { setLookErr("Enter the roll number and date of birth."); return; }
    setLooking(true);
    try {
      const res = await lookupStudent(lookRoll.trim(), lookDob);
      if (res.found && res.student) {
        const s = res.student;
        setF({
          name: s.name || "", nationality: s.nationality || "", gender: s.gender || EMPTY_STUDENT.gender, dob: s.dob || lookDob,
          location: s.location || "", emergencyContact: s.emergencyContact || "", postalAddress: s.postalAddress || "",
          grade: s.grade || EMPTY_STUDENT.grade,
          extra: Array.isArray(s.extra) ? s.extra : (s.extra ? String(s.extra).split(/[;,]/).map((x) => x.trim()).filter(Boolean) : []),
          fatherName: s.fatherName || "", motherName: s.motherName || "", mobile: s.mobile || "", email: s.email || "", comments: s.comments || "",
        });
        setMatchedRoll(s.rollNumber || lookRoll.trim());
        setFound(true);
      } else {
        setLookErr("We couldn't match that roll number and date of birth. Please check them, or tick “I don't have a roll number” to register as new.");
      }
    } catch (e) {
      setLookErr(e.message || "Lookup failed. Please try again, or register as a new student.");
    } finally { setLooking(false); }
  }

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
        returning: found,
        rollNumber: found ? matchedRoll : "",
        date: new Date().toISOString(),
      });
      setLastName(f.name.trim());
      reset();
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

  if (applyClosed(site)) {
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

  // Step 1 — roll-first gate (only when the backend can verify a returning roll)
  if (!showForm) {
    return (
      <>
        <SectionTitle eyebrow="Admissions" title="Apply, it's free" />
        <p className="para" style={{ margin: "-6px 0 12px" }}>
          Every student applies here. Returning? Enter your roll number and date of birth to bring up your saved details. New to KTN? Tick the box below.
        </p>
        <div className="card" style={{ padding: 16 }}>
          <label style={{ fontSize: 12, fontWeight: 700, color: "var(--ink)", display: "block", margin: "2px 0 6px" }}>Roll number</label>
          <input className="input" placeholder="e.g. 2026-031" value={lookRoll}
            onChange={(e) => setLookRoll(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") findMe(); }} />
          <label style={{ fontSize: 12, fontWeight: 700, color: "var(--ink)", display: "block", margin: "2px 0 6px" }}>Date of birth</label>
          <input className="input" type="date" value={lookDob} onChange={(e) => setLookDob(e.target.value)} />
          <p style={{ fontSize: 11, color: "var(--inkSoft)", lineHeight: 1.45, margin: "4px 0 10px" }}>
            Date of birth confirms the record is yours — we never show a student's details from the roll number alone.
          </p>
          {lookErr && <div style={{ color: "#FF6B5E", fontSize: 12.5, fontWeight: 600, marginBottom: 8 }}>{lookErr}</div>}
          <button className="btnP" onClick={findMe} disabled={looking} style={{ width: "100%", justifyContent: "center", opacity: looking ? 0.7 : 1 }}>
            {looking ? "Checking…" : "Find my details"}
          </button>

          <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "14px 0" }}>
            <div style={{ flex: 1, height: 1, background: "var(--line)" }} />
            <span style={{ fontSize: 11, color: "var(--inkSoft)", fontWeight: 700 }}>OR</span>
            <div style={{ flex: 1, height: 1, background: "var(--line)" }} />
          </div>

          <label style={{ display: "flex", alignItems: "center", gap: 9, fontSize: 13.5, fontWeight: 600, color: "var(--ink)", cursor: "pointer" }}>
            <input type="checkbox" checked={isNew} onChange={(e) => setIsNew(e.target.checked)} style={{ width: 17, height: 17 }} />
            I don't have a roll number — register as a new student
          </label>
        </div>
        <div style={{ height: 8 }} />
      </>
    );
  }

  // Step 2 — the full form (new application, or a matched returning student)
  const returning = found;
  return (
    <>
      <SectionTitle eyebrow="Admissions" title={returning ? "Review your details" : "Apply, it's free"} />
      {canLookup && (
        <button className="btnGhost" onClick={reset} style={{ padding: "4px 0", marginBottom: 6, fontSize: 13, color: "var(--inkSoft)" }}>
          ← Back
        </button>
      )}
      {returning ? (
        <div className="card" style={{ margin: "0 0 12px", background: "#EAF7EF", border: "none", padding: "11px 13px", fontSize: 12.5, fontWeight: 700, color: "#1E7A45" }}>
          ✓ Found {f.name || "your record"} (roll {matchedRoll}). Update the grade and anything else that changed, then submit — we'll keep the same roll number.
        </div>
      ) : (
        <p className="para" style={{ margin: "-6px 0 12px" }}>
          Fill in your child's details to apply. Fields marked * are required. After the school accepts the application, you'll receive an email to set your password and access the portal.
        </p>
      )}
      <div className="card" style={{ padding: 16 }}>
        <StudentFields form={f} setForm={setF} />
        {err && <div style={{ color: "#FF6B5E", fontSize: 12.5, fontWeight: 600, marginBottom: 8 }}>{err}</div>}
        <p style={{ fontSize: 11.5, color: "var(--inkSoft)", lineHeight: 1.45, margin: "2px 0 12px" }}>
          By submitting, you agree we may contact you about admission. We only use this information to run the school.
        </p>
        <button className="btnP" onClick={submit} disabled={busy} style={{ width: "100%", justifyContent: "center", opacity: busy ? 0.7 : 1 }}>
          <Icon name="send" size={16} color="#fff" sw={2.4} /> {busy ? "Submitting…" : returning ? "Update & re-apply" : "Submit application"}
        </button>
      </div>
      <div style={{ height: 8 }} />
    </>
  );
}
