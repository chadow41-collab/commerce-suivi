(async () => {
  try {
    const response = await fetch('./public/boot-app.js.gz?v=chat-musique-4');
    if (!response.ok) throw new Error(`Impossible de charger le moteur du jeu (${response.status}).`);
    const source = await new Response(
      response.body.pipeThrough(new DecompressionStream('gzip')),
    ).text();
    const moduleUrl = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
    await import(moduleUrl);
  } catch (error) {
    console.error('[La Veillée] Échec du démarrage :', error);
    const panel = document.createElement('div');
    panel.style.cssText = 'position:fixed;inset:20px;z-index:99999;padding:24px;border:1px solid #9a6d35;border-radius:16px;background:#101b18;color:#f0ecdc;font:14px/1.6 system-ui;white-space:pre-wrap;overflow:auto';
    panel.textContent = `La Veillée n’a pas pu démarrer.\n\n${error.message}\n\nVérifie ta connexion Internet et recharge la page.`;
    document.body.append(panel);
  }
})();