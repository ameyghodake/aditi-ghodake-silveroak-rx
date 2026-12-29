// Supabase connection for the clinic database.
// The publishable (anon) key is safe to publish: access is protected by
// login + row-level security. Never place a privileged database credential here.
// Leave url and anon empty to run in local mode (browser-only, no login).
window.SUPABASE_CONFIG = {
  url: 'https://fmxqyfjbkiwuyezhwyus.supabase.co',
  anon: 'sb_publishable_sNFC49W91crw9uTehl1d6Q_sla3-wfF',
  allowSignup: false       // owner's account exists; add staff from the Supabase dashboard (see SETUP.md)
};
