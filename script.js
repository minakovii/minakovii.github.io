(function () {
  var rows = document.querySelectorAll(".row");

  function setOpen(row, open) {
    row.classList.toggle("open", open);
    row.querySelector(".head").setAttribute("aria-expanded", open ? "true" : "false");
  }

  rows.forEach(function (row) {
    row.querySelector(".head").addEventListener("click", function () {
      var willOpen = !row.classList.contains("open");
      rows.forEach(function (r) { setOpen(r, false); });
      setOpen(row, willOpen);
    });
  });

  document.querySelectorAll("[data-email]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var a = document.createElement("a");
      a.href = "mailto:" + btn.dataset.email;
      a.textContent = btn.dataset.email;
      btn.replaceWith(a);
    });
  });
})();

(function () {
  // gallery: slides are plain <figure class="slide"> elements, add or remove them in the html
  document.querySelectorAll(".gallery").forEach(function (g) {
    var slides = g.querySelectorAll(".slide");
    var n = slides.length, cur = 0;
    g.classList.add("js");
    var bar = document.createElement("div");
    bar.className = "gbar";
    var cap = document.createElement("p");
    cap.className = "cap"; cap.setAttribute("aria-live", "polite");
    bar.appendChild(cap);
    var count;
    if (n > 1) {
      var ctl = document.createElement("div");
      ctl.className = "gctl";
      var prev = document.createElement("button");
      prev.type = "button"; prev.className = "prev"; prev.textContent = "prev"; prev.setAttribute("aria-label", "Previous screenshot");
      var next = document.createElement("button");
      next.type = "button"; next.className = "next"; next.textContent = "next"; next.setAttribute("aria-label", "Next screenshot");
      count = document.createElement("span");
      count.className = "count";
      var expand = document.createElement("button");
      expand.type = "button"; expand.className = "expand"; expand.textContent = "expand all";
      expand.setAttribute("aria-expanded", "false");
      ctl.appendChild(prev); ctl.appendChild(count); ctl.appendChild(next); ctl.appendChild(expand);
      expand.addEventListener("click", function () {
        var on = !g.classList.contains("is-expanded");
        g.classList.toggle("is-expanded", on);
        expand.textContent = on ? "collapse" : "expand all";
        expand.setAttribute("aria-expanded", on ? "true" : "false");
        slides.forEach(function (s, k) { s.setAttribute("aria-hidden", on || k === cur ? "false" : "true"); });
      });
      bar.appendChild(ctl);
      prev.addEventListener("click", function () { show(cur - 1); });
      next.addEventListener("click", function () { show(cur + 1); });
      g.addEventListener("keydown", function (e) {
        if (g.classList.contains("is-expanded")) return;
        if (e.key === "ArrowLeft") { show(cur - 1); e.preventDefault(); }
        if (e.key === "ArrowRight") { show(cur + 1); e.preventDefault(); }
      });
    }
    g.appendChild(bar);
    function show(i) {
      cur = (i + n) % n;
      slides.forEach(function (s, k) {
        s.classList.toggle("is-current", k === cur);
        s.setAttribute("aria-hidden", k === cur ? "false" : "true");
      });
      cap.textContent = slides[cur].querySelector("figcaption").textContent;
      if (count) count.textContent = (cur + 1) + " / " + n;
    }
    show(0);
  });

  // features: the first few show, the rest sit behind a quiet toggle
  document.querySelectorAll(".feat.extra").forEach(function (ul, idx) {
    var k = ul.children.length;
    var btn = document.createElement("button");
    btn.type = "button"; btn.className = "more";
    ul.hidden = true;
    ul.id = "extra-" + idx;
    btn.setAttribute("aria-controls", ul.id);
    function label() {
      btn.textContent = ul.hidden ? "+ " + k + " more feature" + (k > 1 ? "s" : "") : "show less";
      btn.setAttribute("aria-expanded", ul.hidden ? "false" : "true");
    }
    btn.addEventListener("click", function () { ul.hidden = !ul.hidden; label(); });
    label();
    ul.after(btn);
  });
})();

