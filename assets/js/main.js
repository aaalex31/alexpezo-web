/* Alex Pezo — Portafolio · main.js (vanilla, sin dependencias) */
(function () {
  'use strict';
  // Si el script se evalúa dos veces (p. ej. el runtime vuelve a montar el <head>), no se inicia
  // otra vez: dos instancias del smooth scroll se pelean por la posición y bloquean el scroll.
  if (window.__apMainLoaded) return;
  window.__apMainLoaded = true;

  var reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  var fineMQ = window.matchMedia('(hover: hover) and (pointer: fine)');
  var started = false;

  // easeInOutCubic = cubic-bezier(0.65, 0, 0.35, 1)
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  // Siguiente frame, con respaldo por si el navegador pausa requestAnimationFrame (pestaña en segundo plano)
  function nextFrame(fn) {
    var done = false;
    function run() { if (!done) { done = true; fn(); } }
    requestAnimationFrame(run);
    setTimeout(run, 64);
  }

  /* ---------- SMOOTH SCROLL (Lenis) ----------
     Solo con mouse y sin reduced motion. En táctil o con reduced motion se usa el scroll
     nativo. Las animaciones ligadas al scroll se suscriben aquí (Scroll.subscribe) para leer
     siempre la misma posición que mueve Lenis. */
  // Único punto de escucha de scroll y resize de toda la web. Los módulos se suscriben con
  // Scroll.subscribe(fn) / Scroll.onResize(fn) y todas sus lecturas de layout ocurren juntas
  // dentro del mismo frame (requestAnimationFrame).
  var Scroll = {
    lenis: null, current: 0, subs: [], rsubs: [], locked: false, sq: false, rq: false,
    subscribe: function (fn) { this.subs.push(fn); fn(this.current = window.scrollY); },
    onResize: function (fn) { this.rsubs.push(fn); },
    emit: function (y) {
      this.current = y;
      for (var i = 0; i < this.subs.length; i++) {
        try { this.subs[i](y); } catch (err) { if (window.console) console.warn(err); }
      }
    },
    init: function () {
      var self = this;
      if (window.Lenis && fineMQ.matches && !reduceMQ.matches) {
        this.lenis = new window.Lenis({ lerp: 0.1, smoothWheel: true, syncTouch: false });
        this.lenis.on('scroll', function (l) { self.emit(l.scroll); }); // ya corre dentro del rAF de Lenis
        // Lenis mide el alto de la página al iniciar; si el contenido termina de llegar después,
        // se queda con un límite viejo (incluso 0) y la rueda no mueve nada. Se vuelve a medir
        // cada vez que cambia el alto real del documento.
        var remeasure = function () { if (self.lenis) self.lenis.resize(); };
        if (window.ResizeObserver) new ResizeObserver(remeasure).observe(document.body);
        window.addEventListener('load', remeasure);
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(remeasure);
        setTimeout(remeasure, 500);
        setTimeout(remeasure, 1500);
        // El siguiente frame se agenda ANTES de avanzar: si algo falla en un frame, el bucle no
        // muere (si muriera, la rueda dejaría de mover la página).
        var raf = function (time) {
          requestAnimationFrame(raf);
          try { self.lenis.raf(time); } catch (err) { if (window.console) console.warn(err); }
        };
        requestAnimationFrame(raf);
      } else {
        window.addEventListener('scroll', function () {
          if (self.sq) return;
          self.sq = true;
          nextFrame(function () { self.sq = false; self.emit(window.scrollY); });
        }, { passive: true });
      }
      window.addEventListener('resize', function () {
        if (self.rq) return;
        self.rq = true;
        nextFrame(function () {
          self.rq = false;
          for (var i = 0; i < self.rsubs.length; i++) self.rsubs[i]();
          self.emit(window.scrollY);
        });
      }, { passive: true });
    },
    lock: function (on) {
      this.locked = on;
      if (this.lenis) on ? this.lenis.stop() : this.lenis.start();
    },
    to: function (target, offset) {
      if (this.lenis) {
        this.lenis.scrollTo(target, { offset: -(offset || 0), duration: 1.2, easing: ease });
      } else {
        var y = (typeof target === 'number' ? target : target.getBoundingClientRect().top + window.scrollY) - (offset || 0);
        window.scrollTo({ top: y, behavior: reduceMQ.matches ? 'auto' : 'smooth' });
      }
    }
  };

  function initAnchors() {
    document.addEventListener('click', function (e) {
      var a = e.target.closest('a[href^="#"], a[href^="/#"]');
      if (!a) return;
      var id = a.getAttribute('href').split('#')[1];
      if (!id) return;
      var el = document.getElementById(id);
      if (!el) return;
      e.preventDefault();
      Nav.close(true);
      var offset = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
      Scroll.to(el, offset);
      if (history.pushState) history.pushState(null, '', '#' + id);
      if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
      el.focus({ preventScroll: true });
    });
  }

  /* ---------- MENÚ ---------- */
  // Navbar: los elementos se buscan en vivo y los clics se escuchan en el documento, porque la
  // página puede volver a pintar su contenido después del init (una referencia guardada quedaría
  // suelta y el botón dejaría de responder).
  // Navbar: los elementos se buscan en vivo y los eventos se escuchan en el documento, porque la
  // página puede volver a pintar su contenido después del init.
  // Con el menú abierto: focus trap dentro de la navbar y el resto de la página queda inert.
  var FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';
  var Nav = {
    open: false,
    q: function () {
      var el = document.querySelector('[data-nav]');
      return el ? { el: el, header: el.closest('.site-header') || el, toggle: el.querySelector('[data-nav-toggle]'), menu: el.querySelector('[data-nav-menu]'), backdrop: document.querySelector('[data-nav-backdrop]') } : null;
    },
    // todo lo que está al lado del header (main, footer, etc.) queda inerte
    setInert: function (on) {
      var n = this.q(); if (!n) return;
      Array.prototype.forEach.call(n.header.parentElement.children, function (el) {
        if (el === n.header || el === n.backdrop || el.tagName === 'SCRIPT' || el.tagName === 'STYLE') return;
        if (on) el.setAttribute('inert', ''); else el.removeAttribute('inert');
      });
    },
    focusables: function () {
      var n = this.q(); if (!n) return [];
      // solo el botón de cerrar + lo que hay dentro del menú desplegado
      var pool = [n.toggle].concat(Array.prototype.slice.call(n.menu.querySelectorAll(FOCUSABLE)));
      return pool.filter(function (el) {
        return !el.closest('[inert]') && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
      });
    },
    init: function () {
      var self = this, n = this.q();
      if (!n) return;
      if (n.menu) n.menu.inert = true;
      document.addEventListener('click', function (e) {
        if (e.target.closest('[data-nav-toggle]')) { self.open ? self.close(true) : self.show(); return; }
        if (self.open && e.target.closest('[data-nav-backdrop]')) { self.close(true); return; }
        // elegir una opción del menú cierra y devuelve el foco al botón
        if (self.open && e.target.closest('[data-nav-menu] a')) self.close(true);
      });
      document.addEventListener('keydown', function (e) {
        if (!self.open) return;
        if (e.key === 'Escape') { e.preventDefault(); self.close(true); return; }
        if (e.key !== 'Tab') return;
        var f = self.focusables();
        if (!f.length) return;
        var i = f.indexOf(document.activeElement);
        e.preventDefault();
        var next = e.shiftKey ? (i <= 0 ? f.length - 1 : i - 1) : (i === -1 || i === f.length - 1 ? 0 : i + 1);
        f[next].focus({ preventScroll: true });
      });
      // si el foco llegara a salir del menú (p. ej. clic en el fondo), se devuelve al menú
      document.addEventListener('focusin', function (e) {
        if (!self.open) return;
        var n = self.q();
        if (n && e.target !== n.toggle && !n.menu.contains(e.target)) { var f = self.focusables(); if (f.length > 1) f[1].focus({ preventScroll: true }); }
      });
    },
    show: function () {
      var n = this.q(); if (!n) return;
      this.open = true;
      n.el.classList.add('is-open');
      n.backdrop && n.backdrop.classList.add('is-open');
      n.toggle.setAttribute('aria-expanded', 'true');
      n.toggle.setAttribute('aria-label', 'Cerrar menú');
      n.menu.inert = false;
      this.setInert(true);
      Scroll.lock(true);
      document.documentElement.classList.add('is-locked');
      var first = n.menu.querySelector('.nav__list a');
      if (first) first.focus({ preventScroll: true });
    },
    close: function (refocus) {
      if (!this.open) return;
      var n = this.q();
      this.open = false;
      this.setInert(false);
      Scroll.lock(false);
      document.documentElement.classList.remove('is-locked');
      if (!n) return;
      n.el.classList.remove('is-open');
      n.backdrop && n.backdrop.classList.remove('is-open');
      n.toggle.setAttribute('aria-expanded', 'false');
      n.toggle.setAttribute('aria-label', 'Abrir menú');
      n.menu.inert = true;
      if (refocus) n.toggle.focus({ preventScroll: true });
    }
  };

  /* ---------- CURSOR ---------- */
  function initCursor() {
    if (!fineMQ.matches) return;
    var c = document.createElement('div');
    c.className = 'cursor';
    c.setAttribute('aria-hidden', 'true');
    document.body.appendChild(c);
    var mx = -100, my = -100, x = -100, y = -100, visible = false, raf = null;
    function render() {
      var k = reduceMQ.matches ? 1 : 0.18;
      if (toneDirty) updateTone();
      x += (mx - x) * k; y += (my - y) * k;
      c.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) scale(' + (visible ? 1 : 0) + ')';
      raf = (toneDirty || Math.abs(mx - x) > 0.1 || Math.abs(my - y) > 0.1) ? requestAnimationFrame(render) : null;
    }
    function kick() { if (!raf) raf = requestAnimationFrame(render); }
    // Tono del círculo: blanco sobre cualquier fondo oscuro. Se busca el primer ancestro con
    // background-color no transparente y se mide su luminancia (resultado en caché por elemento).
    // data-cursor="light" / "dark" fuerza el color.
    var toneCache = new WeakMap(), toneDirty = false;
    function isDarkAt(el) {
      if (toneCache.has(el)) return toneCache.get(el);
      var forced = el.closest('[data-cursor]'), node = el, dark = false;
      var forcedVal = forced ? forced.getAttribute('data-cursor') : null;
      while (node && node.nodeType === 1) {
        if (forced && node === forced) { dark = forcedVal === 'light'; break; }
        var bg = getComputedStyle(node).backgroundColor;
        var m = bg.match(/rgba?\(([^)]+)\)/);
        if (m) {
          var p = m[1].split(/[ ,\/]+/).map(parseFloat), a = p.length > 3 ? p[3] : 1;
          if (a > 0.1) {
            var mix = function (v) { return v * a + 255 * (1 - a); };
            var lum = (0.2126 * mix(p[0]) + 0.7152 * mix(p[1]) + 0.0722 * mix(p[2])) / 255;
            dark = lum < 0.5;
            break;
          }
        }
        node = node.parentElement;
      }
      toneCache.set(el, dark);
      return dark;
    }
    function updateTone() {
      toneDirty = false;
      var el = document.elementFromPoint(mx, my);
      c.classList.toggle('is-light', !!(el && isDarkAt(el)));
    }
    window.addEventListener('mousemove', function (e) {
      if (!visible) { x = mx = e.clientX; y = my = e.clientY; visible = true; }
      mx = e.clientX; my = e.clientY;
      toneDirty = true; kick();
    }, { passive: true });
    Scroll.subscribe(function () { if (visible) { toneDirty = true; kick(); } });
    // el menú abierto/cerrado cambia fondos: se limpia la caché
    document.addEventListener('click', function () { toneCache = new WeakMap(); toneDirty = true; kick(); });
    document.addEventListener('mouseleave', function () { visible = false; kick(); });
    document.addEventListener('mouseenter', function () { visible = true; kick(); });
  }

  /* ---------- REVEALS ---------- */
  // Parte un bloque de texto en líneas reales (según el ancho actual)
  function splitLines(el) {
    if (!el.__original) el.__original = el.innerHTML;
    el.innerHTML = el.__original;
    var words = el.textContent.trim().split(/\s+/);
    el.innerHTML = words.map(function (w) { return '<span class="w">' + w + '</span>'; }).join(' ');
    var lines = [], last = null;
    Array.prototype.forEach.call(el.querySelectorAll('.w'), function (s) {
      var top = s.offsetTop;
      if (top !== last) { lines.push([]); last = top; }
      lines[lines.length - 1].push(s.textContent);
    });
    el.innerHTML = lines.map(function (l, i) {
      return '<span class="line"><span style="--i:' + i + '">' + l.join(' ') + '</span></span>';
    }).join('');
  }
  function restore(el) { if (el.__original != null) { el.innerHTML = el.__original; el.__original = null; } }

  function initReveals() {
    function pending() { return Array.prototype.slice.call(document.querySelectorAll('[data-reveal]:not(.is-in)')); }
    if (reduceMQ.matches) {
      var all = function () {
        Array.prototype.forEach.call(document.querySelectorAll('[data-reveal]:not(.is-in), [data-reveal-follow]:not(.is-in)'), function (el) { el.classList.add('is-in'); });
      };
      all();
      window.addEventListener('load', all);
      new MutationObserver(all).observe(document.body, { childList: true, subtree: true });
      return;
    }
    var io = null;
    try {
      io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) reveal(en.target); });
      }, { threshold: 0.15 });
    } catch (err) { io = null; }

    // Prepara elementos nuevos (split de líneas + observer), una sola vez cada uno
    function prepare() {
      pending().forEach(function (el) {
        if (el.__prepared && el.isConnected) return;
        el.__prepared = true;
        if (el.hasAttribute('data-split')) splitLines(el);
        if (io) io.observe(el);
      });
    }
    function reveal(el) {
      if (el.classList.contains('is-in')) return;
      if (io) io.unobserve(el);
      el.classList.add('is-in');
      // Grupos (p. ej. galería del caso): al entrar uno, entran todos juntos
      var group = el.closest('[data-reveal-group]');
      if (group) Array.prototype.forEach.call(group.querySelectorAll('[data-reveal]:not(.is-in)'), reveal);
      // Capas que se animan junto a este elemento (p. ej. la copia blanca del titular)
      if (el.id) Array.prototype.forEach.call(document.querySelectorAll('[data-reveal-follow="' + el.id + '"]'), function (f) { f.classList.add('is-in'); });
      if (el.hasAttribute('data-split')) {
        // Al terminar, se devuelve el texto original para que reacomode libremente
        var spans = el.querySelectorAll('.line > span');
        var lastSpan = spans[spans.length - 1];
        if (lastSpan) lastSpan.addEventListener('transitionend', function () { restore(el); }, { once: true });
        else restore(el);
      }
    }
    // Respaldo geométrico: revisa la posición real de cada elemento pendiente
    function check() {
      prepare();
      var vh = window.innerHeight;
      pending().forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.height === 0 && r.width === 0) return;
        if (r.top < vh * 0.9 && r.bottom > 0) reveal(el);
      });
    }
    var ticking = false;
    function onTick() {
      if (ticking) return;
      ticking = true;
      nextFrame(function () { ticking = false; check(); });
    }
    var rt;
    Scroll.onResize(function () {
      clearTimeout(rt);
      rt = setTimeout(function () {
        pending().forEach(function (el) { if (el.hasAttribute('data-split')) splitLines(el); });
        check();
      }, 150);
    });
    Scroll.subscribe(check);
    window.addEventListener('load', onTick);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () {
      pending().forEach(function (el) { if (el.hasAttribute('data-split')) splitLines(el); });
      onTick();
    });
    new MutationObserver(onTick).observe(document.body, { childList: true, subtree: true });
    // Pasada inicial explícita: lo que ya está en pantalla al cargar se revela sin esperar al scroll
    // (en las internas no hay hero que lo tape, y el markup puede terminar de llegar después del init)
    nextFrame(check);
    setTimeout(check, 300);
    setTimeout(check, 1000);
    if (document.readyState === 'complete') onTick();
  }

  /* ---------- COPIA BLANCA DEL TITULAR (recorte = rectángulo real de la foto) ---------- */
  function initClone() {
    var raf = null;
    function sync() {
      raf = null;
      Array.prototype.forEach.call(document.querySelectorAll('[data-clip-to]'), function (el) {
        var target = document.querySelector(el.getAttribute('data-clip-to'));
        if (!target) return;
        var a = el.getBoundingClientRect(), p = target.getBoundingClientRect();
        var r = getComputedStyle(target).borderTopLeftRadius || '0px';
        el.style.clipPath = 'inset(' + (p.top - a.top) + 'px ' + (a.right - p.right) + 'px ' +
          (a.bottom - p.bottom) + 'px ' + (p.left - a.left) + 'px round ' + r + ')';
      });
    }
    function schedule() { if (!raf) { raf = true; nextFrame(sync); } }
    Scroll.onResize(sync);
    Scroll.subscribe(schedule); // la imagen de Quién soy se mueve con el parallax: el recorte la sigue
    window.addEventListener('load', schedule);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule);
    if ('ResizeObserver' in window) {
      var ro = new ResizeObserver(schedule);
      Array.prototype.forEach.call(document.querySelectorAll('[data-clip-to]'), function (el) {
        ro.observe(el);
        var t = document.querySelector(el.getAttribute('data-clip-to'));
        if (t) ro.observe(t);
      });
    }
    schedule();
  }

  /* ---------- GRANO: solo se anima mientras la sección está en pantalla ---------- */
  function initGrain() {
    var ticking = false;
    function check() {
      ticking = false;
      var vh = window.innerHeight;
      Array.prototype.forEach.call(document.querySelectorAll('.grain'), function (el) {
        var r = el.getBoundingClientRect();
        el.classList.toggle('is-grain-on', r.bottom > 0 && r.top < vh);
      });
      // Marquees: solo corren mientras están en pantalla
      Array.prototype.forEach.call(document.querySelectorAll('.marquee'), function (el) {
        var r = el.getBoundingClientRect();
        el.classList.toggle('is-inview', r.bottom > 0 && r.top < vh);
      });
    }
    function tick() { if (!ticking) { ticking = true; nextFrame(check); } }
    window.addEventListener('load', tick);
    Scroll.subscribe(check);
  }

  /* ---------- PROCESO: tarjetas que entran ligadas al scroll (Laptop/Desktop) ---------- */
  function initProcess() {
    var desk = window.matchMedia('(min-width: 1024px)');
    var SEG = [[0.04, 0.42], [0.52, 0.9]]; // tramos separados: tarjeta 2, espera, tarjeta 3, pausa
    var stages = [];
    function measure() {
      stages = Array.prototype.map.call(document.querySelectorAll('[data-process-stage]'), function (stage) {
        var sticky = stage.querySelector('[data-process-sticky]');
        var cards = Array.prototype.slice.call(stage.querySelectorAll('[data-process-card]'));
        cards.forEach(function (c) { c.style.transform = ''; });
        var sh = sticky.offsetHeight, sTop = sticky.getBoundingClientRect().top;
        return {
          stage: stage,
          top: stage.getBoundingClientRect().top + window.scrollY,
          len: stage.offsetHeight - sh,
          cards: cards.slice(1).map(function (c) {
            return { el: c, dist: sh - (c.getBoundingClientRect().top - sTop) + 24 };
          })
        };
      });
    }
    function render(y) {
      var active = desk.matches && !reduceMQ.matches;
      stages.forEach(function (s) {
        var p = active && s.len > 0 ? clamp((y - s.top) / s.len, 0, 1) : 1;
        s.cards.forEach(function (c, i) {
          var seg = SEG[i], t = clamp((p - seg[0]) / (seg[1] - seg[0]), 0, 1);
          var off = active ? (1 - ease(t)) * c.dist : 0;
          c.el.style.transform = off > 0.01 ? 'translate3d(0,' + off.toFixed(2) + 'px,0)' : '';
        });
      });
    }
    function refresh() { measure(); render(Scroll.current || window.scrollY); }
    var rt;
    Scroll.onResize(function () { clearTimeout(rt); rt = setTimeout(refresh, 120); });
    window.addEventListener('load', refresh);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(refresh);
    measure();
    Scroll.subscribe(render);
  }

  /* ---------- SELECT PERSONALIZADO (accesible; el <select> nativo sigue siendo la fuente) ---------- */
  function initSelects() {
    // Select nativo: color de placeholder mientras no haya opción elegida
    Array.prototype.forEach.call(document.querySelectorAll('[data-select] select'), function (s) {
      var sync = function () { s.classList.toggle('is-empty', !s.value); };
      s.addEventListener('change', sync); sync();
    });
    if (!fineMQ.matches) return; // en táctil se usa el select nativo
    /* Causa del bug: la página vuelve a pintar el formulario después del init. El select pintado
       de nuevo no tenía la versión personalizada (o perdía sus clases) y se veía el nativo.
       Ahora se mejora cada select al aparecer y se repara si pierde el trigger o las clases. */
    function sweep() {
      Array.prototype.forEach.call(document.querySelectorAll('[data-select]'), function (wrap) {
        if (wrap.querySelector('.select__trigger')) {
          if (!wrap.classList.contains('js-select-enhanced')) wrap.classList.add('select', 'js-select-enhanced');
          return;
        }
        enhance(wrap);
      });
    }
    var pending = false;
    new MutationObserver(function () {
      if (pending) return;
      pending = true;
      nextFrame(function () { pending = false; sweep(); });
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    sweep();
    function enhance(wrap) {
      var native = wrap.querySelector('select');
      if (!native) return;
      var label = document.querySelector('label[for="' + native.id + '"]');
      if (label && !label.id) label.id = native.id + '-label';
      var opts = Array.prototype.filter.call(native.options, function (o) { return o.value !== ''; });
      var placeholder = native.querySelector('option[value=""]');
      var listId = native.id + '-list';
      var trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.className = 'control select__trigger is-placeholder';
      trigger.setAttribute('role', 'combobox');
      trigger.setAttribute('aria-haspopup', 'listbox');
      trigger.setAttribute('aria-expanded', 'false');
      trigger.setAttribute('aria-controls', listId);
      if (label) trigger.setAttribute('aria-labelledby', label.id);
      trigger.innerHTML = '<span class="select__value">' + (placeholder ? placeholder.textContent : '') + '</span><img class="select__chevron" src="' + (window.__ASSET_BASE || '') + 'assets/img/chevron-down.svg" alt="" width="16" height="16">';
      var list = document.createElement('ul');
      list.className = 'select__list';
      list.id = listId;
      list.setAttribute('role', 'listbox');
      if (label) list.setAttribute('aria-labelledby', label.id);
      opts.forEach(function (o, i) {
        var li = document.createElement('li');
        li.className = 'select__option';
        li.id = listId + '-' + i;
        li.setAttribute('role', 'option');
        li.setAttribute('aria-selected', 'false');
        li.textContent = o.textContent;
        li.addEventListener('mousedown', function (e) { e.preventDefault(); choose(i); close(); });
        li.addEventListener('mousemove', function () { setActive(i); });
        list.appendChild(li);
      });
      wrap.classList.add('select', 'js-select-enhanced');
      wrap.appendChild(trigger);
      wrap.appendChild(list);
      if (label) label.addEventListener('click', function (e) { e.preventDefault(); trigger.focus(); });
      var items = list.children, active = -1, open = false;
      function setActive(i) {
        if (active > -1) items[active].classList.remove('is-active');
        active = i;
        if (i > -1) { items[i].classList.add('is-active'); trigger.setAttribute('aria-activedescendant', items[i].id); }
        else trigger.removeAttribute('aria-activedescendant');
      }
      function choose(i) {
        native.value = opts[i].value;
        Array.prototype.forEach.call(items, function (li, k) { li.setAttribute('aria-selected', k === i ? 'true' : 'false'); });
        trigger.querySelector('.select__value').textContent = opts[i].textContent;
        trigger.classList.remove('is-placeholder');
        native.dispatchEvent(new Event('change', { bubbles: true }));
      }
      function show() {
        open = true; wrap.classList.add('is-open'); trigger.setAttribute('aria-expanded', 'true');
        setActive(Math.max(0, opts.findIndex(function (o) { return o.value === native.value; })));
      }
      function close() { open = false; wrap.classList.remove('is-open'); trigger.setAttribute('aria-expanded', 'false'); setActive(-1); }
      trigger.addEventListener('click', function () { open ? close() : show(); });
      trigger.addEventListener('keydown', function (e) {
        var k = e.key;
        if (!open && (k === 'ArrowDown' || k === 'ArrowUp' || k === 'Enter' || k === ' ')) { e.preventDefault(); show(); return; }
        if (!open) return;
        if (k === 'ArrowDown') { e.preventDefault(); setActive(Math.min(items.length - 1, active + 1)); }
        else if (k === 'ArrowUp') { e.preventDefault(); setActive(Math.max(0, active - 1)); }
        else if (k === 'Home') { e.preventDefault(); setActive(0); }
        else if (k === 'End') { e.preventDefault(); setActive(items.length - 1); }
        else if (k === 'Enter' || k === ' ') { e.preventDefault(); if (active > -1) choose(active); close(); }
        else if (k === 'Escape') { e.preventDefault(); close(); }
        else if (k === 'Tab') close();
      });
      trigger.addEventListener('blur', function () { if (open) close(); });
      native.__trigger = trigger;
      // si el select ya tenía un valor (p. ej. tras re-pintarse), se refleja en el trigger
      var cur = opts.findIndex(function (o) { return o.value === native.value; });
      if (cur > -1) choose(cur);
    }
  }

  /* ---------- VALIDACIÓN DE FORMULARIOS ---------- */
  // Validación con eventos escuchados en el documento: funciona aunque la página vuelva a pintar
  // el formulario después del init (si no, el envío se iría sin validar y daría 404).
  function initForms() {
    var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    function trig(input) {
      var w = input.closest('[data-select]');
      return (w && w.querySelector('.select__trigger')) || input;
    }
    function check(input) {
      var v = input.type === 'checkbox' ? input.checked : input.value.trim();
      var msg = '';
      // Todo campo con data-error es obligatorio (no se depende del atributo required, que el
      // render de la página puede perder)
      if (!v) msg = 'Este campo es obligatorio';
      else if (input.type === 'email' && v && !EMAIL.test(v)) msg = 'Ingresa un correo válido';
      var err = document.getElementById(input.getAttribute('data-error'));
      input.classList.toggle('is-invalid', !!msg);
      trig(input).classList.toggle('is-invalid', !!msg);
      if (msg) {
        input.setAttribute('aria-invalid', 'true');
        if (err) { err.textContent = msg; err.classList.add('is-shown'); input.setAttribute('aria-describedby', err.id); }
      } else {
        input.removeAttribute('aria-invalid');
        if (err) { err.classList.remove('is-shown'); input.removeAttribute('aria-describedby'); }
      }
      return !msg;
    }
    function fix(e) {
      var input = e.target;
      if (input && input.closest && input.closest('form[data-validate]') && input.hasAttribute('data-error') && input.classList.contains('is-invalid')) check(input);
    }
    document.addEventListener('input', fix, true);
    document.addEventListener('change', fix, true);
    document.addEventListener('submit', function (e) {
      var form = e.target.closest && e.target.closest('form[data-validate]');
      if (!form) return;
      e.preventDefault();
      var hp = form.querySelector('[name="website"]');
      if (hp && hp.value) return; // honeypot: probablemente spam
      var first = null;
      Array.prototype.forEach.call(form.querySelectorAll('[data-error]'), function (input) { if (!check(input) && !first) first = input; });
      if (first) {
        var target = trig(first);
        target.focus({ preventScroll: true });
        Scroll.to(target, 140);
        return;
      }
      // Estado de envío: spinner en lugar de la flecha y botón bloqueado.
      // Envío real: se conectará en WordPress; por ahora redirige a Gracias.
      var btn = form.querySelector('[type="submit"]');
      if (btn) {
        btn.classList.add('is-loading');
        btn.setAttribute('aria-busy', 'true');
        btn.disabled = true;
        var lbl = btn.querySelector('.btn__label');
        if (lbl) { if (!btn.hasAttribute('data-label')) btn.setAttribute('data-label', lbl.textContent); lbl.textContent = 'Enviando…'; }
      }
      // Envío real sin servidor propio: FormSubmit reenvía el mensaje al correo (gratis, sin librerías).
      // La primera vez llega un correo de activación a hola@alexpezo.com que hay que confirmar.
      var status = form.querySelector('.form__status');
      if (!status) {
        status = document.createElement('p');
        status.className = 'form__status';
        status.setAttribute('role', 'alert');
        form.appendChild(status);
      }
      status.textContent = '';
      // Envío con Web3Forms (gratis, sin servidor propio). La clave de acceso no es secreta.
      var data = { access_key: '7d255e23-ea7f-4467-9666-40989eb1ad58' };
      var honey = '';
      new FormData(form).forEach(function (v, k) { if (k === 'website') { honey = v; } else { data[k] = v; } });
      data.botcheck = honey; // anti-spam: si un bot llena el campo oculto, Web3Forms lo descarta
      data.subject = 'Nuevo mensaje desde el portafolio' + (data.nombre ? ' · ' + data.nombre : '');
      data.from_name = 'alexpezo.com';
      if (data.correo || data.email) data.replyto = data.correo || data.email;
      var endpoint = form.getAttribute('data-endpoint') || 'https://api.web3forms.com/submit';
      fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data) })
        .then(function (r) { return r.json().then(function (res) { if (!r.ok || String(res.success) !== 'true') throw new Error(res.message || 'error'); }); })
        .then(function () { window.location.href = form.getAttribute('data-success') || '/gracias/'; })
        .catch(function () {
          if (btn) {
            btn.classList.remove('is-loading');
            btn.removeAttribute('aria-busy');
            btn.disabled = false;
            var l = btn.querySelector('.btn__label');
            if (l) l.textContent = btn.getAttribute('data-label') || 'Enviar mensaje';
          }
          status.textContent = 'No se pudo enviar. Inténtalo de nuevo o escríbeme a hola@alexpezo.com.';
        });
    }, true);
    // sin validación nativa del navegador (los mensajes son los del diseño)
    Array.prototype.forEach.call(document.querySelectorAll('form[data-validate]'), function (f) { f.setAttribute('novalidate', ''); });
    new MutationObserver(function () {
      Array.prototype.forEach.call(document.querySelectorAll('form[data-validate]:not([novalidate])'), function (f) { f.setAttribute('novalidate', ''); });
    }).observe(document.body, { childList: true, subtree: true });
  }

  /* ---------- PARALLAX SUAVE (lee la posición del smooth scroll) ---------- */
  function initParallax() {
    var items = Array.prototype.slice.call(document.querySelectorAll('[data-parallax]'));
    if (!items.length) return;
    Scroll.subscribe(function () {
      if (reduceMQ.matches) return;
      var vh = window.innerHeight;
      items.forEach(function (el) {
        var host = el.parentElement, r = host.getBoundingClientRect();
        if (r.bottom < -200 || r.top > vh + 200) return;
        var speed = parseFloat(el.getAttribute('data-parallax')) || 0.15;
        var off = (vh / 2 - (r.top + r.height / 2)) * speed;
        el.style.transform = 'translate3d(0,' + off.toFixed(2) + 'px,0)';
      });
    });
  }

  /* ---------- EXPERIENCIA: el tramo de scroll decide qué panel está abierto ---------- */
  function initExperience() {
    var root = document.querySelector('[data-exp]');
    if (!root) return;
    var panels = Array.prototype.slice.call(root.querySelectorAll('.exp-panel'));
    var current = -1;
    // Si la página vuelve a pintar su contenido, las referencias guardadas quedan sueltas
    // (miden 0) y bloquean la rueda: se vuelven a buscar en el DOM vivo.
    function fresh() {
      if (root.isConnected) return true;
      var r = document.querySelector('[data-exp]');
      if (!r) return false;
      root = r;
      panels = Array.prototype.slice.call(root.querySelectorAll('.exp-panel'));
      var was = current; current = -1; if (was > -1) setActive(was);
      return true;
    }
    var PAUSE = 0.25; // tramo extra con el 03 abierto (fracción de un panel)
    var mq = window.matchMedia('(min-width: 1024px)');

    /* Ligado a la posición del scroll: cada tramo de la sección abre un panel. Sin interceptar
       la rueda, así el scroll nunca se frena ni se traba (funciona igual con teclado y barra). */
    function setActive(idx) {
      if (idx === current) return;
      current = idx;
      panels.forEach(function (el, i) {
        el.classList.toggle('is-active', i === idx);
        el.querySelector('.exp-panel__open').setAttribute('aria-hidden', i === idx ? 'false' : 'true');
      });
    }
    function geom() {
      var r = root.getBoundingClientRect(), vh = window.innerHeight;
      return { r: r, vh: vh, top: r.top + window.scrollY, D: Math.max(1, r.height - vh) };
    }
    function targetFor(i, g) {
      if (i === 0) return g.top + 1;
      if (i === panels.length - 1) return g.top + g.D - g.vh * 0.08;
      return g.top + g.D * (i + 0.5) / (panels.length + PAUSE);
    }

    /* Solo mientras la sección está FIJA: 1 gesto = 1 tarjeta. En la primera o la última,
       el gesto que llega al borde se retiene y el siguiente gesto sale de la sección.
       Fuera del tramo fijo no se toca la rueda. */
    var STEP = 0.55, lockUntil = 0, lastT = 0, held = 0;
    window.addEventListener('wheel', function (e) {
      if (!Scroll.lenis || !mq.matches || reduceMQ.matches || Scroll.locked || !fresh()) return;
      var g = geom();
      if (g.r.height === 0 || g.r.top > 1 || g.r.bottom < g.vh - 1) { held = 0; return; }
      var now = Date.now(), gap = now - lastT;
      lastT = now;
      if (Math.abs(e.deltaY) < 1) return;
      var dir = e.deltaY > 0 ? 1 : -1;
      var idx = current < 0 ? 0 : current, next = idx + dir;
      if (now < lockUntil) { e.preventDefault(); e.stopPropagation(); return; }
      if (next < 0 || next >= panels.length) {
        // borde: un gesto nuevo sale directo. Solo se retiene la inercia del gesto que acaba de
        // llegar a la última/primera tarjeta, para que no se salga "de rebote".
        if (held === dir && gap <= 150) { e.preventDefault(); e.stopPropagation(); return; }
        held = 0;
        return;
      }
      e.preventDefault(); e.stopPropagation();
      // si este paso llega a un borde, su inercia no debe sacar de la sección
      held = (next === 0 || next === panels.length - 1) ? dir : 0;
      setActive(next);
      lockUntil = now + STEP * 1000 + 60;
      Scroll.lenis.scrollTo(targetFor(next, g), { duration: STEP, easing: ease, force: true });
    }, { passive: false, capture: true });

    Scroll.subscribe(function () {
      if (!mq.matches || !fresh() || Date.now() < lockUntil) return;
      var r = root.getBoundingClientRect(), vh = window.innerHeight;
      var p = Math.min(0.9999, Math.max(0, -r.top / Math.max(1, r.height - vh)));
      // El último panel se queda abierto un tramo extra (PAUSE) antes de soltar la sección
      setActive(Math.min(panels.length - 1, Math.floor(p * (panels.length + PAUSE))));
    });
  }

  /* ---------- DEMO DEL FORMULARIO (lo usa el tweak de la página Contacto) ---------- */
  window.apDemoForm = function (mode) {
    var form = document.querySelector('form[data-validate]');
    if (!form) return;
    var set = function (name, v) {
      var el = form.querySelector('[name="' + name + '"]');
      if (!el) return;
      if (el.type === 'checkbox') el.checked = !!v; else el.value = v;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };
    var sel = form.querySelector('[name="servicio"]');
    var choose = function (v) {
      if (!sel) return;
      sel.value = v;
      sel.dispatchEvent(new Event('change', { bubbles: true }));
      var opt = Array.prototype.find.call(sel.options, function (o) { return o.value === v; });
      if (sel.__trigger) {
        sel.__trigger.querySelector('.select__value').textContent = opt ? opt.textContent : '';
        sel.__trigger.classList.toggle('is-placeholder', !v);
      }
    };
    if (mode === 'Vacío') {
      ['nombre', 'empresa', 'correo', 'mensaje'].forEach(function (n) { set(n, ''); });
      set('privacidad', false); choose('');
      return;
    }
    set('nombre', 'María Torres'); set('empresa', 'Grupo Andino'); set('correo', 'maria@grupoandino.pe');
    choose('web-corporativa');
    set('mensaje', 'Queremos renovar la web corporativa para que sea más clara y nos traiga más clientes.');
    set('privacidad', true);
    if (mode === 'Rellenar y enviar') {
      var b = form.querySelector('[type="submit"]');
      if (b) setTimeout(function () { b.click(); }, 400);
    }
  };

  /* ---------- CUENTA REGRESIVA (página Gracias): redirige al terminar ---------- */
  function initCountdown() {
    var el = document.querySelector('[data-countdown]');
    if (!el) return;
    var n = parseInt(el.getAttribute('data-countdown'), 10) || 10;
    var t = setInterval(function () {
      n -= 1;
      // se busca en cada tick: la página puede volver a pintar su contenido después del init
      var live = document.querySelector('[data-countdown]');
      var num = live && live.querySelector('[data-countdown-num]');
      if (num) num.textContent = String(Math.max(0, n));
      if (n <= 0) { clearInterval(t); window.location.href = (live || el).getAttribute('data-href') || '/'; }
    }, 1000);
  }

  /* ---------- PARALLAX OPUESTO (Quién soy) ----------
     data-drift="down": empieza arriba y baja al hacer scroll · data-drift="up": al revés.
     En 0 justo cuando la sección está centrada en pantalla; recorrido ±--drift-amp. */
  function initDrift() {
    var items = Array.prototype.slice.call(document.querySelectorAll('[data-drift]'));
    if (!items.length || reduceMQ.matches) return;
    var amps = [];
    function readAmps() { amps = items.map(function (el) { return parseFloat(getComputedStyle(el).getPropertyValue('--drift-amp')) || 0; }); }
    readAmps();
    Scroll.onResize(readAmps);
    Scroll.subscribe(function () {
      // la página puede re-pintarse: se re-buscan los nodos si alguno se desconectó y se relee
      // la amplitud si aún no estaba disponible (estilos sin aplicar en el init)
      if (!items.length || items.some(function (el) { return !el.isConnected; })) {
        items = Array.prototype.slice.call(document.querySelectorAll('[data-drift]'));
        if (!items.length) return;
        readAmps();
      }
      if (amps.length !== items.length || amps.some(function (v) { return !v; })) readAmps();
      var vh = window.innerHeight;
      // lecturas primero, escrituras después (un solo reflow por frame)
      var ps = items.map(function (el) {
        var r = (el.closest('section') || el.parentElement).getBoundingClientRect();
        if (r.bottom < -300 || r.top > vh + 300) return null;
        return ((r.top + r.height / 2) - vh / 2) / (vh / 2 + r.height / 2);
      });
      items.forEach(function (el, i) {
        if (ps[i] === null) return;
        var dir = el.getAttribute('data-drift') === 'down' ? -1 : 1;
        el.style.transform = 'translate3d(0,' + (dir * ps[i] * amps[i]).toFixed(2) + 'px,0)';
      });
    });
  }

  /* ---------- ROLL: duplica el texto para el hover (la copia lleva aria-hidden) ---------- */
  function initRolls() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-roll]:not([data-roll-ready])'), function (el) {
      el.setAttribute('data-roll-ready', '');
      var text = el.textContent;
      el.classList.add('roll');
      el.innerHTML = '<span class="roll__track"><span></span><span aria-hidden="true"></span></span>';
      el.querySelectorAll('.roll__track > span')[0].textContent = text;
      el.querySelectorAll('.roll__track > span')[1].textContent = text;
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-to-top]'), function (b) {
      if (b.__bound) return;
      b.__bound = true;
      b.addEventListener('click', function () {
        Scroll.to(0);
        var first = document.querySelector('.nav__brand');
        if (first) first.focus({ preventScroll: true });
      });
    });
  }

  function init() {
    if (started) return;
    started = true;
    Scroll.init();
    initAnchors();
    Nav.init();
    initCursor();
    initClone();
    initGrain();
    initProcess();
    initSelects();
    initForms();
    initParallax();
    initDrift();
    initExperience();
    initCountdown();
    initRolls();
    // Con preloader, las entradas arrancan cuando el telón empieza a subir
    if (document.documentElement.classList.contains('pl')) window.addEventListener('preloader:done', initReveals, { once: true });
    else initReveals();
  }

  // Arranca cuando el markup del header y el hero existan
  // Espera el markup y a Lenis (si en 2 s no cargó, sigue con scroll nativo)
  var t0 = Date.now();
  (function wait() {
    // En el home espera también la foto del hero y el titular; en las internas basta con la navbar
    var hasHero = !!document.querySelector('.hero');
    var dom = document.querySelector('[data-nav]') && (!hasHero || (document.querySelector('.hero__media img') && document.querySelector('[data-clip-to]')));
    var lenisReady = !!window.Lenis || Date.now() - t0 > 2000 || !fineMQ.matches || reduceMQ.matches;
    if (dom && lenisReady) init();
    else nextFrame(wait);
  })();
})();
