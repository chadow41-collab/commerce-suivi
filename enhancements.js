(() => {
  if (window.__laVeilleeExtrasInstalled) return;
  window.__laVeilleeExtrasInstalled = true;

  const css = document.createElement('style');
  css.id = 'lv-enhancements-style';
  css.textContent = `
    .lv-draw-panel{margin:14px 0 15px;padding:14px 15px;border:1px solid rgba(213,168,92,.35);border-radius:16px;background:linear-gradient(135deg,rgba(38,48,38,.96),rgba(11,21,19,.98));box-shadow:inset 0 1px rgba(255,255,255,.035),0 12px 30px rgba(0,0,0,.2)}
    .lv-draw-topline{display:flex;align-items:center;justify-content:space-between;gap:10px}
    .lv-draw-kicker{color:#d5a85c;font-size:9px;font-weight:800;letter-spacing:.18em}
    .lv-draw-count{color:#e7dfc8;font:700 11px 'DM Sans',sans-serif;white-space:nowrap}
    .lv-draw-main{display:flex;align-items:center;gap:14px;margin-top:11px}
    .lv-deck{position:relative;flex:0 0 76px;width:76px;height:94px;cursor:pointer;border:0;background:transparent;padding:0;perspective:700px}
    .lv-deck:before,.lv-deck:after{content:'';position:absolute;inset:6px 7px 3px 4px;border-radius:11px;background:#26362e;border:1px solid rgba(213,168,92,.5);box-shadow:0 5px 12px rgba(0,0,0,.3);transform:rotate(-9deg)}
    .lv-deck:after{inset:2px 3px 7px 9px;transform:rotate(7deg);background:#15231f}
    .lv-card-3d{position:absolute;z-index:2;inset:0;transform-style:preserve-3d;transition:transform .75s cubic-bezier(.2,.8,.2,1)}
    .lv-deck.is-drawn .lv-card-3d{transform:rotateY(180deg) scale(1.05)}
    .lv-card-face{position:absolute;inset:0;display:grid;place-items:center;border-radius:11px;backface-visibility:hidden;border:1px solid #d5a85c;background:radial-gradient(circle at 50% 35%,#52624b,#182923 72%);color:#e8c77d;box-shadow:0 9px 18px rgba(0,0,0,.4)}
    .lv-card-back:before{content:'✦';font:30px Cinzel,serif;text-shadow:0 0 20px rgba(213,168,92,.55)}
    .lv-card-front{transform:rotateY(180deg);background:linear-gradient(145deg,#8c6b3b,#302516 75%)}
    .lv-card-front:before{content:'✓';font:30px Cinzel,serif;color:#f5e4b7}
    .lv-draw-copy{min-width:0;flex:1}
    .lv-draw-title{color:#f0ecdc;font:700 12px Cinzel,Georgia,serif;letter-spacing:.04em}
    .lv-draw-hint{color:#aeb8a9;font-size:10px;line-height:1.55;margin-top:5px}
    .lv-draw-status{color:#d5a85c;font-size:9px;font-weight:800;letter-spacing:.12em;margin-top:7px;min-height:13px}
    .lv-draw-panel.is-drawn{border-color:rgba(213,168,92,.75);box-shadow:0 0 0 1px rgba(213,168,92,.08),0 0 32px rgba(213,168,92,.1)}
    #start-game.lv-awaiting-draw{opacity:.78}
    .lv-game-clock{display:inline-flex;align-items:center;gap:7px;padding:5px 10px;border:1px solid rgba(213,168,92,.26);border-radius:99px;background:rgba(8,18,16,.72);color:#e6d9b8;font:700 10px 'DM Sans',sans-serif;letter-spacing:.08em;white-space:nowrap}
    .lv-game-clock .lv-clock-face{color:#d5a85c;font-size:14px}
    .lv-game-clock strong{color:#89988a;font-size:8px;letter-spacing:.13em}
    .lv-game-clock b{font:700 12px Cinzel,Georgia,serif;color:#f2e7ca;min-width:39px}
    .lv-evening-button{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:46px;padding:0 17px;border:1px solid rgba(213,168,92,.42);border-radius:13px;color:#f1dfb8;background:linear-gradient(135deg,#26362d,#17241f);font:800 9px 'DM Sans',sans-serif;letter-spacing:.14em;cursor:pointer;box-shadow:inset 0 1px rgba(255,255,255,.04);transition:transform .2s,border-color .2s,opacity .2s}
    .lv-evening-button[hidden]{display:none!important}
    .lv-evening-button:hover{transform:translateY(-2px);border-color:#d5a85c}
    .lv-evening-button:disabled{opacity:.55;cursor:wait}
    .lv-evening-button .lv-evening-icon{font-size:17px;color:#e3b65e}
    .lv-evening-button.is-rushing .lv-evening-icon{animation:lvSunsetSpin 1s linear infinite}
    @keyframes lvSunsetSpin{to{transform:rotate(-360deg)}}
    .lv-effect-screen{position:fixed;inset:0;z-index:100000;display:grid;place-items:center;pointer-events:none;background:radial-gradient(ellipse at center,rgba(8,13,12,.18),rgba(4,8,7,.74));animation:lvEffectIn .22s ease-out both}
    .lv-effect-card{width:min(240px,70vw);min-height:290px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:13px;padding:22px;border-radius:18px;border:1px solid rgba(229,190,115,.88);background:linear-gradient(145deg,#47533d,#18271f 55%,#111b18);box-shadow:0 28px 90px rgba(0,0,0,.65),inset 0 0 0 5px rgba(213,168,92,.08);color:#f5e8ca;text-align:center;transform-style:preserve-3d;animation:lvCardUse 1.35s cubic-bezier(.2,.8,.2,1) both}
    .lv-effect-card .lv-card-symbol{color:#e8bd6d;font:54px Cinzel,Georgia,serif;text-shadow:0 0 25px rgba(229,190,115,.5)}
    .lv-effect-card small{color:#d5a85c;font:800 9px 'DM Sans',sans-serif;letter-spacing:.2em}
    .lv-effect-card strong{font:700 19px Cinzel,Georgia,serif}
    .lv-effect-card span{color:#b9c1b2;font-size:10px}
    @keyframes lvEffectIn{from{opacity:0}to{opacity:1}}
    @keyframes lvCardUse{0%{opacity:0;transform:translate(170px,180px) rotate(24deg) scale(.38)}35%{opacity:1;transform:translate(0,0) rotateY(0) rotateZ(-8deg) scale(1.08)}56%{transform:rotateY(180deg) rotateZ(5deg) scale(1)}78%{opacity:1;transform:rotateY(180deg) scale(1)}100%{opacity:0;transform:translate(-20px,-30px) rotateY(180deg) scale(.86)}}
    .lv-death-screen{position:fixed;inset:0;z-index:100001;display:grid;place-items:center;pointer-events:none;background:radial-gradient(ellipse at center,rgba(65,13,13,.44),rgba(5,7,8,.84));animation:lvEffectIn .25s ease-out both}
    .lv-death-card{width:min(440px,86vw);padding:28px 25px;text-align:center;border-radius:20px;border:1px solid rgba(183,91,69,.65);background:linear-gradient(150deg,rgba(42,25,24,.97),rgba(12,17,17,.98));box-shadow:0 30px 100px rgba(0,0,0,.7),0 0 65px rgba(157,50,37,.14);animation:lvDeath 2.3s ease-in-out both}
    .lv-death-skull{font-size:65px;filter:drop-shadow(0 0 20px rgba(188,83,60,.55))}
    .lv-death-card small{display:block;color:#d18a69;font:800 9px 'DM Sans',sans-serif;letter-spacing:.22em;margin:9px 0}
    .lv-death-card strong{display:block;color:#f3e7d2;font:700 clamp(20px,4vw,27px) Cinzel,Georgia,serif}
    .lv-death-card span{display:block;color:#b9aaa0;font-size:11px;margin-top:10px}
    @keyframes lvDeath{0%{opacity:0;transform:translateY(25px) scale(.75)}18%{opacity:1;transform:translateY(0) scale(1.04)}35%{transform:scale(1)}75%{opacity:1}100%{opacity:0;transform:translateY(-12px) scale(.98)}}
    .lv-recent-death{animation:lvRosterDeath 1.15s ease both}
    @keyframes lvRosterDeath{0%{filter:none;opacity:1}35%{filter:grayscale(1);opacity:.45}100%{filter:grayscale(.85);opacity:.62}}
    .role-reveal-card.lv-role-arrival{animation:lvRoleArrival .9s cubic-bezier(.2,.8,.2,1) both}
    @keyframes lvRoleArrival{0%{opacity:0;transform:perspective(900px) rotateY(-80deg) translateY(28px) scale(.82)}65%{opacity:1;transform:perspective(900px) rotateY(10deg) translateY(-4px) scale(1.02)}100%{opacity:1;transform:perspective(900px) rotateY(0) translateY(0) scale(1)}}
    @media(max-width:760px){.lv-game-clock strong{display:none}.lv-evening-button{min-height:42px;padding:0 11px;font-size:8px}.lv-draw-panel{margin:11px 0;padding:12px}.lv-deck{flex-basis:64px;width:64px;height:80px}}
  `;
  document.head.append(css);

  const welcome = document.getElementById('welcome-modal');
  const form = welcome?.querySelector('.welcome-form');
  const countSelect = document.getElementById('player-count');
  const startButton = document.getElementById('start-game');
  let cardDrawn = false;

  if (form && countSelect && startButton) {
    const panel = document.createElement('section');
    panel.id = 'lv-opening-draw';
    panel.className = 'lv-draw-panel';
    panel.innerHTML = `
      <div class="lv-draw-topline"><span class="lv-draw-kicker">LA PIOCHE DU VILLAGE</span><span class="lv-draw-count" id="lv-draw-count">10 CARTES</span></div>
      <div class="lv-draw-main">
        <button class="lv-deck" id="lv-deck-button" type="button" aria-label="Tirer une carte avec la touche E">
          <span class="lv-card-3d"><span class="lv-card-face lv-card-back"></span><span class="lv-card-face lv-card-front"></span></span>
        </button>
        <div class="lv-draw-copy">
          <div class="lv-draw-title" id="lv-draw-title">Une carte pour chaque habitant</div>
          <div class="lv-draw-hint" id="lv-draw-hint">La pioche contient une carte par joueur. Tire la tienne avec la touche E.</div>
          <div class="lv-draw-status" id="lv-draw-status">E · TIRER MA CARTE</div>
        </div>
      </div>`;
    form.insertBefore(panel, startButton);
    startButton.classList.add('lv-awaiting-draw');
    startButton.querySelector('span')?.replaceChildren(document.createTextNode('TIRER MA CARTE (E)'));

    const deck = document.getElementById('lv-deck-button');
    const countLabel = document.getElementById('lv-draw-count');
    const title = document.getElementById('lv-draw-title');
    const hint = document.getElementById('lv-draw-hint');
    const status = document.getElementById('lv-draw-status');
    const updateCount = () => {
      const count = Math.max(1, Number.parseInt(countSelect.value, 10) || 10);
      countLabel.textContent = `${count} CARTES · 1 / HABITANT`;
    };
    updateCount();
    countSelect.addEventListener('change', updateCount);

    const draw = () => {
      if (cardDrawn) return;
      cardDrawn = true;
      deck.classList.add('is-drawn');
      panel.classList.add('is-drawn');
      title.textContent = 'Ta carte est dans ta main';
      hint.textContent = 'Garde-la secrète. Le rôle exact sera révélé quand la partie commencera.';
      status.textContent = 'CARTE TIRÉE · APPUIE ENCORE SUR E POUR ENTRER';
      startButton.classList.remove('lv-awaiting-draw');
      startButton.querySelector('span')?.replaceChildren(document.createTextNode('ENTRER DANS LE VILLAGE'));
      showCardEffect('CARTE TIRÉE', 'Ton destin attend dans cette enveloppe.', '✦');
    };

    deck.addEventListener('click', draw);
    startButton.addEventListener('click', (event) => {
      if (!cardDrawn) {
        event.preventDefault();
        event.stopImmediatePropagation();
        draw();
      }
    }, true);

    window.addEventListener('keydown', (event) => {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.key.toLowerCase() !== 'e') return;
      if (!welcome.classList.contains('visible')) return;
      const target = event.target;
      if (target instanceof HTMLElement && target.matches('input,select,textarea,[contenteditable="true"]')) return;
      event.preventDefault();
      if (!cardDrawn) draw();
      else startButton.click();
    });
  }

  function showSceneToast(message) {
    const toast = document.getElementById('scene-toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    window.setTimeout(() => toast.classList.remove('show'), 2600);
  }

  function showCardEffect(label, description, symbol = '✦') {
    document.querySelector('.lv-effect-screen')?.remove();
    const screen = document.createElement('div');
    screen.className = 'lv-effect-screen';
    const card = document.createElement('div');
    card.className = 'lv-effect-card';
    const sigil = document.createElement('div');
    sigil.className = 'lv-card-symbol';
    sigil.textContent = symbol;
    const kicker = document.createElement('small');
    kicker.textContent = 'LA VEILLÉE · CARTE SECRÈTE';
    const heading = document.createElement('strong');
    heading.textContent = label;
    const copy = document.createElement('span');
    copy.textContent = description;
    card.append(sigil, kicker, heading, copy);
    screen.append(card);
    document.body.append(screen);
    window.setTimeout(() => screen.remove(), 1420);
  }

  function showDeathEffect() {
    document.querySelector('.lv-death-screen')?.remove();
    const screen = document.createElement('div');
    screen.className = 'lv-death-screen';
    screen.innerHTML = `<div class="lv-death-card"><div class="lv-death-skull">☠</div><small>LE VILLAGE A PERDU L'UN DES SIENS</small><strong>UN HABITANT EST ÉLIMINÉ</strong><span>La brume se referme sur Brumebois…</span></div>`;
    document.body.append(screen);
    window.setTimeout(() => screen.remove(), 2400);
    const roster = document.getElementById('roster');
    if (roster) {
      [...roster.children].filter((node) =>
        /mort|éliminé|elimine|éliminée|eliminee/i.test(node.textContent || '') ||
        /dead|eliminated/i.test(node.className || '')
      ).forEach((node) => node.classList.add('lv-recent-death'));
    }
  }

  const topbarCenter = document.querySelector('.topbar-center');
  let gameMinutes = 7 * 60;
  let roundText = document.getElementById('round-label')?.textContent?.trim() || 'JOUR 01';
  let fastEvening = false;
  const clock = document.createElement('span');
  clock.id = 'lv-game-clock';
  clock.className = 'lv-game-clock';
  clock.innerHTML = '<span class="lv-clock-face">◷</span><strong>HEURE DU VILLAGE</strong><b id="lv-clock-value">07:00</b>';
  topbarCenter?.append(clock);

  const clockText = () => {
    const hours = Math.floor(gameMinutes / 60) % 24;
    const minutes = gameMinutes % 60;
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  };
  const updateClock = () => {
    const value = document.getElementById('lv-clock-value');
    if (value) value.textContent = clockText();
  };

  const mainAction = document.getElementById('main-action');
  const mainActionLabel = document.getElementById('main-action-label');
  const actionRight = document.querySelector('.action-right');
  let eveningButton = null;
  if (actionRight && mainAction) {
    eveningButton = document.createElement('button');
    eveningButton.id = 'lv-evening-button';
    eveningButton.className = 'lv-evening-button';
    eveningButton.type = 'button';
    eveningButton.innerHTML = '<span class="lv-evening-icon">☀</span><span>PASSER AU SOIR</span>';
    actionRight.insertBefore(eveningButton, mainAction);
    eveningButton.addEventListener('click', () => {
      if (fastEvening || welcome?.classList.contains('visible')) return;
      const phase = document.getElementById('phase-label')?.textContent?.toLocaleLowerCase('fr') || '';
      if (phase.includes('nuit')) {
        showSceneToast('La nuit est déjà tombée sur Brumebois.');
        return;
      }
      fastEvening = true;
      eveningButton.disabled = true;
      eveningButton.classList.add('is-rushing');
      eveningButton.innerHTML = '<span class="lv-evening-icon">☾</span><span>LE SOLEIL DESCEND…</span>';
      showSceneToast('Le village accélère le temps. Le soir approche…');
    });
  }

  const deadCount = document.getElementById('dead-count');
  let previousDead = Number.parseInt(deadCount?.textContent || '0', 10) || 0;
  if (deadCount) {
    const observer = new MutationObserver(() => {
      const count = Number.parseInt(deadCount.textContent || '0', 10) || 0;
      if (count > previousDead) {
        for (let i = previousDead; i < count; i += 1) window.setTimeout(showDeathEffect, (i - previousDead) * 550);
      }
      previousDead = count;
    });
    observer.observe(deadCount, { childList: true, characterData: true, subtree: true });
  }

  document.addEventListener('click', (event) => {
    const button = event.target instanceof Element ? event.target.closest('button') : null;
    if (!button) return;
    if (button.closest('#decision-choices')) {
      const label = button.textContent.trim().replace(/\s+/g, ' ').slice(0, 60) || 'Pouvoir activé';
      showCardEffect('POUVOIR UTILISÉ', label, '✧');
    } else if (button.id === 'main-action') {
      const label = (mainActionLabel?.textContent || button.textContent || '').toLocaleLowerCase('fr');
      if (/vision|potion|proté|prote|tir|chass|attaque|sauv|pouvoir|carte|inspect/i.test(label)) {
        showCardEffect('CARTE ACTIVÉE', mainActionLabel?.textContent?.trim() || 'Ton pouvoir agit.', '✧');
      }
    }
  }, true);

  const roleModal = document.getElementById('role-modal');
  if (roleModal) {
    const revealObserver = new MutationObserver(() => {
      if (roleModal.classList.contains('visible')) document.querySelector('.role-reveal-card')?.classList.add('lv-role-arrival');
    });
    revealObserver.observe(roleModal, { attributes: true, attributeFilter: ['class'] });
  }

  let wasPlaying = !(welcome?.classList.contains('visible'));
  const timer = window.setInterval(() => {
    const playing = !(welcome?.classList.contains('visible'));
    const phase = document.getElementById('phase-label')?.textContent?.toLocaleLowerCase('fr') || '';
    const isNight = phase.includes('nuit');
    const currentRound = document.getElementById('round-label')?.textContent?.trim() || 'JOUR 01';

    if (playing && !wasPlaying) {
      gameMinutes = 7 * 60;
      updateClock();
    }
    if (currentRound !== roundText) {
      roundText = currentRound;
      gameMinutes = 7 * 60;
      fastEvening = false;
      if (eveningButton) {
        eveningButton.disabled = false;
        eveningButton.classList.remove('is-rushing');
        eveningButton.innerHTML = '<span class="lv-evening-icon">☀</span><span>PASSER AU SOIR</span>';
      }
    }

    if (playing) {
      if (!fastEvening) gameMinutes = Math.min(23 * 60 + 59, gameMinutes + 2);
      else gameMinutes = Math.min(20 * 60, gameMinutes + 60);
      updateClock();

      if (eveningButton) {
        eveningButton.hidden = isNight;
        if (isNight && fastEvening) {
          fastEvening = false;
          eveningButton.disabled = false;
          eveningButton.classList.remove('is-rushing');
          eveningButton.innerHTML = '<span class="lv-evening-icon">☀</span><span>PASSER AU SOIR</span>';
        }
      }

      if (fastEvening && gameMinutes >= 20 * 60) {
        fastEvening = false;
        if (eveningButton) {
          eveningButton.disabled = false;
          eveningButton.classList.remove('is-rushing');
          eveningButton.innerHTML = '<span class="lv-evening-icon">☾</span><span>LE SOIR EST TOMBÉ</span>';
        }
        const action = document.getElementById('main-action');
        if (action && !action.disabled && !isNight) {
          showSceneToast('Le soir tombe. Le village passe à la suite.');
          action.click();
        } else {
          showSceneToast('Le soir tombe. Termine ton action pour continuer.');
        }
      }
    } else if (eveningButton) {
      eveningButton.hidden = true;
    }
    wasPlaying = playing;
  }, 1000);

  window.addEventListener('beforeunload', () => window.clearInterval(timer), { once: true });
})();