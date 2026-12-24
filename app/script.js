"use strict";

const viewport = document.querySelector("#viewport");
const canvas = document.querySelector("#canvas");
const screen = document.querySelector("#screen");
const overlay = document.querySelector("#overlay");
const statusMessage = document.querySelector("#status-message");
const periodNames = ["day", "evening", "night", "dawn"];
const periodLabels = ["낮", "해질녘", "한밤중", "새벽"];
const periodControls = [
  { view: 9367, rabbit: [9554, 9587], lion: [9569, 9602], hint: 9621, book: 9644 },
  { view: 9694, rabbit: [9881, 9914], lion: [9896, 9929], hint: 9956, book: 9972 },
  { view: 10022, rabbit: [10105, 10072], lion: [10124, 10087], hint: 10155, book: 10171 },
  { view: 10271, rabbit: [10326, 10293], lion: [10345, 10308], hint: 10376, book: 10392 },
];
const navigation = { "홈": "home", "가이드": "guide", "나의 서식지": "habitat" };
const routes = new Set(["onboarding", "home", "guide", "tutorial", "habitat", "dex"]);
const lessonTaskIds = [12898, 12912, 12923];
const reviewItems = ["배경이 자연스럽게 배치되었어요.", "동물을 놓을 공간이 남아 있어요."];

function loadProgress() {
  try {
    return JSON.parse(localStorage.getItem("teumsaero-progress")) || {};
  } catch {
    return {};
  }
}

const progress = loadProgress();
const state = {
  route: "splash",
  theme: progress.theme === "field" || progress.theme === "ocean" ? progress.theme : null,
  mode: progress.mode === "handsfree" ? "handsfree" : "basic",
  tasks: Number.isInteger(progress.tasks) ? Math.min(3, Math.max(0, progress.tasks)) : 0,
  review: reviewItems.map((_, index) => progress.review?.[index] === true),
  certified: progress.certified === true,
  time: 0,
  homeFilter: "all",
  dexFilter: "all",
};
let activeModal;
let lastActiveControl;
let voiceInput;
let splashTimer;

function saveProgress() {
  const { theme, mode, tasks, review, certified } = state;
  try {
    localStorage.setItem("teumsaero-progress", JSON.stringify({ theme, mode, tasks, review, certified }));
  } catch {
    // The current session remains usable when storage is blocked.
  }
}

function template(name) {
  return document.querySelector(`#screen-${name}`).content.cloneNode(true);
}

function layer(id, root = screen) {
  return root.querySelector(`[data-node-id="1525:${id}"]`);
}

function announce(message) {
  statusMessage.textContent = message;
}

function control(element, action, label) {
  if (!element) return;
  element.dataset.control = "";
  if (element.tagName !== "BUTTON") {
    element.setAttribute("role", "button");
    element.tabIndex = 0;
    element.addEventListener("keydown", event => {
      if (event.target === element && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
        element.click();
      }
    });
  }
  if (label) element.setAttribute("aria-label", label);
  element.addEventListener("click", event => {
    event.stopPropagation();
    action(element);
  });
}

function grayLine(element) {
  const region = activeModal?.panel ?? screen;
  region.querySelectorAll(".unlinked-active").forEach(previous => previous.classList.remove("unlinked-active"));
  element.classList.add("unlinked-active");
  announce("연결된 화면이 없습니다.");
}

function fitScreen() {
  const height = state.route === "onboarding" ? 741 : 660;
  const narrow = window.innerWidth <= 520;
  const availableWidth = window.innerWidth - (narrow ? 0 : 40);
  const availableHeight = window.innerHeight - (narrow ? 0 : 40);
  const scale = Math.min(availableWidth / 360, availableHeight / height, 1.16);
  viewport.style.width = `${360 * scale}px`;
  viewport.style.height = `${height * scale}px`;
  canvas.style.setProperty("--screen-height", `${height}px`);
  canvas.style.setProperty("--screen-scale", scale);
}

function navigate(route, { replace = false, dissolve = false } = {}) {
  if (route !== state.route || replace) {
    const method = replace ? "replaceState" : "pushState";
    history[method]({ teumsaero: true, route }, "", `#${route}`);
  }
  show(route, dissolve);
}

