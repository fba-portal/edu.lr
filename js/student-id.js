/* ==========================================================================
   FBA — Unified Student ID# generator
   --------------------------------------------------------------------------
   One numbering sequence shared by:
     - registrar/application.html   (admissions.reference_code)
     - registrar/admissions.html    (admissions.reference_code)
     - registrar/registration.html  (students.student_id)

   There is no separate "reference number" anymore — the Student ID# is
   assigned exactly once, the first time a person is saved anywhere in the
   Application → Admission → Registration pipeline, and then carried
   through unchanged (never regenerated) from then on.

   Format: <4-digit year><3-digit sequence>, e.g. "2026001", "2026002" ...
   The 3-digit sequence resets to 001 at the start of each new calendar
   year — so the first Student ID# issued in 2027 is "2027001" regardless
   of how high the 2026 sequence went. It looks at the highest sequence
   number already used FOR THE CURRENT YEAR in EITHER table (so a reserved
   application Student ID# and an already-registered student's ID can
   never collide).
   ========================================================================== */
(function () {
  "use strict";
  window.FBA = window.FBA || {};
  const FBA = window.FBA;

  // Extracts the 3-digit sequence portion of a Student ID# that belongs to
  // `yearPrefix` (e.g. "2026"). IDs from other years, or values that don't
  // match the <year><3-digits> shape (e.g. old pre-migration IDs), return 0
  // so they can never influence the current year's count.
  function seqForYear(str, yearPrefix) {
    if (!str) return 0;
    const s = String(str).trim();
    if (s.length !== yearPrefix.length + 3 || !s.startsWith(yearPrefix)) return 0;
    const n = parseInt(s.slice(yearPrefix.length), 10);
    return Number.isNaN(n) ? 0 : n;
  }

  /**
   * Returns the next Student ID# (e.g. "2026001") that is safe to assign,
   * whether the record being created is an Application, an Admission, or
   * a direct Registration. Always call this at the moment of first save —
   * never on every page load — and store the result permanently on the
   * record so it is reused (never regenerated) from then on.
   */
  FBA.nextStudentId = async function nextStudentId() {
    const sb = window.sb;
    const yearPrefix = String(new Date().getFullYear());
    let highestSeq = 0;

    if (sb) {
      try {
        const { data } = await sb
          .from("students")
          .select("student_id")
          .ilike("student_id", yearPrefix + "%")
          .order("student_id", { ascending: false })
          .limit(1);
        if (data && data.length) highestSeq = Math.max(highestSeq, seqForYear(data[0].student_id, yearPrefix));
      } catch (err) {
        console.warn("[FBA] nextStudentId: could not read students table", err);
      }
      try {
        const { data } = await sb
          .from("admissions")
          .select("reference_code")
          .ilike("reference_code", yearPrefix + "%")
          .order("reference_code", { ascending: false })
          .limit(1);
        if (data && data.length) highestSeq = Math.max(highestSeq, seqForYear(data[0].reference_code, yearPrefix));
      } catch (err) {
        console.warn("[FBA] nextStudentId: could not read admissions table", err);
      }
    }

    return yearPrefix + String(highestSeq + 1).padStart(3, "0");
  };
})();
