import { useState, useEffect, useRef } from "react";
import Papa from "papaparse";
import Icon from "../data/icons.jsx";
import SectionTitle from "../components/SectionTitle.jsx";
import StudentFields, { EMPTY_STUDENT } from "../components/StudentFields.jsx";
import TeacherAssignments from "../components/TeacherAssignments.jsx";
import ImagePicker from "../components/ImagePicker.jsx";
import { GRADES, SUBJECTS_BY_GRADE, ALL_SUBJECTS, assignmentLabel, deriveAssignments, MARK_MAX, TERMS } from "../data/school";
import logo from "../assets/logo.png";
import { TT, DAYCOL, ROTATING, TEACH as TEACH_DEF, PRESS as PRESS_DEF, FOUNDERS as FOUNDERS_DEF, LEADER_MESSAGE as LEADER_DEF, MILESTONES as MILESTONES_DEF } from "../data/content";
import { TEACHERS as BUILTIN_TEACHERS } from "../data/teachers";
import { ROSTER, ROSTER_MAX_ROLL } from "../data/roster";
import { fmtDate, normRoll, academicYear } from "../lib/util";
import { hasDrive, uploadToDrive, sendWelcomeMail, sendChildAddedMail } from "../lib/drive";
import { hasFirebase } from "../lib/firebase";
import { createStudentAccount, createTeacherAccount, resetPassword } from "../lib/auth";
import { reportCardDoc } from "../lib/marksheet";
import * as store from "../lib/store";

const TABS = [
  ["approvals", "Approvals", "check"],
  ["students", "Students", "cap"],
  ["admissions", "Admissions", "send"],
  ["messages", "Messages", "mail"],
  ["teachers", "Teachers", "users"],
  ["profiles", "Profiles", "award"],
  ["notices", "Notices", "newspaper"],
  ["timetable", "Timetable", "calendar"],
  ["photos", "Photos", "spark"],
  ["content", "Content", "info"],
];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function Admin() {
  const [tab, setTab] = useState(hasFirebase ? "approvals" : "students");
  return (
    <>
      <SectionTitle eyebrow="Admin" title="Manage the school" />
      <div className="seg" style={{ marginBottom: 16 }}>
        {TABS.map(([k, label]) => (<button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{label}</button>))}
      </div>
      {tab === "approvals" && <Approvals />}
      {tab === "students" && <Students />}
      {tab === "admissions" && <Admissions />}
      {tab === "messages" && <Messages />}
      {tab === "teachers" && <Teachers />}
      {tab === "profiles" && <TeacherProfiles />}
      {tab === "notices" && <Notices />}
      {tab === "timetable" && <Timetable />}
      {tab === "photos" && <Photos />}
      {tab === "content" && <SiteContent />}
    </>
  );
}

/* ---------- Approvals (sign-ups awaiting a role) ---------- */
function Approvals() {
  const [list, setList] = useState(null);
  useEffect(() => { hasFirebase ? store.listPendingUsers().then(setList) : setList([]); }, []);

  if (!hasFirebase) {
    return <div className="card" style={{ padding: 24, textAlign: "center", color: "var(--inkSoft)", fontSize: 14 }}>
      Sign-ups arrive here once the app is connected to Firebase (cloud mode).
    </div>;
  }
  if (list === null) return <p className="para">Loading…</p>;
  if (list.length === 0) return <div className="card" style={{ padding: 30, textAlign: "center" }}>
    <div style={{ margin: "0 auto 10px", width: 32 }}><Icon name="inbox" size={32} color="#52617A" /></div>
    <div style={{ fontSize: 14, color: "var(--inkSoft)" }}>No pending sign-ups. New registrations will appear here to approve.</div>
  </div>;

  return <>{list.map((p) => <ApprovalCard key={p.uid} pending={p} onDone={(uid) => setList((l) => l.filter((x) => x.uid !== uid))} />)}</>;
}
function ApprovalCard({ pending, onDone }) {
  const isStudent = pending.requestedRole === "student";
  const [roll, setRoll] = useState("");
  const [busy, setBusy] = useState(false);
  const pr = pending.profile || {};

  async function approve() {
    setBusy(true);
    try {
      if (isStudent) {
        await store.approveStudent(pending.uid, { ...pr, name: pending.name, email: pending.email, rollNumber: roll.trim(), grade: pr.grade || GRADES[0] });
      } else {
        await store.approveTeacher(pending.uid, { name: pending.name, assignments: pending.assignments || [] });
      }
      onDone(pending.uid);
    } finally { setBusy(false); }
  }
  async function reject() { setBusy(true); try { await store.rejectSignup(pending.uid); onDone(pending.uid); } finally { setBusy(false); } }

  return (
    <div className="card" style={{ padding: 15, marginBottom: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span className="pillBadge" style={{ background: isStudent ? "var(--tintBlue)" : "#EAF7EF", color: isStudent ? "var(--azure)" : "#1E7A45" }}>
          <Icon name={isStudent ? "cap" : "users"} size={13} color={isStudent ? "#2F6BFF" : "#1E7A45"} sw={2.4} /> {isStudent ? "Student / Parent" : "Teacher"}
        </span>
        <span style={{ fontSize: 11.5, color: "var(--inkSoft)" }}>{pending.email}</span>
      </div>
      <div style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 16, fontWeight: 700, color: "var(--ink)", marginTop: 9 }}>{pending.name}</div>

      <div style={{ display: "grid", gap: 3, marginTop: 8, fontSize: 12.5, color: "var(--inkSoft)" }}>
        {isStudent ? (
          <>
            <div><b style={{ color: "var(--ink)" }}>Class:</b> {pr.grade}</div>
            {pr.gender && <div><b style={{ color: "var(--ink)" }}>Gender:</b> {pr.gender}{pr.dob ? ` · DOB ${pr.dob}` : ""}</div>}
            {pr.nationality && <div><b style={{ color: "var(--ink)" }}>Nationality:</b> {pr.nationality}</div>}
            {pr.location && <div><b style={{ color: "var(--ink)" }}>Location:</b> {pr.location}</div>}
            {(pr.fatherName || pr.motherName) && <div><b style={{ color: "var(--ink)" }}>Parents:</b> {[pr.fatherName, pr.motherName].filter(Boolean).join(" · ")}</div>}
            {pr.mobile && <div><b style={{ color: "var(--ink)" }}>Mobile:</b> {pr.mobile}</div>}
            {pr.emergencyContact && <div><b style={{ color: "var(--ink)" }}>Emergency:</b> {pr.emergencyContact}</div>}
            {pr.postalAddress && <div><b style={{ color: "var(--ink)" }}>Address:</b> {pr.postalAddress}</div>}
            {pr.extra && pr.extra.length > 0 && <div><b style={{ color: "var(--ink)" }}>Extra:</b> {pr.extra.join(", ")}</div>}
            {pr.comments && <div style={{ fontStyle: "italic" }}>“{pr.comments}”</div>}
          </>
        ) : (
          <div><b style={{ color: "var(--ink)" }}>Teaches:</b> {(pending.assignments || []).map(assignmentLabel).join(", ") || "-"}</div>
        )}
      </div>

      {isStudent && (
        <input className="input" placeholder="Assign roll number (e.g. 2026-031)" value={roll} onChange={(e) => setRoll(e.target.value)} style={{ marginTop: 12 }} />
      )}
      <div style={{ display: "flex", gap: 8, marginTop: isStudent ? 2 : 12 }}>
        <button className="btnP" onClick={approve} disabled={busy} style={{ flex: 1, justifyContent: "center", opacity: busy ? 0.7 : 1 }}>
          <Icon name="check" size={15} color="#fff" sw={2.5} /> Approve
        </button>
        <button className="btnGhost" onClick={reject} disabled={busy} style={{ padding: "10px 14px", color: "#FF6B5E", fontWeight: 700, fontSize: 13 }}>Reject</button>
      </div>
    </div>
  );
}