function goBack(fallback) {
  const from = history.state?.from;
  if (from && from !== state.route) history.back();
  else navigate(fallback, { replace: true });
}

function enterFrom(route) {
  const from = state.route;
  if (route === from) return;
  navigate(route);
  history.replaceState({ teumsaero: true, route, from }, "");
}

function show(route, dissolve = false) {
  clearTimeout(splashTimer);
  if (voiceInput) {
    voiceInput.abort();
    voiceInput = null;
  }
  closeModal(false);
  state.route = route;
  const name = route === "habitat" ? `habitat-${periodNames[state.time]}` : route;
  screen.replaceChildren(template(name));
  fitScreen();
  screen.firstElementChild.classList.add(dissolve ? "splash-dissolve" : "screen-enter");

  for (const item of screen.querySelectorAll('[data-name^="메뉴 / "]')) {
    const label = item.dataset.name.slice("메뉴 / ".length);
    const target = navigation[label];
    control(item, target ? () => enterFrom(target) : grayLine, label);
    if (target === route || (target === "habitat" && route === "dex")) item.setAttribute("aria-current", "page");
  }
  screen.querySelectorAll('[data-name^="시스템 UI"]').forEach(chrome => chrome.classList.add("system-chrome"));
  screen.querySelectorAll('[class*="overflow-y-auto"]').forEach(scroller => { scroller.dataset.scroll = ""; });
  const configure = { splash: setupSplash, onboarding: setupOnboarding, home: setupHome, guide: setupGuide,
    tutorial: setupTutorial, habitat: setupHabitat, dex: setupDex };
  configure[route]();
}

function setupSplash() {
  const next = () => navigate(state.theme ? "home" : "onboarding", { replace: true, dissolve: true });
  control(screen.firstElementChild, next, "틈새로 시작하기");
  splashTimer = setTimeout(next, 800);
}

function themePicker(root, kind, selected, onConfirm) {
  const onboarding = kind === "onboarding";
  const cards = (onboarding ? [11199, 11271] : [12430, 12486]).map(id => layer(id, root));
  const keys = ["ocean", "field"];
  const indicators = onboarding ? [layer(11204, root), layer(11276, root)] : [];
  const originalIcons = indicators.map(indicator => indicator.firstElementChild.cloneNode(true));
  const sheetCheck = !onboarding && layer(12723, root);

  function update() {
    cards.forEach((card, index) => {
      const isSelected = selected === keys[index];
      card.classList.add("theme-card");
      card.setAttribute("aria-pressed", String(isSelected));
      if (onboarding) {
        const icon = originalIcons[isSelected ? 0 : 1].cloneNode(true);
        icon.removeAttribute("data-node-id");
        indicators[index].replaceChildren(icon);
      } else if (isSelected) {
        card.lastElementChild.append(sheetCheck);
      }
    });
  }

  cards.forEach((card, index) => control(card, () => {
    selected = keys[index];
    update();
  }, index === 0 ? "바닷속·빙하" : "들판·하늘"));
  const confirm = layer(onboarding ? 11489 : 12726, root);
  control(confirm, () => {
    state.theme = selected;
    state.homeFilter = "all";
    state.dexFilter = "all";
    saveProgress();
    onConfirm();
  });
  update();
}

function setupOnboarding() {
  control(layer(11189), () => navigate("splash", { replace: true }), "뒤로가기");
  themePicker(screen, "onboarding", state.theme ?? "ocean", () => navigate("home", { replace: true }));
}

function setFilter(controlElement, active) {
  controlElement.classList.toggle("active-filter", active);
  controlElement.classList.toggle("inactive-filter", !active);
  controlElement.setAttribute("aria-pressed", String(active));
}

