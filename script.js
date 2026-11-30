(() => {
  const stage = document.querySelector(".stage");
  const backRow = document.querySelector(".petals--back");
  const frontRow = document.querySelector(".petals--front");
  if (!stage || !backRow || !frontRow) return;

  const SVG_NS = "http://www.w3.org/2000/svg";

  // Leaf assets (leaf-09 is the center ball, not a petal)
  const LEAVES = [
    { src: "assets/leaves/oriented/leaf-01.png", w: 76, h: 130 },
    { src: "assets/leaves/oriented/leaf-02.png", w: 68, h: 112 },
    { src: "assets/leaves/oriented/leaf-03.png", w: 80, h: 128 },
    { src: "assets/leaves/oriented/leaf-04.png", w: 72, h: 140 },
    { src: "assets/leaves/oriented/leaf-05.png", w: 48, h: 144 },
    { src: "assets/leaves/oriented/leaf-06.png", w: 80, h: 128 },
    { src: "assets/leaves/oriented/leaf-07.png", w: 80, h: 128 },
    { src: "assets/leaves/oriented/leaf-08.png", w: 68, h: 138 },
    { src: "assets/leaves/oriented/leaf-10.png", w: 52, h: 146 },
    { src: "assets/leaves/oriented/leaf-11.png", w: 80, h: 124 },
  ];

  const fallenLayer = document.createElement("div");
  fallenLayer.className = "fallen-leaves";
  fallenLayer.setAttribute("aria-hidden", "true");
  stage.appendChild(fallenLayer);

  const KEYS_TOP = 0.88;
  const KEYS_BOTTOM = 0.95;
  const FALL_SCALE = 0.55;
  let landIndex = 0;

  function shuffle(list) {
    const arr = [...list];
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function pickCount(wantOdd) {
    // Keep the flower looking full without getting sparse or crowded
    const odds = [7, 9, 11, 13];
    const evens = [6, 8, 10, 12];
    const pool = wantOdd ? odds : evens;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function createPetal(leaf, angle, scale = 1) {
    const g = document.createElementNS(SVG_NS, "g");
    g.classList.add("petal");
    g.setAttribute("transform", `rotate(${angle})`);

    const w = leaf.w * scale;
    const h = leaf.h * scale;
    // Base tucked under the ball; tip reaches outward along -Y
    const x = -w / 2;
    const y = -(h - 16);

    const image = document.createElementNS(SVG_NS, "image");
    image.setAttribute("href", leaf.src);
    image.setAttributeNS("http://www.w3.org/1999/xlink", "href", leaf.src);
    image.setAttribute("x", String(x));
    image.setAttribute("y", String(y));
    image.setAttribute("width", String(w));
    image.setAttribute("height", String(h));
    g.appendChild(image);

    return g;
  }

  function buildFlower() {
    const wantOdd = Math.random() < 0.5;
    // Front ring size; back ring matches for even totals, or one fewer for odd
    const frontCount = pickCount(wantOdd);
    const backCount = wantOdd ? frontCount - 1 : frontCount;
    const total = frontCount + backCount;
    const frontStep = 360 / frontCount;
    const backStep = 360 / Math.max(backCount, 1);
    const leafCycle = shuffle(LEAVES);

    frontRow.replaceChildren();
    backRow.replaceChildren();

    for (let i = 0; i < frontCount; i += 1) {
      const leaf = leafCycle[i % leafCycle.length];
      frontRow.appendChild(createPetal(leaf, i * frontStep, 1));
    }

    // Offset into the gaps; one fewer petal when we need an odd total
    for (let i = 0; i < backCount; i += 1) {
      const leaf = leafCycle[(i + 3) % leafCycle.length];
      backRow.appendChild(
        createPetal(leaf, i * backStep + frontStep / 2, 1.18)
      );
    }

    document.body.dataset.petalParity = wantOdd ? "odd" : "even";
    document.body.dataset.petalCount = String(total);
  }

  function keysBand() {
    const h = window.innerHeight;
    return {
      minY: h * KEYS_TOP,
      maxY: h * KEYS_BOTTOM,
    };
  }

  function leafScreenSize(img, rect) {
    const ctm = img.getScreenCTM();
    const svgW = parseFloat(img.getAttribute("width")) || rect.width;
    const svgH = parseFloat(img.getAttribute("height")) || rect.height;
    const sx = ctm ? Math.hypot(ctm.a, ctm.b) : 1;
    const sy = ctm ? Math.hypot(ctm.c, ctm.d) : 1;
    return {
      width: Math.max(28, svgW * sx * FALL_SCALE),
      height: Math.max(28, svgH * sy * FALL_SCALE),
    };
  }

  function pinLeaf(leaf, x, y, rot) {
    leaf.getAnimations().forEach((a) => {
      try {
        a.commitStyles();
      } catch (_) {
        /* ignore */
      }
      a.cancel();
    });
    leaf.style.left = `${x}px`;
    leaf.style.top = `${y}px`;
    leaf.style.transform = `translate(-50%, -50%) rotate(${rot}deg)`;
    leaf.classList.add("fallen-leaf--landed");
  }

  function detachPetal(petal) {
    if (petal.dataset.fallen === "true") return;
    petal.dataset.fallen = "true";

    const img = petal.querySelector("image");
    if (!img) return;

    const href = img.href?.baseVal || img.getAttribute("href");
    const rect = img.getBoundingClientRect();
    if (!href || rect.width < 2) return;

    petal.style.pointerEvents = "none";
    petal.style.opacity = "0";
    petal.setAttribute("aria-hidden", "true");
    petal.removeAttribute("tabindex");
    petal.querySelectorAll(".petal__hit").forEach((hit) => hit.remove());

    const leaf = document.createElement("img");
    leaf.className = "fallen-leaf";
    leaf.src = href;
    leaf.alt = "";
    leaf.draggable = false;

    const startX = rect.left + rect.width / 2;
    const startY = rect.top + rect.height / 2;
    const { width, height } = leafScreenSize(img, rect);

    leaf.style.width = `${width}px`;
    leaf.style.height = `${height}px`;
    leaf.style.left = `${startX}px`;
    leaf.style.top = `${startY}px`;
    leaf.style.transform = "translate(-50%, -50%) rotate(0deg)";

    const { minY, maxY } = keysBand();
    const spread = window.innerWidth * 0.42;
    const centerX = window.innerWidth / 2;
    const slot = (landIndex % 7) - 3;
    landIndex += 1;
    const landX =
      centerX + slot * (spread / 6) + (Math.random() - 0.5) * 36;
    const landY = minY + Math.random() * (maxY - minY);

    const startRot = (Math.random() - 0.5) * 40;
    const endRot =
      startRot + (Math.random() > 0.5 ? 1 : -1) * (120 + Math.random() * 160);
    const driftX = (Math.random() - 0.5) * 80;

    fallenLayer.appendChild(leaf);

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (reduceMotion) {
      pinLeaf(leaf, landX, landY, endRot);
      return;
    }

    leaf.getBoundingClientRect();
    const dx = landX - startX;
    const dy = landY - startY;

    const anim = leaf.animate(
      [
        {
          offset: 0,
          transform: `translate(-50%, -50%) translate(0px, 0px) rotate(${startRot}deg)`,
          easing: "cubic-bezier(0.2, 0.7, 0.3, 1)",
        },
        {
          offset: 0.18,
          transform: `translate(-50%, -50%) translate(${dx * 0.15 + driftX * 0.3}px, ${dy * 0.08 - 18}px) rotate(${startRot + (endRot - startRot) * 0.2}deg)`,
          easing: "cubic-bezier(0.33, 0, 0.67, 1)",
        },
        {
          offset: 0.72,
          transform: `translate(-50%, -50%) translate(${dx * 0.92 + driftX * 0.2}px, ${dy * 0.97}px) rotate(${endRot}deg)`,
          easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
        },
        {
          offset: 0.88,
          transform: `translate(-50%, -50%) translate(${dx}px, ${dy - 6}px) rotate(${endRot + 8}deg)`,
        },
        {
          offset: 1,
          transform: `translate(-50%, -50%) translate(${dx}px, ${dy}px) rotate(${endRot}deg)`,
        },
      ],
      {
        duration: 1100 + Math.random() * 350,
        fill: "forwards",
        easing: "linear",
      }
    );

    anim.finished
      .then(() => {
        pinLeaf(leaf, landX, landY, endRot);
      })
      .catch(() => {
        pinLeaf(leaf, landX, landY, endRot);
      });
  }

  function wirePetals() {
    document.querySelectorAll(".petal").forEach((petal) => {
      const img = petal.querySelector("image");
      if (!img) return;

      const x = parseFloat(img.getAttribute("x")) || 0;
      const y = parseFloat(img.getAttribute("y")) || 0;
      const w = parseFloat(img.getAttribute("width")) || 60;
      const h = parseFloat(img.getAttribute("height")) || 60;
      const pad = 10;
      const hit = document.createElementNS(SVG_NS, "rect");
      hit.classList.add("petal__hit");
      hit.setAttribute("x", String(x - pad));
      hit.setAttribute("y", String(y - pad));
      hit.setAttribute("width", String(w + pad * 2));
      hit.setAttribute("height", String(h + pad * 2));
      petal.insertBefore(hit, img);

      petal.setAttribute("role", "button");
      petal.setAttribute("tabindex", "0");
      petal.setAttribute("aria-label", "Pick a leaf");
      petal.classList.add("petal--interactive");

      const onPick = (event) => {
        event.preventDefault();
        event.stopPropagation();
        detachPetal(petal);
      };

      petal.addEventListener("click", onPick);
      hit.addEventListener("click", onPick);

      petal.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          detachPetal(petal);
        }
      });
    });
  }

  buildFlower();
  wirePetals();
})();
