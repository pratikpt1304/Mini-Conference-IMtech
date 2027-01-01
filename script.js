(function () {
  // Paste your deployed Google Apps Script Web App URL here (Step 3)
  const APPS_SCRIPT_URL =
    "https://script.google.com/macros/s/AKfycbxIBnG2jkCaW7B1Kvg74HTajrqhGNRg1jiINJHTpyXcCY5CFbfiGwW1FW-vxBYlMC-y/exec";
  const FEE_PENDING = true;

  const root = document.documentElement;
  root.setAttribute("data-theme", "dark");

  const loaderOverlay = document.getElementById("loader-overlay");
  const loaderText = document.getElementById("loader-text");

  function showLoader(message) {
    if (loaderText && message) loaderText.textContent = message;
    if (loaderOverlay) loaderOverlay.classList.add("is-active");
  }

  function hideLoader() {
    if (loaderOverlay) loaderOverlay.classList.remove("is-active");
  }

  const toastPill = document.getElementById("toast-pill");
  const toastMsg = document.getElementById("toast-msg");
  let toastTimer = 0;

  function showToast(message, type) {
    if (!toastPill || !toastMsg) return;
    clearTimeout(toastTimer);
    toastMsg.textContent = message;
    toastPill.classList.remove("is-success", "is-error", "is-visible");
    if (type === "success") toastPill.classList.add("is-success");
    if (type === "error") toastPill.classList.add("is-error");
    void toastPill.offsetWidth;
    toastPill.classList.add("is-visible");
    toastTimer = setTimeout(() => {
      toastPill.classList.remove("is-visible");
    }, 3200);
  }

  function animateHeroStats() {
    if (
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const statEls = document.querySelectorAll(".hero-stats .stat-value");
    if (statEls.length < 4) return;

    const specs = [
      { el: statEls[0], format: (p) => `~${Math.round(118 * p)}` },
      { el: statEls[1], format: (p) => `${Math.round(3 * p)}–${Math.round(4 * p)}` },
      { el: statEls[2], format: (p) => `${Math.round(5 * p)} + ${Math.round(2 * p)}` },
      { el: statEls[3], format: (p) => `${Math.round(8 * p)}` },
    ];
    const start = performance.now();
    const duration = 850;
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      specs.forEach((s) => {
        s.el.textContent = s.format(eased);
      });
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // Hide initial refresh sand-timer once page is ready (with 1.4s failsafe)
  let statsStarted = false;
  const finishInitialLoad = () => {
    hideLoader();
    if (!statsStarted) {
      statsStarted = true;
      animateHeroStats();
    }
  };
  const initialLoaderFailsafe = setTimeout(finishInitialLoad, 1400);
  window.addEventListener("load", () => {
    clearTimeout(initialLoaderFailsafe);
    setTimeout(finishInitialLoad, 450);
  });

  const form = document.getElementById("registration-form");
  const formStatus = document.getElementById("form-status");
  const leaderNameInput = document.getElementById("leader-name");
  const member1NameInput = document.getElementById("member1-name");
  const member4Row = document.getElementById("member4-row");
  const toggleMember4Btn = document.getElementById("toggle-member4");
  const member4NameInput = document.getElementById("member4-name");
  const member4PrnInput = document.getElementById("member4-prn");
  const abstractInput = document.getElementById("abstract");
  const wordCountEl = document.getElementById("word-count");
  const deadlinePill = document.getElementById("deadline-pill");
  const receiptCard = document.getElementById("receipt-card");
  const receiptTextEl = document.getElementById("receipt-text");
  const downloadReceiptBtn = document.getElementById("download-receipt-btn");
  let lastReceiptData = null;

  const PRN_REGEX = /^[0-9]{4}[A-Z]{4}[0-9]{4}$/;
  const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  // -------------------------------------------------------
  // Live deadline countdown pill (activates once [LAST DATE] is a real date)
  // -------------------------------------------------------
  if (deadlinePill) {
    const strongEl = deadlinePill.querySelector("strong");
    const rawDate = strongEl ? strongEl.textContent.trim() : "";
    if (rawDate && !rawDate.includes("[LAST DATE]")) {
      const target = new Date(rawDate);
      if (!Number.isNaN(target.getTime())) {
        const now = new Date();
        const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const targetDay = new Date(target.getFullYear(), target.getMonth(), target.getDate());
        const diffDays = Math.round((targetDay - startToday) / 86400000);
        if (diffDays > 1) {
          deadlinePill.innerHTML = `Closes: <strong>${rawDate}</strong> (${diffDays} days left)`;
        } else if (diffDays === 1) {
          deadlinePill.innerHTML = `Closes: <strong>${rawDate}</strong> (1 day left)`;
        } else if (diffDays === 0) {
          deadlinePill.innerHTML = `Closes: <strong>${rawDate}</strong> (Closes today)`;
        } else {
          deadlinePill.innerHTML = `Closed: <strong>${rawDate}</strong>`;
        }
      }
    }
  }

  // -------------------------------------------------------
  // Download registration receipt as a sleek PNG image
  // -------------------------------------------------------
  function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function downloadReceiptImage(data) {
    const width = 980;
    const height = 680 + (data.members.length === 4 ? 48 : 0);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    const fontStack = "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
    const teamNo = data.teamNo || "TEAM #01";

    // Deep obsidian background
    ctx.fillStyle = "#04060C";
    ctx.fillRect(0, 0, width, height);

    // Subtle ambient glows
    const glowTop = ctx.createRadialGradient(width * 0.85, 80, 20, width * 0.85, 80, 440);
    glowTop.addColorStop(0, "rgba(77, 163, 255, 0.28)");
    glowTop.addColorStop(1, "rgba(77, 163, 255, 0)");
    ctx.fillStyle = glowTop;
    ctx.fillRect(0, 0, width, height);

    const glowBot = ctx.createRadialGradient(120, height - 80, 20, 120, height - 80, 360);
    glowBot.addColorStop(0, "rgba(0, 102, 204, 0.2)");
    glowBot.addColorStop(1, "rgba(0, 102, 204, 0)");
    ctx.fillStyle = glowBot;
    ctx.fillRect(0, 0, width, height);

    // Main Liquid-Glass Pass card
    const pad = 40;
    const cardW = width - pad * 2;
    const cardH = height - pad * 2;
    drawRoundedRect(ctx, pad, pad, cardW, cardH, 32);
    ctx.fillStyle = "rgba(22, 24, 32, 0.9)";
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
    ctx.stroke();

    // Top-right TEAM #XX badge
    drawRoundedRect(ctx, width - 380, 74, 150, 38, 19);
    ctx.fillStyle = "rgba(77, 163, 255, 0.18)";
    ctx.fill();
    ctx.strokeStyle = "rgba(77, 163, 255, 0.65)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = "#8ECAFF";
    ctx.font = `700 16px ${fontStack}`;
    ctx.fillText(teamNo, width - 346, 99);

    // Top-right CONFIRMED badge
    drawRoundedRect(ctx, width - 216, 74, 136, 38, 19);
    ctx.fillStyle = "rgba(74, 222, 128, 0.16)";
    ctx.fill();
    ctx.strokeStyle = "rgba(74, 222, 128, 0.55)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = "#4ADE80";
    ctx.font = `700 14px ${fontStack}`;
    ctx.fillText("CONFIRMED", width - 190, 98);

    // Header kicker
    ctx.fillStyle = "#4DA3FF";
    ctx.font = `700 15px ${fontStack}`;
    ctx.fillText("SANJIVANI UNIVERSITY · INSPIRE 2027 (CSE–AIML)", 82, 98);

    // Team Name
    ctx.fillStyle = "#F2F0EB";
    ctx.font = `700 40px ${fontStack}`;
    ctx.fillText(data.teamName, 82, 162);

    // Class · Track pill line
    ctx.fillStyle = "rgba(242, 240, 235, 0.74)";
    ctx.font = `500 19px ${fontStack}`;
    ctx.fillText(`${data.className}   ·   Track: ${data.track}   ·   Official Entry Pass`, 82, 198);

    // Perforated ticket-stub divider with side notches
    const stubY = 232;
    ctx.save();
    ctx.setLineDash([7, 7]);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(pad + 18, stubY);
    ctx.lineTo(width - pad - 18, stubY);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = "#04060C";
    ctx.beginPath();
    ctx.arc(pad, stubY, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(width - pad, stubY, 14, 0, Math.PI * 2);
    ctx.fill();

    // Project Title
    ctx.fillStyle = "rgba(242, 240, 235, 0.56)";
    ctx.font = `700 13px ${fontStack}`;
    ctx.fillText("PROJECT TITLE", 82, 272);
    ctx.fillStyle = "#F2F0EB";
    ctx.font = `600 22px ${fontStack}`;
    ctx.fillText(data.projectTitle, 82, 302);

    // Members Header
    ctx.fillStyle = "rgba(242, 240, 235, 0.56)";
    ctx.font = `700 13px ${fontStack}`;
    ctx.fillText("REGISTERED TEAM ROSTER", 82, 348);

    data.members.forEach((m, idx) => {
      const rowY = 366 + idx * 48;
      drawRoundedRect(ctx, 82, rowY, width - 164, 40, 12);
      ctx.fillStyle = "rgba(255, 255, 255, 0.045)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = "#F2F0EB";
      ctx.font = `500 18px ${fontStack}`;
      const label = idx === 0 ? `${idx + 1}. ${m.name} (Leader)` : `${idx + 1}. ${m.name}`;
      ctx.fillText(label, 100, rowY + 26);

      ctx.fillStyle = "#4DA3FF";
      ctx.font = "600 17px 'Segoe UI', monospace";
      ctx.fillText(m.prn, width - 252, rowY + 26);
    });

    // Footer
    const footerY = height - 74;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
    ctx.beginPath();
    ctx.moveTo(82, footerY - 30);
    ctx.lineTo(width - 82, footerY - 30);
    ctx.stroke();

    ctx.fillStyle = "rgba(242, 240, 235, 0.65)";
    ctx.font = `500 15px ${fontStack}`;
    ctx.fillText(`Saved: ${data.timestamp}`, 82, footerY);
    ctx.fillText(
      FEE_PENDING
        ? "Fee: To be announced soon (pay once announced) · Keep for check-in"
        : "Payment: Pending (verifies in 24 hrs) · Keep for check-in",
      width - 520,
      footerY
    );

    const safeTeam = data.teamName.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "");
    const safeNo = teamNo.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "");
    const link = document.createElement("a");
    link.download = `IMTech-Pass-${safeNo}-${safeTeam || "Team"}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  if (downloadReceiptBtn) {
    downloadReceiptBtn.addEventListener("click", () => {
      if (!lastReceiptData) return;
      downloadReceiptImage(lastReceiptData);
      flashButtonDone(downloadReceiptBtn, "✓ Downloaded!", "Download receipt");
      showToast("Registration pass PNG downloaded!", "success");
    });
  }

  // -------------------------------------------------------
  // Scroll-triggered reveal animations
  // -------------------------------------------------------
  const revealTargets = document.querySelectorAll(".section-header, .glass-card");
  const prefersReducedMotion =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (revealTargets.length) {
    if (prefersReducedMotion || !("IntersectionObserver" in window)) {
      revealTargets.forEach((el) => el.classList.add("is-visible"));
    } else {
      revealTargets.forEach((el) => el.classList.add("reveal"));
      const observer = new IntersectionObserver(
        (entries, obs) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              obs.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.08, rootMargin: "0px 0px -30px 0px" }
      );
      revealTargets.forEach((el) => observer.observe(el));
    }
  }

  // -------------------------------------------------------
  // Smooth fade-in for looping campus background video (pauses off-screen for 60fps scroll)
  // -------------------------------------------------------
  const bgVideo = document.getElementById("bg-video");
  const heroEl = document.querySelector(".hero");
  let heroInView = true;

  if (bgVideo) {
    if (prefersReducedMotion) {
      bgVideo.pause();
    } else {
      const showVideo = () => bgVideo.classList.add("is-ready");
      if (bgVideo.readyState >= 2) {
        showVideo();
      } else {
        bgVideo.addEventListener("canplay", showVideo, { once: true });
      }
      bgVideo.play().catch(() => {});
    }
  }

  // -------------------------------------------------------
  // Interactive 360° draggable 3D cube (stays in place, mouse + touch)
  // -------------------------------------------------------
  const scene3dEl = document.getElementById("scene-3d");
  const cube3dEl = scene3dEl ? scene3dEl.querySelector(".cube-3d") : null;
  let cubeLoopRunning = false;

  if (scene3dEl && cube3dEl) {
    let rotX = -16;
    let rotY = 24;
    let velX = 0;
    let velY = 0;
    let isDragging = false;
    let lastX = 0;
    let lastY = 0;

    if (prefersReducedMotion) {
      cube3dEl.style.transform = `rotateX(${rotX}deg) rotateY(${rotY}deg)`;
    } else {
      const tickCube = () => {
        if (!heroInView || document.hidden) {
          cubeLoopRunning = false;
          return;
        }
        if (!isDragging) {
          rotY += 0.32 + velY;
          rotX += velX;
          velX *= 0.92;
          velY *= 0.92;
          if (Math.abs(velX) < 0.01) velX = 0;
          if (Math.abs(velY) < 0.01) velY = 0;
        }
        cube3dEl.style.transform = `rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg)`;
        requestAnimationFrame(tickCube);
      };

      const startCubeLoop = () => {
        if (!cubeLoopRunning && heroInView && !document.hidden) {
          cubeLoopRunning = true;
          requestAnimationFrame(tickCube);
        }
      };
      startCubeLoop();

      if (heroEl && "IntersectionObserver" in window) {
        const heroObs = new IntersectionObserver(
          (entries) => {
            heroInView = entries[0].isIntersecting;
            if (heroInView) startCubeLoop();
          },
          { threshold: 0.02 }
        );
        heroObs.observe(heroEl);
      }

      document.addEventListener("visibilitychange", () => {
        if (!document.hidden && heroInView) startCubeLoop();
      });

      scene3dEl.addEventListener("pointerdown", (e) => {
        isDragging = true;
        lastX = e.clientX;
        lastY = e.clientY;
        velX = 0;
        velY = 0;
        scene3dEl.classList.add("is-dragging");
        if (scene3dEl.setPointerCapture) {
          try {
            scene3dEl.setPointerCapture(e.pointerId);
          } catch (_) {}
        }
      });

      scene3dEl.addEventListener("pointermove", (e) => {
        if (!isDragging) return;
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        velY = dx * 0.45;
        velX = -dy * 0.45;
        rotY += velY;
        rotX += velX;
      });

      const stopDrag = (e) => {
        if (!isDragging) return;
        isDragging = false;
        scene3dEl.classList.remove("is-dragging");
        if (scene3dEl.releasePointerCapture && e && e.pointerId !== undefined) {
          try {
            scene3dEl.releasePointerCapture(e.pointerId);
          } catch (_) {}
        }
      };

      scene3dEl.addEventListener("pointerup", stopDrag);
      scene3dEl.addEventListener("pointercancel", stopDrag);
    }
  }

  // -------------------------------------------------------
  // Subtle 3D tilt on glass cards & stat pills (desktop pointer)
  // -------------------------------------------------------
  const supportsFinePointer =
    window.matchMedia && window.matchMedia("(pointer: fine)").matches;

  if (supportsFinePointer && !prefersReducedMotion) {
    const tiltEls = document.querySelectorAll(
      ".track-card, .stat-item, .announcement-card, .roadmap-card, .team-card, .guest-card"
    );
    const maxTilt = 4;

    tiltEls.forEach((el) => {
      let rafId = 0;
      el.addEventListener("mousemove", (e) => {
        if (rafId) return;
        rafId = requestAnimationFrame(() => {
          rafId = 0;
          const rect = el.getBoundingClientRect();
          const px = e.clientX - rect.left;
          const py = e.clientY - rect.top;
          const x = px / rect.width - 0.5;
          const y = py / rect.height - 0.5;
          const rotateY = (x * maxTilt * 2).toFixed(2);
          const rotateX = (-y * maxTilt * 2).toFixed(2);
          el.style.setProperty("--mx", `${px.toFixed(0)}px`);
          el.style.setProperty("--my", `${py.toFixed(0)}px`);
          el.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translate3d(0, -3px, 6px)`;
        });
      });

      el.addEventListener("mouseleave", () => {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        el.style.transform = "";
      });
    });

    const scene3d = document.getElementById("scene-3d");
    const heroSection = document.querySelector(".hero");
    if (scene3d && heroSection) {
      let sceneRaf = 0;
      heroSection.addEventListener("mousemove", (e) => {
        if (sceneRaf) return;
        sceneRaf = requestAnimationFrame(() => {
          sceneRaf = 0;
          const rect = heroSection.getBoundingClientRect();
          if (rect.bottom < 0) {
            scene3d.style.transform = "";
            return;
          }
          const x = Math.max(-0.5, Math.min(0.5, (e.clientX - rect.left) / rect.width - 0.5));
          const y = Math.max(-0.5, Math.min(0.5, (e.clientY - rect.top) / rect.height - 0.5));
          const rotY = (x * 20).toFixed(2);
          const rotX = (-y * 16).toFixed(2);
          scene3d.style.transform = `rotateX(${rotX}deg) rotateY(${rotY}deg)`;
        });
      });
      document.addEventListener("mouseleave", () => {
        scene3d.style.transform = "";
      });
    }

    // Spotlight + subtle magnetic pull on pill buttons
    document.querySelectorAll(".btn").forEach((btn) => {
      const isMagnetic = Boolean(btn.closest(".hero-actions, .nav-actions"));
      let btnRaf = 0;

      btn.addEventListener("mousemove", (e) => {
        if (btnRaf) return;
        btnRaf = requestAnimationFrame(() => {
          btnRaf = 0;
          const rect = btn.getBoundingClientRect();
          const px = e.clientX - rect.left;
          const py = e.clientY - rect.top;
          btn.style.setProperty("--bx", `${px.toFixed(0)}px`);
          btn.style.setProperty("--by", `${py.toFixed(0)}px`);

          if (isMagnetic) {
            const dx = ((px / rect.width) - 0.5) * 6;
            const dy = ((py / rect.height) - 0.5) * 5;
            btn.style.transform = `translate3d(${dx.toFixed(1)}px, ${(dy - 2).toFixed(1)}px, 0)`;
          }
        });
      });

      btn.addEventListener("mouseleave", () => {
        if (btnRaf) {
          cancelAnimationFrame(btnRaf);
          btnRaf = 0;
        }
        if (isMagnetic) btn.style.transform = "";
      });
    });
  }

  // Click ripple on all .btn pills
  if (!prefersReducedMotion) {
    document.addEventListener("pointerdown", (e) => {
      const btn = e.target && e.target.closest ? e.target.closest(".btn") : null;
      if (!btn || btn.disabled) return;
      const rect = btn.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height) * 0.9;
      const ripple = document.createElement("span");
      ripple.className = "btn-ripple";
      ripple.style.width = `${size}px`;
      ripple.style.height = `${size}px`;
      ripple.style.left = `${e.clientX - rect.left}px`;
      ripple.style.top = `${e.clientY - rect.top}px`;
      btn.appendChild(ripple);
      ripple.addEventListener("animationend", () => ripple.remove(), { once: true });
    });
  }

  function flashButtonDone(btn, doneText, defaultText) {
    if (!btn) return;
    btn.classList.add("is-done");
    btn.textContent = doneText;
    setTimeout(() => {
      btn.classList.remove("is-done");
      btn.textContent = defaultText;
    }, 2200);
  }

  // -------------------------------------------------------
  // Helpers for inline validation
  // -------------------------------------------------------
  function countWords(text) {
    const trimmed = text.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }

  function normalizePrn(value) {
    return value.trim().toUpperCase();
  }

  function normalizePhone(value) {
    return value.replace(/[\s\-()]/g, "").replace(/^\+91/, "");
  }

  function clearFieldError(input) {
    if (!input) return;
    input.removeAttribute("aria-invalid");
    const field = input.closest(".field");
    if (!field) return;
    const err = field.querySelector(".field-error");
    if (err) err.remove();
  }

  function setFieldError(input, message) {
    if (!input) return;
    clearFieldError(input);
    input.setAttribute("aria-invalid", "true");
    const field = input.closest(".field");
    if (!field) return;
    const err = document.createElement("p");
    err.className = "field-error";
    err.textContent = message;
    field.appendChild(err);
  }

  function setStatus(message, type) {
    if (!formStatus) return;
    formStatus.textContent = message;
    formStatus.classList.remove("is-error", "is-success");
    if (type === "error") formStatus.classList.add("is-error");
    if (type === "success") formStatus.classList.add("is-success");
  }

  // -------------------------------------------------------
  // Auto-sync Leader -> Member 1 name
  // -------------------------------------------------------
  let member1ManuallyEdited = false;

  if (member1NameInput) {
    member1NameInput.addEventListener("input", () => {
      member1ManuallyEdited =
        member1NameInput.value.trim() !== "" &&
        (!leaderNameInput ||
          member1NameInput.value.trim() !== leaderNameInput.value.trim());
    });
  }

  if (leaderNameInput && member1NameInput) {
    leaderNameInput.addEventListener("input", () => {
      if (!member1ManuallyEdited) {
        member1NameInput.value = leaderNameInput.value;
        clearFieldError(member1NameInput);
      }
    });
  }

  // -------------------------------------------------------
  // Toggle 4th member (enforces 3-4 team size)
  // -------------------------------------------------------
  if (toggleMember4Btn && member4Row) {
    toggleMember4Btn.addEventListener("click", () => {
      const isHidden = member4Row.hasAttribute("hidden");
      if (isHidden) {
        member4Row.removeAttribute("hidden");
        toggleMember4Btn.setAttribute("aria-expanded", "true");
        toggleMember4Btn.textContent = "− Remove 4th member";
        if (member4NameInput) member4NameInput.required = true;
        if (member4PrnInput) member4PrnInput.required = true;
      } else {
        member4Row.setAttribute("hidden", "");
        toggleMember4Btn.setAttribute("aria-expanded", "false");
        toggleMember4Btn.textContent = "+ Add 4th member";
        if (member4NameInput) {
          member4NameInput.required = false;
          member4NameInput.value = "";
          clearFieldError(member4NameInput);
        }
        if (member4PrnInput) {
          member4PrnInput.required = false;
          member4PrnInput.value = "";
          clearFieldError(member4PrnInput);
        }
      }
    });
  }

  // -------------------------------------------------------
  // Live abstract word count & PRN uppercase formatting
  // -------------------------------------------------------
  if (abstractInput && wordCountEl) {
    abstractInput.addEventListener("input", () => {
      const count = countWords(abstractInput.value);
      wordCountEl.textContent = `${count} / 150 words`;
      wordCountEl.classList.toggle("is-over", count > 150);
    });
  }

  if (form) {
    const prnInputs = form.querySelectorAll('input[name$="Prn"]');
    const syncPrnValid = (input) => {
      const val = normalizePrn(input.value);
      if (PRN_REGEX.test(val)) {
        input.setAttribute("data-valid", "true");
      } else {
        input.removeAttribute("data-valid");
      }
    };
    prnInputs.forEach((input) => {
      input.addEventListener("input", () => syncPrnValid(input));
      input.addEventListener("blur", () => {
        input.value = normalizePrn(input.value);
        syncPrnValid(input);
      });
    });

    form.addEventListener("input", (e) => {
      if (e.target && e.target.matches("input, select, textarea")) {
        clearFieldError(e.target);
      }
    });
  }

  // -------------------------------------------------------
  // Step 2: Validate required fields, PRN format, & team size 3-4
  // -------------------------------------------------------
  function validateForm() {
    if (!form) return null;

    form.querySelectorAll(".field-error").forEach((el) => el.remove());
    form
      .querySelectorAll('[aria-invalid="true"]')
      .forEach((el) => el.removeAttribute("aria-invalid"));

    let firstInvalid = null;
    const fail = (input, message) => {
      setFieldError(input, message);
      if (!firstInvalid) firstInvalid = input;
    };

    const teamNameEl = document.getElementById("team-name");
    const classNameEl = document.getElementById("class-name");
    const phoneEl = document.getElementById("leader-phone");
    const emailEl = document.getElementById("leader-email");
    const trackEl = document.getElementById("track");
    const projectTitleEl = document.getElementById("project-title");

    if (!teamNameEl.value.trim()) fail(teamNameEl, "Team name is required.");
    if (!classNameEl.value.trim()) fail(classNameEl, "Class is required.");
    if (!leaderNameInput.value.trim()) fail(leaderNameInput, "Leader name is required.");

    const cleanPhone = normalizePhone(phoneEl.value);
    if (!/^\d{10}$/.test(cleanPhone)) {
      fail(phoneEl, "Enter a valid 10-digit phone number.");
    }

    const cleanEmail = emailEl.value.trim();
    if (!EMAIL_REGEX.test(cleanEmail)) {
      fail(emailEl, "Enter a valid email address.");
    }

    // Validate 3 required members + optional 4th member when visible
    const hasMember4 = member4Row && !member4Row.hasAttribute("hidden");
    const memberIndices = hasMember4 ? [1, 2, 3, 4] : [1, 2, 3];
    const members = [];
    const seenPrns = new Set();

    memberIndices.forEach((idx) => {
      const nameEl = document.getElementById(`member${idx}-name`);
      const prnEl = document.getElementById(`member${idx}-prn`);
      const nameVal = nameEl.value.trim();
      const prnVal = normalizePrn(prnEl.value);
      prnEl.value = prnVal;

      if (!nameVal) {
        fail(nameEl, `Member ${idx} name is required.`);
      }

      if (!prnVal) {
        fail(prnEl, `Member ${idx} PRN is required.`);
      } else if (!PRN_REGEX.test(prnVal)) {
        fail(prnEl, "Use 12-char PRN format (e.g. 2126PMIM1039).");
      } else if (seenPrns.has(prnVal)) {
        fail(prnEl, "Duplicate PRN within the same team.");
      } else {
        seenPrns.add(prnVal);
      }

      members.push({ name: nameVal, prn: prnVal });
    });

    if (!trackEl.value) fail(trackEl, "Please select a track.");
    if (!projectTitleEl.value.trim()) {
      fail(projectTitleEl, "Project title is required.");
    }

    const words = countWords(abstractInput.value);
    if (words === 0) {
      fail(abstractInput, "Abstract is required.");
    } else if (words > 150) {
      fail(abstractInput, `Abstract must be 150 words or fewer (currently ${words}).`);
    }

    const utrEl = document.getElementById("utr-number");
    const paymentFileEl = document.getElementById("payment-proof");
    const utrVal = utrEl ? utrEl.value.trim().toUpperCase().replace(/\s+/g, "") : "";
    if (utrEl) utrEl.value = utrVal;
    if (!FEE_PENDING && utrEl && !/^[A-Z0-9]{10,16}$/.test(utrVal)) {
      fail(utrEl, "Enter a valid 12-digit UTR / Transaction ID.");
    }

    const paymentFile = paymentFileEl && paymentFileEl.files ? paymentFileEl.files[0] : null;
    if (!FEE_PENDING) {
      if (!paymentFile) {
        fail(paymentFileEl, "Please upload your payment screenshot.");
      } else if (!/\.(jpg|jpeg|png|webp|pdf)$/i.test(paymentFile.name)) {
        fail(paymentFileEl, "Only .jpg, .png, .webp, or .pdf files are allowed.");
      } else if (paymentFile.size > 10 * 1024 * 1024) {
        fail(paymentFileEl, "Payment screenshot must be 10 MB or smaller.");
      }
    }

    if (firstInvalid) {
      firstInvalid.focus();
      setStatus("Please fix the highlighted fields before submitting.", "error");
      return null;
    }

    return {
      teamName: teamNameEl.value.trim(),
      className: "FY I.M.Tech",
      leaderName: leaderNameInput.value.trim(),
      phone: cleanPhone,
      email: cleanEmail,
      members,
      track: trackEl.value,
      projectTitle: projectTitleEl.value.trim(),
      abstract: abstractInput.value.trim(),
      utrNumber: utrVal,
      paymentFile,
    };
  }

  // UPI ID switcher (Primary & Backup), copy, deep link, & payment screenshot preview
  const upiIdTextEl = document.getElementById("upi-id-text");
  const feeAmountEl = document.getElementById("fee-amount");
  const copyUpiBtn = document.getElementById("copy-upi-btn");
  const upiPayLink = document.getElementById("upi-pay-link");
  const upiQrImg = document.getElementById("upi-qr-img");
  const upiTabs = document.querySelectorAll(".upi-tab");
  const paymentProofInput = document.getElementById("payment-proof");
  const paymentPill = document.getElementById("payment-pill");
  const paymentExtEl = document.getElementById("payment-ext");
  const paymentFilenameEl = document.getElementById("payment-filename");
  const paymentSubEl = document.getElementById("payment-sub");

  function syncUpiPayLink() {
    if (!upiIdTextEl || !upiPayLink) return;
    const rawUpi = upiIdTextEl.textContent.trim();
    const rawFee = feeAmountEl ? feeAmountEl.textContent.replace(/[^\d.]/g, "") : "";
    if (rawUpi && !rawUpi.includes("[UPI_ID")) {
      const amtPart = rawFee ? `&am=${encodeURIComponent(rawFee)}` : "";
      const upiUri = `upi://pay?pa=${encodeURIComponent(rawUpi)}&pn=${encodeURIComponent("INSPIRE 2027 IMTech")}${amtPart}&cu=INR&tn=${encodeURIComponent("INSPIRE 2027 Mini Conference Fee")}`;
      upiPayLink.removeAttribute("hidden");
      upiPayLink.setAttribute("href", upiUri);

      if (upiQrImg) {
        upiQrImg.hidden = false;
        if (upiQrImg.nextElementSibling) upiQrImg.nextElementSibling.hidden = true;
        upiQrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=6&data=${encodeURIComponent(upiUri)}`;
      }
    } else {
      upiPayLink.setAttribute("hidden", "");
    }
  }

  syncUpiPayLink();

  upiTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      upiTabs.forEach((t) => {
        t.classList.remove("is-active");
        t.setAttribute("aria-selected", "false");
      });
      tab.classList.add("is-active");
      tab.setAttribute("aria-selected", "true");

      const nextUpi = tab.getAttribute("data-upi") || "[UPI_ID]";
      const nextQr = tab.getAttribute("data-qr") || "upi-qr.png";
      if (upiIdTextEl) upiIdTextEl.textContent = nextUpi;
      if (upiQrImg) {
        upiQrImg.hidden = false;
        if (upiQrImg.nextElementSibling) upiQrImg.nextElementSibling.hidden = true;
        upiQrImg.src = nextQr;
      }
      syncUpiPayLink();
    });
  });

  if (copyUpiBtn && upiIdTextEl) {
    copyUpiBtn.addEventListener("click", async () => {
      const rawUpi = upiIdTextEl.textContent.trim();
      if (!rawUpi || rawUpi.includes("[UPI_ID")) {
        showToast("UPI ID will be added by organisers soon.", "error");
        return;
      }
      try {
        await navigator.clipboard.writeText(rawUpi);
        flashButtonDone(copyUpiBtn, "✓ Copied!", "Copy UPI ID");
        showToast(`Copied UPI ID: ${rawUpi}`, "success");
      } catch (_) {}
    });
  }

  function resetPaymentPill() {
    if (!paymentPill) return;
    paymentPill.classList.remove("has-file", "is-done");
    if (paymentExtEl) paymentExtEl.textContent = "IMG";
    if (paymentFilenameEl) paymentFilenameEl.textContent = "Upload payment screenshot";
    if (paymentSubEl) paymentSubEl.textContent = "Up to 10 MB · Tap to browse";
  }

  if (paymentProofInput && paymentPill) {
    paymentProofInput.addEventListener("change", () => {
      const f = paymentProofInput.files && paymentProofInput.files[0];
      if (!f) {
        resetPaymentPill();
        return;
      }
      const match = f.name.match(/\.([a-z0-9]+)$/i);
      const ext = match ? match[1].toUpperCase() : "IMG";
      paymentPill.classList.add("has-file");
      if (paymentExtEl) paymentExtEl.textContent = ext;
      if (paymentFilenameEl) paymentFilenameEl.textContent = f.name;
      if (paymentSubEl) paymentSubEl.textContent = `${(f.size / 1024).toFixed(0)} KB · Ready to submit`;
    });
  }

  if (form) {
    const submitBtn = form.querySelector('button[type="submit"]');
    const waGroupGate = document.getElementById("whatsapp-gate");
    const waGroupConfirm = document.getElementById("wa-group-confirm");

    if (waGroupConfirm && waGroupGate) {
      waGroupConfirm.addEventListener("change", () => {
        if (waGroupConfirm.checked) {
          waGroupGate.classList.remove("is-invalid");
          if (formStatus && formStatus.classList.contains("is-error")) {
            setStatus("", "");
          }
        }
      });
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (REGISTRATION_LOCKED) {
        setStatus("Registration is currently locked. Fee details will be announced soon.", "error");
        return;
      }
      const payload = validateForm();
      if (!payload) return;

      if (waGroupConfirm && !waGroupConfirm.checked) {
        if (waGroupGate) waGroupGate.classList.add("is-invalid");
        waGroupConfirm.focus();
        setStatus(
          "Please join the official WhatsApp group and check the confirmation box before submitting.",
          "error"
        );
        return;
      }

      if (!APPS_SCRIPT_URL) {
        setStatus(
          "Form validated, but Apps Script URL is not configured yet. Paste your deployed Web App URL into APPS_SCRIPT_URL in script.js.",
          "error"
        );
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Submitting...";
      }
      setStatus("Saving registration...", "");
      showLoader("Saving team registration...");

      try {
        const paymentFile = payload.paymentFile;
        const paymentBase64 = paymentFile
          ? await new Promise((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => {
                const raw = String(reader.result || "");
                const idx = raw.indexOf(",");
                resolve(idx >= 0 ? raw.slice(idx + 1) : raw);
              };
              reader.onerror = () => reject(new Error("Could not read payment screenshot."));
              reader.readAsDataURL(paymentFile);
            })
          : "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

        const sendBody = {
          teamName: payload.teamName,
          className: payload.className,
          leaderName: payload.leaderName,
          phone: payload.phone,
          email: payload.email,
          members: payload.members,
          track: payload.track,
          projectTitle: payload.projectTitle,
          abstract: payload.abstract,
          utrNumber: payload.utrNumber || `FEETBC${String(Date.now()).slice(-6)}`,
          paymentFileName: paymentFile ? paymentFile.name : "fee-tbc.png",
          paymentMimeType: paymentFile ? paymentFile.type || "image/jpeg" : "image/png",
          paymentBase64,
        };

        const res = await fetch(APPS_SCRIPT_URL, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify(sendBody),
        });

        const result = await res.json();
        if (!res.ok || !result || result.ok !== true) {
          const errMsg =
            (result && result.error) ||
            "Could not save registration. Please try again.";
          setStatus(errMsg, "error");
          showToast(errMsg, "error");
          return;
        }

        // Show success only after the Sheet save succeeds
        const teamNoLabel = result.teamNo ? `${result.teamNo} · ` : "";
        setStatus(
          FEE_PENDING
            ? `Registration saved: ${teamNoLabel}"${result.teamName}". Fee: To be announced soon (pay once announced).`
            : `Registration saved: ${teamNoLabel}"${result.teamName}". Your payment is pending and will be verified within 24 hours.`,
          "success"
        );
        if (liveTeamsCountEl && liveTeamsPill) {
          const cur = parseInt(liveTeamsCountEl.textContent || "0", 10) || 0;
          liveTeamsCountEl.textContent = String(cur + 1);
          liveTeamsPill.removeAttribute("hidden");
        }
        showToast(
          FEE_PENDING
            ? `"${result.teamName}" registered! Fee: To be announced soon (pay once announced).`
            : `"${result.teamName}" registered! Payment verifies in 24 hrs.`,
          "success"
        );
        if (submitBtn) {
          flashButtonDone(submitBtn, "✓ Registered!", "Submit registration");
        }
        if (receiptCard && receiptTextEl) {
          const savedTime = result.timestamp || new Date().toLocaleString();
          const teamNo = result.teamNo || "TEAM #01";
          lastReceiptData = {
            teamNo,
            teamName: result.teamName,
            className: payload.className,
            track: result.track,
            projectTitle: payload.projectTitle,
            timestamp: savedTime,
            members: payload.members,
          };
          const memberLines = payload.members
            .map((m, i) => `  ${i + 1}. ${m.name} (${m.prn})`)
            .join("\n");
          receiptTextEl.textContent = [
            `INSPIRE 2027 · IMTech (CSE–AIML), Sanjivani University (${teamNo})`,
            `Team: ${result.teamName} (${payload.className})`,
            `Track: ${result.track}`,
            `Project: ${payload.projectTitle}`,
            FEE_PENDING
              ? "Fee: To be announced soon (pay once announced)"
              : "Payment: Pending Verification (will be verified within 24 hrs)",
            `Saved: ${savedTime}`,
            "Members:",
            memberLines,
          ].join("\n");
          receiptCard.removeAttribute("hidden");
        }
        form.reset();
        resetPaymentPill();
        form.querySelectorAll('input[data-valid="true"]').forEach((el) => el.removeAttribute("data-valid"));
        member1ManuallyEdited = false;
        if (wordCountEl) {
          wordCountEl.textContent = "0 / 150 words";
          wordCountEl.classList.remove("is-over");
        }
        if (member4Row && !member4Row.hasAttribute("hidden")) {
          member4Row.setAttribute("hidden", "");
          if (toggleMember4Btn) {
            toggleMember4Btn.setAttribute("aria-expanded", "false");
            toggleMember4Btn.textContent = "+ Add 4th member";
          }
          if (member4NameInput) member4NameInput.required = false;
          if (member4PrnInput) member4PrnInput.required = false;
        }
      } catch (err) {
        setStatus(
          "Network error while saving registration. Please check your connection and try again.",
          "error"
        );
      } finally {
        hideLoader();
        if (submitBtn) {
          submitBtn.disabled = false;
          if (!submitBtn.classList.contains("is-done")) {
            submitBtn.textContent = "Submit registration";
          }
        }
      }
    });
  }

  // -------------------------------------------------------
  // Slide submission (1 day before -> Drive + Sheet link)
  // -------------------------------------------------------
  const slidesForm = document.getElementById("slides-form");
  const slidesPrnInput = document.getElementById("slides-prn");
  const slidesFileInput = document.getElementById("slides-file");
  const slidesStatusEl = document.getElementById("slides-status");
  const slidesSubmitBtn = document.getElementById("slides-submit-btn");
  const uploadPill = document.getElementById("upload-pill");
  const uploadExtEl = document.getElementById("upload-ext");
  const uploadFilenameEl = document.getElementById("upload-filename");
  const uploadSubEl = document.getElementById("upload-sub");
  const uploadPctEl = document.getElementById("upload-pct");
  const uploadProgressEl = document.getElementById("upload-progress");

  function resetUploadPill() {
    if (!uploadPill) return;
    uploadPill.classList.remove("has-file", "is-ppt", "is-done");
    if (uploadExtEl) uploadExtEl.textContent = "FILE";
    if (uploadFilenameEl) uploadFilenameEl.textContent = "Choose .pdf, .ppt, or .pptx";
    if (uploadSubEl) uploadSubEl.textContent = "Up to 15 MB · Tap to browse";
    if (uploadPctEl) uploadPctEl.textContent = "";
    if (uploadProgressEl) uploadProgressEl.style.width = "0%";
  }

  function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1048576).toFixed(2)} MB`;
  }

  if (slidesFileInput && uploadPill) {
    slidesFileInput.addEventListener("change", () => {
      const file = slidesFileInput.files && slidesFileInput.files[0];
      if (!file) {
        resetUploadPill();
        return;
      }
      const match = file.name.match(/\.([a-z0-9]+)$/i);
      const ext = match ? match[1].toUpperCase() : "FILE";
      uploadPill.classList.remove("is-done");
      uploadPill.classList.add("has-file");
      uploadPill.classList.toggle("is-ppt", ext === "PPT" || ext === "PPTX");
      if (uploadExtEl) uploadExtEl.textContent = ext;
      if (uploadFilenameEl) uploadFilenameEl.textContent = file.name;
      if (uploadSubEl) uploadSubEl.textContent = `${formatBytes(file.size)} · Ready to upload`;
      if (uploadPctEl) uploadPctEl.textContent = "";
      if (uploadProgressEl) uploadProgressEl.style.width = "0%";
    });
  }

  function setSlidesStatus(message, type) {
    if (!slidesStatusEl) return;
    slidesStatusEl.textContent = message;
    slidesStatusEl.classList.remove("is-error", "is-success");
    if (type === "error") slidesStatusEl.classList.add("is-error");
    if (type === "success") slidesStatusEl.classList.add("is-success");
  }

  if (slidesPrnInput) {
    const syncSlidesPrn = () => {
      if (PRN_REGEX.test(normalizePrn(slidesPrnInput.value))) {
        slidesPrnInput.setAttribute("data-valid", "true");
      } else {
        slidesPrnInput.removeAttribute("data-valid");
      }
    };
    slidesPrnInput.addEventListener("input", syncSlidesPrn);
    slidesPrnInput.addEventListener("blur", () => {
      slidesPrnInput.value = normalizePrn(slidesPrnInput.value);
      syncSlidesPrn();
    });
  }

  const SLIDES_OPEN_MS = Date.parse("2027-03-22T00:00:00+05:30");
  const SLIDES_CLOSE_MS = Date.parse("2027-03-23T23:59:59+05:30");
  function getSlidesWindowError() {
    const now = Date.now();
    if (now < SLIDES_OPEN_MS) {
      return "Slide submission opens on 22 Mar 2027 and closes on 23 Mar 2027.";
    }
    if (now > SLIDES_CLOSE_MS) {
      return "Slide submission closed on 23 Mar 2027.";
    }
    return "";
  }

  if (slidesForm) {
    const cdBox = document.getElementById("slides-countdown");
    const cdLabel = document.getElementById("slides-countdown-label");
    const cdHrs = document.getElementById("cd-hrs");
    const cdMin = document.getElementById("cd-min");
    const cdSec = document.getElementById("cd-sec");

    const pad2 = (n) => String(Math.max(0, Math.floor(n))).padStart(2, "0");

    const updateSlidesCountdown = () => {
      const now = Date.now();
      const remainingMs = Math.max(0, SLIDES_CLOSE_MS - now);
      let mode = "open";

      if (now < SLIDES_OPEN_MS) {
        mode = "upcoming";
      } else if (now <= SLIDES_CLOSE_MS) {
        mode = "open";
      } else {
        mode = "closed";
      }

      const totalSec = Math.max(0, Math.floor(remainingMs / 1000));
      const hrs = Math.floor(totalSec / 3600);
      const mins = Math.floor((totalSec % 3600) / 60);
      const secs = totalSec % 60;

      if (cdHrs) cdHrs.textContent = pad2(hrs);
      if (cdMin) cdMin.textContent = pad2(mins);
      if (cdSec) cdSec.textContent = pad2(secs);

      if (cdBox) {
        cdBox.hidden = mode === "upcoming";
        cdBox.classList.toggle("is-open", mode === "open");
        cdBox.classList.toggle("is-closed", mode === "closed");
      }

      if (cdLabel) {
        if (mode === "closed") {
          cdLabel.textContent = "PPT submission closed (23 Mar 2027)";
        } else {
          cdLabel.textContent = "PPT submission closes in (23 Mar 2027)";
        }
      }

      if (slidesSubmitBtn && slidesSubmitBtn.textContent !== "Uploading...") {
        if (mode === "upcoming") {
          slidesSubmitBtn.disabled = true;
          slidesSubmitBtn.textContent = "Opens 22 Mar 2027";
        } else if (mode === "closed") {
          slidesSubmitBtn.disabled = true;
          slidesSubmitBtn.textContent = "Submission Closed";
        } else if (slidesSubmitBtn.disabled) {
          slidesSubmitBtn.disabled = false;
          slidesSubmitBtn.textContent = "Upload slides";
        }
      }
    };

    updateSlidesCountdown();
    setInterval(updateSlidesCountdown, 1000);

    const initialWindowErr = getSlidesWindowError();
    if (initialWindowErr) {
      setSlidesStatus(initialWindowErr, "");
    }

    slidesForm.addEventListener("input", (e) => {
      if (e.target && e.target.matches("input")) {
        clearFieldError(e.target);
      }
    });

    slidesForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const windowErr = getSlidesWindowError();
      if (windowErr) {
        setSlidesStatus(windowErr, "error");
        return;
      }
      clearFieldError(slidesPrnInput);
      clearFieldError(slidesFileInput);

      const prn = normalizePrn(slidesPrnInput.value);
      slidesPrnInput.value = prn;
      const file = slidesFileInput.files && slidesFileInput.files[0];

      if (!PRN_REGEX.test(prn)) {
        setFieldError(slidesPrnInput, "Use 12-char PRN format (e.g. 2126PMIM1039).");
        slidesPrnInput.focus();
        setSlidesStatus("Enter a valid registered PRN.", "error");
        return;
      }

      if (!file) {
        setFieldError(slidesFileInput, "Please select a .pdf, .ppt, or .pptx file.");
        slidesFileInput.focus();
        setSlidesStatus("Select your presentation file.", "error");
        return;
      }

      const lowerName = file.name.toLowerCase();
      if (!/\.(pdf|ppt|pptx)$/.test(lowerName)) {
        setFieldError(slidesFileInput, "Only .pdf, .ppt, or .pptx files are allowed.");
        setSlidesStatus("Unsupported file type.", "error");
        return;
      }

      if (file.size > 15 * 1024 * 1024) {
        setFieldError(slidesFileInput, "File must be 15 MB or smaller.");
        setSlidesStatus("File size exceeds 15 MB.", "error");
        return;
      }

      if (slidesSubmitBtn) {
        slidesSubmitBtn.disabled = true;
        slidesSubmitBtn.textContent = "Uploading...";
      }
      setSlidesStatus("Uploading slides to Drive...", "");
      showLoader("Uploading slides to Drive...");

      let pct = 12;
      if (uploadProgressEl) uploadProgressEl.style.width = "12%";
      if (uploadPctEl) uploadPctEl.textContent = "12%";
      const progressTimer = setInterval(() => {
        if (pct < 88) {
          pct += Math.max(2, Math.round((90 - pct) * 0.18));
          if (uploadProgressEl) uploadProgressEl.style.width = `${pct}%`;
          if (uploadPctEl) uploadPctEl.textContent = `${pct}%`;
        }
      }, 180);

      try {
        const fileBase64 = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            const raw = String(reader.result || "");
            const idx = raw.indexOf(",");
            resolve(idx >= 0 ? raw.slice(idx + 1) : raw);
          };
          reader.onerror = () => reject(new Error("Could not read file."));
          reader.readAsDataURL(file);
        });

        const res = await fetch(APPS_SCRIPT_URL, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({
            action: "uploadSlides",
            prn,
            fileName: file.name,
            mimeType: file.type || "application/octet-stream",
            fileBase64,
          }),
        });

        const result = await res.json();
        clearInterval(progressTimer);
        if (!res.ok || !result || result.ok !== true) {
          if (uploadProgressEl) uploadProgressEl.style.width = "0%";
          if (uploadPctEl) uploadPctEl.textContent = "";
          setSlidesStatus(
            (result && result.error) || "Could not upload slides. Please try again.",
            "error"
          );
          return;
        }

        if (uploadProgressEl) uploadProgressEl.style.width = "100%";
        if (uploadPctEl) uploadPctEl.textContent = "100%";
        if (uploadPill) uploadPill.classList.add("is-done");
        if (uploadSubEl) uploadSubEl.textContent = "Saved to Drive · Pending Review";

        setSlidesStatus(
          `Slides uploaded for "${result.teamName}" (${result.fileName}). Status: Pending Review.`,
          "success"
        );
        showToast(`Slides uploaded for "${result.teamName}"!`, "success");
        if (slidesSubmitBtn) {
          flashButtonDone(slidesSubmitBtn, "✓ Uploaded!", "Upload slides");
        }
        slidesForm.reset();
        if (slidesPrnInput) slidesPrnInput.removeAttribute("data-valid");
        setTimeout(resetUploadPill, 2600);
      } catch (err) {
        clearInterval(progressTimer);
        if (uploadProgressEl) uploadProgressEl.style.width = "0%";
        if (uploadPctEl) uploadPctEl.textContent = "";
        setSlidesStatus(
          "Network error while uploading slides. Please try again.",
          "error"
        );
      } finally {
        hideLoader();
        if (slidesSubmitBtn) {
          slidesSubmitBtn.disabled = false;
          if (!slidesSubmitBtn.classList.contains("is-done")) {
            slidesSubmitBtn.textContent = "Upload slides";
          }
        }
      }
    });
  }

  // -------------------------------------------------------
  // 1. Track card click -> auto-select Track & scroll to #register
  // -------------------------------------------------------
  const trackSelect = document.getElementById("track");
  const registerSection = document.getElementById("register");
  const registerLauncher = document.getElementById("register-launcher");
  const openRegisterFormBtn = document.getElementById("open-register-form-btn");
  const closeRegisterFormBtn = document.getElementById("close-register-form-btn");

  const REGISTRATION_LOCKED = false;
  const openRegistrationForm = (focusFirst = true) => {
    if (REGISTRATION_LOCKED) {
      showToast("Registration is currently locked. Fee will be announced soon.");
      return;
    }
    if (!form) return;
    if (registerLauncher) registerLauncher.setAttribute("hidden", "");
    if (form.hasAttribute("hidden")) {
      form.removeAttribute("hidden");
      form.classList.remove("is-revealing");
      void form.offsetWidth;
      form.classList.add("is-revealing");
    }
    if (focusFirst) {
      const teamNameEl = document.getElementById("team-name");
      if (teamNameEl) {
        setTimeout(() => teamNameEl.focus({ preventScroll: true }), 180);
      }
    }
  };

  const closeRegistrationForm = () => {
    if (!form) return;
    form.setAttribute("hidden", "");
    form.classList.remove("is-revealing");
    if (registerLauncher) registerLauncher.removeAttribute("hidden");
  };

  if (openRegisterFormBtn) {
    openRegisterFormBtn.addEventListener("click", () => {
      openRegistrationForm(true);
    });
  }

  if (closeRegisterFormBtn) {
    closeRegisterFormBtn.addEventListener("click", () => {
      closeRegistrationForm();
    });
  }

  document.querySelectorAll(".track-card[data-track]").forEach((card) => {
    const selectTrackAndScroll = () => {
      const trackVal = card.getAttribute("data-track");
      openRegistrationForm(false);
      if (trackSelect && trackVal) {
        trackSelect.value = trackVal;
        clearFieldError(trackSelect);
      }
      if (registerSection) {
        registerSection.scrollIntoView({ behavior: "smooth" });
      }
    };
    card.addEventListener("click", selectTrackAndScroll);
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        selectTrackAndScroll();
      }
    });
  });

  // -------------------------------------------------------
  // 2. Top scroll progress bar & active navbar link highlight
  // -------------------------------------------------------
  const scrollProgressEl = document.getElementById("scroll-progress");
  const navLinks = Array.from(document.querySelectorAll('.nav-links a[href^="#"]'));
  const observedSections = navLinks
    .map((link) => document.querySelector(link.getAttribute("href")))
    .filter(Boolean);

  let scrollRaf = 0;
  function updateScrollUI() {
    scrollRaf = 0;
    const doc = document.documentElement;
    const maxScroll = doc.scrollHeight - window.innerHeight;
    if (scrollProgressEl && maxScroll > 0) {
      const pct = Math.min(100, Math.max(0, (window.scrollY / maxScroll) * 100));
      scrollProgressEl.style.width = `${pct.toFixed(1)}%`;
    }

    const offsetY = window.scrollY + 140;
    let activeId = "";
    for (let i = 0; i < observedSections.length; i++) {
      if (observedSections[i].offsetTop <= offsetY) {
        activeId = observedSections[i].id;
      }
    }
    navLinks.forEach((link) => {
      const targetId = (link.getAttribute("href") || "").slice(1);
      link.classList.toggle("is-active", targetId === activeId);
    });

    if (backToTopBtn) {
      backToTopBtn.classList.toggle("is-visible", window.scrollY > 420);
    }
  }

  const backToTopBtn = document.getElementById("back-to-top");
  if (backToTopBtn) {
    backToTopBtn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  // Bento cursor-tracking border glow (#tracks & #rules)
  if (supportsFinePointer && !prefersReducedMotion) {
    document
      .querySelectorAll("#tracks .glass-card, #rules .glass-card")
      .forEach((card) => {
        let glowRaf = 0;
        card.addEventListener("mousemove", (e) => {
          if (glowRaf) return;
          glowRaf = requestAnimationFrame(() => {
            glowRaf = 0;
            const rect = card.getBoundingClientRect();
            card.style.setProperty("--gx", `${(e.clientX - rect.left).toFixed(0)}px`);
            card.style.setProperty("--gy", `${(e.clientY - rect.top).toFixed(0)}px`);
          });
        });
      });
  }

  window.addEventListener(
    "scroll",
    () => {
      if (!scrollRaf) scrollRaf = requestAnimationFrame(updateScrollUI);
    },
    { passive: true }
  );
  updateScrollUI();

  // -------------------------------------------------------
  // 4. One-tap Phone & WhatsApp link wiring
  // -------------------------------------------------------
  const phoneLinkEl = document.getElementById("contact-phone-link");
  const whatsappLinkEl = document.getElementById("whatsapp-link");
  if (phoneLinkEl && whatsappLinkEl) {
    const rawPhone = phoneLinkEl.textContent.trim();
    const digits = rawPhone.replace(/\D/g, "");
    if (digits.length >= 10 && !rawPhone.includes("[PHONE]")) {
      const tenDigit = digits.slice(-10);
      phoneLinkEl.setAttribute("href", `tel:+91${tenDigit}`);
      whatsappLinkEl.setAttribute(
        "href",
        `https://wa.me/91${tenDigit}?text=${encodeURIComponent(
          "Hi, I have a question about INSPIRE 2027 (IMTech Student Mini Research Conference)."
        )}`
      );
    } else {
      whatsappLinkEl.setAttribute("hidden", "");
    }
  }

  const WHATSAPP_GROUP_URL = "https://chat.whatsapp.com/FjnVbuvxTgc3d9AF04RcdQ?s=cl&p=a&iam=2";
  document.querySelectorAll(".js-whatsapp-group").forEach((link) => {
    if (WHATSAPP_GROUP_URL.startsWith("http")) {
      link.setAttribute("href", WHATSAPP_GROUP_URL);
    } else {
      link.addEventListener("click", (e) => {
        e.preventDefault();
        showToast("Official WhatsApp Group link will be added shortly.");
      });
    }
  });

  // -------------------------------------------------------
  // 5. Smart PWA Install App button
  // -------------------------------------------------------
  const installAppBtn = document.getElementById("install-app-btn");
  let deferredInstallPrompt = null;

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (installAppBtn) installAppBtn.removeAttribute("hidden");
  });

  if (installAppBtn) {
    installAppBtn.addEventListener("click", async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice.catch(() => {});
      deferredInstallPrompt = null;
      installAppBtn.setAttribute("hidden", "");
    });
  }

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    if (installAppBtn) installAppBtn.setAttribute("hidden", "");
  });

  // -------------------------------------------------------
  // Check Team & Slide Status (by PRN)
  // -------------------------------------------------------
  const statusCheckForm = document.getElementById("status-check-form");
  const statusPrnInput = document.getElementById("status-prn");
  const checkStatusBtn = document.getElementById("check-status-btn");
  const checkStatusResult = document.getElementById("check-status-result");
  const resultBoxEl = document.getElementById("result-box");
  const certActionsEl = document.getElementById("cert-actions");
  const downloadCertBtn = document.getElementById("download-cert-btn");
  const certCooldownNote = document.getElementById("cert-cooldown-note");

  const CERT_COOLDOWN_MS = 10 * 60 * 1000;
  let activeCertData = null;
  let certCooldownTimer = 0;

  function getCertCooldownRemaining(prn) {
    if (!prn) return 0;
    const lastTs = parseInt(localStorage.getItem(`mc-cert-dl-${prn}`) || "0", 10);
    if (!lastTs) return 0;
    return Math.max(0, lastTs + CERT_COOLDOWN_MS - Date.now());
  }

  function syncCertCooldownUI() {
    clearInterval(certCooldownTimer);
    if (!downloadCertBtn || !certCooldownNote || !activeCertData) return;

    const update = () => {
      const rem = getCertCooldownRemaining(activeCertData.studentPrn);
      if (rem > 0) {
        const mins = Math.floor(rem / 60000);
        const secs = Math.floor((rem % 60000) / 1000);
        downloadCertBtn.disabled = true;
        certCooldownNote.textContent = `Next download available in ${mins}m ${String(secs).padStart(2, "0")}s (10-min anti-spam limit)`;
        return true;
      }
      downloadCertBtn.disabled = false;
      certCooldownNote.textContent = "Ready · 1 download per 10 minutes";
      return false;
    };

    if (update()) {
      certCooldownTimer = setInterval(() => {
        if (!update()) clearInterval(certCooldownTimer);
      }, 1000);
    }
  }

  function downloadCertificateImage(cert) {
    const width = 1400;
    const height = 990;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    const fontStack = "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";

    // Rich obsidian & midnight-blue backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, width, height);
    bgGrad.addColorStop(0, "#05070E");
    bgGrad.addColorStop(0.5, "#0B1120");
    bgGrad.addColorStop(1, "#05070E");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    const glow = ctx.createRadialGradient(width / 2, height * 0.36, 40, width / 2, height * 0.36, 620);
    glow.addColorStop(0, "rgba(77, 163, 255, 0.2)");
    glow.addColorStop(1, "rgba(77, 163, 255, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    // Double border frame
    drawRoundedRect(ctx, 36, 36, width - 72, height - 72, 28);
    ctx.fillStyle = "rgba(18, 22, 34, 0.88)";
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "rgba(77, 163, 255, 0.55)";
    ctx.stroke();

    drawRoundedRect(ctx, 54, 54, width - 108, height - 108, 20);
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
    ctx.stroke();

    ctx.textAlign = "center";

    // University & Department Header
    ctx.fillStyle = "#4DA3FF";
    ctx.font = `700 20px ${fontStack}`;
    ctx.fillText("SANJIVANI UNIVERSITY  ·  DEPARTMENT OF IMTECH", width / 2, 130);

    // Certificate Title
    const isTop3 = cert.result && cert.result.overallRank <= 3;
    ctx.fillStyle = "#F2F0EB";
    ctx.font = `700 50px ${fontStack}`;
    ctx.fillText(
      isTop3 ? "CERTIFICATE OF ACHIEVEMENT" : "CERTIFICATE OF PARTICIPATION",
      width / 2,
      206
    );

    // Accent divider line
    ctx.strokeStyle = "rgba(77, 163, 255, 0.65)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(width / 2 - 140, 234);
    ctx.lineTo(width / 2 + 140, 234);
    ctx.stroke();

    // Subtitle
    ctx.fillStyle = "rgba(242, 240, 235, 0.72)";
    ctx.font = `500 22px ${fontStack}`;
    ctx.fillText("This certificate is proudly presented to", width / 2, 304);

    // Student Name
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `700 54px ${fontStack}`;
    ctx.fillText(cert.studentName || "FY I.M.Tech Student", width / 2, 378);

    // PRN + Class pill
    ctx.fillStyle = "#8ECAFF";
    ctx.font = `600 22px 'Segoe UI', monospace`;
    ctx.fillText(`PRN: ${cert.studentPrn}   ·   Class: FY I.M.Tech`, width / 2, 424);

    // Achievement body
    ctx.fillStyle = "rgba(242, 240, 235, 0.84)";
    ctx.font = `500 23px ${fontStack}`;
    ctx.fillText(
      `for successfully presenting "${cert.projectTitle}" in the ${cert.track} track`,
      width / 2,
      496
    );
    ctx.fillText(
      `as a member of ${cert.teamNo ? cert.teamNo + " · " : ""}Team "${cert.teamName}" at INSPIRE 2027 (IMTech Mini Research Conference).`,
      width / 2,
      534
    );

    // Score & Rank pill (if evaluated)
    if (cert.result) {
      drawRoundedRect(ctx, width / 2 - 330, 580, 660, 58, 29);
      ctx.fillStyle = "rgba(74, 222, 128, 0.14)";
      ctx.fill();
      ctx.strokeStyle = "rgba(74, 222, 128, 0.5)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = "#4ADE80";
      ctx.font = `700 21px ${fontStack}`;
      ctx.fillText(
        `Score: ${cert.result.total} / 100   ·   Overall Rank: #${cert.result.overallRank} of ${cert.result.totalEvaluated}   ·   Track Rank: #${cert.result.trackRank}`,
        width / 2,
        616
      );
    }

    // Date & Signatures
    const dateTextEl = document.getElementById("event-date-ref");
    const rawEventDate = dateTextEl ? dateTextEl.textContent.trim() : "";
    const displayDate =
      rawEventDate && !rawEventDate.includes("[DATE]")
        ? rawEventDate
        : new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

    ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(180, 810);
    ctx.lineTo(460, 810);
    ctx.moveTo(width - 460, 810);
    ctx.lineTo(width - 180, 810);
    ctx.stroke();

    ctx.fillStyle = "#F2F0EB";
    ctx.font = `600 18px ${fontStack}`;
    ctx.fillText("Conference Coordinator", 320, 842);
    ctx.fillText("Head of Department, IMTech", width - 320, 842);

    ctx.fillStyle = "rgba(242, 240, 235, 0.65)";
    ctx.font = `500 16px ${fontStack}`;
    ctx.fillText(`Issued on ${displayDate}`, width / 2, 836);
    ctx.fillText("Sanjivani University · Verified Digital Certificate", width / 2, 896);

    ctx.textAlign = "left";
    const safePrn = cert.studentPrn.replace(/[^a-z0-9]+/gi, "");
    const link = document.createElement("a");
    link.download = `IMTech-Certificate-${safePrn}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  if (downloadCertBtn) {
    downloadCertBtn.addEventListener("click", () => {
      if (!activeCertData) return;
      const rem = getCertCooldownRemaining(activeCertData.studentPrn);
      if (rem > 0) {
        syncCertCooldownUI();
        showToast("Please wait for the 10-minute cooldown before downloading again.", "error");
        return;
      }
      downloadCertificateImage(activeCertData);
      localStorage.setItem(`mc-cert-dl-${activeCertData.studentPrn}`, String(Date.now()));
      syncCertCooldownUI();
      flashButtonDone(downloadCertBtn, "✓ Certificate Saved!", "Download Certificate (PNG)");
      showToast("Certificate downloaded! Next download unlocked in 10 min.", "success");
    });
  }

  function setCheckResult(msg, type) {
    if (!checkStatusResult) return;
    checkStatusResult.textContent = msg;
    checkStatusResult.classList.remove("is-error", "is-success");
    if (type === "error") checkStatusResult.classList.add("is-error");
    if (type === "success") checkStatusResult.classList.add("is-success");
  }

  if (statusPrnInput) {
    const syncStatusPrn = () => {
      if (PRN_REGEX.test(normalizePrn(statusPrnInput.value))) {
        statusPrnInput.setAttribute("data-valid", "true");
      } else {
        statusPrnInput.removeAttribute("data-valid");
      }
    };
    statusPrnInput.addEventListener("input", () => {
      clearFieldError(statusPrnInput);
      syncStatusPrn();
    });
    statusPrnInput.addEventListener("blur", () => {
      statusPrnInput.value = normalizePrn(statusPrnInput.value);
      syncStatusPrn();
    });
  }

  if (statusCheckForm) {
    statusCheckForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      clearFieldError(statusPrnInput);
      const prn = normalizePrn(statusPrnInput.value);
      statusPrnInput.value = prn;

      if (!PRN_REGEX.test(prn)) {
        setFieldError(statusPrnInput, "Use 12-char PRN format (e.g. 2126PMIM1039).");
        statusPrnInput.focus();
        setCheckResult("Enter a valid PRN.", "error");
        return;
      }

      if (checkStatusBtn) checkStatusBtn.disabled = true;
      activeCertData = null;
      clearInterval(certCooldownTimer);
      if (certActionsEl) certActionsEl.setAttribute("hidden", "");
      if (resultBoxEl) {
        resultBoxEl.setAttribute("hidden", "");
        resultBoxEl.innerHTML = "";
      }
      setCheckResult("Checking team status...", "");
      showLoader("Checking team status...");

      try {
        const res = await fetch(APPS_SCRIPT_URL, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({ action: "checkStatus", prn }),
        });
        const result = await res.json();
        if (!res.ok || !result || result.ok !== true) {
          setCheckResult(
            (result && result.error) || "Could not find registration for that PRN.",
            "error"
          );
          return;
        }
        setCheckResult(formatStatusSummary(result), "success");

        if (resultBoxEl && result.resultsPublished && result.result) {
          const r = result.result;
          resultBoxEl.innerHTML = "";
          const metrics = document.createElement("div");
          metrics.className = "result-metrics";

          const pills = [
            { label: "Score: ", val: `${r.total} / 100` },
            { label: "Overall Rank: ", val: `#${r.overallRank} of ${r.totalEvaluated}` },
            { label: `Track Rank (${result.track}): `, val: `#${r.trackRank} of ${r.trackTotal}` },
          ];
          pills.forEach((p) => {
            const span = document.createElement("span");
            span.className = "result-pill";
            span.appendChild(document.createTextNode(p.label));
            const strong = document.createElement("strong");
            strong.textContent = p.val;
            span.appendChild(strong);
            metrics.appendChild(span);
          });

          const breakdown = document.createElement("p");
          breakdown.className = "result-breakdown";
          breakdown.textContent =
            `Breakdown — Innovation: ${r.innovation}/25 · Technical: ${r.technical}/25 · ` +
            `Usefulness: ${r.usefulness}/20 · Presentation: ${r.presentation}/20 · Q&A: ${r.qa}/10`;

          resultBoxEl.appendChild(metrics);
          resultBoxEl.appendChild(breakdown);
          resultBoxEl.removeAttribute("hidden");
        }

        if (certActionsEl && result.resultsPublished) {
          activeCertData = {
            studentName: result.studentName || "FY I.M.Tech Student",
            studentPrn: result.studentPrn || prn,
            teamNo: result.teamNo || "",
            teamName: result.teamName || "",
            track: result.track || "",
            projectTitle: result.projectTitle || "",
            result: result.result || null,
          };
          certActionsEl.removeAttribute("hidden");
          syncCertCooldownUI();
        }
      } catch (err) {
        setCheckResult("Network error while checking status. Please try again.", "error");
      } finally {
        hideLoader();
        if (checkStatusBtn) checkStatusBtn.disabled = false;
      }
    });
  }

  // -------------------------------------------------------
  // Add to Calendar (.ics download)
  // -------------------------------------------------------
  const addCalendarBtn = document.getElementById("add-calendar-btn");
  const calendarNoteEl = document.getElementById("calendar-note");
  const eventDateRefEl = document.getElementById("event-date-ref");

  if (addCalendarBtn && eventDateRefEl) {
    addCalendarBtn.addEventListener("click", () => {
      const rawDate = eventDateRefEl.textContent.trim();
      if (!rawDate || rawDate.includes("[DATE]")) {
        if (calendarNoteEl) calendarNoteEl.textContent = "Event date will be announced soon.";
        return;
      }

      const parsed = new Date(rawDate);
      if (Number.isNaN(parsed.getTime())) {
        if (calendarNoteEl) calendarNoteEl.textContent = "Calendar file available once exact date is set.";
        return;
      }

      const pad = (n) => String(n).padStart(2, "0");
      const y = parsed.getFullYear();
      const m = pad(parsed.getMonth() + 1);
      const d = pad(parsed.getDate());
      const dtStart = `${y}${m}${d}T090000`;
      const dtEnd = `${y}${m}${d}T170000`;

      const ics = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//IMTech//Mini Conference//EN",
        "BEGIN:VEVENT",
        `UID:imtech-mc-${y}${m}${d}@sanjivaniuniversity.edu`,
        `DTSTART:${dtStart}`,
        `DTEND:${dtEnd}`,
        "SUMMARY:INSPIRE 2027 · IMTech Student Mini Research Conference",
        "DESCRIPTION:Compulsory for FY I.M.Tech students. 5 min talk + 2 min Q&A. Venue announced on event day.",
        "LOCATION:Sanjivani University (Venue announced on event day)",
        "END:VEVENT",
        "END:VCALENDAR",
      ].join("\r\n");

      const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "IMTech-Mini-Conference.ics";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      flashButtonDone(addCalendarBtn, "✓ Added!", "Add to Calendar (.ics)");
      showToast("Event calendar (.ics) downloaded!", "success");
    });
  }

  // -------------------------------------------------------
  // Real-time Sheet sync (team count, Top 3 Winners, & checked PRN status)
  // -------------------------------------------------------
  const liveTeamsPill = document.getElementById("live-teams-pill");
  const liveTeamsCountEl = document.getElementById("live-teams-count");
  const winnersSection = document.getElementById("winners");
  const winnersGrid = document.getElementById("winners-grid");
  let lastWinnersJson = "";
  let lastPublishedState = null;

  function renderWinners(winners) {
    if (!winnersSection || !winnersGrid) return;
    winnersGrid.innerHTML = "";
    const labels = { 1: "Rank #1 · 1st Place", 2: "Rank #2 · 2nd Place", 3: "Rank #3 · 3rd Place" };
    winners.forEach((w) => {
      const card = document.createElement("article");
      card.className = `glass-card winner-card rank-${w.rank}`;

      const badge = document.createElement("span");
      badge.className = "winner-rank";
      badge.textContent = labels[w.rank] || `Rank #${w.rank}`;

      const title = document.createElement("h3");
      title.textContent = w.teamName;

      const score = document.createElement("div");
      score.className = "winner-score";
      score.textContent = `${w.total} / 100`;

      const meta = document.createElement("p");
      meta.className = "winner-meta";
      meta.textContent = `${w.teamNo ? w.teamNo + " · " : ""}${w.track} · ${w.projectTitle}`;

      card.appendChild(badge);
      card.appendChild(title);
      card.appendChild(score);
      card.appendChild(meta);

      if (Array.isArray(w.members) && w.members.length > 0) {
        const ul = document.createElement("ul");
        ul.className = "winner-members";
        w.members.forEach((name) => {
          const li = document.createElement("li");
          li.textContent = name;
          ul.appendChild(li);
        });
        card.appendChild(ul);
      }

      winnersGrid.appendChild(card);
    });
    winnersSection.removeAttribute("hidden");
  }

  function formatStatusSummary(result) {
    const noPrefix = result.teamNo ? `${result.teamNo} · ` : "";
    const isPending = !result.paymentStatus || result.paymentStatus === "Pending Verification";
    const feeOrPayment =
      FEE_PENDING && isPending
        ? "Fee: To be announced soon (pay once announced)"
        : `Payment: ${
            result.paymentStatus === "Pending Verification"
              ? "Pending (verifies in 24 hrs)"
              : result.paymentStatus || "Pending (verifies in 24 hrs)"
          }`;
    return `${noPrefix}Team: "${result.teamName}" · Track: ${result.track} · ${feeOrPayment} · Slides: ${result.slideStatus}`;
  }

  function refreshCheckedPrnSilently(prn) {
    if (!APPS_SCRIPT_URL || !PRN_REGEX.test(prn)) return;
    fetch(APPS_SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "checkStatus", prn }),
    })
      .then((r) => r.json())
      .then((result) => {
        if (!result || result.ok !== true) return;
        setCheckResult(formatStatusSummary(result), "success");
        if (resultBoxEl && result.resultsPublished && result.result) {
          const r = result.result;
          resultBoxEl.innerHTML = "";
          const metrics = document.createElement("div");
          metrics.className = "result-metrics";
          [
            { label: "Score: ", val: `${r.total} / 100` },
            { label: "Overall Rank: ", val: `#${r.overallRank} of ${r.totalEvaluated}` },
            { label: `Track Rank (${result.track}): `, val: `#${r.trackRank} of ${r.trackTotal}` },
          ].forEach((p) => {
            const span = document.createElement("span");
            span.className = "result-pill";
            span.appendChild(document.createTextNode(p.label));
            const strong = document.createElement("strong");
            strong.textContent = p.val;
            span.appendChild(strong);
            metrics.appendChild(span);
          });
          const breakdown = document.createElement("p");
          breakdown.className = "result-breakdown";
          breakdown.textContent =
            `Breakdown — Innovation: ${r.innovation}/25 · Technical: ${r.technical}/25 · ` +
            `Usefulness: ${r.usefulness}/20 · Presentation: ${r.presentation}/20 · Q&A: ${r.qa}/10`;
          resultBoxEl.appendChild(metrics);
          resultBoxEl.appendChild(breakdown);
          resultBoxEl.removeAttribute("hidden");
        } else if (resultBoxEl) {
          resultBoxEl.setAttribute("hidden", "");
          resultBoxEl.innerHTML = "";
        }
        if (certActionsEl && result.resultsPublished) {
          activeCertData = {
            studentName: result.studentName || "FY I.M.Tech Student",
            studentPrn: result.studentPrn || prn,
            teamNo: result.teamNo || "",
            teamName: result.teamName || "",
            track: result.track || "",
            projectTitle: result.projectTitle || "",
            result: result.result || null,
          };
          certActionsEl.removeAttribute("hidden");
          syncCertCooldownUI();
        } else if (certActionsEl) {
          certActionsEl.setAttribute("hidden", "");
        }
      })
      .catch(() => {});
  }

  let liveSyncInFlight = false;
  function syncLiveSheetState() {
    if (!APPS_SCRIPT_URL || document.hidden || liveSyncInFlight) return;
    liveSyncInFlight = true;
    fetch(`${APPS_SCRIPT_URL}?t=${Date.now()}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (!data || !data.ok) return;
        if (liveTeamsPill && liveTeamsCountEl && typeof data.teamCount === "number") {
          liveTeamsCountEl.textContent = String(data.teamCount);
          liveTeamsPill.removeAttribute("hidden");
        }

        const shouldShowWinners =
          Boolean(data.resultsPublished) &&
          Array.isArray(data.winners) &&
          data.winners.length > 0;

        if (shouldShowWinners) {
          const nextJson = JSON.stringify(data.winners);
          if (nextJson !== lastWinnersJson || (winnersSection && winnersSection.hasAttribute("hidden"))) {
            lastWinnersJson = nextJson;
            renderWinners(data.winners);
          }
        } else if (winnersSection && !winnersSection.hasAttribute("hidden")) {
          lastWinnersJson = "";
          winnersSection.setAttribute("hidden", "");
        }

        const checkedPrn = statusPrnInput ? normalizePrn(statusPrnInput.value) : "";
        const hasCheckedResult =
          checkStatusResult && checkStatusResult.classList.contains("is-success");
        if (
          hasCheckedResult &&
          checkedPrn &&
          lastPublishedState !== null &&
          lastPublishedState !== Boolean(data.resultsPublished)
        ) {
          refreshCheckedPrnSilently(checkedPrn);
        }
        lastPublishedState = Boolean(data.resultsPublished);
      })
      .catch(() => {})
      .finally(() => {
        liveSyncInFlight = false;
      });
  }

  syncLiveSheetState();
  setInterval(syncLiveSheetState, 15000);
  window.addEventListener("focus", syncLiveSheetState);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) syncLiveSheetState();
  });

  // -------------------------------------------------------
  // Duolingo-style Learning Path Quest Roadmap
  // -------------------------------------------------------
  const QUEST_KEY = "inspire_quest_step";
  const questSteps = Array.from(document.querySelectorAll(".quest-step[data-step]"));
  const questProgressLabel = document.getElementById("quest-progress-label");
  const questMeterFill = document.getElementById("quest-meter-fill");

  function getQuestStep() {
    try {
      const saved = parseInt(localStorage.getItem(QUEST_KEY) || "1", 10);
      return Number.isFinite(saved) && saved >= 1 && saved <= 6 ? saved : 1;
    } catch (_) {
      return 1;
    }
  }

  function renderQuestPath(activeStep) {
    const doneCount = Math.min(5, Math.max(0, activeStep - 1));
    if (questMeterFill) {
      questMeterFill.style.width = `${doneCount === 0 ? 10 : doneCount * 20}%`;
    }
    if (questProgressLabel) {
      questProgressLabel.textContent =
        doneCount >= 5
          ? "All 5 Steps Completed! Ready for INSPIRE 2027 🎉"
          : `Step ${activeStep} of 5 · ${doneCount} / 5 completed`;
    }
    questSteps.forEach((el) => {
      const n = parseInt(el.getAttribute("data-step") || "1", 10);
      const pill = el.querySelector(".quest-state-pill");
      el.classList.remove("is-done", "is-active", "is-locked");
      if (n < activeStep) {
        el.classList.add("is-done");
        if (pill) pill.textContent = "Completed ✓";
      } else if (n === activeStep) {
        el.classList.add("is-active");
        if (pill) pill.textContent = "Current Step";
      } else {
        el.classList.add("is-locked");
        if (pill) pill.textContent = `Locked · Step 0${n - 1} First`;
      }
    });
  }

  function advanceQuestTo(targetStep) {
    const current = getQuestStep();
    if (targetStep > current) {
      try {
        localStorage.setItem(QUEST_KEY, String(targetStep));
      } catch (_) {}
      renderQuestPath(targetStep);
    }
  }

  if (questSteps.length) {
    renderQuestPath(getQuestStep());

    document.querySelectorAll("[data-quest-action]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const stepNum = parseInt(btn.getAttribute("data-quest-action") || "1", 10);
        const current = getQuestStep();
        if (stepNum > current) {
          e.preventDefault();
          showToast(`Complete Step 0${stepNum - 1} first to unlock Step 0${stepNum}.`);
        }
      });
    });

    const samplePptLink = document.querySelector('a[href*="Sample-Deck.pptx"]');
    if (samplePptLink) {
      samplePptLink.addEventListener("click", () => {
        if (getQuestStep() >= 2) advanceQuestTo(3);
      });
    }

    const receiptCardEl = document.getElementById("receipt-card");
    if (receiptCardEl && "MutationObserver" in window) {
      new MutationObserver(() => {
        if (!receiptCardEl.hasAttribute("hidden")) advanceQuestTo(2);
      }).observe(receiptCardEl, { attributes: true, attributeFilter: ["hidden"] });
    }

    const slidesStatusEl = document.getElementById("slides-status");
    if (slidesStatusEl && "MutationObserver" in window) {
      new MutationObserver(() => {
        if (slidesStatusEl.classList.contains("is-success")) advanceQuestTo(4);
      }).observe(slidesStatusEl, { attributes: true, attributeFilter: ["class"] });
    }

    if (checkStatusResult && "MutationObserver" in window) {
      new MutationObserver(() => {
        if (!checkStatusResult.classList.contains("is-success")) return;
        const txt = checkStatusResult.textContent || "";
        let next = 2;
        if (/View Uploaded Slides|Submitted/i.test(txt)) next = 4;
        if (/Rank\s*#/i.test(txt) || /Total\s*Score/i.test(txt)) next = 5;
        advanceQuestTo(next);
      }).observe(checkStatusResult, { attributes: true, childList: true, subtree: true });
    }

    const dlCertBtn = document.getElementById("download-cert-btn");
    if (dlCertBtn) {
      dlCertBtn.addEventListener("click", () => advanceQuestTo(6));
    }
  }

  // -------------------------------------------------------
  // Video Guides Hub playlist switching
  // -------------------------------------------------------
  const guidePlayer = document.getElementById("guide-player");
  const guideTitleEl = document.getElementById("guide-current-title");
  const guideDlLink = document.getElementById("guide-download-link");
  const guideItems = document.querySelectorAll(".guide-item[data-video]");
  if (guidePlayer && guideItems.length) {
    guideItems.forEach((item) => {
      item.addEventListener("click", () => {
        const src = item.getAttribute("data-video");
        const title = item.getAttribute("data-title") || "";
        if (!src) return;
        guideItems.forEach((el) => {
          el.classList.remove("is-active");
          el.setAttribute("aria-selected", "false");
        });
        item.classList.add("is-active");
        item.setAttribute("aria-selected", "true");
        guidePlayer.src = src;
        guidePlayer.play().catch(() => {});
        if (guideTitleEl) guideTitleEl.textContent = title;
        if (guideDlLink) guideDlLink.setAttribute("href", src);
      });
    });
  }

  // Register PWA Service Worker (always check for fresh sw.js)
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker
        .register("/sw.js", { updateViaCache: "none" })
        .then((reg) => reg.update().catch(() => {}))
        .catch(() => {});
    });
  }
})();