function setupHome() {
  const ocean = state.theme === "ocean";
  const preview = layer(13751);
  const themeTrigger = layer(13745);
  const filters = [[13739, "all"], [13741, "first"], [13743, "second"]];
  const stickers = [layer(13935), layer(13947)];
  if (ocean) {
    const illustration = layer(11208, template("onboarding"));
    illustration.classList.add("ocean-home");
    stickers[0] = layer(11252, illustration);
    stickers[1] = layer(11262, illustration);
    preview.replaceChildren(illustration);
    layer(13742).textContent = "고래";
    layer(13744).textContent = "물개";
  }

  function update() {
    filters.forEach(([id, key]) => setFilter(layer(id), key === state.homeFilter));
    stickers[0].hidden = state.homeFilter === "second";
    stickers[1].hidden = state.homeFilter === "first";
  }
  filters.forEach(([id, key]) => control(layer(id), () => {
    state.homeFilter = key;
    update();
  }));
  control(themeTrigger, () => {
    const panel = openModal("theme-sheet", "테마 선택", { height: 330 });
    control(layer(12425, panel), () => closeModal(), "닫기");
    themePicker(panel, "sheet", state.theme ?? "field", () => show("home"));
  }, "테마 선택");
  control(layer(13673), grayLine, "알림");
  control(layer(13696), grayLine);
  control(layer(13698), () => enterFrom("tutorial"));
  control(layer(13747), () => enterFrom("habitat"));
  control(layer(13750), () => enterFrom("habitat"), "나의 서식지 열기");
  update();
}

function setupGuide() {
  for (const button of screen.querySelectorAll('[data-name^="뒤로가기 / "]')) {
    control(button, () => goBack("home"), "뒤로가기");
  }
  for (const step of screen.querySelectorAll('[data-name^="STEP "]')) {
    if (step.dataset.name.startsWith("STEP 17")) layer(9283, step).textContent = "17";
    const title = step.textContent.replace(/\s+/g, " ").trim();
    const hasLesson = step.dataset.name.startsWith("STEP 01");
    control(step, hasLesson ? () => enterFrom("tutorial") : grayLine, title);
  }
}

function setupHabitat() {
  const current = periodControls[state.time];
  const first = screen.firstElementChild;
  const ocean = state.theme === "ocean";
  const hint = layer(current.hint);
  const clock = [...screen.querySelectorAll(".system-chrome p")].find(p => /^\d{1,2}:\d{2}$/.test(p.textContent.trim()));
  if (ocean) {
    const scene = document.createElement("div");
    scene.className = "ocean-scene";
    const illustration = layer(11208, template("onboarding"));
    illustration.classList.add("ocean-art");
    scene.append(illustration);
    for (const label of ["고래", "물개"]) {
      const animal = document.createElement("button");
      animal.className = "ocean-animal";
      animal.textContent = label;
      scene.append(animal);
      control(animal, grayLine);
    }
    [current.view, ...current.rabbit, ...current.lion].forEach(id => layer(id)?.remove());
    first.prepend(scene);
  } else {
    for (const id of current.rabbit) control(layer(id), openRabbit, "토끼 상세 정보");
    for (const id of current.lion) control(layer(id), grayLine, "사자");
    control(clock, () => {
      state.time = (state.time + 1) % periodNames.length;
      show("habitat");
      announce(periodLabels[state.time]);
    }, `${periodLabels[state.time]} · 서식지 시간대 변경`);
  }
  control(hint, grayLine, "동물을 톡 눌러보세요");
  control(layer(current.book), ocean ? grayLine : () => enterFrom("dex"), "동물 도감");
}

function openRabbit() {
  const panel = openModal("animal-detail", "동물 상세 정보", { kind: "animal" });
  control(layer(10966, panel), () => closeModal(), "닫기");
  control(layer(11184, panel), () => closeModal(), "확인");
}

function setupDex() {
  const filters = [[13521, "all"], [13523, "owned"], [13525, "locked"]];
  const rows = [...layer(13531).children];
  control(layer(13513), () => goBack("habitat"), "뒤로가기");
  for (const [index, row] of rows.entries()) {
    for (const card of row.children) {
      const rabbit = card === layer(13533);
      const label = index === 0 ? (rabbit ? "토끼 상세 정보" : "사자") : card.textContent.trim().replace(/\s+/g, " ");
      control(card, rabbit ? openRabbit : grayLine, label);
    }
  }
  function update() {
    filters.forEach(([id, key]) => setFilter(layer(id), state.dexFilter === key));
    rows.forEach((row, index) => {
      row.hidden = state.dexFilter === "owned" ? index !== 0 : state.dexFilter === "locked" && index === 0;
    });
    layer(13530).scrollTop = 0;
  }
  filters.forEach(([id, key]) => control(layer(id), () => {
    state.dexFilter = key;
    update();
  }));
  update();
}

