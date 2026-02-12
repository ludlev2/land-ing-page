/* ============================================
   LAND — Main JavaScript
   Animations, counters, interactions
   ============================================ */

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// Check reduced motion preference
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ==========================================
// NAV: Scroll background + active link
// ==========================================
const nav = document.getElementById('nav');

function updateNav() {
  if (window.scrollY > 50) {
    nav.classList.add('is-scrolled');
  } else {
    nav.classList.remove('is-scrolled');
  }
}

window.addEventListener('scroll', updateNav, { passive: true });
updateNav();

// ==========================================
// SCROLL ANIMATIONS (fade-up)
// ==========================================
if (!prefersReducedMotion) {
  const animElements = document.querySelectorAll('.anim-fade-up');

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry, index) => {
        if (entry.isIntersecting) {
          // Stagger siblings
          const parent = entry.target.parentElement;
          const siblings = parent.querySelectorAll('.anim-fade-up');
          let delay = 0;

          siblings.forEach((sib, i) => {
            if (sib === entry.target) {
              delay = i * 0.1;
            }
          });

          setTimeout(() => {
            entry.target.classList.add('is-visible');
          }, delay * 1000);

          observer.unobserve(entry.target);
        }
      });
    },
    {
      threshold: 0.1,
      rootMargin: '0px 0px -60px 0px',
    }
  );

  animElements.forEach(el => observer.observe(el));
} else {
  // Show everything immediately
  document.querySelectorAll('.anim-fade-up').forEach(el => {
    el.classList.add('is-visible');
  });
}

// ==========================================
// INTERACTIVE LINE GRAPH — S&P 500 COMPOUNDING
// ==========================================
const lineCanvas = document.getElementById('lineChart');
const graphWrap = document.getElementById('compGraph');
const tooltip = document.getElementById('graphTooltip');
const compareTable = document.getElementById('compareTable');

