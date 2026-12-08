/* Preloader: solo en la primera página de la visita (sessionStorage).
   Fondo: mesh gradient oscuro en movimiento + grano. El logo se dibuja al ritmo de la carga real
   (fuentes, imágenes visibles y window.load). Dura al menos 2 s y como mucho 7 s. Sale con un fundido (excepción pedida a la regla de "sin fades") y deja paso al hero. */
(function () {
  var d = document, root = d.documentElement;
  try {
    var force = localStorage.getItem('ap-pl-force') === '1'; // tweak "Ver pantalla de carga"
    // Navegación interna (link desde otra página de la web): nunca preloader, ahí va el fade.
    // Solo una recarga de la página cuenta como "llegar" de nuevo.
    var nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    var reload = nav && nav.type === 'reload';
    var internal = false;
    try { internal = !!d.referrer && new URL(d.referrer).origin === location.origin; } catch (e) {}
    if (d.prerendering || (internal && !reload) || (!force && sessionStorage.getItem('pl-seen'))) return;
  } catch (e) { return; }
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var EASE = 'cubic-bezier(0.65, 0, 0.35, 1)';
  root.classList.add('pl');

  var css = ''
    + 'html.pl{overflow:hidden;scrollbar-gutter:stable;background:#070707}'
    + '.preloader{position:fixed;inset:0;z-index:10000;overflow:hidden;background:#070707;opacity:1;transition:opacity .7s cubic-bezier(0.33, 1, 0.68, 1)}'
    + '.preloader.is-out{opacity:0;pointer-events:none}'
    // Mesh orgánico: manchas sueltas de distinto tamaño que derivan cada una por su lado
    + '.preloader__mesh{position:absolute;inset:-10%;filter:blur(70px)}'
    + '.pl-blob{position:absolute;border-radius:50%;will-change:transform}'
    + '.pl-blob--1{left:-12vmax;top:-14vmax;width:62vmax;height:46vmax;background:radial-gradient(closest-side,rgba(97,97,97,0.26),rgba(97,97,97,0.12) 45%,transparent);animation:pl-d1 26s ease-in-out infinite alternate}'
    + '.pl-blob--2{right:-18vmax;top:18vh;width:54vmax;height:64vmax;background:radial-gradient(closest-side,rgba(41,41,41,0.76),rgba(41,41,41,0.34) 45%,transparent);animation:pl-d2 33s ease-in-out infinite alternate}'
    + '.pl-blob--3{left:22vw;bottom:-22vmax;width:70vmax;height:40vmax;background:radial-gradient(closest-side,rgba(140,140,140,0.13),rgba(140,140,140,0.06) 45%,transparent);animation:pl-d3 29s ease-in-out infinite alternate}'
    + '.pl-blob--4{left:52vw;top:-8vmax;width:30vmax;height:34vmax;background:radial-gradient(closest-side,rgba(97,97,97,0.18),rgba(97,97,97,0.08) 45%,transparent);animation:pl-d4 21s ease-in-out infinite alternate}'
    + '.pl-blob--5{left:-6vmax;bottom:6vh;width:36vmax;height:28vmax;background:radial-gradient(closest-side,rgba(41,41,41,0.72),rgba(41,41,41,0.32) 45%,transparent);animation:pl-d5 37s ease-in-out infinite alternate}'
    + '@keyframes pl-d1{to{transform:translate(18vw,22vh) scale(1.15) rotate(12deg)}}'
    + '@keyframes pl-d2{to{transform:translate(-24vw,-14vh) scale(.85) rotate(-18deg)}}'
    + '@keyframes pl-d3{to{transform:translate(-14vw,-26vh) scale(1.2)}}'
    + '@keyframes pl-d4{to{transform:translate(-30vw,40vh) scale(1.3) rotate(25deg)}}'
    + '@keyframes pl-d5{to{transform:translate(34vw,-18vh) scale(1.1)}}'
    + '.preloader__grain{position:absolute;inset:-50%;pointer-events:none;opacity:.14;'
    + 'background-image:url("data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' width=\'140\' height=\'140\'><filter id=\'n\'><feTurbulence type=\'fractalNoise\' baseFrequency=\'1.1\' numOctaves=\'2\' stitchTiles=\'stitch\'/><feColorMatrix values=\'0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 1 0\'/></filter><rect width=\'100%\' height=\'100%\' filter=\'url(%23n)\'/></svg>");'
    + 'animation:pl-grain .9s steps(9) infinite}'
    + '@keyframes pl-grain{0%{transform:translate(0,0)}11%{transform:translate(-5%,-8%)}22%{transform:translate(-12%,4%)}33%{transform:translate(6%,-14%)}44%{transform:translate(-4%,12%)}55%{transform:translate(-14%,6%)}66%{transform:translate(10%,2%)}77%{transform:translate(2%,10%)}88%{transform:translate(-8%,-4%)}100%{transform:translate(0,0)}}'
    + '.preloader__logo{position:absolute;left:50%;top:50%;width:49px;height:28px;margin:-14px 0 0 -24.5px}'
    + '.preloader.is-full .pl-blob,.preloader.is-full .preloader__grain{animation-play-state:paused}'
    + '.preloader__logo .pl-base{fill:rgba(255,255,255,.12)}'
    + '.preloader__logo .pl-a,.preloader__logo .pl-b{fill:#FFFFFF}'
    + '.preloader__logo .pl-a{clip-path:inset(0 0 0 100%)}'
    + '.preloader__logo .pl-b{clip-path:inset(0 100% 0 0)}'
    + '@media (prefers-reduced-motion:reduce){.pl-blob,.preloader__grain{animation:none}.preloader{transition:none}}';
  var st = d.createElement('style');
  st.textContent = css;
  (d.head || root).appendChild(st);

  var el = d.createElement('div');
  el.className = 'preloader';
  el.setAttribute('aria-hidden', 'true');
  el.setAttribute('data-cursor', 'light');
  // Logo: parte vacío (silueta tenue) y se llena de blanco al ritmo de la carga,
  // la pieza grande desde la derecha y la pequeña desde la izquierda
  el.innerHTML = '<div class="preloader__mesh"><i class="pl-blob pl-blob--1"></i><i class="pl-blob pl-blob--2"></i><i class="pl-blob pl-blob--3"></i><i class="pl-blob pl-blob--4"></i><i class="pl-blob pl-blob--5"></i></div><div class="preloader__grain"></div>'
    + '<svg class="preloader__logo" viewBox="0 0 28 16" aria-hidden="true">'
        + '<path class="pl-base" d="M28 15.5835H22.1562L19.8057 12.561L17.2871 15.5835H0L3.65234 11.2007H18.748L15.3389 6.81787L18.2109 3.6167L28 15.5835Z"/><path class="pl-base" d="M11.4434 9.25244H5.35645L13.1475 0.000488281H18.9912L11.4434 9.25244Z"/>'
    + '<path class="pl-a" d="M28 15.5835H22.1562L19.8057 12.561L17.2871 15.5835H0L3.65234 11.2007H18.748L15.3389 6.81787L18.2109 3.6167L28 15.5835Z"/>'
    + '<path class="pl-b" d="M11.4434 9.25244H5.35645L13.1475 0.000488281H18.9912L11.4434 9.25244Z"/>'
    + '</svg>';
  root.appendChild(el);
  var strokeA = el.querySelector('.pl-a'), strokeB = el.querySelector('.pl-b');

  // Progreso real: fuentes + imágenes sin lazy + window.load
  var total = 2, done = 0, loaded = false, finished = false;
  function tick() { done++; }
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(tick, tick); else tick();
  window.addEventListener('load', function () { loaded = true; tick(); });
  var counted = [];
  function scanImages() {
    Array.prototype.forEach.call(d.images, function (img) {
      if (counted.indexOf(img) > -1) return;
      if (img.loading === 'lazy') img.loading = 'eager'; // se aprovecha la espera para dejarlas listas
      counted.push(img); total++;
      if (img.complete) tick();
      else { img.addEventListener('load', tick, { once: true }); img.addEventListener('error', tick, { once: true }); }
    });
  }

  var MOBILE = window.matchMedia('(max-width: 767px)').matches;
  var shown = 0, start = performance.now();
  function frame(now) {
    if (!loaded) scanImages();
    var elapsed = now - start;
    var MIN = MOBILE ? 1000 : 2000, MAX = MOBILE ? 3000 : 7000; // duración mínima y tope (más corto en celular)
    var target = Math.min(done / total, loaded ? 1 : 0.9, elapsed / MIN);
    if (elapsed > MAX) target = 1;
    shown += (target - shown) * (target === 1 ? 0.14 : 0.08);
    if (target === 1 && 1 - shown < 0.004) shown = 1;
    var rest = ((1 - shown) * 100).toFixed(2) + '%';
    strokeA.style.clipPath = 'inset(0 0 0 ' + rest + ')';
    strokeB.style.clipPath = 'inset(0 ' + rest + ' 0 0)';
    if (shown === 1) return finish();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  function finish() {
    if (finished) return;
    finished = true;
    try { sessionStorage.setItem('pl-seen', '1'); } catch (e) {}
    el.classList.add('is-full');   // logo completo: el fondo se detiene y se queda un instante
    setTimeout(function () {
      root.classList.remove('pl');
      window.dispatchEvent(new Event('preloader:done'));
      if (reduce) { el.remove(); return; }
      el.classList.add('is-out');
      setTimeout(function () { el.remove(); }, 750);
    }, reduce ? 150 : 500);
  }
})();
