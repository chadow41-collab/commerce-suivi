const asset = (path) => new URL(path.replace(/^\.\//, ''), document.baseURI).href;

async function unpack(path) {
  const response = await fetch(asset(path));
  if (!response.ok) throw new Error(`Impossible de charger ${path} (${response.status}).`);
  if (!('DecompressionStream' in window)) {
    throw new Error('Ce navigateur ne prend pas en charge la décompression gzip intégrée. Mets ton navigateur à jour.');
  }
  const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).text();
}

async function boot() {
  const [css, world, ai, main] = await Promise.all([
    unpack('./public/styles.css.gz'),
    unpack('./public/src/world.js.gz'),
    unpack('./public/src/ai.js.gz'),
    unpack('./public/src/main.js.gz'),
  ]);

  const style = document.createElement('style');
  style.dataset.gameStyles = 'la-veillee';
  style.textContent = css;
  document.head.append(style);

  const moduleUrl = (source) => URL.createObjectURL(
    new Blob([source], { type: 'text/javascript' }),
  );
  const worldUrl = moduleUrl(world);
  const aiUrl = moduleUrl(ai);
  const linkedMain = main
    .replaceAll("'./world.js'", JSON.stringify(worldUrl))
    .replaceAll('"./world.js"', JSON.stringify(worldUrl))
    .replaceAll("'./ai.js'", JSON.stringify(aiUrl))
    .replaceAll('"./ai.js"', JSON.stringify(aiUrl));
  const mainUrl = moduleUrl(linkedMain);
  await import(mainUrl);
}

boot().catch((error) => {
  console.error('[La Veillée] Échec du démarrage :', error);
  const panel = document.createElement('div');
  panel.style.cssText = 'position:fixed;inset:20px;z-index:99999;padding:24px;border:1px solid #9a6d35;border-radius:16px;background:#101b18;color:#f0ecdc;font:14px/1.6 system-ui;white-space:pre-wrap;overflow:auto';
  panel.textContent = `La Veillée n’a pas pu démarrer.\n\n${error.message}\n\nVérifie ta connexion Internet et recharge la page.`;
  document.body.append(panel);
});