(function () {
  // draggable changelog: click-and-drag, wheel, or touch to see older entries
  document.querySelectorAll(".log").forEach(function (el) {
    var down = false, startY = 0, startTop = 0, vel = 0, lastY = 0, lastT = 0, raf = 0;
    var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function updateFade() {
      var max = el.scrollHeight - el.clientHeight;
      el.classList.toggle("fade-top", max > 2 && el.scrollTop > 4);
      el.classList.toggle("fade-bottom", max > 2 && el.scrollTop < max - 4);
    }

    el.addEventListener("pointerdown", function (e) {
      if (e.button !== 0 || e.pointerType === "touch") return;
      down = true;
      cancelAnimationFrame(raf);
      startY = lastY = e.clientY;
      startTop = el.scrollTop;
      lastT = performance.now();
      vel = 0;
      el.classList.add("dragging");
      if (el.setPointerCapture) el.setPointerCapture(e.pointerId);
    });

    el.addEventListener("pointermove", function (e) {
      if (!down) return;
      var now = performance.now();
      var dy = e.clientY - startY;
      el.scrollTop = startTop - dy;
      var dt = Math.max(1, now - lastT);
      vel = (lastY - e.clientY) / dt;
      lastY = e.clientY;
      lastT = now;
      updateFade();
    });

    function endDrag(e) {
      if (!down) return;
      down = false;
      el.classList.remove("dragging");
      if (el.releasePointerCapture && e.pointerId != null) {
        try { el.releasePointerCapture(e.pointerId); } catch (_) {}
      }
      if (!still && Math.abs(vel) > 0.08) {
        var v = vel * 16;
        (function glide() {
          el.scrollTop += v;
          v *= 0.9;
          updateFade();
          if (Math.abs(v) > 0.4) raf = requestAnimationFrame(glide);
        })();
      }
    }

    el.addEventListener("pointerup", endDrag);
    el.addEventListener("pointercancel", endDrag);
    el.addEventListener("scroll", updateFade, { passive: true });
    window.addEventListener("resize", updateFade);
    updateFade();
  });
})();

(function () {
  // lightbox: click a gallery screenshot to view it large, step through that project's slides
  var lb = document.createElement("div");
  lb.className = "lb";
  lb.setAttribute("role", "dialog");
  lb.setAttribute("aria-modal", "true");
  lb.setAttribute("aria-label", "Screenshot viewer");
  lb.innerHTML =
    '<button type="button" class="lb-close" aria-label="Close">\u00d7</button>' +
    '<button type="button" class="lb-nav lb-prev" aria-label="Previous screenshot">\u2039</button>' +
    '<figure class="lb-fig"><img alt=""><figcaption></figcaption><span class="lb-count"></span></figure>' +
    '<button type="button" class="lb-nav lb-next" aria-label="Next screenshot">\u203a</button>';
  document.body.appendChild(lb);
  var img = lb.querySelector("img");
  var cap = lb.querySelector("figcaption");
  var count = lb.querySelector(".lb-count");
  var prev = lb.querySelector(".lb-prev");
  var next = lb.querySelector(".lb-next");
  var closeBtn = lb.querySelector(".lb-close");
  var items = [], cur = 0, opener = null, isOpen = false;

  function collect(gallery) {
    return Array.prototype.map.call(gallery.querySelectorAll(".slide"), function (s) {
      var im = s.querySelector(".frame img");
      var fc = s.querySelector("figcaption");
      return { src: im.getAttribute("src"), alt: im.getAttribute("alt") || "", cap: fc ? fc.textContent : "" };
    });
  }

  function show(i) {
    cur = (i + items.length) % items.length;
    var it = items[cur];
    img.src = it.src;
    img.alt = it.alt;
    cap.textContent = it.cap;
    count.textContent = items.length > 1 ? (cur + 1) + " / " + items.length : "";
    prev.hidden = next.hidden = items.length < 2;
  }

  function open(gallery, index, from) {
    items = collect(gallery);
    opener = from;
    var gap = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.paddingRight = gap > 0 ? gap + "px" : "";
    document.body.classList.add("lb-lock");
    show(index);
    isOpen = true;
    lb.classList.add("open");
    closeBtn.focus({ preventScroll: true });
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    lb.classList.remove("open");
    document.body.classList.remove("lb-lock");
    document.body.style.paddingRight = "";
    if (opener && opener.focus) opener.focus({ preventScroll: true });
  }

  document.addEventListener("click", function (e) {
    var t = e.target;
    if (t.matches && t.matches(".frame img")) {
      var g = t.closest(".gallery");
      var slide = t.closest(".slide");
      var idx = Array.prototype.indexOf.call(g.querySelectorAll(".slide"), slide);
      open(g, Math.max(idx, 0), t);
    }
  });

  document.querySelectorAll(".frame img").forEach(function (im) {
    im.tabIndex = 0;
    im.setAttribute("role", "button");
    im.setAttribute("aria-label", (im.alt || "Screenshot") + ", enlarge");
    im.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); im.click(); }
    });
  });

  lb.addEventListener("click", function (e) {
    if (e.target === lb || e.target === closeBtn) close();
  });
  prev.addEventListener("click", function () { show(cur - 1); });
  next.addEventListener("click", function () { show(cur + 1); });

  document.addEventListener("keydown", function (e) {
    if (!isOpen) return;
    if (e.key === "Escape") { close(); e.preventDefault(); }
    else if (e.key === "ArrowLeft") { show(cur - 1); e.preventDefault(); }
    else if (e.key === "ArrowRight") { show(cur + 1); e.preventDefault(); }
    else if (e.key === "Tab") {
      var btns = [closeBtn, prev, next].filter(function (b) { return !b.hidden; });
      var i = btns.indexOf(document.activeElement);
      var j = e.shiftKey ? (i <= 0 ? btns.length - 1 : i - 1) : (i + 1) % btns.length;
      btns[j].focus();
      e.preventDefault();
    }
  });
})();