/* ---------- Students (full details) ---------- */
function Students() {
  const [list, setList] = useState(null);
  const [form, setForm] = useState({ ...EMPTY_STUDENT });
  const [roll, setRoll] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState(false);
  const [impBusy, setImpBusy] = useState(false);
  const [impMsg, setImpMsg] = useState("");
  const [q, setQ] = useState("");
  const [promoting, setPromoting] = useState(false);
  const [promoteMsg, setPromoteMsg] = useState("");
  const [confirmProm, setConfirmProm] = useState(false);
  const [csvMsg, setCsvMsg] = useState("");
  const [csvBusy, setCsvBusy] = useState(false);
  const [deactConfirm, setDeactConfirm] = useState(false);
  const [inviteMsg, setInviteMsg] = useState("");
  const csvRef = useRef(null);
  useEffect(() => { store.listStudents().then(setList); }, []);

  async function add() {
    setErr("");
    if (!form.name.trim() || !form.email.trim()) { setErr("Full name and email are required."); return; }
    if (hasFirebase && password.length < 6) { setErr("Enter a password of at least 6 characters for the login."); return; }
    setBusy(true);
    try {
      const profile = { ...form, name: form.name.trim(), email: form.email.trim(), rollNumber: roll.trim(), status: "enrolled", enrolledYear: store.regYear(), reapplyAt: new Date().toISOString() };
      const rec = await store.addStudent(profile);
      if (hasFirebase) await createStudentAccount({ email: profile.email, password, studentId: rec.id, name: rec.name, grade: rec.grade });
      setList((l) => [...(l || []), rec]);
      setForm({ ...EMPTY_STUDENT }); setRoll(""); setPassword(""); setOpen(false);
    } catch (e) { setErr(e.message || "Could not add the student."); } finally { setBusy(false); }
  }
  async function remove(id) { await store.removeStudent(id); setList((l) => l.filter((s) => s.id !== id)); }
  async function assignGrade(id, grade) { await store.updateStudent(id, { grade }); setList((l) => l.map((s) => (s.id === id ? { ...s, grade } : s))); }
  async function doImport() {
    setImpBusy(true); setImpMsg("");
    try {
      const n = await store.importRoster(ROSTER);
      setImpMsg(n === 0 ? "All roster students are already imported." : `Imported ${n} students. New roll numbers will continue from ${ROSTER_MAX_ROLL + 1}.`);
      setList(await store.listStudents());
    } catch (e) { setImpMsg(e.message || "Import failed."); }
    finally { setImpBusy(false); }
  }
  async function promote() {
    setPromoting(true); setPromoteMsg("");
    try { const n = await store.promoteAll(); setPromoteMsg(`Promoted ${n} students. Grade 7 students are now marked as graduated.`); setList(await store.listStudents()); setConfirmProm(false); }
    catch (e) { setPromoteMsg(e.message || "Promotion failed."); }
    finally { setPromoting(false); }
  }
  async function toggleFreeze(s) { const frozen = !s.frozen; await store.updateStudent(s.id, { frozen }); setList((l) => l.map((x) => (x.id === s.id ? { ...x, frozen } : x))); }
  async function reactivate(s) { const y = store.regYear(); const ts = new Date().toISOString(); await store.updateStudent(s.id, { status: "enrolled", enrolledYear: y, reapplyAt: ts }); setList((l) => l.map((x) => (x.id === s.id ? { ...x, status: "enrolled", enrolledYear: y, reapplyAt: ts } : x))); }
  async function runDeactivate() {
    setDeactConfirm(false); setCsvBusy(true); setCsvMsg("");
    try { const n = await store.deactivateNotEnrolled(store.regYear()); setList(await store.listStudents()); setCsvMsg(`Deactivated ${n} student${n === 1 ? "" : "s"}. They'll reappear automatically as they re-apply for ${store.regYear()}.`); }
    finally { setCsvBusy(false); }
  }
  async function runLinkFamilies() {
    setCsvBusy(true); setCsvMsg("");
    try { const r = await store.linkFamilies(); setList(await store.listStudents()); setCsvMsg(r.linked ? `Linked ${r.linked} student${r.linked === 1 ? "" : "s"} across ${r.families} parent login${r.families === 1 ? "" : "s"}. Those parents will now see all their children after signing in.` : "No siblings needed linking — every family sharing an email is already connected."); }
    catch (e) { setCsvMsg(e.message || "Couldn't link families."); }
    finally { setCsvBusy(false); }
  }

  const [editId, setEditId] = useState(null);
  const [editForm, setEditForm] = useState(EMPTY_STUDENT);
  function startEdit(s) {
    setEditId(s.id);
    setEditForm({
      name: s.name || "", nationality: s.nationality || "", gender: s.gender || EMPTY_STUDENT.gender, dob: s.dob || "",
      location: s.location || "", emergencyContact: s.emergencyContact || "", postalAddress: s.postalAddress || "",
      grade: s.grade || EMPTY_STUDENT.grade, extra: Array.isArray(s.extra) ? s.extra : (s.extra ? String(s.extra).split(/[;,]/).map((x) => x.trim()).filter(Boolean) : []),
      fatherName: s.fatherName || "", motherName: s.motherName || "", mobile: s.mobile || "", email: s.email || "", comments: s.comments || "",
    });
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  }
  async function saveEdit() {
    const patch = { ...editForm };
    await store.updateStudent(editId, patch);
    setList((l) => l.map((x) => (x.id === editId ? { ...x, ...patch } : x)));
    setEditId(null);
  }

  const [rcGrade, setRcGrade] = useState(GRADES[0]);
  const [rcSem, setRcSem] = useState("Sem 1");
  const [rcBusy, setRcBusy] = useState(false);
  const [cleanBusy, setCleanBusy] = useState(false);
  const [cleanMsg, setCleanMsg] = useState("");
  const [rollStart, setRollStart] = useState("");
  async function cleanRolls() {
    setCleanBusy(true); setCleanMsg("");
    try {
      const n = await store.cleanRollNumbers();
      const all = await store.listStudents();
      setList(all);
      const maxRoll = Math.max(0, ...all.map((s) => parseInt(normRoll(s.rollNumber || s.code), 10) || 0));
      if (maxRoll > 0) await store.seedRollCounter(maxRoll + 1);
      setCleanMsg((n === 0 ? "All roll numbers already clean." : `Fixed ${n} roll number${n === 1 ? "" : "s"}.`) + (maxRoll > 0 ? ` Next roll: ${maxRoll + 1}.` : ""));
    } catch (e) { setCleanMsg(e.message || "Could not clean."); }
    finally { setCleanBusy(false); }
  }
  async function setStartingRoll() {
    const n = parseInt(rollStart, 10);
    if (!n || n < 1) { setCleanMsg("Enter a valid number, e.g. 19362."); return; }
    await store.seedRollCounter(n);
    setCleanMsg(`Next student will be enrolled as roll ${n}.`); setRollStart("");
  }
  async function generateMarksheets() {
    setRcBusy(true);
    try {
      const studentsInGrade = (list || []).filter((s) => s.grade === rcGrade).sort((a, b) => (parseInt(normRoll(a.rollNumber || a.code), 10) || 0) - (parseInt(normRoll(b.rollNumber || b.code), 10) || 0));
      if (studentsInGrade.length === 0) { alert(`No students in ${rcGrade}.`); return; }
      const marksMap = await store.getGradeMarks(rcGrade);
      const logoUrl = (() => { try { return new URL(logo, window.location.href).href; } catch (e) { return logo; } })();
      const cards = studentsInGrade.map((stu) => {
        const mine = marksMap[stu.id] || [];
        const byTS = {}; mine.forEach((m) => { (byTS[m.term] = byTS[m.term] || {})[m.subject] = m.score; });
        let subjects = Array.from(new Set(mine.map((m) => m.subject)));
        if (subjects.length === 0) subjects = SUBJECTS_BY_GRADE[rcGrade] || [];
        return { name: stu.name, grade: stu.grade || "", roll: normRoll(stu.rollNumber || stu.code), subjects, marks: byTS };
      });
      const html = reportCardDoc(cards, logoUrl, [rcSem]);
      const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
      const w = window.open(url, "_blank");
      if (!w) { const a = document.createElement("a"); a.href = url; a.download = `${rcGrade}-${rcSem.replace(/\s+/g,"")}-report-cards.html`; document.body.appendChild(a); a.click(); a.remove(); }
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } finally { setRcBusy(false); }
  }
  async function invite(s) {
    setInviteMsg("");
    if (!hasFirebase) { setInviteMsg("Connect Firebase to send login invites."); return; }
    if (!s.email) { setInviteMsg(`${s.name} has no email on file, add one (via the spreadsheet) first.`); return; }
    try {
      const rand = Math.random().toString(36).slice(2, 12) + "Aa1!";
      await createStudentAccount({ email: s.email, password: rand, studentId: s.id, name: s.name, grade: s.grade || "", rollNumber: s.rollNumber || s.code || "" });
      await resetPassword(s.email);
      try { await sendWelcomeMail({ toEmail: s.email, toName: s.fatherName || s.name, rollNumber: s.rollNumber || s.code, grade: s.grade }); } catch (e) { /* optional */ }
      setInviteMsg(`Set-password email sent to ${s.email} (roll ${s.rollNumber || s.code}).`);
    } catch (e) {
      if (String(e.code || "").includes("email-already-in-use")) { try { await resetPassword(s.email); setInviteMsg(`${s.email} already had an account, set-password link re-sent.`); } catch { setInviteMsg(`Couldn't email ${s.email}.`); } }
      else setInviteMsg(e.message || "Could not send invite.");
    }
  }

  async function downloadTemplate() {
    const all = await store.listStudents();
    const rows = all.map((s) => ({
      rollNumber: s.rollNumber || s.code || "", name: s.name || "",
      grade: GRADES.includes(s.grade) ? s.grade : "", nationality: s.nationality || "",
      gender: s.gender || "", dob: s.dob || "", location: s.location || "",
      emergencyContact: s.emergencyContact || "", postalAddress: s.postalAddress || "",
      extra: (s.extra || []).join("; "), fatherName: s.fatherName || "", motherName: s.motherName || "",
      mobile: s.mobile || "", email: s.email || "", comments: s.comments || "",
      status: s.status === "inactive" ? "inactive" : "enrolled", enrolledYear: s.enrolledYear || "",
      reapplyAt: s.reapplyAt || "",
    }));
    const csv = "\ufeff" + Papa.unparse(rows, { columns: store.STUDENT_CSV_COLUMNS });
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
    const a = document.createElement("a"); a.href = url; a.download = "ktn-students.csv"; a.click(); URL.revokeObjectURL(url);
  }
  function pickCsv() { csvRef.current && csvRef.current.click(); }
  function onCsv(e) {
    const file = e.target.files && e.target.files[0]; if (!file) return;
    setCsvBusy(true); setCsvMsg("");
    Papa.parse(file, {
      header: true, skipEmptyLines: true,
      complete: async (res) => {
        try {
          const { updated, created, skipped } = await store.bulkUpsertStudents(res.data);
          setCsvMsg(`Done, ${updated} updated, ${created} added${skipped ? `, ${skipped} skipped (no roll number)` : ""}.`);
          setList(await store.listStudents());
        } catch (err) { setCsvMsg(err.message || "Import failed."); }
        finally { setCsvBusy(false); if (csvRef.current) csvRef.current.value = ""; }
      },
      error: () => { setCsvMsg("Could not read that file. Make sure it's a .csv."); setCsvBusy(false); },
    });
  }

  const ql = q.trim().toLowerCase();
  // Deactivated (not re-registered) students are hidden from the normal list;
  // they only appear when you search, and are still in exports.
  const match = (s) => {
    const text = !ql || (s.name || "").toLowerCase().includes(ql) || String(s.rollNumber || s.code || "").toLowerCase().includes(ql);
    if (!text) return false;
    if (s.status === "inactive" && !ql) return false;
    return true;
  };
  const filtered = (list || []).filter(match);
  const REG_YEAR = store.regYear();
  const notReReg = (list || []).filter((s) => s.status !== "inactive" && String(s.enrolledYear || "") !== String(REG_YEAR));
  // Siblings sharing an email whose records aren't yet attached to the one parent login.
  const famFix = (() => {
    const byEmail = {};
    (list || []).forEach((s) => { const e = (s.email || "").trim().toLowerCase(); if (e) (byEmail[e] = byEmail[e] || []).push(s); });
    let n = 0;
    Object.values(byEmail).forEach((g) => { if (g.length < 2) return; const owner = g.find((s) => s.uid); if (!owner) return; g.forEach((s) => { if (s.uid !== owner.uid) n++; }); });
    return n;
  })();
  const graduated = filtered.filter((s) => s.grade === "Graduated");
  const special = filtered.filter((s) => s.grade === "Extra only");
  const unassigned = filtered.filter((s) => !s.grade || (!GRADES.includes(s.grade) && s.grade !== "Graduated" && s.grade !== "Extra only"));
  const byGrade = {};
  filtered.forEach((s) => { if (GRADES.includes(s.grade)) (byGrade[s.grade] = byGrade[s.grade] || []).push(s); });

  return (
    <>
      {editId && (
        <div className="card" style={{ padding: 16, marginBottom: 16, borderColor: "var(--azure)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
            <div style={{ fontSize: 14, fontWeight: 800, color: "var(--ink)" }}>Edit student</div>
            <button className="btnGhost" onClick={() => setEditId(null)}><Icon name="x" size={16} color="#52617A" /></button>
          </div>
          <StudentFields form={editForm} setForm={setEditForm} />
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <button className="btnP" onClick={saveEdit} style={{ flex: 1, justifyContent: "center" }}>Save changes</button>
            <button className="btnGhost" onClick={() => setEditId(null)} style={{ padding: "10px 16px", fontWeight: 600 }}>Cancel</button>
          </div>
        </div>
      )}

      <div className="card" style={{ padding: 14, marginBottom: 16, background: "#FDF3E6", border: "none" }}>
        <div style={{ fontSize: 13, color: "#8A5A12", fontWeight: 700, marginBottom: 4 }}>Report cards (download all)</div>
        <div style={{ fontSize: 12, color: "#8A5A12", marginBottom: 10, lineHeight: 1.45 }}>
          Generate every student's marksheet for a whole class as one printable document, then Save as PDF or print.
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <select className="input" value={rcGrade} onChange={(e) => setRcGrade(e.target.value)} style={{ margin: 0, width: 120 }}>
            {GRADES.map((g) => <option key={g}>{g}</option>)}
          </select>
          <select className="input" value={rcSem} onChange={(e) => setRcSem(e.target.value)} style={{ margin: 0, width: 100 }}>
            <option value="Sem 1">Sem 1</option>
            <option value="Sem 2">Sem 2</option>
          </select>
          <button className="btnP" onClick={generateMarksheets} disabled={rcBusy} style={{ background: "#E8912A" }}>
            <Icon name="send" size={14} color="#fff" sw={2.3} style={{ transform: "rotate(90deg)" }} /> {rcBusy ? "Generating…" : "Generate"}
          </button>
        </div>
        <p style={{ fontSize: 11.5, color: "#8A5A12", margin: "6px 2px 0" }}>Generates one PDF for the chosen semester (run twice for both).</p>
        <div style={{ borderTop: "1px solid #F0DFC4", marginTop: 12, paddingTop: 12 }}>
          <button className="btnGhost" onClick={cleanRolls} disabled={cleanBusy} style={{ color: "#8A5A12", fontWeight: 700, fontSize: 13 }}>
            {cleanBusy ? "Cleaning…" : "Clean roll numbers (fix “19283.0” → “19283”)"}
          </button>
        </div>
        <div style={{ borderTop: "1px solid #F0DFC4", marginTop: 12, paddingTop: 12 }}>
          <div style={{ fontSize: 12.5, color: "#8A5A12", fontWeight: 700, marginBottom: 6 }}>Next roll number (for new enrolments)</div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <input className="input" placeholder="e.g. 19362" inputMode="numeric" value={rollStart} onChange={(e) => setRollStart(e.target.value.replace(/[^0-9]/g, ""))} style={{ margin: 0, width: 130 }} />
            <button className="btnP" onClick={setStartingRoll} style={{ background: "#E8912A" }}>Set</button>
          </div>
          <p style={{ fontSize: 11.5, color: "#8A5A12", margin: "6px 2px 0" }}>The next accepted student gets this number, then it counts up. Importing students sets this automatically.</p>
        </div>
        {cleanMsg && <div style={{ fontSize: 12.5, color: "#1E7A45", fontWeight: 700, marginTop: 10 }}>{cleanMsg}</div>}
      </div>

      <div className="card" style={{ padding: 14, marginBottom: 16, background: "var(--tintBlue)", border: "none" }}>
        <div style={{ fontSize: 13, color: "var(--navy)", fontWeight: 700, marginBottom: 4 }}>Import existing students</div>
        <div style={{ fontSize: 12, color: "var(--navy)", marginBottom: 10, lineHeight: 1.45 }}>
          Adds your {ROSTER.length} current students with their roll numbers and a temporary password each (grade set later). Safe to click again, it skips anyone already added.
        </div>
        <button className="btnP" onClick={doImport} disabled={impBusy} style={{ justifyContent: "center" }}>
          <Icon name="plus" size={15} color="#fff" sw={2.5} /> {impBusy ? "Importing…" : `Import ${ROSTER.length} students`}
        </button>
        {impMsg && <div style={{ fontSize: 12.5, color: "#1E7A45", fontWeight: 700, marginTop: 8 }}>{impMsg}</div>}
      </div>

      <div className="card" style={{ padding: 14, marginBottom: 16, background: "#EAF7EF", border: "none" }}>
        <div style={{ fontSize: 13, color: "#1E7A45", fontWeight: 700, marginBottom: 4 }}>Update all student info (spreadsheet)</div>
        <div style={{ fontSize: 12, color: "#1E7A45", marginBottom: 10, lineHeight: 1.45 }}>
          Download a spreadsheet of every student, fill in the details in Excel or Google Sheets, then upload it back. Students are matched by <b>roll number</b>; blank cells are left unchanged.
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className="btnGhost" onClick={downloadTemplate} style={{ color: "#1E7A45", fontWeight: 700, fontSize: 13, border: "1px solid #A9D8BC" }}>
            <Icon name="send" size={14} color="#1E7A45" sw={2.3} style={{ transform: "rotate(90deg)" }} /> Download spreadsheet
          </button>
          <input ref={csvRef} type="file" accept=".csv,text/csv" onChange={onCsv} style={{ display: "none" }} />
          <button className="btnP" onClick={pickCsv} disabled={csvBusy} style={{ background: "#1E9E5A" }}>
            <Icon name="plus" size={14} color="#fff" sw={2.4} /> {csvBusy ? "Updating…" : "Upload spreadsheet"}
          </button>
        </div>
        <div style={{ fontSize: 11, color: "#1E7A45", marginTop: 8, lineHeight: 1.4 }}>
          Grade must be written as “Grade 1” … “Grade 7”. Extra-curriculum: separate items with a semicolon (e.g. “Hindi Level 1; Drawing”).
        </div>
        {csvMsg && <div style={{ fontSize: 12.5, color: "#0F5C33", fontWeight: 700, marginTop: 8 }}>{csvMsg}</div>}
      </div>

      <div className="card" style={{ padding: 14, marginBottom: 16, background: "var(--tintAmber)", border: "none" }}>
        <div style={{ fontSize: 13, color: "#8A5A12", fontWeight: 800, marginBottom: 4 }}>Start of {REG_YEAR}, deactivate everyone not yet re-registered</div>
        <div style={{ fontSize: 12, color: "#6B4409", marginBottom: 10, lineHeight: 1.45 }}>
          Press this once at the start of the year to deactivate every student who hasn't re-registered for <b>{REG_YEAR}</b> yet (at the start, that's all of them). They're hidden from this page and from teachers, and blocked from logging in — then each one <b>reappears automatically</b> the moment you accept their re-application. They stay in exports and are findable by search meanwhile. {notReReg.length > 0 ? <b>{notReReg.length} active student{notReReg.length === 1 ? "" : "s"} not yet re-registered for {REG_YEAR}.</b> : "All active students are re-registered — any deactivated ones return as they re-apply."}
        </div>
        {!deactConfirm ? (
          <button className="btnGhost" onClick={() => setDeactConfirm(true)} disabled={csvBusy || notReReg.length === 0} style={{ color: "#B4541E", fontWeight: 700, fontSize: 13, border: "1px solid #E7C39B", opacity: notReReg.length === 0 ? 0.5 : 1 }}>
            <Icon name="logout" size={14} color="#B4541E" sw={2.3} /> Deactivate not-yet-re-registered
          </button>
        ) : (
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <span style={{ fontSize: 12.5, fontWeight: 700, color: "#8A5A12" }}>Deactivate {notReReg.length} student{notReReg.length === 1 ? "" : "s"}?</span>
            <button className="btnP" onClick={runDeactivate} disabled={csvBusy} style={{ background: "#C0392B" }}>Yes, deactivate</button>
            <button className="btnGhost" onClick={() => setDeactConfirm(false)} style={{ fontWeight: 600 }}>Cancel</button>
          </div>
        )}
      </div>

      {famFix > 0 && (
        <div className="card" style={{ padding: 14, marginBottom: 16, background: "var(--tintBlue)", border: "none" }}>
          <div style={{ fontSize: 13, color: "#1B327E", fontWeight: 800, marginBottom: 4 }}>Link brothers &amp; sisters to one parent login</div>
          <div style={{ fontSize: 12, color: "#28407E", marginBottom: 10, lineHeight: 1.45 }}>
            <b>{famFix} student{famFix === 1 ? "" : "s"}</b> share a parent email with a sibling but aren't attached to that login yet (usually because they were enrolled before family logins existed). Press this to connect them, so each parent sees all their children on one login. Run it once now, and any time after enrolling older records in bulk — new enrolments link automatically.
          </div>
          <button className="btnGhost" onClick={runLinkFamilies} disabled={csvBusy} style={{ color: "#1B327E", fontWeight: 700, fontSize: 13, border: "1px solid #B9CCF2" }}>
            <Icon name="check" size={14} color="#1B327E" sw={2.3} /> Link {famFix} student{famFix === 1 ? "" : "s"} to their family login
          </button>
        </div>
      )}

      <div style={{ position: "relative", marginBottom: 12 }}>
        <input className="input" placeholder="Search by name or roll number…" value={q} onChange={(e) => setQ(e.target.value)} style={{ margin: 0, paddingLeft: 12 }} />
      </div>

      <div className="card" style={{ padding: 14, marginBottom: 16, background: "#FDEEDA", border: "none" }}>
        <div style={{ fontSize: 13, color: "#8A6A00", fontWeight: 700, marginBottom: 4 }}>New academic year</div>
        <div style={{ fontSize: 12, color: "#8A6A00", marginBottom: 10, lineHeight: 1.45 }}>Move every student up one grade (Grade 1→2 … Grade 6→7, Grade 7→Graduated). Do this once, at the start of a new year.</div>
        {!confirmProm ? (
          <button className="btnGhost" onClick={() => { setConfirmProm(true); setPromoteMsg(""); }} style={{ color: "#8A6A00", fontWeight: 700, fontSize: 13, border: "1px solid #E4C877" }}>Promote all students…</button>
        ) : (
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <span style={{ fontSize: 12.5, color: "#8A6A00", fontWeight: 700 }}>Are you sure? This can't be undone easily.</span>
            <button className="btnP" onClick={promote} disabled={promoting} style={{ padding: "9px 14px" }}>{promoting ? "Promoting…" : "Yes, promote"}</button>
            <button className="btnGhost" onClick={() => setConfirmProm(false)} style={{ padding: "9px 12px" }}>Cancel</button>
          </div>
        )}
        {promoteMsg && <div style={{ fontSize: 12.5, color: "#1E7A45", fontWeight: 700, marginTop: 8 }}>{promoteMsg}</div>}
      </div>

      {!open ? (
        <button className="btnP" onClick={() => setOpen(true)} style={{ width: "100%", justifyContent: "center", marginBottom: 16 }}>
          <Icon name="plus" size={15} color="#fff" sw={2.5} /> Add a student
        </button>
      ) : (
        <div className="card" style={{ padding: 16, marginBottom: 16, borderColor: "var(--azure)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: "var(--ink)" }}>New student</div>
            <button className="btnGhost" onClick={() => setOpen(false)}><Icon name="x" size={15} color="#52617A" /></button>
          </div>
          <label style={{ fontSize: 12, fontWeight: 700, color: "var(--ink)", display: "block", margin: "2px 0 6px" }}>Roll number</label>
          <input className="input" placeholder="e.g. 2026-031 (assigned on joining)" value={roll} onChange={(e) => setRoll(e.target.value)} />
          <StudentFields form={form} setForm={setForm} />
          {hasFirebase && (<>
            <label style={{ fontSize: 12, fontWeight: 700, color: "var(--ink)", display: "block", margin: "2px 0 6px" }}>Temporary password (min 6 chars)</label>
            <input className="input" type="text" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="For the parent's login" />
          </>)}
          {err && <div style={{ color: "#FF6B5E", fontSize: 12.5, fontWeight: 600, marginBottom: 8 }}>{err}</div>}
          <button className="btnP" onClick={add} disabled={busy} style={{ width: "100%", justifyContent: "center", opacity: busy ? 0.7 : 1 }}>{busy ? "Adding…" : "Add student"}</button>
        </div>
      )}

      {inviteMsg && <div className="card" style={{ padding: 12, marginBottom: 12, background: "#EAF7EF", border: "none", color: "#1E7A45", fontWeight: 700, fontSize: 12.5 }}>{inviteMsg}</div>}

      {list && unassigned.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <h3 className="h2" style={{ marginBottom: 8 }}>Unassigned <span style={{ fontSize: 12, color: "var(--inkSoft)", fontWeight: 600 }}>· {unassigned.length} · set a grade for each</span></h3>
          {unassigned.map((s) => (
            <div key={s.id} className="card" style={{ padding: "10px 14px", marginBottom: 8, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: "var(--ink)" }}>{s.name}</div>
                <div style={{ fontSize: 11.5, color: "var(--inkSoft)" }}>Roll {normRoll(s.rollNumber || s.code)}{s.tempPassword ? ` · temp pw: ${s.tempPassword}` : ""}</div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <select className="input" value="" onChange={(e) => e.target.value && assignGrade(s.id, e.target.value)} style={{ margin: 0, width: 110 }}>
                  <option value="">Set grade…</option>
                  {GRADES.map((g) => <option key={g}>{g}</option>)}
                  <option value="Extra only">Special classes only</option>
                </select>
                <button className="btnGhost" onClick={() => startEdit(s)} title="Edit student" style={{ padding: 7 }}><Icon name="edit" size={14} color="#2F6BFF" /></button>
                {hasFirebase && <button className="btnGhost" onClick={() => invite(s)} title="Send set-password email" style={{ padding: 7 }}><Icon name="mail" size={14} color="#2F6BFF" /></button>}
                <button className="btnGhost" onClick={() => remove(s.id)}><Icon name="trash" size={15} color="#FF6B5E" /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {list === null ? <p className="para">Loading…</p> : GRADES.filter((g) => byGrade[g]).map((g) => (
        <div key={g} style={{ marginBottom: 16 }}>
          <h3 className="h2" style={{ marginBottom: 8 }}>{g} <span style={{ fontSize: 12, color: "var(--inkSoft)", fontWeight: 600 }}>· {byGrade[g].length}</span></h3>
          {byGrade[g].map((s) => (
            <div key={s.id} className="card" style={{ padding: "12px 14px", marginBottom: 8, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div>
                <div style={{ fontSize: 14.5, fontWeight: 700, color: "var(--ink)" }}>{s.name}</div>
                <div style={{ fontSize: 11.5, color: "var(--inkSoft)" }}>
                  {s.rollNumber ? <span>Roll {normRoll(s.rollNumber)} · </span> : null}
                  <b style={{ color: "var(--azure)" }}>{hasFirebase ? (s.email || s.code) : s.code}</b>
                  {s.frozen ? <span style={{ color: "#B76A0E", fontWeight: 700 }}> · locked</span> : null}
                  {s.status === "inactive" ? <span style={{ color: "#C0392B", fontWeight: 800 }}> · NOT RE-REGISTERED</span> : null}
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                {s.status === "inactive" && <button className="btnGhost" onClick={() => reactivate(s)} title="Reactivate (mark re-registered)" style={{ padding: 7 }}><Icon name="check" size={14} color="#1E9E5A" /></button>}
                <button className="btnGhost" onClick={() => startEdit(s)} title="Edit student" style={{ padding: 7 }}><Icon name="edit" size={14} color="#2F6BFF" /></button>
                {hasFirebase && <button className="btnGhost" onClick={() => invite(s)} title="Send set-password email" style={{ padding: 7 }}><Icon name="mail" size={14} color="#2F6BFF" /></button>}
                <button className="btnGhost" onClick={() => toggleFreeze(s)} title={s.frozen ? "Unlock details (allow parent to edit)" : "Lock details"} style={{ padding: 7 }}>
                  <Icon name="lock" size={14} color={s.frozen ? "#B76A0E" : "#9AA7BE"} />
                </button>
                <button className="btnGhost" onClick={() => remove(s.id)} aria-label="Remove"><Icon name="trash" size={15} color="#FF6B5E" /></button>
              </div>
            </div>
          ))}
        </div>
      ))}

      {list && special.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <h3 className="h2" style={{ marginBottom: 8 }}>Special classes only <span style={{ fontSize: 12, color: "var(--inkSoft)", fontWeight: 600 }}>· {special.length} · no regular grade</span></h3>
          {special.map((s) => (
            <div key={s.id} className="card" style={{ padding: "10px 14px", marginBottom: 8, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: "var(--ink)" }}>{s.name}</div>
                <div style={{ fontSize: 11.5, color: "var(--inkSoft)" }}>
                  Roll {normRoll(s.rollNumber || s.code)}{s.extra && s.extra.length ? " · " + (Array.isArray(s.extra) ? s.extra.join(", ") : s.extra) : ""}
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <select className="input" value="" onChange={(e) => e.target.value && assignGrade(s.id, e.target.value)} style={{ margin: 0, width: 110 }}>
                  <option value="">Move to…</option>
                  {GRADES.map((g) => <option key={g}>{g}</option>)}
                </select>
                <button className="btnGhost" onClick={() => startEdit(s)} title="Edit student" style={{ padding: 7 }}><Icon name="edit" size={14} color="#2F6BFF" /></button>
                {hasFirebase && <button className="btnGhost" onClick={() => invite(s)} title="Send set-password email" style={{ padding: 7 }}><Icon name="mail" size={14} color="#2F6BFF" /></button>}
                <button className="btnGhost" onClick={() => remove(s.id)}><Icon name="trash" size={15} color="#FF6B5E" /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {list && graduated.length > 0 && (
        <div style={{ marginTop: 4 }}>
          <h3 className="h2" style={{ marginBottom: 8 }}>Graduated <span style={{ fontSize: 12, color: "var(--inkSoft)", fontWeight: 600 }}>· {graduated.length}</span></h3>
          {graduated.map((s) => (
            <div key={s.id} className="card" style={{ padding: "10px 14px", marginBottom: 8, display: "flex", alignItems: "center", justifyContent: "space-between", opacity: 0.75 }}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 700, color: "var(--ink)" }}>{s.name}</div>
                <div style={{ fontSize: 11.5, color: "var(--inkSoft)" }}>Roll {normRoll(s.rollNumber || s.code)} · alumnus</div>
              </div>
              <button className="btnGhost" onClick={() => remove(s.id)}><Icon name="trash" size={15} color="#FF6B5E" /></button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

// Create or reuse the parent login for a child being enrolled.
// - No login exists yet for this email  -> create it + send the "set password" email.
// - A login already exists (a sibling)   -> just link this child + send the approval email.
// Returns a short note to append to the admin's confirmation message.
async function ensureParentLogin({ studentId, email, parentName, childName, roll, grade }) {
  if (!hasFirebase || !email) return "";
  let uid = null;
  try { uid = await store.findLoginUidByEmail(email); } catch (e) { uid = null; }
  if (uid) {
    try {
      await store.addChildToParent(uid, studentId);
      try { await sendChildAddedMail({ toEmail: email, toName: parentName || childName, childName, rollNumber: roll, grade }); } catch (e) { /* optional */ }
      return ` Added to the existing parent login (${email}) — an approval email was sent, no new password needed.`;
    } catch (e) { return ` (Enrolled, but couldn't link to the parent login: ${e.message || e.code}.)`; }
  }
  try {
    const rand = Math.random().toString(36).slice(2, 12) + "Aa1!";
    await createStudentAccount({ email, password: rand, studentId, name: childName, grade: grade || "", rollNumber: roll });
    await resetPassword(email);
    try { await sendWelcomeMail({ toEmail: email, toName: parentName || childName, rollNumber: roll, grade }); } catch (e) { /* optional */ }
    return ` A “set your password” email was sent to ${email}.`;
  } catch (e) {
    if (String(e.code || "").includes("email-already-in-use")) {
      try { await resetPassword(email); return ` That email already had an account; a set-password link was re-sent to ${email}.`; }
      catch { return ` (Enrolled; couldn't email ${email}.)`; }
    }
    return ` (Enrolled, but the login couldn't be created: ${e.message || e.code}.)`;
  }
}

/* ---------- Admissions (public Apply form) ---------- */
function Admissions() {
  const [list, setList] = useState(null);
  const [msg, setMsg] = useState("");
  const [busyId, setBusyId] = useState(null);
  useEffect(() => { store.listApps().then(setList); }, []);
  async function clear() { await store.clearApps(); setList([]); }
  async function accept(a) {
    setBusyId(a.id); setMsg("");
    try {
      const fields = {
        name: a.name || a.student, grade: a.grade || "", status: "enrolled", frozen: false,
        enrolledYear: store.regYear(), // marks them re-registered for this school year
        reapplyAt: new Date().toISOString(), // when this (re-)application was accepted
        nationality: a.nationality || "", gender: a.gender || "", dob: a.dob || "",
        location: a.location || "", emergencyContact: a.emergencyContact || "", postalAddress: a.postalAddress || "",
        extra: a.extra || [], fatherName: a.fatherName || "", motherName: a.motherName || "",
        mobile: a.mobile || a.phone || "", email: a.email || "", comments: a.comments || a.message || "",
      };
      // Returning student: update the existing record (keep its id + roll) — never a duplicate.
      let existing = null;
      if (a.returning && a.rollNumber) { try { existing = await store.findStudentByRoll(a.rollNumber); } catch (e) { /* fall through to new */ } }
      let rec, roll;
      if (existing) {
        roll = normRoll(existing.rollNumber || existing.code) || a.rollNumber;
        await store.updateStudent(existing.id, { ...fields, rollNumber: existing.rollNumber || a.rollNumber, code: existing.code || a.rollNumber });
        rec = { ...existing, ...fields };
        let note2 = `${a.student} updated on roll ${roll} — existing record kept, no duplicate.`;
        if (hasFirebase && a.email && !existing.uid) {
          // No login linked to this child yet (e.g. first app launch) — create the
          // parent login, or link this child to a sibling's existing login.
          note2 += await ensureParentLogin({ studentId: existing.id, email: a.email, parentName: a.parent, childName: a.student, roll, grade: a.grade || existing.grade });
        } else if (existing.uid) {
          note2 += " Their existing login is unchanged.";
        }
        await store.deleteApp(a.id);
        setMsg(note2);
        setList((l) => l.filter((x) => x.id !== a.id));
        return;
      }
      roll = await store.getNextRoll();
      rec = await store.addStudent({ ...fields, rollNumber: roll, code: roll });
      let note = `${a.student} enrolled as roll ${roll}.`;
      if (hasFirebase && a.email) {
        note += await ensureParentLogin({ studentId: rec.id, email: a.email, parentName: a.parent, childName: a.student, roll, grade: a.grade });
      } else if (hasFirebase && !a.email) {
        note += ` No email on file, you can invite them later from the Students list.`;
      }
      await store.deleteApp(a.id);
      setMsg(note);
      setList((l) => l.filter((x) => x.id !== a.id));
    } catch (e) { setMsg(e.message || "Could not enrol."); }
    finally { setBusyId(null); }
  }
  async function decline(a) { await store.deleteApp(a.id); setList((l) => l.filter((x) => x.id !== a.id)); }

  if (list === null) return <p className="para">Loading…</p>;
  if (list.length === 0) return <>
    {msg && <div className="card" style={{ padding: 14, marginBottom: 12, background: "#EAF7EF", border: "none", color: "#1E7A45", fontWeight: 700, fontSize: 13 }}>{msg}</div>}
    <div className="card" style={{ padding: 30, textAlign: "center" }}>
      <div style={{ margin: "0 auto 10px", width: 32 }}><Icon name="inbox" size={32} color="#52617A" /></div>
      <div style={{ fontSize: 14, color: "var(--inkSoft)" }}>No admission requests yet. They arrive here from the public Apply form.</div>
    </div>
  </>;
  return (<>
    {msg && <div className="card" style={{ padding: 14, marginBottom: 12, background: "#EAF7EF", border: "none", color: "#1E7A45", fontWeight: 700, fontSize: 13 }}>{msg}</div>}
    {list.map((a) => (
      <div key={a.id} className="card" style={{ padding: 15, marginBottom: 11 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span className="pillBadge" style={{ background: "var(--tintBlue)", color: "var(--azure)" }}><Icon name="cap" size={13} color="#2F6BFF" sw={2.4} /> {a.grade}</span>
          <span style={{ fontSize: 11.5, color: "var(--inkSoft)", fontWeight: 600 }}>{fmtDate((a.date || "").slice(0, 10))}</span>
        </div>
        {a.returning && a.rollNumber && (
          <div style={{ display: "inline-flex", alignItems: "center", gap: 6, marginTop: 9, fontSize: 11.5, fontWeight: 800, color: "#1E7A45", background: "#EAF7EF", borderRadius: 999, padding: "3px 10px" }}>
            ↩ Returning · roll {normRoll(a.rollNumber)} · updates existing record
          </div>
        )}
        <div style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 16, fontWeight: 700, color: "var(--ink)", marginTop: 9 }}>{a.student}</div>
        <div style={{ display: "grid", gap: 4, marginTop: 8, fontSize: 13, color: "var(--inkSoft)" }}>
          <div><b style={{ color: "var(--ink)" }}>Parent:</b> {a.parent}</div>
          {(a.gender || a.dob) && <div><b style={{ color: "var(--ink)" }}>Details:</b> {[a.gender, a.dob, a.nationality].filter(Boolean).join(" · ")}</div>}
          {a.phone && <div><b style={{ color: "var(--ink)" }}>Mobile:</b> {a.phone}</div>}
          {a.email && <div><b style={{ color: "var(--ink)" }}>Email:</b> {a.email}</div>}
          {a.extra && a.extra.length > 0 && <div><b style={{ color: "var(--ink)" }}>Extra:</b> {Array.isArray(a.extra) ? a.extra.join(", ") : a.extra}</div>}
          {a.postalAddress && <div><b style={{ color: "var(--ink)" }}>Address:</b> {a.postalAddress}</div>}
          {a.message && <div style={{ marginTop: 4, fontStyle: "italic" }}>“{a.message}”</div>}
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
          <button className="btnP" onClick={() => accept(a)} disabled={busyId === a.id} style={{ flex: 1, justifyContent: "center" }}>
            <Icon name="check" size={15} color="#fff" sw={2.5} /> {busyId === a.id ? "Enrolling…" : "Accept & enrol"}
          </button>
          <button className="btnGhost" onClick={() => decline(a)} style={{ padding: "10px 14px", color: "#FF6B5E", fontWeight: 700, fontSize: 13 }}>Decline</button>
        </div>
      </div>
    ))}
    <button className="btnGhost" onClick={clear} style={{ width: "100%", padding: 11, marginTop: 4, color: "#FF6B5E", fontWeight: 600, fontSize: 13, display: "flex", alignItems: "center", justifyContent: "center", gap: 7 }}>
      <Icon name="trash" size={15} color="#FF6B5E" /> Clear all requests
    </button>
  </>);
}

/* ---------- Messages (public Contact form) ---------- */
function Messages() {
  const [list, setList] = useState(null);
  useEffect(() => { store.listMessages().then(setList); }, []);
  async function clear() { await store.clearMessages(); setList([]); }
  if (list === null) return <p className="para">Loading…</p>;
  if (list.length === 0) return <div className="card" style={{ padding: 30, textAlign: "center" }}>
    <div style={{ margin: "0 auto 10px", width: 32 }}><Icon name="mail" size={32} color="#52617A" /></div>
    <div style={{ fontSize: 14, color: "var(--inkSoft)" }}>No messages yet. Notes from the Contact page appear here.</div>
  </div>;
  return (<>
    {list.map((m) => (
      <div key={m.id} className="card" style={{ padding: 15, marginBottom: 11 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 15, fontWeight: 700, color: "var(--ink)" }}>{m.name}</div>
          <span style={{ fontSize: 11.5, color: "var(--inkSoft)" }}>{fmtDate((m.date || "").slice(0, 10))}</span>
        </div>
        {m.email && <div style={{ fontSize: 12, color: "var(--azure)", fontWeight: 600, marginTop: 2 }}>{m.email}</div>}
        <p className="para" style={{ margin: "8px 0 0", fontSize: 13 }}>{m.message}</p>
      </div>
    ))}
    <button className="btnGhost" onClick={clear} style={{ width: "100%", padding: 11, marginTop: 4, color: "#FF6B5E", fontWeight: 600, fontSize: 13, display: "flex", alignItems: "center", justifyContent: "center", gap: 7 }}>
      <Icon name="trash" size={15} color="#FF6B5E" /> Clear all messages
    </button>
  </>);
}

/* ---------- Teachers (staff accounts) ---------- */
function Teachers() {
  const [list, setList] = useState(null);
  const [form, setForm] = useState({ name: "", assignments: [], joined: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [editId, setEditId] = useState(null);
  const [editForm, setEditForm] = useState({ name: "", assignments: [], joined: "", left: "" });
  useEffect(() => { store.listStaff().then(setList); }, []);

  function startEdit(s) {
    const asg = s.assignments && s.assignments.length ? s.assignments : (s.grades || []).map((g) => ({ subject: s.subject, grade: g }));
    setEditId(s.id); setEditForm({ name: s.name || "", assignments: asg, joined: s.joined || "", left: s.left || "" });
  }
  async function saveEdit(s) {
    const left = editForm.left.trim();
    const patch = { name: editForm.name.trim(), assignments: editForm.assignments, joined: editForm.joined.trim(), left };
    const { subject, grades } = deriveAssignments(editForm.assignments);
    const full = { ...patch, subject, grades };
    await store.updateStaff(s.id, full);
    // Archived (has a left year) => block login by changing their role; restore to teacher if un-set.
    if (s.uid) await store.updateUserDoc(s.uid, { ...full, role: left ? "archived" : "teacher" });
    setList((l) => l.map((x) => (x.id === s.id ? { ...x, ...full } : x)));
    setEditId(null);
  }

  async function add() {
    setErr("");
    if (!form.name.trim() || form.assignments.length === 0) { setErr("Enter a name and add at least one class."); return; }
    if (hasFirebase && (!form.email.trim() || form.password.length < 6)) { setErr("Enter an email and a password of at least 6 characters for the teacher's login."); return; }
    setBusy(true);
    try {
      const rec = await store.addStaffFromAssignments({ name: form.name.trim(), assignments: form.assignments, joined: form.joined.trim() });
      if (hasFirebase) await createTeacherAccount({ email: form.email.trim(), password: form.password, staffId: rec.id, name: rec.name, assignments: form.assignments, joined: form.joined.trim() });
      setList((l) => [...(l || []), { ...rec, email: form.email.trim() }]);
      setForm({ name: "", assignments: [], joined: "", email: "", password: "" });
    } catch (e) { setErr(e.message || "Could not create the account."); } finally { setBusy(false); }
  }
  async function remove(id) { await store.removeStaff(id); setList((l) => l.filter((s) => s.id !== id)); }

  return (
    <>
      <div className="card" style={{ padding: 15, marginBottom: 16, borderColor: "var(--azure)" }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: "var(--ink)", marginBottom: 10 }}>Add a teacher login</div>
        <input className="input" placeholder="Teacher's name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
        <TeacherAssignments value={form.assignments} onChange={(a) => setForm((f) => ({ ...f, assignments: a }))} />
        <label style={{ fontSize: 12, fontWeight: 700, color: "var(--ink)", display: "block", margin: "2px 0 6px" }}>Joined KTN (year)</label>
        <input className="input" placeholder="e.g. 2019" inputMode="numeric" value={form.joined} onChange={(e) => setForm((f) => ({ ...f, joined: e.target.value.replace(/[^0-9]/g, "").slice(0, 4) }))} />
        {hasFirebase && (<>
          <input className="input" type="email" placeholder="Teacher's login email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
          <input className="input" type="text" placeholder="Temporary password (min 6 chars)" value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} />
        </>)}
        {err && <div style={{ color: "#FF6B5E", fontSize: 12.5, fontWeight: 600, marginBottom: 8 }}>{err}</div>}
        <button className="btnP" onClick={add} disabled={busy} style={{ width: "100%", justifyContent: "center", opacity: busy ? 0.7 : 1 }}>
          <Icon name="plus" size={15} color="#fff" sw={2.5} /> {busy ? "Adding…" : "Add teacher"}
        </button>
      </div>
      {list === null ? <p className="para">Loading…</p> : (list || []).map((s) => {
        const asg = s.assignments && s.assignments.length ? s.assignments : (s.grades || []).map((g) => ({ subject: s.subject, grade: g }));
        if (editId === s.id) {
          return (
            <div key={s.id} className="card" style={{ padding: 15, marginBottom: 8, borderColor: "var(--azure)" }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: "var(--ink)", marginBottom: 10 }}>Edit teacher</div>
              <input className="input" placeholder="Teacher's name" value={editForm.name} onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))} />
              <TeacherAssignments value={editForm.assignments} onChange={(a) => setEditForm((f) => ({ ...f, assignments: a }))} />
              <label style={{ fontSize: 12, fontWeight: 700, color: "var(--ink)", display: "block", margin: "2px 0 6px" }}>Joined KTN (year)</label>
              <input className="input" placeholder="e.g. 2019" inputMode="numeric" value={editForm.joined} onChange={(e) => setEditForm((f) => ({ ...f, joined: e.target.value.replace(/[^0-9]/g, "").slice(0, 4) }))} />
              <label style={{ fontSize: 12, fontWeight: 700, color: "var(--ink)", display: "block", margin: "2px 0 6px" }}>Left KTN (year) <span style={{ color: "var(--inkSoft)", fontWeight: 600 }}>· leave blank if still teaching</span></label>
              <input className="input" placeholder="e.g. 2024" inputMode="numeric" value={editForm.left} onChange={(e) => setEditForm((f) => ({ ...f, left: e.target.value.replace(/[^0-9]/g, "").slice(0, 4) }))} />
              {editForm.left && <div style={{ fontSize: 11.5, color: "#B76A0E", fontWeight: 600, margin: "0 2px 10px" }}>This teacher will be moved to “Past teachers” and their login will be disabled.</div>}
              <div style={{ display: "flex", gap: 8 }}>
                <button className="btnP" onClick={() => saveEdit(s)} style={{ flex: 1, justifyContent: "center" }}>Save changes</button>
                <button className="btnGhost" onClick={() => setEditId(null)} style={{ padding: "10px 16px", fontWeight: 600 }}>Cancel</button>
              </div>
              <p style={{ fontSize: 11.5, color: "var(--inkSoft)", margin: "10px 2px 0" }}>Email/password aren't changed here, the teacher can reset their own password from the sign-in screen.</p>
            </div>
          );
        }
        return (
          <div key={s.id} className="card" style={{ padding: "12px 14px", marginBottom: 8, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 14.5, fontWeight: 700, color: "var(--ink)" }}>{s.name}{s.joined ? <span style={{ fontSize: 11, color: "var(--inkSoft)", fontWeight: 600 }}> · since {s.joined}</span> : ""}</div>
              <div style={{ fontSize: 11.5, color: "var(--inkSoft)" }}>
                <b style={{ color: "var(--azure)" }}>{hasFirebase ? (s.email || s.code) : s.code}</b>
                {asg.length ? " · " + asg.map(assignmentLabel).join(", ") : " · no classes set"}
              </div>
            </div>
            <div style={{ display: "flex", gap: 2, flexShrink: 0 }}>
              <button className="btnGhost" onClick={() => startEdit(s)} aria-label="Edit" style={{ padding: 7 }}><Icon name="edit" size={15} color="#2F6BFF" /></button>
              <button className="btnGhost" onClick={() => remove(s.id)} aria-label="Remove" style={{ padding: 7 }}><Icon name="trash" size={15} color="#FF6B5E" /></button>
            </div>
          </div>
        );
      })}
    </>
  );
}

/* ---------- Notices ---------- */
function Notices() {
  const [list, setList] = useState(null);
  const [form, setForm] = useState({ title: "", body: "", pinned: false });
  useEffect(() => { store.listNews().then(setList); }, []);
  async function add() {
    if (!form.title.trim()) return;
    const rec = await store.addNews({ title: form.title.trim(), body: form.body.trim(), pinned: form.pinned, date: new Date().toISOString().slice(0, 10) });
    setList((l) => [rec, ...(l || [])]); setForm({ title: "", body: "", pinned: false });
  }
  async function remove(id) { await store.deleteNews(id); setList((l) => l.filter((n) => n.id !== id)); }
  return (
    <>
      <div className="card" style={{ padding: 15, marginBottom: 16, borderColor: "var(--azure)" }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: "var(--ink)", marginBottom: 10 }}>Post a notice</div>
        <input className="input" placeholder="Title" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
        <textarea className="input" rows={3} placeholder="Message…" value={form.body} onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))} style={{ resize: "vertical" }} />
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--inkSoft)", marginBottom: 12, cursor: "pointer" }}>
          <input type="checkbox" checked={form.pinned} onChange={(e) => setForm((f) => ({ ...f, pinned: e.target.checked }))} /> Pin to top
        </label>
        <button className="btnP" onClick={add} style={{ width: "100%", justifyContent: "center" }}><Icon name="plus" size={15} color="#fff" sw={2.5} /> Publish notice</button>
      </div>
      {list === null ? <p className="para">Loading…</p> : (list || []).map((n) => (
        <div key={n.id} className="card" style={{ padding: 14, marginBottom: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              {n.pinned && <span className="pillBadge" style={{ background: "#FDEEDA", color: "#B76A0E" }}><Icon name="pin" size={12} color="#B76A0E" sw={2.4} /> Pinned</span>}
              <span style={{ fontSize: 12, color: "var(--inkSoft)", fontWeight: 600 }}>{fmtDate(n.date)}</span>
            </div>
            <button className="btnGhost" onClick={() => remove(n.id)}><Icon name="trash" size={15} color="#FF6B5E" /></button>
          </div>
          <div style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 15, fontWeight: 700, color: "var(--ink)", margin: "8px 0 5px" }}>{n.title}</div>
          <p className="para" style={{ margin: 0, fontSize: 13 }}>{n.body}</p>
        </div>
      ))}
    </>
  );
}

/* ---------- Timetable (fully editable) ---------- */
function Timetable() {
  const [grade, setGrade] = useState(GRADES[0]);
  const [rows, setRows] = useState(null);
  const [form, setForm] = useState({ subject: "", teacher: "", day: "Mon", time: "", link: "" });
  const [editId, setEditId] = useState(null);
  const [edit, setEdit] = useState({ subject: "", teacher: "", day: "Mon", time: "", link: "" });
  useEffect(() => { setRows(null); store.listTimetableExtra(grade).then(setRows); }, [grade]);

  const base = TT[grade] || [];
  const usingBase = rows !== null && rows.length === 0;

  async function importBase() {
    const created = [];
    for (const r of base) created.push(await store.addTimetableExtra(grade, { subject: r[0], teacher: r[1], day: r[2], time: r[3], link: "" }));
    setRows(created);
  }
  async function add() {
    if (!form.subject.trim() || !form.time.trim()) return;
    const rec = await store.addTimetableExtra(grade, { subject: form.subject.trim(), teacher: form.teacher.trim(), day: form.day, time: form.time.trim(), link: form.link.trim() });
    setRows((x) => [...(x || []), rec]); setForm({ subject: "", teacher: "", day: "Mon", time: "", link: "" });
  }
  async function remove(id) { await store.removeTimetableExtra(grade, id); setRows((x) => x.filter((r) => r.id !== id)); }
  function startEdit(r) { setEditId(r.id); setEdit({ subject: r.subject, teacher: r.teacher || "", day: r.day, time: r.time, link: r.link || "" }); }
  async function saveEdit(id) { await store.updateTimetableRow(grade, id, edit); setRows((x) => x.map((r) => (r.id === id ? { ...r, ...edit } : r))); setEditId(null); }

  return (
    <>
      <div className="seg" style={{ marginBottom: 14 }}>{GRADES.map((g) => <button key={g} className={grade === g ? "on" : ""} onClick={() => setGrade(g)}>{g}</button>)}</div>

      {rows === null ? <p className="para">Loading…</p> : usingBase ? (
        <>
          <div className="card" style={{ padding: 14, marginBottom: 12, background: "var(--tintBlue)", border: "none" }}>
            <div style={{ fontSize: 13, color: "var(--navy)", fontWeight: 600, marginBottom: 10 }}>These are the built-in rows for {grade}. Import them to edit or remove them here.</div>
            <button className="btnP" onClick={importBase} style={{ justifyContent: "center" }}><Icon name="plus" size={15} color="#fff" sw={2.5} /> Import {grade} rows to edit</button>
          </div>
          {base.map((r, i) => <Row key={"b" + i} subject={r[0]} teacher={r[1]} day={r[2]} time={r[3]} />)}
        </>
      ) : (
        rows.map((r) => editId === r.id ? (
          <div key={r.id} className="card" style={{ padding: 14, marginBottom: 8, borderColor: "var(--azure)" }}>
            <input className="input" placeholder="Subject" value={edit.subject} onChange={(e) => setEdit((s) => ({ ...s, subject: e.target.value }))} />
            <input className="input" placeholder="Teacher" value={edit.teacher} onChange={(e) => setEdit((s) => ({ ...s, teacher: e.target.value }))} />
            <div style={{ display: "flex", gap: 10 }}>
              <select className="input" value={edit.day} onChange={(e) => setEdit((s) => ({ ...s, day: e.target.value }))} style={{ flex: 1 }}>{DAYS.map((d) => <option key={d}>{d}</option>)}</select>
              <input className="input" placeholder="Time" value={edit.time} onChange={(e) => setEdit((s) => ({ ...s, time: e.target.value }))} style={{ flex: 2 }} />
            </div>
            <input className="input" placeholder="Join link (Zoom / Meet), optional" value={edit.link} onChange={(e) => setEdit((s) => ({ ...s, link: e.target.value }))} />
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btnP" onClick={() => saveEdit(r.id)} style={{ flex: 1, justifyContent: "center" }}>Save</button>
              <button className="btnGhost" onClick={() => setEditId(null)} style={{ padding: "10px 14px" }}>Cancel</button>
            </div>
          </div>
        ) : (
          <Row key={r.id} subject={r.subject} teacher={r.teacher} day={r.day} time={r.time} link={r.link} onEdit={() => startEdit(r)} onRemove={() => remove(r.id)} />
        ))
      )}

      {!usingBase && rows !== null && (
        <div className="card" style={{ padding: 15, marginTop: 12, borderColor: "var(--azure)" }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "var(--ink)", marginBottom: 10 }}>Add a class to {grade}</div>
          <input className="input" placeholder="Subject" list="subjlist" value={form.subject} onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))} />
          <datalist id="subjlist">{(SUBJECTS_BY_GRADE[grade] || []).map((s) => <option key={s} value={s} />)}</datalist>
          <input className="input" placeholder="Teacher" value={form.teacher} onChange={(e) => setForm((f) => ({ ...f, teacher: e.target.value }))} />
          <div style={{ display: "flex", gap: 10 }}>
            <select className="input" value={form.day} onChange={(e) => setForm((f) => ({ ...f, day: e.target.value }))} style={{ flex: 1 }}>{DAYS.map((d) => <option key={d}>{d}</option>)}</select>
            <input className="input" placeholder="e.g. 6:00–7:00 PM" value={form.time} onChange={(e) => setForm((f) => ({ ...f, time: e.target.value }))} style={{ flex: 2 }} />
          </div>
          <input className="input" placeholder="Join link (Zoom / Meet), optional" value={form.link} onChange={(e) => setForm((f) => ({ ...f, link: e.target.value }))} />
          <button className="btnP" onClick={add} style={{ width: "100%", justifyContent: "center" }}><Icon name="plus" size={15} color="#fff" sw={2.5} /> Add class</button>
        </div>
      )}
    </>
  );
}
function Row({ subject, teacher, day, time, link, onEdit, onRemove }) {
  const col = DAYCOL[day] || "#2F6BFF";
  return (
    <div className="card" style={{ padding: "12px 14px", marginBottom: 8, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 14.5, fontWeight: 700, color: "var(--ink)" }}>{subject}</div>
        {teacher ? <div style={{ fontSize: 12, color: "var(--inkSoft)", marginTop: 2 }}>{teacher}</div> : null}
        {onEdit && (link
          ? <div style={{ fontSize: 11, color: "#1E9E5A", fontWeight: 700, marginTop: 3, display: "inline-flex", alignItems: "center", gap: 4 }}><Icon name="globe" size={11} color="#1E9E5A" sw={2.4} /> Join link set</div>
          : <div style={{ fontSize: 11, color: "#9AA7BE", marginTop: 3 }}>No join link yet</div>)}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <div style={{ textAlign: "right" }}>
          <span style={{ display: "inline-block", fontSize: 11, fontWeight: 800, color: "#fff", background: col, padding: "3px 9px", borderRadius: 999 }}>{day}</span>
          <div style={{ fontSize: 11.5, color: "var(--inkSoft)", fontWeight: 600, marginTop: 3, whiteSpace: "nowrap" }}>{time}</div>
        </div>
        {onEdit && <button className="btnGhost" onClick={onEdit} style={{ padding: 7 }}><Icon name="pin" size={13} color="#52617A" /></button>}
        {onRemove && <button className="btnGhost" onClick={onRemove}><Icon name="trash" size={14} color="#FF6B5E" /></button>}
      </div>
    </div>
  );
}

/* ---------- Photos ---------- */
/* ---------- Ebooks (textbooks per grade) ---------- */
function Ebooks() {
  const lbl = { fontSize: 12, fontWeight: 700, color: "var(--ink)", display: "block", margin: "2px 0 6px" };
  const [list, setList] = useState(null);
  const [grade, setGrade] = useState(GRADES[0]);
  const [subject, setSubject] = useState("");
  const [busy, setBusy] = useState(false);
  const [prog, setProg] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => { store.listEbooks().then(setList); }, []);

  const clean = (name) => name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();

  async function uploadMany(files) {
    setErr("");
    if (!subject.trim()) { setErr("Enter the subject first (e.g. English)."); return; }
    if (!files.length) { setErr("No PDF files found."); return; }
    setBusy(true);
    const folder = [academicYear(), grade, subject.trim(), "Ebooks"].join("/");
    const added = [];
    try {
      for (let i = 0; i < files.length; i++) {
        setProg(`Uploading ${i + 1} of ${files.length}: ${files[i].name}`);
        const r = await uploadToDrive(folder, files[i]);
        const rec = await store.addEbook({ grade, subject: subject.trim(), title: clean(files[i].name), link: r.downloadUrl || r.openUrl || "", viewUrl: r.viewUrl || "", openUrl: r.openUrl || "", downloadUrl: r.downloadUrl || "", fileName: r.name || files[i].name });
        added.push(rec);
        setList((l) => { const rest = (l || []).filter((x) => x.id !== rec.id); return [rec, ...rest]; });
      }
      setProg(`Done — added ${added.length} ebook${added.length === 1 ? "" : "s"} to ${grade} · ${subject.trim()}.`);
      setSubject("");
    } catch (e2) { setErr(e2.message || "Upload failed"); setProg(""); }
    finally { setBusy(false); setTimeout(() => setProg(""), 6000); }
  }

  async function onPick(e) {
    const picked = Array.from(e.target.files || []); e.target.value = "";
    if (!picked.length) return;
    // A single .zip -> unzip and upload every PDF inside
    if (picked.length === 1 && /\.zip$/i.test(picked[0].name)) {
      setErr(""); setBusy(true); setProg("Reading zip…");
      try {
        const JSZip = (await import("jszip")).default;
        const zip = await JSZip.loadAsync(picked[0]);
        const entries = Object.values(zip.files).filter((f) => !f.dir && /\.pdf$/i.test(f.name));
        const files = [];
        for (const ent of entries) {
          const blob = await ent.async("blob");
          files.push(new File([blob], ent.name.split("/").pop(), { type: "application/pdf" }));
        }
        await uploadMany(files);
      } catch (e2) { setErr(e2.message || "Could not read the zip."); setBusy(false); setProg(""); }
      return;
    }
    await uploadMany(picked.filter((f) => /\.pdf$/i.test(f.name)));
  }

  async function remove(id) { await store.removeEbook(id); setList((l) => l.filter((e) => e.id !== id)); }

  const [linkTitle, setLinkTitle] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  async function addByLink() {
    setErr("");
    if (!linkTitle.trim()) { setErr("Add a title for the link."); return; }
    if (!/^https?:\/\//i.test(linkUrl.trim())) { setErr("Paste a valid Drive link (https://…)."); return; }
    const url = linkUrl.trim();
    const rec = await store.addEbook({ grade, subject: subject.trim(), title: linkTitle.trim(), link: url, openUrl: url, viewUrl: "", downloadUrl: "", fileName: "" });
    setList((l) => { const rest = (l || []).filter((x) => x.id !== rec.id); return [rec, ...rest]; });
    setLinkTitle(""); setLinkUrl(""); setProg("Added. It now shows for " + grade + (subject.trim() ? " · " + subject.trim() : "") + ".");
    setTimeout(() => setProg(""), 5000);
  }

  const [editId, setEditId] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [editSubject, setEditSubject] = useState("");
  async function saveEbookEdit(id) {
    const patch = { title: editTitle.trim(), subject: editSubject.trim() };
    await store.updateEbook(id, patch);
    setList((l) => l.map((e) => (e.id === id ? { ...e, ...patch } : e)));
    setEditId(null);
  }

  const byGrade = {};
  (list || []).forEach((e) => { (byGrade[e.grade] = byGrade[e.grade] || []).push(e); });

  return (
    <>
      <div className="card" style={{ padding: 15, marginBottom: 16, borderColor: "var(--azure)" }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: "var(--ink)", marginBottom: 10 }}>Add textbooks (NCERT / CBSE ebooks)</div>
        <div style={{ display: "flex", gap: 10 }}>
          <div style={{ flex: 1 }}>
            <label style={lbl}>Grade</label>
            <select className="input" value={grade} onChange={(e) => setGrade(e.target.value)}>{GRADES.map((g) => <option key={g}>{g}</option>)}</select>
          </div>
          <div style={{ flex: 1 }}>
            <label style={lbl}>Subject</label>
            <input className="input" placeholder="e.g. English" value={subject} onChange={(e) => setSubject(e.target.value)} />
          </div>
        </div>
        {hasDrive ? (
          <label className="btnP" style={{ width: "100%", justifyContent: "center", background: busy ? "#9AA7BE" : "var(--azure)", cursor: busy ? "default" : "pointer", marginTop: 4 }}>
            <Icon name="plus" size={15} color="#fff" sw={2.5} /> {busy ? "Uploading…" : "Upload PDFs or a .zip (many at once)"}
            <input type="file" accept="application/pdf,.pdf,.zip" multiple disabled={busy} onChange={onPick} style={{ display: "none" }} />
          </label>
        ) : (
          <div style={{ fontSize: 12.5, color: "#8A5A12", background: "var(--tintAmber)", borderRadius: 10, padding: 10 }}>Connect Google Drive (Apps Script) to upload ebooks. See DRIVE-SETUP.md.</div>
        )}
        {prog && <div style={{ fontSize: 12.5, color: "#1E7A45", fontWeight: 700, marginTop: 8 }}>{prog}</div>}
        {err && <div style={{ color: "#FF6B5E", fontSize: 12.5, fontWeight: 600, marginTop: 8 }}>{err}</div>}
        {hasDrive && <p style={{ fontSize: 11.5, color: "var(--inkSoft)", margin: "10px 2px 0" }}>
          Pick <b>one grade + subject</b>, then select <b>all its PDFs at once</b> — or drop the whole <b>.zip</b>. (Needs the Drive Apps Script deployed.)
        </p>}

        <div style={{ borderTop: "1px solid var(--line)", margin: "14px 0 0", paddingTop: 12 }}>
          <div style={{ fontSize: 12.5, fontWeight: 700, color: "var(--ink)", marginBottom: 8 }}>Or add by Google Drive link (no upload needed)</div>
          <label style={lbl}>Title</label>
          <input className="input" placeholder="e.g. English — Marigold, or Grade 3 English books" value={linkTitle} onChange={(e) => setLinkTitle(e.target.value)} />
          <label style={lbl}>Drive link (a file, or a shared folder)</label>
          <input className="input" placeholder="https://drive.google.com/…" value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} />
          <button className="btnP" onClick={addByLink} style={{ width: "100%", justifyContent: "center" }}><Icon name="plus" size={15} color="#fff" sw={2.5} /> Add link</button>
          <p style={{ fontSize: 11.5, color: "var(--inkSoft)", margin: "10px 2px 0" }}>
            Upload the book(s) to your KTN Drive yourself, set them to <b>“Anyone with the link”</b>, and paste the link here. <b>Tip:</b> paste a <b>folder</b> link once — then any PDF you add to that folder in Drive shows up automatically. Uses the Grade &amp; Subject selected above.
          </p>
        </div>
      </div>

      {list === null ? <p className="para">Loading…</p> : (list.length === 0 ? (
        <div className="card" style={{ padding: 22, textAlign: "center", color: "var(--inkSoft)", fontSize: 14 }}>No ebooks yet.</div>
      ) : GRADES.filter((g) => byGrade[g]).map((g) => (
        <div key={g} style={{ marginBottom: 14 }}>
          <div style={{ fontFamily: "'Plus Jakarta Sans',sans-serif", fontWeight: 800, fontSize: 13, color: "var(--azure)", margin: "4px 2px 8px" }}>{g}</div>
          {byGrade[g].map((e) => editId === e.id ? (
            <div key={e.id} className="card" style={{ padding: 12, marginBottom: 8, borderColor: "var(--azure)" }}>
              <input className="input" value={editTitle} onChange={(ev) => setEditTitle(ev.target.value)} placeholder="Title" />
              <input className="input" value={editSubject} onChange={(ev) => setEditSubject(ev.target.value)} placeholder="Subject" />
              <div style={{ display: "flex", gap: 8 }}>
                <button className="btnP" onClick={() => saveEbookEdit(e.id)} style={{ flex: 1, justifyContent: "center" }}>Save</button>
                <button className="btnGhost" onClick={() => setEditId(null)} style={{ padding: "10px 14px" }}>Cancel</button>
              </div>
            </div>
          ) : (
            <div key={e.id} className="card" style={{ padding: "11px 14px", marginBottom: 8, display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{ width: 38, height: 38, borderRadius: 11, background: "var(--tintBlue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Icon name="book" size={18} color="#2F6BFF" sw={2.2} /></div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13.5, fontWeight: 700, color: "var(--ink)" }}>{e.title}</div>
                <div style={{ fontSize: 11.5, color: "var(--inkSoft)" }}>{e.subject || "General"}</div>
              </div>
              {(e.openUrl || e.link) && <a href={e.openUrl || e.link} target="_blank" rel="noopener noreferrer" className="btnGhost" style={{ padding: 7 }} title="Open"><Icon name="globe" size={14} color="#2F6BFF" /></a>}
              <button className="btnGhost" onClick={() => { setEditId(e.id); setEditTitle(e.title || ""); setEditSubject(e.subject || ""); }} style={{ padding: 7 }} title="Rename"><Icon name="edit" size={14} color="#2F6BFF" /></button>
              <button className="btnGhost" onClick={() => remove(e.id)} style={{ padding: 7 }}><Icon name="trash" size={14} color="#FF6B5E" /></button>
            </div>
          ))}
        </div>
      )))}
    </>
  );
}

function Photos() {
  const [list, setList] = useState(null);
  const [form, setForm] = useState({ src: "", cap: "" });
  useEffect(() => { store.listGalleryExtra().then(setList); }, []);
  async function add() {
    if (!form.src.trim()) return;
    const rec = await store.addGalleryExtra({ src: form.src.trim(), cap: form.cap.trim() });
    setList((l) => [...(l || []), rec]); setForm({ src: "", cap: "" });
  }
  async function remove(id) { await store.removeGalleryExtra(id); setList((l) => l.filter((g) => g.id !== id)); }
  return (
    <>
      <div className="card" style={{ padding: 15, marginBottom: 16, borderColor: "var(--azure)" }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: "var(--ink)", marginBottom: 10 }}>Add a photo to the home gallery</div>
        <ImagePicker value={form.src} onChange={(v) => setForm((f) => ({ ...f, src: v }))} shape="square" maxSize={900} quality={0.75} />
        <input className="input" placeholder="Caption (e.g. KTN teachers, annual day)" value={form.cap} onChange={(e) => setForm((f) => ({ ...f, cap: e.target.value }))} />
        <button className="btnP" onClick={add} style={{ width: "100%", justifyContent: "center" }}><Icon name="plus" size={15} color="#fff" sw={2.5} /> Add photo</button>
        <p style={{ fontSize: 11.5, color: "var(--inkSoft)", margin: "10px 2px 0" }}>Upload a photo from your phone or computer, or paste an image link. Uploaded photos are shrunk automatically to keep things fast and free.</p>
      </div>
      {list === null ? <p className="para">Loading…</p> : (list || []).length === 0 ? (
        <div className="card" style={{ padding: 24, textAlign: "center", color: "var(--inkSoft)", fontSize: 14 }}>No added photos yet. The built-in gallery still shows on the home page.</div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          {list.map((g) => (
            <div key={g.id} className="card" style={{ overflow: "hidden", padding: 0 }}>
              <img src={g.src} alt={g.cap} style={{ width: "100%", height: 110, objectFit: "cover", display: "block" }} />
              <div style={{ padding: "8px 10px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                <span style={{ fontSize: 12, color: "var(--ink)", fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{g.cap || "Photo"}</span>
                <button className="btnGhost" onClick={() => remove(g.id)} style={{ padding: 6 }}><Icon name="trash" size={13} color="#FF6B5E" /></button>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

/* ---------- Teacher profiles (public directory) ---------- */
function TeacherProfiles() {
  const [list, setList] = useState(null);
  const [form, setForm] = useState({ name: "", role: "", joined: "", left: "", photo: "" });
  const [busy, setBusy] = useState(false);
  const [editId, setEditId] = useState(null);
  const [edit, setEdit] = useState({ name: "", role: "", joined: "", left: "", photo: "" });
  useEffect(() => { store.listDirectory().then(setList); }, []);

  async function add() {
    if (!form.name.trim()) return;
    setBusy(true);
    try {
      const rec = await store.addDirectory({ name: form.name.trim(), role: form.role.trim(), joined: form.joined.trim(), left: form.left.trim(), photo: form.photo || "" });
      setList((l) => [...(l || []), rec]); setForm({ name: "", role: "", joined: "", left: "", photo: "" });
    } finally { setBusy(false); }
  }
  async function importBuiltin() {
    setBusy(true);
    try {
      const items = BUILTIN_TEACHERS.map((t) => ({ name: t.name, role: t.role, joined: t.joined, photo: t.photo }));
      const recs = await store.importDirectory(items);
      setList((l) => [...(l || []), ...recs]);
    } finally { setBusy(false); }
  }
  async function remove(id) { await store.removeDirectory(id); setList((l) => l.filter((d) => d.id !== id)); }
  function startEdit(d) { setEditId(d.id); setEdit({ name: d.name, role: d.role || "", joined: d.joined || "", left: d.left || "", photo: d.photo || "" }); }
  async function saveEdit(id) { await store.updateDirectory(id, edit); setList((l) => l.map((d) => (d.id === id ? { ...d, ...edit } : d))); setEditId(null); }

  return (
    <>
      {(list !== null && list.length === 0) && (
        <div className="card" style={{ padding: 14, marginBottom: 16, background: "var(--tintBlue)", border: "none" }}>
          <div style={{ fontSize: 13, color: "var(--navy)", fontWeight: 600, marginBottom: 10 }}>The public Teachers page currently shows the built-in profiles. Import them to edit, or just add new teachers below.</div>
          <button className="btnP" onClick={importBuiltin} disabled={busy} style={{ justifyContent: "center" }}><Icon name="plus" size={15} color="#fff" sw={2.5} /> {busy ? "Importing…" : "Import built-in profiles"}</button>
        </div>
      )}

      <div className="card" style={{ padding: 16, marginBottom: 16, borderColor: "var(--azure)" }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: "var(--ink)", marginBottom: 10 }}>Add a teacher profile</div>
        <ImagePicker value={form.photo} onChange={(v) => setForm((f) => ({ ...f, photo: v }))} shape="circle" maxSize={300} />
        <input className="input" placeholder="Name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
        <input className="input" placeholder="Role (e.g. Grade 3 · English)" value={form.role} onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))} />
        <input className="input" placeholder="Since (e.g. 2020)" value={form.joined} onChange={(e) => setForm((f) => ({ ...f, joined: e.target.value }))} />
        <input className="input" placeholder="Left (blank if still teaching)" value={form.left} onChange={(e) => setForm((f) => ({ ...f, left: e.target.value }))} />
        <button className="btnP" onClick={add} disabled={busy} style={{ width: "100%", justifyContent: "center" }}><Icon name="plus" size={15} color="#fff" sw={2.5} /> Add profile</button>
      </div>

      {list === null ? <p className="para">Loading…</p> : list.map((d) => editId === d.id ? (
        <div key={d.id} className="card" style={{ padding: 14, marginBottom: 8, borderColor: "var(--azure)" }}>
          <ImagePicker value={edit.photo} onChange={(v) => setEdit((s) => ({ ...s, photo: v }))} shape="circle" maxSize={300} />
          <input className="input" placeholder="Name" value={edit.name} onChange={(e) => setEdit((s) => ({ ...s, name: e.target.value }))} />
          <input className="input" placeholder="Role" value={edit.role} onChange={(e) => setEdit((s) => ({ ...s, role: e.target.value }))} />
          <input className="input" placeholder="Since" value={edit.joined} onChange={(e) => setEdit((s) => ({ ...s, joined: e.target.value }))} />
          <input className="input" placeholder="Left (blank if still teaching)" value={edit.left} onChange={(e) => setEdit((s) => ({ ...s, left: e.target.value }))} />
          <div style={{ display: "flex", gap: 8 }}>
            <button className="btnP" onClick={() => saveEdit(d.id)} style={{ flex: 1, justifyContent: "center" }}>Save</button>
            <button className="btnGhost" onClick={() => setEditId(null)} style={{ padding: "10px 14px" }}>Cancel</button>
          </div>
        </div>
      ) : (
        <div key={d.id} className="card" style={{ padding: "12px 14px", marginBottom: 8, display: "flex", alignItems: "center", gap: 12 }}>
          {d.photo ? <img src={d.photo} alt="" style={{ width: 44, height: 44, borderRadius: "50%", objectFit: "cover" }} /> : <div style={{ width: 44, height: 44, borderRadius: "50%", background: "#EAF1FF" }} />}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: "var(--ink)" }}>{d.name}</div>
            <div style={{ fontSize: 11.5, color: "var(--inkSoft)" }}>{d.role}{d.joined ? (d.left ? ` · ${d.joined}\u2013${d.left}` : ` · since ${d.joined}`) : ""}</div>
          </div>
          <button className="btnGhost" onClick={() => startEdit(d)} style={{ padding: 7 }}><Icon name="pin" size={13} color="#52617A" /></button>
          <button className="btnGhost" onClick={() => remove(d.id)}><Icon name="trash" size={15} color="#FF6B5E" /></button>
        </div>
      ))}
    </>
  );
}

/* ---------- Site content (founders, history, home-page text) ---------- */
// Manage the home-page popup notices (carousel). Stored in the site content
// doc as popupNotices: [{ id, on, image, title, body, link, createdAt }].
const NOTICE_EMPTY = { on: true, image: "", title: "", body: "", link: "" };
function NoticesManager() {
  const [list, setList] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [editing, setEditing] = useState(null); // "new" | index | null
  const [draft, setDraft] = useState(NOTICE_EMPTY);
  const [tab, setTab] = useState("");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const lbl = { fontSize: 12, fontWeight: 700, color: "var(--ink)", display: "block", margin: "8px 0 6px" };

  useEffect(() => {
    store.getSiteContent().then((s) => { setList(s && Array.isArray(s.popupNotices) ? s.popupNotices : []); setLoaded(true); }).catch(() => setLoaded(true));
  }, []);

  async function persist(next) { setBusy(true); try { await store.saveSiteContent({ popupNotices: next }); setList(next); } finally { setBusy(false); } }
  function openNew() { setDraft({ ...NOTICE_EMPTY }); setTab(""); setUrl(""); setEditing("new"); }
  function openEdit(i) { const n = list[i]; setDraft({ ...n }); const lnk = n.link || ""; if (/^https?:\/\//i.test(lnk)) { setUrl(lnk); setTab(""); } else { setTab(lnk); setUrl(""); } setEditing(i); }

  async function saveDraft() {
    const link = (url.trim() || tab);
    const d = { id: draft.id || ("n" + Date.now()), on: draft.on !== false, image: (draft.image || "").trim(), title: (draft.title || "").trim(), body: (draft.body || "").trim(), link };
    if (!d.image && !d.title && !d.body) return;
    const sig = (x) => (x.image || "") + "|" + (x.title || "") + "|" + (x.body || "");
    let next;
    if (editing === "new") { d.createdAt = Date.now(); next = [...list, d]; }
    else { const orig = list[editing] || {}; d.createdAt = (sig(d) !== sig(orig) || !orig.createdAt) ? Date.now() : orig.createdAt; next = list.map((n, i) => (i === editing ? d : n)); }
    await persist(next); setEditing(null);
  }
  async function del(i) { await persist(list.filter((_, j) => j !== i)); }
  async function toggleOn(i) { await persist(list.map((n, j) => (j === i ? { ...n, on: !(n.on !== false) } : n))); }

  if (!loaded) return <Section title="Home popups / notices"><p className="para">Loading…</p></Section>;

  return (
    <Section title="Home popups / notices">
      {editing === null ? (<>
        {list.length === 0 && <p style={{ fontSize: 12.5, color: "var(--inkSoft)", margin: "0 0 8px" }}>No notices yet. Add one to show a popup on the home page.</p>}
        {list.map((n, i) => (
          <div key={n.id || i} className="card" style={{ padding: 12, marginBottom: 8, display: "flex", alignItems: "center", gap: 10 }}>
            {n.image ? <img src={n.image} alt="" style={{ width: 44, height: 44, borderRadius: 8, objectFit: "cover", flexShrink: 0 }} /> : <div style={{ width: 44, height: 44, borderRadius: 8, background: "var(--tintBlue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Icon name="info" size={20} color="#2F6BFF" /></div>}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 13.5, color: "var(--ink)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{n.title || n.body || "(image only)"}</div>
              <div style={{ fontSize: 11.5, color: n.on !== false ? "#1E7A45" : "var(--inkSoft)", fontWeight: 700 }}>{n.on !== false ? "Showing" : "Hidden"}</div>
            </div>
            <button className="btnGhost" onClick={() => toggleOn(i)} title={n.on !== false ? "Hide" : "Show"} style={{ padding: 8 }}><Icon name={n.on !== false ? "check" : "x"} size={15} color={n.on !== false ? "#1E9E5A" : "#52617A"} /></button>
            <button className="btnGhost" onClick={() => openEdit(i)} title="Edit" style={{ padding: 8 }}><Icon name="edit" size={15} color="#2F6BFF" /></button>
            <button className="btnGhost" onClick={() => del(i)} title="Delete" style={{ padding: 8 }}><Icon name="trash" size={15} color="#FF6B5E" /></button>
          </div>
        ))}
        <button className="btnP" onClick={openNew} disabled={busy} style={{ width: "100%", justifyContent: "center", marginTop: 4 }}><Icon name="plus" size={15} color="#fff" sw={2.5} /> Add notice</button>
        <p style={{ fontSize: 11.5, color: "var(--inkSoft)", margin: "8px 2px 0" }}>Each notice shows for <b>5 days</b>, then stops. Several notices appear as a swipeable carousel. Visitors can close it (reappears next visit) or tap “Don't show again today”.</p>
      </>) : (<>
        <label style={lbl}>Image link (optional)</label>
        <input className="input" value={draft.image} onChange={(e) => setDraft({ ...draft, image: e.target.value })} placeholder="https://… (poster/flyer image)" />
        {(draft.image || "").trim() && <img src={draft.image.trim()} alt="preview" style={{ width: "100%", borderRadius: 10, margin: "2px 0 6px", border: "1px solid var(--line)" }} />}
        <label style={lbl}>Title</label>
        <input className="input" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="e.g. Annual Day 2026" />
        <label style={lbl}>Message</label>
        <textarea className="input" rows={3} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} style={{ resize: "vertical" }} placeholder="Short message (optional if you have an image)" />
        <label style={lbl}>Opens when clicked</label>
        <select className="input" value={tab} onChange={(e) => setTab(e.target.value)}>
          <option value="">— Nothing —</option>
          <option value="news">News page</option>
          <option value="apply">Apply page</option>
          <option value="gallery">Gallery page</option>
          <option value="about">About page</option>
          <option value="classes">Classes page</option>
          <option value="teachers">Teachers page</option>
        </select>
        <label style={lbl}>Or an external link (overrides the menu)</label>
        <input className="input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" />
        <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer", margin: "10px 0 2px" }}>
          <input type="checkbox" checked={draft.on !== false} onChange={(e) => setDraft({ ...draft, on: e.target.checked })} style={{ width: 18, height: 18 }} />
          <span style={{ fontSize: 13, fontWeight: 600, color: "var(--ink)" }}>Show this notice now</span>
        </label>
        <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
          <button className="btnGhost" onClick={() => setEditing(null)}>Cancel</button>
          <button className="btnP" onClick={saveDraft} disabled={busy} style={{ flex: 1, justifyContent: "center" }}>{busy ? "Saving…" : editing === "new" ? "Add notice" : "Save changes"}</button>
        </div>
      </>)}
    </Section>
  );
}

function SiteContent() {
  const [loaded, setLoaded] = useState(false);
  const [taglines, setTaglines] = useState("");
  const [teach, setTeach] = useState("");
  const [press, setPress] = useState(PRESS_DEF);
  const [leader, setLeader] = useState(LEADER_DEF);
  const [founders, setFounders] = useState(FOUNDERS_DEF);
  const [milestones, setMilestones] = useState(MILESTONES_DEF);
  const [calendarImage, setCalendarImage] = useState("");
  const [stats, setStats] = useState({ years: "6", students: "100+", grades: "7", free: "Free" });
  const [admissionsOpen, setAdmissionsOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    store.getSiteContent().then((s) => {
      s = s || {};
      setTaglines((s.taglines && s.taglines.length ? s.taglines : ROTATING).join("\n"));
      setTeach((s.teach && s.teach.length ? s.teach : TEACH_DEF).join("\n"));
      setPress(s.press || PRESS_DEF);
      setLeader(s.leaderMessage || LEADER_DEF);
      setFounders(s.founders && s.founders.length ? s.founders : FOUNDERS_DEF);
      setMilestones(s.milestones && s.milestones.length ? s.milestones : MILESTONES_DEF);
      setCalendarImage(s.calendarImage || "");
      setStats(s.stats || { years: "6", students: "100+", grades: "7", free: "Free" });
      setAdmissionsOpen(s.admissionsOpen === true);
      setLoaded(true);
    });
  }, []);

  async function useLiveCount() {
    const all = await store.listStudents();
    const rounded = Math.floor(all.length / 50) * 50;
    setStats((st) => ({ ...st, students: (rounded < 50 ? all.length : rounded) + "+" }));
  }

  async function save() {
    setBusy(true); setSaved(false);
    try {
      await store.saveSiteContent({
        taglines: taglines.split("\n").map((x) => x.trim()).filter(Boolean),
        teach: teach.split("\n").map((x) => x.trim()).filter(Boolean),
        press, leaderMessage: leader, founders, milestones, calendarImage, stats, admissionsOpen,
      });
      setSaved(true);
    } finally { setBusy(false); }
  }

  if (!loaded) return <p className="para">Loading…</p>;
  const lbl = { fontSize: 12, fontWeight: 700, color: "var(--ink)", display: "block", margin: "2px 0 6px" };

  return (
    <>
      <Section title="Admissions, open or close the Apply page">
        <label style={{ display: "flex", alignItems: "center", gap: 11, cursor: "pointer", padding: "4px 0" }}>
          <input type="checkbox" checked={admissionsOpen} onChange={(e) => setAdmissionsOpen(e.target.checked)} style={{ width: 20, height: 20, flexShrink: 0 }} />
          <span style={{ fontSize: 14, fontWeight: 800, color: admissionsOpen ? "#1E7A45" : "#B4541E" }}>
            {admissionsOpen ? "OPEN, accepting applications" : "CLOSED, Apply page shows the closed message"}
          </span>
        </label>
        <p style={{ fontSize: 11.5, color: "var(--inkSoft)", margin: "4px 2px 0" }}>
          Tick or untick, then press <b>Save</b> below. This opens or closes the public Apply page for everyone right away, no rebuild needed.
        </p>
      </Section>

      <NoticesManager />
      <Section title="Home, rotating taglines (one per line)">
        <textarea className="input" rows={4} value={taglines} onChange={(e) => setTaglines(e.target.value)} style={{ resize: "vertical" }} />
      </Section>
      <Section title="Home, “What we teach” chips (one per line)">
        <textarea className="input" rows={4} value={teach} onChange={(e) => setTeach(e.target.value)} style={{ resize: "vertical" }} />
      </Section>

      <Section title="Home, “In the news” card">
        <label style={lbl}>Outlet</label><input className="input" value={press.outlet} onChange={(e) => setPress({ ...press, outlet: e.target.value })} />
        <label style={lbl}>Title</label><input className="input" value={press.title} onChange={(e) => setPress({ ...press, title: e.target.value })} />
        <label style={lbl}>Link</label><input className="input" value={press.url} onChange={(e) => setPress({ ...press, url: e.target.value })} />
        <label style={lbl}>Summary</label><textarea className="input" rows={3} value={press.blurb} onChange={(e) => setPress({ ...press, blurb: e.target.value })} style={{ resize: "vertical" }} />
      </Section>

      <Section title="Home, headline statistics (update each year)">
        <div style={{ display: "flex", gap: 10 }}>
          <div style={{ flex: 1 }}><label style={lbl}>Years</label><input className="input" value={stats.years} onChange={(e) => setStats((s) => ({ ...s, years: e.target.value }))} /></div>
          <div style={{ flex: 1 }}><label style={lbl}>Students / year</label><input className="input" value={stats.students} onChange={(e) => setStats((s) => ({ ...s, students: e.target.value }))} /></div>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <div style={{ flex: 1 }}><label style={lbl}>Grade levels</label><input className="input" value={stats.grades} onChange={(e) => setStats((s) => ({ ...s, grades: e.target.value }))} /></div>
          <div style={{ flex: 1 }}><label style={lbl}>Cost label</label><input className="input" value={stats.free} onChange={(e) => setStats((s) => ({ ...s, free: e.target.value }))} /></div>
        </div>
        <button className="btnGhost" onClick={useLiveCount} style={{ color: "var(--azure)", fontWeight: 700, fontSize: 13, marginTop: 2 }}>Use current student count (rounded)</button>
        <p style={{ fontSize: 11.5, color: "var(--inkSoft)", margin: "6px 2px 0" }}>Type “100+”, “150+”, etc. The button reads your live roster and rounds down to the nearest 50 (e.g. 112 → 100+, 164 → 150+).</p>
      </Section>

      <Section title="Academic calendar image (replace each year)">
        <ImagePicker value={calendarImage} onChange={setCalendarImage} shape="square" maxSize={1400} quality={0.82} />
        <p style={{ fontSize: 11.5, color: "var(--inkSoft)", margin: "2px 2px 0" }}>Upload next year's calendar image here. Leave empty to show the built-in 2026–27 calendar.</p>
      </Section>

      <Section title="Founders">
        {founders.map((f, i) => (
          <div key={i} className="card" style={{ padding: 12, marginBottom: 8 }}>
            <ImagePicker value={f.photo || ""} onChange={(v) => setFounders(upd(founders, i, { photo: v }))} shape="circle" maxSize={320} />
            <input className="input" placeholder="Name" value={f.name} onChange={(e) => setFounders(upd(founders, i, { name: e.target.value }))} />
            <input className="input" placeholder="Role" value={f.role} onChange={(e) => setFounders(upd(founders, i, { role: e.target.value }))} />
            <textarea className="input" placeholder="Message (optional)" rows={2} value={f.message || ""} onChange={(e) => setFounders(upd(founders, i, { message: e.target.value }))} style={{ resize: "vertical" }} />
            <button className="btnGhost" onClick={() => setFounders(founders.filter((_, k) => k !== i))} style={{ color: "#FF6B5E", fontSize: 12.5, fontWeight: 600 }}>Remove</button>
          </div>
        ))}
        <button className="btnGhost" onClick={() => setFounders([...founders, { name: "", role: "", message: "", photo: "" }])} style={{ color: "var(--azure)", fontWeight: 700, fontSize: 13 }}>+ Add founder</button>
      </Section>

      <Section title="Director's / leadership message">
        <label style={lbl}>Name</label><input className="input" value={leader.name} onChange={(e) => setLeader({ ...leader, name: e.target.value })} />
        <label style={lbl}>Role</label><input className="input" value={leader.role} onChange={(e) => setLeader({ ...leader, role: e.target.value })} />
        <label style={lbl}>Message</label><textarea className="input" rows={3} value={leader.message} onChange={(e) => setLeader({ ...leader, message: e.target.value })} style={{ resize: "vertical" }} />
      </Section>

      <Section title="History timeline (About page)">
        {milestones.map((m, i) => (
          <div key={i} className="card" style={{ padding: 12, marginBottom: 8 }}>
            <div style={{ display: "flex", gap: 8 }}>
              <input className="input" placeholder="Year" value={m.year} onChange={(e) => setMilestones(upd(milestones, i, { year: e.target.value }))} style={{ flex: 1 }} />
              <input className="input" placeholder="#color" value={m.color || "#2F6BFF"} onChange={(e) => setMilestones(upd(milestones, i, { color: e.target.value }))} style={{ width: 100 }} />
            </div>
            <input className="input" placeholder="Title" value={m.title} onChange={(e) => setMilestones(upd(milestones, i, { title: e.target.value }))} />
            <textarea className="input" placeholder="Description" rows={2} value={m.body} onChange={(e) => setMilestones(upd(milestones, i, { body: e.target.value }))} style={{ resize: "vertical" }} />
            <button className="btnGhost" onClick={() => setMilestones(milestones.filter((_, k) => k !== i))} style={{ color: "#FF6B5E", fontSize: 12.5, fontWeight: 600 }}>Remove</button>
          </div>
        ))}
        <button className="btnGhost" onClick={() => setMilestones([...milestones, { year: "", title: "", body: "", color: "#2F6BFF" }])} style={{ color: "var(--azure)", fontWeight: 700, fontSize: 13 }}>+ Add milestone</button>
      </Section>

      <button className="btnP" onClick={save} disabled={busy} style={{ width: "100%", justifyContent: "center", marginTop: 8, opacity: busy ? 0.7 : 1 }}>
        {saved ? <><Icon name="check" size={16} color="#fff" sw={2.5} /> Saved</> : (busy ? "Saving…" : "Save all content")}
      </button>
      <div style={{ height: 8 }} />
    </>
  );
}
function Section({ title, children }) {
  return (
    <div style={{ marginBottom: 18 }}>
      <h3 className="h2" style={{ marginBottom: 10 }}>{title}</h3>
      {children}
    </div>
  );
}
function upd(arr, i, patch) { return arr.map((x, k) => (k === i ? { ...x, ...patch } : x)); }
