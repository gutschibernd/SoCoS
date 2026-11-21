// Startet die Animation auf der Render-Seite. Eigene Datei statt eines
// eingebetteten Skripts, wie überall im Film.
window.ANIM = window.SophAnim.init({
  canvas: document.getElementById("leinwand"),
  width: 1920,
  height: 1080,
  pixelRatio: 1,
});
window.ANIM_BEREIT = true;