function setupTutorial() {
  const tasks = lessonTaskIds.map(id => layer(id));
  const certificate = layer(12958);
  const reviewToggle = layer(12944);
  const reveal = document.createElement("div");
  reveal.id = "lesson-review";
  reveal.className = "lesson-review";
  reveal.hidden = true;
  for (const [index, labelText] of reviewItems.entries()) {
    const label = document.createElement("label");
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = state.review[index];
    input.addEventListener("change", () => {
      state.review[index] = input.checked;
      saveProgress();
      update();
    });
    label.append(input, labelText);
    reveal.append(label);
  }
  reviewToggle.after(reveal);
  reviewToggle.setAttribute("aria-expanded", "false");
  reviewToggle.setAttribute("aria-controls", reveal.id);
  control(reviewToggle, () => {
    reveal.hidden = !reveal.hidden;
    reviewToggle.setAttribute("aria-expanded", String(!reveal.hidden));
    if (!reveal.hidden) reveal.scrollIntoView({ block: "nearest" });
  });

  function update() {
    for (const [index, task] of tasks.entries()) {
      const done = index < state.tasks;
      task.classList.toggle("is-current", index === state.tasks);
      task.classList.toggle("is-done", done);
      task.setAttribute("aria-pressed", String(done));
      task.setAttribute("aria-disabled", String(index > state.tasks));
      task.firstElementChild.textContent = done ? "✓" : "";
    }
    const ready = state.tasks === tasks.length && state.review.every(Boolean);
    certificate.classList.toggle("cert-ready", ready);
    certificate.setAttribute("aria-disabled", String(!ready));
    certificate.firstElementChild.textContent = state.certified ? "인증 완료" : "완료 인증하기";
  }

  function check(index, fromVoice = false) {
    if (index !== state.tasks || index >= tasks.length) return;
    state.tasks += 1;
    saveProgress();
    update();
    if (fromVoice) tasks[index].scrollIntoView({ block: "nearest" });
    announce(`활동 ${index + 1} 완료`);
  }

  layer(12906).remove();
  tasks.forEach((task, index) => {
    const hotspot = task.querySelector('[role="button"]');
    hotspot.removeAttribute("role");
    hotspot.removeAttribute("tabindex");
    hotspot.setAttribute("aria-hidden", "true");
    task.classList.add("lesson-task");
    task.firstElementChild.dataset.checkmark = "";
    control(task, () => check(index));
  });
  control(certificate, () => {
    if (state.tasks !== tasks.length || !state.review.every(Boolean)) return;
    state.certified = true;
    saveProgress();
    announce("완료 인증이 저장되었습니다.");
    goBack("guide");
  });
  control(layer(12732), () => goBack("guide"), "뒤로가기");
  control(layer(12893), () => openMode(state.mode), "모드 변경");
  control(layer(12892), zoomExample);
  control(layer(12887), zoomExample, "배경 배치 예시 확대");
  control(layer(12934), grayLine, "시뮬레이션");
  if (state.mode === "handsfree") {
    layer(12735).textContent = "핸즈프리 모드";
    layer(12735).style.left = "50%";
    layer(12735).style.translate = "-50% 0";
    addVoiceControl(layer(12895), () => check(state.tasks, true));
  }
  update();
}

function addVoiceControl(section, next) {
  const bar = document.createElement("div");
  const microphone = document.createElement("button");
  const hint = document.createElement("span");
  bar.className = "voice-bar";
  microphone.textContent = "음성 시작";
  hint.textContent = "“다음” 또는 “완료”라고 말해 보세요.";
  bar.append(microphone, hint);
  section.firstElementChild.after(bar);
  control(microphone, () => {
    if (voiceInput) {
      voiceInput.stop();
      return;
    }
    const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!Recognition) {
      hint.textContent = "이 브라우저에서는 활동을 눌러 진행해 주세요.";
      return;
    }
    const recognition = new Recognition();
    recognition.lang = "ko-KR";
    recognition.continuous = true;
    recognition.onresult = event => {
      const transcript = event.results[event.resultIndex][0].transcript;
      if (/다음|완료/.test(transcript)) next();
    };
    recognition.onerror = () => { hint.textContent = "마이크를 사용할 수 없어요. 활동을 눌러 진행해 주세요."; };
    recognition.onend = () => {
      if (voiceInput === recognition) voiceInput = null;
      microphone.textContent = "음성 시작";
    };
    try {
      recognition.start();
      voiceInput = recognition;
      microphone.textContent = "음성 종료";
    } catch {
      hint.textContent = "음성 인식을 시작하지 못했어요.";
    }
  });
}

