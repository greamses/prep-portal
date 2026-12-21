import { initDOMElements, dom } from './modules/dom-elements.js';
import { state } from './modules/state.js';
import { renderTabs, renderKeyboard, initKeyboardEvents } from './modules/keyboard-handler.js';
import { renderDisplay } from './modules/math-display.js';
import { initModalEvents } from './modules/modal-controller.js';
import { populateDropdown, initDropdownEvents, setDefaultTopic } from './modules/dropdown-controller.js';
import { handleWindowResize, generateNewProblem, showTarget } from './modules/geogebra-controller.js';
import { liveUpdateGraph } from './modules/equation-validator.js';
import { createCanvasShelf } from '/utils/components/canvas-shelf.js';

/* ── Several canvases: each one a practice session (topic, graph, answer, score) ── */
function setTopic(topic) {
  state.currentTopic = topic;
  if (dom.statTopic) dom.statTopic.textContent = topic;
  const full = [...document.querySelectorAll('#gp-dropdown-list > *')].find((el) => el.textContent.trim().startsWith(topic));
  const sel = document.getElementById('gp-dropdown-selected-text');
  if (full && sel) sel.textContent = full.textContent.trim();
}
function setSolved(n) {
  state.solvedCount = n;
  if (dom.statSolved) dom.statSolved.textContent = n;
}
function initCanvases() {
  const btn = document.getElementById('gp-canvases');
  if (!btn) return;
  const shelf = createCanvasShelf({
    button: btn,
    key: 'graph-predictor',
    capture: () => ({ topic: state.currentTopic, target: state.currentTargetEquation, input: state.currentInput, solved: state.solvedCount }),
    restore(d) {
      setTopic(d.topic || 'Linear');
      setSolved(d.solved | 0);
      if (d.target) showTarget(d.target);
      state.currentInput = String(d.input || '');
      state.cursorPosition = state.currentInput.length;
      renderDisplay();
      if (state.currentInput) { try { liveUpdateGraph(); } catch { /* half an equation */ } }
      if (dom.feedbackBox) { dom.feedbackBox.textContent = 'Back on this canvas.'; dom.feedbackBox.className = 'gp-feedback-box'; }
    },
    blank() {
      setSolved(0);
      generateNewProblem();
    },
  });
  // The practice window starts a graph of its own: once GeoGebra is up, the open
  // canvas (if one was kept) takes its place. Then it is kept as it changes.
  document.getElementById('gp-open-modal-btn')?.addEventListener('click', () => {
    let tries = 0;
    const t = setInterval(() => {
      if (state.ggbApplet || ++tries > 60) {
        clearInterval(t);
        if (state.ggbApplet) setTimeout(() => shelf.openCurrent(), 500);
      }
    }, 200);
  });
  setInterval(() => { if (dom.modalOverlay?.classList.contains('active') && state.ggbApplet) shelf.save(); }, 2000);
}

// Loading sequence
async function boot() {
  await document.fonts.ready;
  renderKeyboard('123');
  await new Promise(r => setTimeout(r, 700));
  
  const loadScreen = document.getElementById('gp-load-screen');
  if (loadScreen) {
    loadScreen.classList.add('fade-out');
    setTimeout(() => loadScreen.remove(), 500);
  }
}

// Math display focus handling
function initMathDisplayFocus() {
  const { mathDisplay, cursorEl } = dom;
  
  if (mathDisplay) {
    mathDisplay.setAttribute('tabindex', '0');
    
    mathDisplay.addEventListener('focus', () => {
      if (cursorEl) {
        cursorEl.style.visibility = 'visible';
        cursorEl.style.opacity = '1';
      }
    });
    
    mathDisplay.addEventListener('blur', () => {
      if (cursorEl) {
        cursorEl.style.visibility = 'visible';
        cursorEl.style.opacity = '0.5';
      }
    });
    
    mathDisplay.addEventListener('click', () => {
      mathDisplay.focus();
    });
  }
}

// Initialize app
function init() {
  initDOMElements();
  setDefaultTopic(); // Set the default topic first
  initMathDisplayFocus();
  initKeyboardEvents();
  initModalEvents();
  populateDropdown();
  initDropdownEvents();
  
  renderTabs();
  renderKeyboard('123');
  
  window.addEventListener('resize', handleWindowResize);
  initCanvases();
  
  boot();
}

// Start app when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}