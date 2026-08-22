/* ==========================================================================
   FBA ERP Module Registry
   --------------------------------------------------------------------------
   One entry per surviving dashboard folder: /super-admin /ict /principal
   /registrar /head-master /teacher /student. Legacy VP/counselor entries removed.
   ========================================================================== */
window.FBA_MODULES = {
  super_admin: ["users", "roles", "permissions", "institution_settings", "workflows", "audit"],
  ict: ["users", "devices", "support_tickets", "system_settings", "network", "security", "reports"],
  principal: ["approvals", "reports", "monitoring", "communication"],
  registrar: ["admissions", "students", "documents"],
  head_master: ["schools", "principals", "teachers", "students", "inspections", "statistics", "reports", "compliance"],
  teacher: ["attendance", "assignments", "assessments", "grades", "lessons"],
  student: ["profile", "academics", "attendance", "results", "finance", "library", "services", "communication"]
};
