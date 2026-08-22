/* ==========================================================================
   FBA Enterprise Frontend Core
   --------------------------------------------------------------------------
   Backend-aligned roles: super_admin, ict, principal, registrar, head_master,
   teacher, student. Legacy frontend-only VP/counselor roles have been
   removed — they do not exist in the Supabase backend's `profiles.role`
   values.

   Auditing/notifications now go through Supabase instead of localStorage.
   ========================================================================== */
window.FBACore = {
  roles: {
    super_admin: ["*"],
    ict: ["users", "devices", "support_tickets", "system_settings", "network", "security", "reports"],
    principal: ["dashboard", "approve", "view", "reports", "monitoring"],
    registrar: ["admission", "student_records", "documents", "reports"],
    head_master: ["district_dashboard", "monitoring", "inspections", "reports", "compliance", "statistics"],
    teacher: ["attendance", "lesson", "assessment", "grades", "assignments"],
    student: ["view_own", "submit"]
  },

  has(role, permission) {
    const perms = this.roles[role] || [];
    return perms.includes("*") || perms.includes(permission);
  },

  async protect(permission) {
    const { profile } = await window.FBA.getSessionProfile();
    if (!profile || !this.has(profile.role, permission)) {
      window.location.href = window.FBA.withPrefix("login.html");
      return false;
    }
    return true;
  },

  async audit(action, data) {
    try {
      await window.FBA.db.insert("audit_log", {
        action,
        data,
        created_at: new Date().toISOString()
      });
    } catch (err) {
      console.warn("[FBACore] audit log failed", err);
    }
  },

  async notify(message) {
    try {
      await window.FBA.db.insert("notifications", {
        message,
        created_at: new Date().toISOString()
      });
    } catch (err) {
      console.warn("[FBACore] notify failed", err);
    }
  }
};
