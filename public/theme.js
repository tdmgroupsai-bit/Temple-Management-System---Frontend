// Applies the saved theme before the first paint, so there is no flash.
// A separate file (not an inline script) so the Content-Security-Policy can forbid inline scripts.
try {
  var t = localStorage.getItem('tms.theme');
  if (t === 'dark' || (!t && matchMedia('(prefers-color-scheme: dark)').matches)) document.documentElement.classList.add('dark');
} catch (e) {}