if (lineCanvas && graphWrap) {
  const ctx = lineCanvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;

  // S&P 500 approximate year-end values 2010-2025, plus Feb 2026
  const sp500 = [1257, 1258, 1426, 1848, 2059, 2044, 2239, 2674, 2507, 3231, 3756, 4766, 3840, 4770, 5881, 6822, 6940];
  const years = [2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026];
  const initialInvestment = 10000;

  // Compute portfolio values (what $10k grows to each year)
  const portfolioValues = sp500.map(v => Math.round((v / sp500[0]) * initialInvestment));

  // Line configs
  const lines = {
    land: {
      label: 'Land',
      color: '#00C853',
      glow: 'rgba(0, 200, 83, 0.35)',
      dimColor: '#00C853',
      compute: () => portfolioValues.map((val, i) => {
        const cumulativeInterest = initialInvestment * 0.04 * (i + 1);
        return Math.round(val - cumulativeInterest);
      }),
    },
    personal: {
      label: 'Personal Loan',
      color: '#FFB74D',
      glow: 'rgba(255, 183, 77, 0.25)',
      dimColor: 'rgba(255, 183, 77, 0.2)',
      compute: () => portfolioValues.map((val, i) => {
        const cumulativeInterest = initialInvestment * 0.12 * (i + 1);
        return Math.round(val - cumulativeInterest);
      }),
    },
    credit: {
      label: 'Credit Card',
      color: '#FF6B6B',
      glow: 'rgba(255, 107, 107, 0.25)',
      dimColor: 'rgba(255, 107, 107, 0.2)',
      compute: () => portfolioValues.map((val, i) => {
        const cumulativeInterest = initialInvestment * 0.24 * (i + 1);
        return Math.round(val - cumulativeInterest);
      }),
    },
    sell: {
      label: 'Sold Stocks',
      color: '#8E8E93',
      glow: 'rgba(142, 142, 147, 0.2)',
      dimColor: 'rgba(142, 142, 147, 0.2)',
      compute: () => years.map(() => {
        const afterTax = initialInvestment * 0.80;
        return afterTax;
      }),
    },
  };

  // Precompute all line data
  const lineData = {};
  Object.keys(lines).forEach(key => {
    lineData[key] = lines[key].compute();
  });

  // Chart drawing params — no y-axis, top space for hero text
  const padding = { top: 140, right: 260, bottom: 30, left: 24 };
  let hoveredLine = null;
  let animProgress = 0;
  let animStarted = false;

  function resizeCanvas() {
    const rect = lineCanvas.parentElement.getBoundingClientRect();
    lineCanvas.width = rect.width * dpr;
    lineCanvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);
    lineCanvas.style.width = rect.width + 'px';
    lineCanvas.style.height = rect.height + 'px';
  }

  function getMinMax() {
    let min = Infinity, max = -Infinity;
    Object.values(lineData).forEach(arr => {
      arr.forEach(v => {
        if (v < min) min = v;
        if (v > max) max = v;
      });
    });
    const range = max - min;
    return { min: min - range * 0.1, max: max + range * 0.1 };
  }

  function xForIndex(i, w) {
    const plotW = w - padding.left - padding.right;
    return padding.left + (i / (years.length - 1)) * plotW;
  }

  function yForValue(val, h, minMax) {
    const plotH = h - padding.top - padding.bottom;
    const pct = (val - minMax.min) / (minMax.max - minMax.min);
    return padding.top + plotH * (1 - pct);
  }

  // Compute cost multipliers vs Land (at final year)
  function getCostMultipliers() {
    const landFinal = lineData.land[lineData.land.length - 1];
    const landCost = portfolioValues[portfolioValues.length - 1] - landFinal;
    const result = {};
    Object.keys(lines).forEach(key => {
      if (key === 'land') return;
      const finalVal = lineData[key][lineData[key].length - 1];
      const otherCost = portfolioValues[portfolioValues.length - 1] - finalVal;
      result[key] = Math.round(otherCost / landCost);
    });
    return result;
  }

  const monoFont = getComputedStyle(document.documentElement).getPropertyValue('--font-mono').trim() || 'monospace';
  const displayFont = getComputedStyle(document.documentElement).getPropertyValue('--font-display').trim() || 'sans-serif';

  // Helper: draw a rounded-rect pill
  function drawPill(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawChart() {
    const w = lineCanvas.width / dpr;
    const h = lineCanvas.height / dpr;
    const minMax = getMinMax();

    ctx.clearRect(0, 0, w, h);

    // Subtle horizontal grid lines only (no y-axis)
    const gridCount = 5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.02)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= gridCount; i++) {
      const y = padding.top + ((h - padding.top - padding.bottom) / gridCount) * i;
      ctx.beginPath();
      ctx.moveTo(padding.left, y);
      ctx.lineTo(w - padding.right, y);
      ctx.stroke();
    }

    // Draw hero text — "Get the cash. Keep the stocks." in the top-left
    // Always visible, big and prominent
    const heroFontSize = Math.max(28, Math.min(w * 0.05, 56));
    ctx.save();
    ctx.font = `900 ${heroFontSize}px ${displayFont}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const textX = padding.left + 8;
    const textY = 12;
    // Line 1: "Get the cash."
    ctx.fillStyle = 'rgba(242, 242, 247, 0.9)';
    ctx.fillText('Get the cash.', textX, textY);
    // Line 2: "Keep the stocks."
    ctx.fillStyle = '#00C853';
    ctx.fillText('Keep the stocks.', textX, textY + heroFontSize * 1.15);
    ctx.restore();

    // How many points to draw based on animation progress
    const maxPoints = Math.floor(animProgress * (years.length - 1)) + 1;
    const fractional = (animProgress * (years.length - 1)) % 1;
    const multipliers = getCostMultipliers();

    // Draw order: dim lines first, then hovered, then land always on top
    const drawOrder = Object.keys(lines).sort((a, b) => {
      if (a === 'land') return 1;
      if (b === 'land') return -1;
      if (a === hoveredLine) return 1;
      if (b === hoveredLine) return -1;
      return 0;
    });

    // Helper to build a path for a given line key
    function buildPath(key) {
      const data = lineData[key];
      const pointsToDraw = Math.min(maxPoints, data.length);
      ctx.beginPath();
      for (let i = 0; i < pointsToDraw; i++) {
        const x = xForIndex(i, w);
        const y = yForValue(data[i], h, minMax);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      if (pointsToDraw < data.length && fractional > 0) {
        const i = pointsToDraw;
        const prevX = xForIndex(i - 1, w);
        const prevY = yForValue(data[i - 1], h, minMax);
        const nextX = xForIndex(i, w);
        const nextY = yForValue(data[i], h, minMax);
        ctx.lineTo(prevX + (nextX - prevX) * fractional, prevY + (nextY - prevY) * fractional);
      }
    }

    // Draw all lines
    drawOrder.forEach(key => {
      const cfg = lines[key];
      const isLand = key === 'land';
      const isHovered = key === hoveredLine;
      const isBright = isLand || isHovered;

      buildPath(key);
      ctx.strokeStyle = isBright ? cfg.color : cfg.dimColor;
      ctx.lineWidth = isLand ? 3 : isHovered ? 2.5 : 1.5;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();

      // Glow for bright lines
      if (isBright) {
        ctx.save();
        ctx.shadowColor = cfg.glow;
        ctx.shadowBlur = isLand ? 18 : 12;
        ctx.strokeStyle = cfg.color;
        ctx.lineWidth = isLand ? 3 : 2.5;
        buildPath(key);
        ctx.stroke();
        ctx.restore();
      }
    });

    // === Endpoint labels with collision detection ===
    if (animProgress >= 1) {
      // Collect all label positions first, then resolve overlaps
      const labels = [];

      // Land label
      const landData = lineData.land;
      const landLastX = xForIndex(landData.length - 1, w);
      const landLastY = yForValue(landData[landData.length - 1], h, minMax);
      const landText = '$' + landData[landData.length - 1].toLocaleString('en-US');
      labels.push({
        key: 'land',
        x: landLastX,
        y: landLastY,
        text: landText,
        subtext: null,
        isLand: true,
      });

      // Non-land labels
      Object.keys(lines).forEach(key => {
        if (key === 'land') return;
        const data = lineData[key];
        const cfg = lines[key];
        const lastX = xForIndex(data.length - 1, w);
        const lastY = yForValue(data[data.length - 1], h, minMax);
        const mult = multipliers[key];
        labels.push({
          key,
          x: lastX,
          y: lastY,
          text: cfg.label,
          subtext: `${mult}x more expensive`,
          isLand: false,
        });
      });

      // Sort by y position for collision resolution
      labels.sort((a, b) => a.y - b.y);

      // Collision detection: ensure minimum vertical gap between labels
      const minGap = 32;
      for (let i = 1; i < labels.length; i++) {
        const prev = labels[i - 1];
        const curr = labels[i];
        if (curr.y - prev.y < minGap) {
          curr.y = prev.y + minGap;
        }
      }

      // Draw dots at original positions and labels at adjusted positions
      labels.forEach(label => {
        const cfg = lines[label.key];
        const data = lineData[label.key];
        const isLand = label.isLand;
        const isHovered = label.key === hoveredLine;
        const isBright = isLand || isHovered;

        const origY = yForValue(data[data.length - 1], h, minMax);

        // End dot at original position
        ctx.beginPath();
        ctx.arc(label.x, origY, isLand ? 5 : isBright ? 4 : 3, 0, Math.PI * 2);
        ctx.fillStyle = isBright ? cfg.color : cfg.dimColor;
        ctx.fill();

        if (isBright) {
          ctx.beginPath();
          ctx.arc(label.x, origY, isLand ? 9 : 7, 0, Math.PI * 2);
          ctx.fillStyle = `${cfg.color}18`;
          ctx.fill();
        }

        // Connector line from dot to label if displaced
        if (Math.abs(label.y - origY) > 4) {
          ctx.beginPath();
          ctx.setLineDash([2, 3]);
          ctx.strokeStyle = isBright ? `${cfg.color}50` : 'rgba(255,255,255,0.06)';
          ctx.lineWidth = 1;
          ctx.moveTo(label.x, origY);
          ctx.lineTo(label.x + 14, label.y);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        const labelX = label.x + 16;

        if (isLand) {
          // Land: "Land" label + glowing green value pill
          const landLabel = 'Land';
          const valText = label.text;
          ctx.font = `700 12px ${displayFont}`;
          const landLabelW = ctx.measureText(landLabel).width;
          ctx.font = `700 13px ${monoFont}`;
          const valW = ctx.measureText(valText).width;

          const landLabelX = labelX;
          const pillGap = 8;
          const pillW = valW + 18;
          const pillH = 28;
          const pillX = landLabelX + landLabelW + pillGap;
          const pillY = label.y - pillH / 2;

          if (pillX + pillW < w - 4) {
            // "Land" text
            ctx.fillStyle = '#00C853';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.font = `700 12px ${displayFont}`;
            ctx.fillText(landLabel, landLabelX, label.y + 0.5);

            // Green value pill
            ctx.save();
            ctx.shadowColor = 'rgba(0, 200, 83, 0.35)';
            ctx.shadowBlur = 14;
            ctx.fillStyle = 'rgba(0, 200, 83, 0.12)';
            drawPill(pillX, pillY, pillW, pillH, 7);
            ctx.fill();
            ctx.restore();

            ctx.strokeStyle = 'rgba(0, 200, 83, 0.35)';
            ctx.lineWidth = 1;
            drawPill(pillX, pillY, pillW, pillH, 7);
            ctx.stroke();

            ctx.fillStyle = '#00C853';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.font = `700 13px ${monoFont}`;
            ctx.fillText(valText, pillX + 9, label.y + 0.5);
          }
        } else {
          // Non-Land: name label + separate multiplier badge
          const nameText = label.text;
          const multText = `${multipliers[label.key]}x more expensive`;
          ctx.font = `500 11px ${displayFont}`;
          const nameW = ctx.measureText(nameText).width;
          ctx.font = `700 12px ${monoFont}`;
          const multW = ctx.measureText(multText).width;

          const nameX = labelX;
          const badgeGap = 6;
          const badgePadX = 8;
          const badgeW = multW + badgePadX * 2;
          const badgeH = 22;
          const badgeX = nameX + nameW + badgeGap;
          const badgeY = label.y - badgeH / 2;

          if (badgeX + badgeW < w - 4) {
            // Name text
            ctx.fillStyle = isBright ? cfg.color : 'rgba(255, 255, 255, 0.4)';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.font = `500 11px ${displayFont}`;
            ctx.fillText(nameText, nameX, label.y + 0.5);

            // Grey badge pill with multiplier
            ctx.fillStyle = isBright ? `${cfg.color}20` : 'rgba(255, 255, 255, 0.08)';
            drawPill(badgeX, badgeY, badgeW, badgeH, 5);
            ctx.fill();

            ctx.strokeStyle = isBright ? `${cfg.color}40` : 'rgba(255, 255, 255, 0.12)';
            ctx.lineWidth = 1;
            drawPill(badgeX, badgeY, badgeW, badgeH, 5);
            ctx.stroke();

            ctx.fillStyle = isBright ? cfg.color : 'rgba(255, 255, 255, 0.55)';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.font = `700 12px ${monoFont}`;
            ctx.fillText(multText, badgeX + badgeW / 2, label.y + 0.5);
          }
        }
      });
    }
  }

  // Animate the draw-in
  function startAnimation() {
    if (animStarted) return;
    animStarted = true;
    const duration = prefersReducedMotion ? 0 : 2500;

    if (duration === 0) {
      animProgress = 1;
      drawChart();
      return;
    }

    const start = performance.now();
    function tick(now) {
      const elapsed = now - start;
      animProgress = Math.min(elapsed / duration, 1);
      animProgress = 1 - Math.pow(1 - animProgress, 3);

      drawChart();
      if (animProgress < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  // Hover detection
  lineCanvas.addEventListener('mousemove', (e) => {
    if (animProgress < 1) return;

    const rect = lineCanvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const w = rect.width;
    const h = rect.height;
    const minMax = getMinMax();

    const plotLeft = (padding.left / (lineCanvas.width / dpr)) * w;
    const plotRight = ((lineCanvas.width / dpr - padding.right) / (lineCanvas.width / dpr)) * w;
    const pct = Math.max(0, Math.min(1, (mx - plotLeft) / (plotRight - plotLeft)));
    const yearIdx = Math.round(pct * (years.length - 1));

    let nearest = null;
    let nearestDist = Infinity;
    Object.keys(lines).forEach(key => {
      const val = lineData[key][yearIdx];
      const ly = yForValue(val, lineCanvas.height / dpr, minMax) * (h / (lineCanvas.height / dpr));
      const dist = Math.abs(my - ly);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearest = key;
      }
    });

    const newHovered = nearestDist < 60 ? nearest : null;

    if (newHovered !== hoveredLine) {
      hoveredLine = newHovered;
      drawChart();
      highlightTableColumn(hoveredLine);
    }

    // Tooltip
    if (hoveredLine && yearIdx >= 0 && yearIdx < years.length) {
      const val = lineData[hoveredLine][yearIdx];
      tooltip.innerHTML = `<span style="color:${lines[hoveredLine].color}">${lines[hoveredLine].label}</span><br>${years[yearIdx]}: <strong>$${val.toLocaleString('en-US')}</strong>`;
      tooltip.classList.add('is-visible');

      const ttW = tooltip.offsetWidth;
      const ttH = tooltip.offsetHeight;
      let ttX = mx + 16;
      let ttY = my - ttH - 12;
      if (ttX + ttW > rect.width - 10) ttX = mx - ttW - 16;
      if (ttY < 10) ttY = my + 16;
      tooltip.style.left = ttX + 'px';
      tooltip.style.top = ttY + 'px';
    } else {
      tooltip.classList.remove('is-visible');
    }
  });

  lineCanvas.addEventListener('mouseleave', () => {
    hoveredLine = null;
    drawChart();
    highlightTableColumn(null);
    tooltip.classList.remove('is-visible');
  });

  // Table column highlighting
  function highlightTableColumn(lineKey) {
    if (!compareTable) return;
    const allCells = compareTable.querySelectorAll('[data-col]');
    allCells.forEach(cell => cell.classList.remove('is-highlight'));

    if (lineKey) {
      compareTable.querySelectorAll(`[data-col="${lineKey}"]`).forEach(cell => {
        cell.classList.add('is-highlight');
      });
    }
  }

  // Resize handler
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      resizeCanvas();
      drawChart();
    }, 100);
  });

  // Init
  resizeCanvas();

  // Trigger animation on scroll
  ScrollTrigger.create({
    trigger: graphWrap,
    start: 'top 75%',
    once: true,
    onEnter: startAnimation,
  });
}

// (Rate bar chart and savings counter removed — replaced with comparison table)


// ==========================================
// FAQ ACCORDION
// ==========================================
const faqItems = document.querySelectorAll('.faq__item');

faqItems.forEach(item => {
  const question = item.querySelector('.faq__question');

  question.addEventListener('click', () => {
    const isOpen = item.classList.contains('is-open');

    // Close all others
    faqItems.forEach(other => {
      if (other !== item) {
        other.classList.remove('is-open');
        other.querySelector('.faq__question').setAttribute('aria-expanded', 'false');
      }
    });

    // Toggle current
    item.classList.toggle('is-open');
    question.setAttribute('aria-expanded', !isOpen);
  });
});

// ==========================================
// SMOOTH SCROLL for anchor links
// ==========================================
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
  anchor.addEventListener('click', (e) => {
    const targetId = anchor.getAttribute('href');
    if (targetId === '#') return;

    const targetEl = document.querySelector(targetId);
    if (targetEl) {
      e.preventDefault();
      const offset = 80; // nav height
      const top = targetEl.getBoundingClientRect().top + window.scrollY - offset;
      window.scrollTo({ top, behavior: 'smooth' });
    }
  });
});
