document.documentElement.lang = 'pt-BR';
try {
  const raw = localStorage.getItem('photocraft.preferences');
  const preferences = raw ? JSON.parse(raw) : {version:2};
  if (preferences && typeof preferences === 'object' && !Array.isArray(preferences)) {
    preferences.interface ??= {};
    if (preferences.interface && typeof preferences.interface === 'object' && !Array.isArray(preferences.interface)) {
      preferences.interface.language = 'pt-br';
      localStorage.setItem('photocraft.preferences', JSON.stringify(preferences));
    }
  }
} catch { /* Storage denial must not prevent opening the native editor. */ }