function openMode(selected) {
  const isBasic = selected === "basic";
  const panel = openModal(`mode-${selected}`, "어떻게 학습할까요?", { height: 386 });
  control(layer(isBasic ? 13214 : 13472, panel), () => closeModal(), "닫기");
  for (const [id, mode, label] of [
    [isBasic ? 13220 : 13477, "basic", "기본 모드"],
    [isBasic ? 13227 : 13481, "handsfree", "핸즈프리 모드"],
  ]) {
    const option = layer(id, panel);
    option.setAttribute("aria-pressed", String(mode === selected));
    control(option, () => { if (mode !== selected) openMode(mode); }, label);
  }
  control(layer(isBasic ? 13232 : 13488, panel), () => {
    const scroll = layer(12736).scrollTop;
    state.mode = selected;
    saveProgress();
    show("tutorial");
    layer(12736).scrollTop = scroll;
    layer(12893).focus({ preventScroll: true });
  }, "학습 시작");
}

function zoomExample() {
  const panel = openModal(null, "배경 배치 예시", { kind: "image" });
  const content = document.createElement("div");
  const close = document.createElement("button");
  const image = layer(12888).querySelector("img").cloneNode();
  close.textContent = "닫기";
  image.alt = "다이어리에 배경 스티커를 배치한 예시";
  content.append(close, image);
  panel.append(content);
  control(close, () => closeModal());
  close.focus();
}

function openModal(name, label, { height, kind = "sheet" } = {}) {
  if (!activeModal) lastActiveControl = document.activeElement;
  const wrapper = document.createElement("div");
  const backdrop = document.createElement("div");
  const panel = document.createElement("div");
  wrapper.className = "modal-layer";
  backdrop.className = "modal-backdrop";
  panel.className = kind === "image" ? "absolute lesson-image" : `modal-${kind}`;
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "true");
  panel.setAttribute("aria-label", label);
  panel.tabIndex = -1;
  if (height) panel.style.height = `${height}px`;
  if (name) {
    panel.append(template(name));
    panel.firstElementChild.style.inset = "0";
  }
  backdrop.addEventListener("click", () => closeModal());
  wrapper.append(backdrop, panel);
  if (kind === "sheet") {
    const indicator = document.createElement("div");
    indicator.className = "modal-indicator";
    wrapper.append(indicator);
  }
  overlay.replaceChildren(wrapper);
  activeModal = { panel };
  screen.inert = true;
  panel.focus({ preventScroll: true });
  return panel;
}

function closeModal(restoreFocus = true) {
  if (!activeModal) return;
  overlay.replaceChildren();
  activeModal = null;
  screen.inert = false;
  if (restoreFocus) lastActiveControl?.focus({ preventScroll: true });
  lastActiveControl = null;
}

document.addEventListener("keydown", event => {
  if (!activeModal) return;
  if (event.key === "Escape") closeModal();
  if (event.key !== "Tab") return;
  const controls = [...activeModal.panel.querySelectorAll("[data-control]")];
  const first = controls.at(0);
  const last = controls.at(-1);
  if (!first) return;
  if (event.shiftKey && [first, activeModal.panel].includes(document.activeElement)) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});
window.addEventListener("resize", fitScreen);
window.addEventListener("popstate", () => {
  const route = history.state?.route;
  show(routes.has(route) ? route : state.theme ? "home" : "onboarding");
});

const requestedRoute = location.hash.slice(1);
if (routes.has(requestedRoute) && (state.theme || requestedRoute === "onboarding")) {
  navigate(requestedRoute, { replace: true });
} else {
  show("splash");
}
