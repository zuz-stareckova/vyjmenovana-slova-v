/* ==========================================================================
   POHÁDKOVÁ VÝPRAVA VYDRY VILMY – Vyjmenovaná slova po V
   Hlavní hra (4. třída) + připravené přepínání na lehčí verzi (3. třída)
   ========================================================================== */

// Zde vlož URL nového Google Apps Scriptu pro hru po V (napojené na tabulku / e-shop)
const GOOGLE_SHEET_URL =
  "https://script.google.com/macros/s/AKfycbxfmd7T9G-tGneIvoLwSrgpxwsbmkrZ6-LZwFI_WYQK3ciOdQJSoQgQ-8wNiP1YZ8eU/exec";
const stationCodes = { 1: "3", 2: "7", 3: "5", 4: "9", 5: "2" };
const FINAL_CODE = "37592";

const state = {
  playerName: "Poutník",
  classCode: "",
  mode: "standard", // 'standard' | 'easy'
  completed: { 1: false, 2: false, 3: false, 4: false, 5: false },
  currentStation: 0,
  currentHint:
    "Klikni na některé z 5 míst na mapě údolí. Za každý splněný úkol získáš číslici kódu ke kouzelné truhle!",
  hasAttemptedCurrent: false,
  soundOn: false,
  startTime: null,
  mistakes: 0,
  mistakesByStation: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  mistakeDetails: [],
  hintsUsed: 0,
  hintsByStation: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
};

function getModeLabel(mode) {
  return mode === "easy" ? "3. třída (Lehčí) - V" : "4. třída (Plná) - V";
}

/* === POČÍTADLO === */
function loadTotalPlays() {
  if (!GOOGLE_SHEET_URL) return;
  fetch(`${GOOGLE_SHEET_URL}?action=stats`)
    .then((r) => r.json())
    .then((data) => {
      const el = document.getElementById("hub-total-plays");
      if (el && data && data.ok) {
        el.textContent = `🦦 Celkem výprav: ${data.totalPlays}`;
      }
    })
    .catch(() => {});
}

function trackGamePlay(modeName) {
  const storageKey = "vydra_v_play_count";
  const currentCount = Number(localStorage.getItem(storageKey) || "0") + 1;
  localStorage.setItem(storageKey, String(currentCount));

  if (!GOOGLE_SHEET_URL) return;
  fetch(GOOGLE_SHEET_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      event: "start_game",
      date: new Date().toISOString(),
      name: state.playerName,
      code: state.classCode,
      modeLabel: getModeLabel(modeName),
    }),
  }).catch(() => {});
}

function getElapsedFormatted() {
  if (!state.startTime) return "0:00";
  const totalSec = Math.max(
    0,
    Math.floor((Date.now() - state.startTime) / 1000),
  );
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/* === ZVUKY === */
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
function playTone(freq, type = "sine", duration = 0.18) {
  if (!state.soundOn) return;
  if (audioCtx.state === "suspended") audioCtx.resume();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(
    0.001,
    audioCtx.currentTime + duration,
  );
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}
function playSuccess() {
  playTone(523.25, "triangle", 0.14);
  setTimeout(() => playTone(659.25, "triangle", 0.14), 120);
  setTimeout(() => playTone(783.99, "triangle", 0.25), 240);
}
function playError() {
  playTone(190, "sawtooth", 0.25);
}
function toggleSound() {
  state.soundOn = !state.soundOn;
  const btn = document.getElementById("btn-sound");
  if (btn) btn.textContent = state.soundOn ? "🔊" : "🔇";
}

function recordMistake(stationId, stationName, detail) {
  state.mistakes++;
  if (stationId >= 1 && stationId <= 5) {
    state.mistakesByStation[stationId] =
      (state.mistakesByStation[stationId] || 0) + 1;
  }
  const entry = `${stationName}: ${detail}`;
  if (!state.mistakeDetails.includes(entry)) state.mistakeDetails.push(entry);
}

/* === PŘIHLÁŠENÍ KÓDEM (PŘIPRAVENO NA E-SHOP) === */
async function verifyCodeAndOpenHub() {
  const nameInput = document.getElementById("player-name").value.trim();
  const codeInput = document
    .getElementById("class-code")
    .value.trim()
    .toUpperCase();
  const errEl = document.getElementById("login-error");

  if (!codeInput) {
    if (errEl) {
      errEl.textContent =
        "Zadej prosím přístupový kód od paní učitelky nebo z e-mailu.";
      errEl.classList.remove("hidden");
    }
    return;
  }

  if (errEl) {
    errEl.textContent = "Ověřuji kouzelný kód...";
    errEl.classList.remove("hidden");
  }

  try {
    const res = await fetch(
      `${GOOGLE_SHEET_URL}?action=check&code=${encodeURIComponent(codeInput)}`,
    );
    const data = await res.json();

    if (!data.valid) {
      if (errEl) {
        errEl.textContent =
          data.message || "Neplatný přístupový kód. Zkontroluj překlepy.";
        errEl.classList.remove("hidden");
      }
      return;
    }

    if (errEl) errEl.classList.add("hidden");
    state.playerName = nameInput || data.name || "Poutník";
    state.classCode = codeInput;

    sessionStorage.setItem(
      "vydra_v_auth",
      JSON.stringify({
        playerName: state.playerName,
        classCode: state.classCode,
      }),
    );

    openHubScreen();
  } catch (err) {
    if (errEl) {
      errEl.textContent =
        "Nepodařilo se spojit se serverem pro ověření kódu. Zkus to prosím znovu.";
      errEl.classList.remove("hidden");
    }
  }
}

function openHubScreen() {
  document.getElementById("screen-login").classList.add("hidden");
  document.getElementById("screen-map").classList.add("hidden");
  document.getElementById("screen-station").classList.add("hidden");
  document.getElementById("screen-victory").classList.add("hidden");
  document.getElementById("top-bar").classList.add("hidden");
  document.getElementById("guide-widget")?.classList.add("hidden");
  document.getElementById("hub-floating-btn")?.classList.add("hidden");

  const hubBadge = document.getElementById("hub-user-badge");
  if (hubBadge)
    hubBadge.textContent = `🦦 ${state.playerName} • Kód: ${state.classCode}`;

  document.getElementById("screen-hub").classList.remove("hidden");
  loadTotalPlays();
}

function logoutToLogin() {
  sessionStorage.removeItem("vydra_v_auth");
  document.getElementById("screen-hub").classList.add("hidden");
  document.getElementById("screen-login").classList.remove("hidden");
}

function resetGameProgress() {
  state.completed = { 1: false, 2: false, 3: false, 4: false, 5: false };
  state.currentStation = 0;
  state.startTime = Date.now();
  state.mistakes = 0;
  state.mistakesByStation = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  state.mistakeDetails = [];
  state.hintsUsed = 0;
  state.hintsByStation = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

  for (let i = 1; i <= 5; i++) {
    const pin = document.getElementById(`pin-${i}`);
    if (pin) {
      pin.classList.remove("done");
      pin.querySelector(".pin-check")?.classList.add("hidden");
    }
    const digitEl = document.getElementById(`digit-${i}`);
    if (digitEl) {
      digitEl.textContent = "?";
      digitEl.classList.remove("unlocked");
    }
  }
  const chestPin = document.getElementById("pin-chest");
  if (chestPin) {
    chestPin.classList.add("locked");
    chestPin.classList.remove("ready");
  }
}

function launchEscapeGame(mode = "standard") {
  state.mode = mode;
  resetGameProgress();
  trackGamePlay(mode);

  const badge = document.getElementById("player-badge");
  if (badge)
    badge.textContent = `${state.playerName} (${mode === "easy" ? "3. tř." : "4. tř."})`;
  const soundBtn = document.getElementById("btn-sound");
  if (soundBtn) soundBtn.textContent = state.soundOn ? "🔊" : "🔇";

  document.getElementById("screen-hub").classList.add("hidden");
  document.getElementById("top-bar").classList.remove("hidden");
  document.getElementById("hub-floating-btn")?.classList.remove("hidden");

  showMap();
  playSuccess();
}

function confirmLeaveGame() {
  document.getElementById("modal-leave-game")?.classList.remove("hidden");
}
function closeLeaveModal() {
  document.getElementById("modal-leave-game")?.classList.add("hidden");
}
function goToHubNow() {
  closeLeaveModal();
  resetGameProgress();
  openHubScreen();
}

/* === MAPA A STANOVIŠTĚ === */
function showMap() {
  state.currentStation = 0;
  state.hasAttemptedCurrent = true;
  state.currentHint =
    "Klikni na některé z 5 míst na mapě údolí. Za každý splněný úkol se ti nahoře odemkne jedna číslice kódu ke kouzelné truhle!";
  document.getElementById("screen-station").classList.add("hidden");
  document.getElementById("screen-victory").classList.add("hidden");
  document.getElementById("screen-map").classList.remove("hidden");
  document.getElementById("guide-widget")?.classList.remove("hidden");
  document.getElementById("guide-bubble")?.classList.add("hidden");
  document.getElementById("btn-back-map")?.classList.add("invisible-slot");

  let count = 0;
  for (let i = 1; i <= 5; i++) {
    const pin = document.getElementById(`pin-${i}`);
    const digitEl = document.getElementById(`digit-${i}`);
    if (state.completed[i]) {
      count++;
      if (pin) {
        pin.classList.add("done");
        pin.querySelector(".pin-check")?.classList.remove("hidden");
      }
      if (digitEl) {
        digitEl.textContent = stationCodes[i];
        digitEl.classList.add("unlocked");
      }
    }
  }

  const chestPin = document.getElementById("pin-chest");
  const chestLabel = document.getElementById("chest-label");
  if (count === 5) {
    chestPin?.classList.remove("locked");
    chestPin?.classList.add("ready");
    if (chestLabel) chestLabel.textContent = "🔓 Odemknout truhlu! (5/5)";
    state.currentHint =
      "Výborně! Máš všech 5 číslic kódu (3-7-5-9-2). Klikni na kouzelnou truhlu na kopci a odemkni ji!";
  } else {
    if (chestLabel) chestLabel.textContent = `🔒 Kouzelná truhla (${count}/5)`;
  }
}

function completeStation(id) {
  state.completed[id] = true;
  const digitEl = document.getElementById(`digit-${id}`);
  if (digitEl) {
    digitEl.textContent = stationCodes[id];
    digitEl.classList.add("unlocked");
  }
  playSuccess();

  const box = document.getElementById("station-feedback");
  if (!box) return;
  box.innerHTML = `
    <div>🎉 Skvělá práce! Získal jsi číslici <strong>${stationCodes[id]}</strong> do kódu ke kouzelné truhle!</div>
    <button class="btn-primary" style="margin-top: 10px;" onclick="showMap()">Zpět na mapu údolí 🌊</button>
  `;
  box.className = "feedback-box ok";
  box.classList.remove("hidden");
}

function showFeedback(text, isOk) {
  const box = document.getElementById("station-feedback");
  if (!box) return;

  if (isOk) {
    box.textContent = text;
    box.className = "feedback-box ok";
  } else {
    box.innerHTML = `
      <div class="feedback-err-wrap">
        <img
          src="images/skritek-vymysl.png"
          alt="Skřítek Výmysl"
          class="goblin-err-img"
          onerror="this.style.display='none'"
        />
        <span>${text}</span>
      </div>
    `;
    box.className = "feedback-box err";
  }
  box.classList.remove("hidden");
}

const stationConfigs = {
  1: {
    title: "1. Říční lukostřelba",
    desc: "Namiř na správný terč a tref slovo, které patří do věty!",
  },
  2: {
    title: "2. Vydří spižírna",
    desc: "Roztřiď zásoby do správných košů! Chytáky s měkkým I/Í odlož bokem.",
  },
  3: {
    title: "3. Vrbové bludiště",
    desc: "Najdi cestu ven z lesa! Vyber vždy pravopisně správnou větu.",
  },
  4: {
    title: "4. Vydří svitek",
    desc: "Najdi všechny pravopisné chyby na starém svitku, klikni na ně a zkontroluj je!",
  },
  5: {
    title: "5. Vydří trezor (Tajná šifra)",
    desc: "Vyřeš hádanku a napiš do trezoru správné slovo po V!",
  },
};

function openStation(id) {
  const guideWidget = document.getElementById("guide-widget");
  if (guideWidget) {
    if (id === 2) guideWidget.classList.add("hidden");
    else guideWidget.classList.remove("hidden");
  }
  document.getElementById("guide-bubble")?.classList.add("hidden");
  document.getElementById("btn-back-map")?.classList.remove("invisible-slot");

  state.currentStation = id;
  state.hasAttemptedCurrent = false;
  const cfg = stationConfigs[id];
  if (!cfg) return;

  document.getElementById("screen-map").classList.add("hidden");
  document.getElementById("screen-station").classList.remove("hidden");
  document.getElementById("station-feedback").classList.add("hidden");
  document.getElementById("station-title").textContent = cfg.title;
  document.getElementById("station-desc").textContent = cfg.desc;
  document.getElementById("station-bg").style.backgroundImage =
    `url('images/stanoviste-${id}.jpg')`;

  const body = document.getElementById("station-body");
  body.innerHTML = "";
  if (id === 1) renderArchery(body);
  if (id === 2) renderPantry(body);
  if (id === 3) renderForestMaze(body);
  if (id === 4) renderScroll(body);
  if (id === 5) renderVaultCipher(body);
}

/* === 1. ŘÍČNÍ LUKOSTŘELBA (8 lehčí / 12 plná) === */
function renderArchery(container) {
  const allQuestions = [
    {
      sentence: "Na šňůře ___ prádlo.",
      options: ["vyselo", "viselo"],
      correct: "viselo",
      hint: "„Viset“ (být zavěšen) není vyjmenované slovo → měkké I.",
    },
    {
      sentence: "Ondra je ___ chlapec, který rád sportuje.",
      options: ["vysoký", "visoký"],
      correct: "vysoký",
      hint: "„Vysoký“ je vyjmenované slovo po V → tvrdé Y.",
    },
    {
      sentence: "Kolem řeky se večer ozývalo strašidelné vlčí ___.",
      options: ["vytí", "vití"],
      correct: "vytí",
      hint: "„Výt“ (pes, vlk) je vyjmenované slovo po V → tvrdé Y.",
    },
    {
      sentence: "Na louce se holky učily ___ věneček z pampelišek.",
      options: ["výt", "vít"],
      correct: "vít",
      hint: "„Vít“ (plést věneček) není vyjmenované slovo → měkké Í.",
    },
    {
      sentence: "U babičky na dvoře jsme viděli malou ___.",
      options: ["vydru", "vidru"],
      correct: "vydru",
      hint: "„Vydra“ (zvíře) je vyjmenované slovo po V → tvrdé Y.",
    },
    {
      sentence: "Na zdi v pokoji ___ velký obraz zámku.",
      options: ["visí", "vysí"],
      correct: "visí",
      hint: "„Viset“ není vyjmenované slovo → měkké I.",
    },
    {
      sentence: "Tatínek musel ___ všechny staré hračky ze skříně.",
      options: ["vyndat", "vindat"],
      correct: "vyndat",
      hint: "Předpona vy-/vý- se píše vždy s tvrdým Y.",
    },
    {
      sentence: "V noci na půdě starého hradu houkal ___.",
      options: ["výr", "vír"],
      correct: "výr",
      hint: "„Výr“ (velká sova) je vyjmenované slovo po V → tvrdé Ý.",
    },
    {
      sentence: "V řece pod jezem se točil nebezpečný vodní ___.",
      options: ["výr", "vír"],
      correct: "vír",
      hint: "„Vír“ (vodní nebo větrný) není vyjmenované slovo → měkké Í.",
    },
    {
      sentence: "Děti se se včera ___ na dlouhou túru.",
      options: ["vydaly", "vidaly"],
      correct: "vydaly",
      hint: "Předpona vy- se píše s tvrdým Y.",
    },
    {
      sentence: "Starší sestra si dnes ___ vlasy do pěkného drdolu.",
      options: ["svyla", "svila"],
      correct: "svila",
      hint: "Od slova „vít“ (stočit) → měkké I.",
    },
    {
      sentence: "Dědeček má za domem ___ .",
      options: ["vinici", "vynici"],
      correct: "vinici",
      hint: "Po V píšeme měkké I, není to vyjmenované slovo.",
    },
  ];
  const questions =
    state.mode === "easy" ? allQuestions.slice(0, 8) : allQuestions;
  let idx = 0,
    answered = false;

  function draw() {
    const q = questions[idx];
    state.currentHint = q.hint;
    state.hasAttemptedCurrent = false;
    answered = false;

    container.innerHTML = `
      <div class="archery-arena">
        <div class="archery-sentence-card">
          <div class="step-counter">Výstřel ${idx + 1} z ${questions.length}</div>
          <div id="archery-sentence-text">${q.sentence}</div>
        </div>
        <div class="targets-row">
          ${q.options
            .map(
              (opt) => `
            <button class="wood-target-btn" data-val="${opt}">
              <span class="target-word">${opt}</span>
              <span class="target-sub">🏹 Vystřelit šíp</span>
            </button>`,
            )
            .join("")}
        </div>
        <div id="archery-next-wrap" style="text-align:center; margin-top: 8px;" class="hidden"></div>
      </div>`;

    container.querySelectorAll(".wood-target-btn").forEach((btn) => {
      btn.onclick = () => {
        if (answered) return;
        if (btn.dataset.val === q.correct) {
          answered = true;
          playSuccess();
          document.getElementById("archery-sentence-text").innerHTML =
            q.sentence.replace(
              "___",
              `<span class="filled-word">${q.correct}</span>`,
            );
          container.querySelectorAll(".wood-target-btn").forEach((b) => {
            b.disabled = true;
            if (b.dataset.val === q.correct) b.classList.add("ans-correct");
          });
          showFeedback(`✅ Přímý zásah! ${q.hint}`, true);
          if (idx + 1 < questions.length) {
            const nextWrap = document.getElementById("archery-next-wrap");
            nextWrap.classList.remove("hidden");
            nextWrap.innerHTML = `<button class="btn-primary" id="btn-arch-next">Další terč (${idx + 2}/${questions.length}) ➡</button>`;
            document.getElementById("btn-arch-next").onclick = () => {
              idx++;
              document
                .getElementById("station-feedback")
                ?.classList.add("hidden");
              draw();
            };
          } else {
            completeStation(1);
          }
        } else {
          state.hasAttemptedCurrent = true;
          recordMistake(
            1,
            "1. Říční lukostřelba",
            `ve větě „${q.sentence}“ patří „${q.correct}“`,
          );
          playError();
          btn.classList.add("ans-wrong");
          setTimeout(() => btn.classList.remove("ans-wrong"), 450);
          showFeedback(
            "Šíp minul terč! Zkus druhý (nebo klikni na vydru Vilmu).",
            false,
          );
        }
      };
    });
  }
  draw();
}

/* === 2. VYDŘÍ SPIŽÍRNA (TŘÍDĚNÍ DO 5 KOŠŮ + CHYTÁKY) === */
function renderPantry(container) {
  const easyRounds = [
    {
      title: "Lehčí verze: 5 košů + 2 chytáky",
      chests: [
        { id: "VYSOKY", title: "1. VYSOKÝ", items: [] },
        { id: "VYT", title: "2. VÝT", items: [] },
        { id: "VYDRA", title: "3. VYDRA", items: [] },
        { id: "VYR", title: "4. VÝR", items: [] },
        { id: "ZVYK", title: "5. ZVYK", items: [] },
      ],
      words: [
        { text: "výška", target: "VYSOKY" },
        { text: "vysočina", target: "VYSOKY" },
        { text: "zavýt", target: "VYT" },
        { text: "vytí", target: "VYT" },
        { text: "vydří", target: "VYDRA" },
        { text: "vydrýsek", target: "VYDRA" },
        { text: "výrův", target: "VYR" },
        { text: "zvyknout", target: "ZVYK" },
        { text: "vít (věnec)", target: "TRAP" },
        { text: "vír (vodní)", target: "TRAP" },
      ],
    },
  ];
  const standardRounds = [
    {
      title: "1. část: První pětice vyjmenovaných slov po V",
      chests: [
        { id: "VYSOKY", title: "1. VYSOKÝ", items: [] },
        { id: "VYT", title: "2. VÝT", items: [] },
        { id: "VYDRA", title: "3. VYDRA", items: [] },
        { id: "VYR", title: "4. VÝR", items: [] },
        { id: "ZVYK", title: "5. ZVYK", items: [] },
      ],
      words: [
        { text: "výška", target: "VYSOKY" },
        { text: "vysočina", target: "VYSOKY" },
        { text: "zavýt", target: "VYT" },
        { text: "vytí", target: "VYT" },
        { text: "vydří", target: "VYDRA" },
        { text: "vydrýsek", target: "VYDRA" },
        { text: "výrův", target: "VYR" },
        { text: "výreček", target: "VYR" },
        { text: "zvyknout", target: "ZVYK" },
        { text: "návyk", target: "ZVYK" },
        { text: "vít (věnec)", target: "TRAP" },
        { text: "vír (vodní)", target: "TRAP" },
        { text: "viset", target: "TRAP" },
      ],
    },
    {
      title: "2. část: Druhá pětice slov po V",
      chests: [
        { id: "VYKAT", title: "1. VYKAT", items: [] },
        { id: "VYSKAT", title: "2. VÝSKAT", items: [] },
        { id: "VYZVA", title: "3. VÝZVA", items: [] },
        { id: "VYSLYS", title: "4. VYSLYŠET", items: [] },
        { id: "VYZNA", title: "5. VÝZNAM", items: [] },
      ],
      words: [
        { text: "vykání", target: "VYKAT" },
        { text: "výskot", target: "VYSKAT" },
        { text: "zavýsknout", target: "VYSKAT" },
        { text: "vyzvat", target: "VYZVA" },
        { text: "vyzvání", target: "VYZVA" },
        { text: "vyslyšení", target: "VYSLYS" },
        { text: "významný", target: "VYZNA" },
        { text: "významově", target: "VYZNA" },
        { text: "víko", target: "TRAP" },
        { text: "vítr", target: "TRAP" },
        { text: "vidět", target: "TRAP" },
      ],
    },
  ];
  const rounds = state.mode === "easy" ? easyRounds : standardRounds;
  rounds.forEach((r) => r.words.sort(() => Math.random() - 0.5));

  let roundIdx = 0,
    trapItems = [],
    selectedWordIdx = null;

  function handlePlace(wordIdx, targetId) {
    const r = rounds[roundIdx];
    const word = r.words[wordIdx];
    if (!word || word.done) return;

    if (word.target === targetId) {
      word.done = true;
      selectedWordIdx = null;
      if (targetId === "TRAP") trapItems.push(word.text);
      else r.chests.find((c) => c.id === targetId)?.items.push(word.text);
      playSuccess();

      if (r.words.every((w) => w.done)) {
        roundIdx++;
        if (roundIdx < rounds.length) {
          trapItems = [];
          draw();
          showFeedback(
            "Skvěle! První pětice košů je plná. Teď druhá část!",
            true,
          );
        } else {
          container.innerHTML = `<div class="archery-sentence-card">Výborně! Roztřídil jsi všechny zásoby ve vydří spižírně!</div>`;
          completeStation(2);
        }
      } else {
        draw();
        showFeedback(
          `✅ Správně! Kartička „${word.text}“ je na svém místě.`,
          true,
        );
      }
    } else {
      recordMistake(
        2,
        "2. Vydří spižírna",
        `slovo „${word.text}“ nepatří do zvoleného koše`,
      );
      playError();
      showFeedback(
        word.target === "TRAP"
          ? `❌ Chyták! „${word.text}“ je slovo s měkkým I/Í – dej ho bokem!`
          : `❌ Slovo „${word.text}“ do tohoto koše nepatří.`,
        false,
      );
    }
  }

  function draw() {
    const r = rounds[roundIdx];
    const remaining = r.words.filter((w) => !w.done).length;
    container.innerHTML = `
      <div style="text-align:center; margin-bottom:8px;">
        <span class="step-counter">Kolo ${roundIdx + 1}/${rounds.length} (${r.title}) • Zbývá: ${remaining}</span>
      </div>
      <div class="drag-words-pool">
        ${r.words.map((w, i) => (w.done ? "" : `<div class="drag-card ${selectedWordIdx === i ? "selected-card" : ""}" draggable="true" data-i="${i}">🐚 ${w.text}</div>`)).join("")}
      </div>
      <div class="five-chests-row">
        ${r.chests.map((c) => `<div class="chest-dropzone chest-mini" data-target="${c.id}"><div class="chest-emoji-icon">🧺</div><h4>${c.title}</h4><div class="chest-items">${c.items.map((t) => `<span class="sorted-badge">${t}</span>`).join("")}</div></div>`).join("")}
      </div>
      <div class="chest-dropzone trap-zone" data-target="TRAP">
        <div class="trap-header">🚫 <strong>Chytáky (nepříbuzná slova s I / Í)</strong> – odlož sem</div>
        <div class="chest-items">${trapItems.map((t) => `<span class="trap-badge">${t}</span>`).join("")}</div>
      </div>`;

    container.querySelectorAll(".drag-card").forEach((card) => {
      const idx = Number(card.dataset.i);
      card.addEventListener("click", () => {
        selectedWordIdx = selectedWordIdx === idx ? null : idx;
        draw();
      });
      card.addEventListener("dragstart", (e) => {
        e.dataTransfer.setData("text/plain", String(idx));
      });
    });

    container.querySelectorAll(".chest-dropzone").forEach((zone) => {
      zone.addEventListener("click", () => {
        if (selectedWordIdx !== null)
          handlePlace(selectedWordIdx, zone.dataset.target);
      });
      zone.addEventListener("dragover", (e) => {
        e.preventDefault();
        zone.classList.add("drag-over");
      });
      zone.addEventListener("dragleave", () =>
        zone.classList.remove("drag-over"),
      );
      zone.addEventListener("drop", (e) => {
        e.preventDefault();
        zone.classList.remove("drag-over");
        handlePlace(
          Number(e.dataTransfer.getData("text/plain")),
          zone.dataset.target,
        );
      });
    });
  }
  draw();
}

/* === 3. VRBOVÉ BLUDIŠTĚ (15 KROKŮ – VYJMENOVANÁ SLOVA PO V) === */
function renderForestMaze(container) {
  // 16 souřadnic = start + 15 kroků (mřížka 10 sloupců × 6 řádků)
  const fullPathCoords = [
    [0, 1],
    [1, 1],
    [1, 2],
    [1, 3],
    [2, 3],
    [2, 4],
    [3, 4],
    [4, 4],
    [4, 3],
    [4, 2],
    [5, 2],
    [6, 2],
    [6, 3],
    [7, 3],
    [8, 3],
    [9, 3],
  ];

  const allSteps = [
    {
      prompt: "1. Kudy vede cesta? Vyber správnou větu:",
      good: {
        label: "U řeky si postavila hrad malá vydra.",
        hint: "„vydra“ je vyjmenované slovo po V → tvrdé Y.",
      },
      bad: {
        label: "Ve vodě plavala šikovná vidra.",
        hint: "Chyba! „vydra“ má tvrdé Y.",
      },
    },
    {
      prompt: "2. Která věta je bez chyby?",
      good: {
        label: "Kolem hradu rostla vysoká zeď.",
        hint: "„vysoký“ je vyjmenované slovo po V → tvrdé Y.",
      },
      bad: {
        label: "Na kopci stála visoka věž.",
        hint: "Chyba! „vysoký“ má tvrdé Y.",
      },
    },
    {
      prompt: "3. Který rozcestník je správně?",
      good: {
        label: "V lese v noci houkal velký výr.",
        hint: "„výr“ (noční pták) je vyjmenované slovo po V → tvrdé Ý.",
      },
      bad: {
        label: "Na větvi seděl hnědý vír.",
        hint: "Chyba! Pták „výr“ má tvrdé Ý (vír je točící se voda nebo vzduch).",
      },
    },
    {
      prompt: "4. Dávej pozor na chytáky!",
      good: {
        label: "U břehu se vytvořil nebezpečný vodní vír.",
        hint: "„vír“ (točící se voda) není vyjmenované slovo → měkké Í.",
      },
      bad: {
        label: "Lodičku zachytil silný vodní výr.",
        hint: "Chyba! Vodní „vír“ má měkké Í.",
      },
    },
    {
      prompt: "5. Pokračuj správným směrem:",
      good: {
        label: "Děti rády vyjíždějí na výlet do přírody.",
        hint: "Předpona „vy-“ / „vý-“ se píše s tvrdým Y/Ý.",
      },
      bad: {
        label: "V sobotu jsme jeli na vílet.",
        hint: "Chyba! Předpona „vý-“ má tvrdé Ý.",
      },
    },
    {
      prompt: "6. Která věta je napsaná správně?",
      good: {
        label: "Na louce se pásly barevné krávy a býci.",
        hint: "Slovo „krávy“ je v 1. p. množného čísla, ale pozor na V – teď jiný chyták:",
      },
      bad: {
        label: "Musíme se dobře výt do zimy.",
        hint: "Chyba! Zde to má být „vít“ – správně: Uvijeme věneček.",
      },
    },
    {
      prompt: "7. Kterou cestou vyjdeme z bludiště?",
      good: {
        label: "Babička chce na jaře mít krásně vymetenou chalupu.",
        hint: "Předpona „vy-“ se píše s tvrdým Y.",
      },
      bad: {
        label: "Ráno jsme rychle vimetli prach.",
        hint: "Chyba! Předpona „vy-“ má tvrdé Y.",
      },
    },
    {
      prompt: "8. Drž se správné stezky!",
      good: {
        label: "Vlci v noci často vyjí na měsíc.",
        hint: "„výt“ (vydávat zvuk) je vyjmenované slovo po V → tvrdé Y.",
      },
      bad: {
        label: "Pes začal smutně vít u branky.",
        hint: "Chyba! Zvuk „výt“ má tvrdé Y.",
      },
    },
    {
      prompt: "9. Která věta má správný pravopis?",
      good: {
        label: "Děvčata budou na louce vít věnečky z pampelišek.",
        hint: "„vít“ (splétat věnec) není vyjmenované slovo → měkké Í.",
      },
      bad: {
        label: "Sestřička umí hezky výt věneček.",
        hint: "Chyba! Splétat „vít“ má měkké Í.",
      },
    },
    {
      prompt: "10. Pozor na význam slova!",
      good: {
        label: "Kluk si musí pořádně vyčistit zuby.",
        hint: "Předpona „vy-“ má tvrdé Y.",
      },
      bad: {
        label: "Nezapomeň si vičistit boty.",
        hint: "Chyba! Předpona „vy-“ má tvrdé Y.",
      },
    },
    {
      prompt: "11. Která věta je v pořádku?",
      good: {
        label:
          "Včelaři si na louce postavili dřevěný úl a slyšeli výskat děti.",
        hint: "„výskat“ (radostně křičet) je vyjmenované slovo po V → tvrdé Ý.",
      },
      bad: {
        label: "Děti začaly na hřišti radostí vískat.",
        hint: "Chyba! „výskat“ (křičet) má tvrdé Ý.",
      },
    },
    {
      prompt: "12. Rozliš správně význam slova!",
      good: {
        label: "Maminka bude malé sestřičce ráno vískat ve vlasech.",
        hint: "„vískat“ (prohledávat vlasy) není vyjmenované slovo → měkké Í.",
      },
      bad: {
        label: "Babička mi ráda výská ve vlasech.",
        hint: "Chyba! „vískat“ ve vlasech má měkké Í.",
      },
    },
    {
      prompt: "13. Chyták na předponu!",
      good: {
        label: "Na věži vlál barevný prapor vysoko ve větru.",
        hint: "„vysoko“ je příbuzné k „vysoký“ → tvrdé Y.",
      },
      bad: {
        label: "Letadlo letělo hodně visoko.",
        hint: "Chyba! „vysoko“ má tvrdé Y.",
      },
    },
    {
      prompt: "14. Předposlední rozcestí:",
      good: {
        label: "Znáte všechny obyvatele naší krásné vesnice?",
        hint: "„vykat“ není totéž co „vy-“, ale v „vydra/vysoký/výt/výr“ je vždy tvrdé Y/Ý.",
      },
      bad: {
        label: "Znáte všechny obivatele vesnice?",
        hint: "Chyba! „obyvatel“ má tvrdé Y.",
      },
    },
    {
      prompt: "15. Závěrečný krok z bludiště!",
      good: {
        label:
          "Vydra Vilma se radovala, že si umí všechno dobře vyžehlit a vyprat.",
        hint: "Předpona „vy-“ se píše s tvrdým Y.",
      },
      bad: {
        label: "Vydra si potřebovala viprat šálu.",
        hint: "Chyba! Předpona „vy-“ má tvrdé Y.",
      },
    },
  ];

  // Drobná oprava 6. a 14. věty pro naprostou čistotu vyjmenovaných slov po V:
  allSteps[5] = {
    prompt: "6. Která věta je napsaná správně?",
    good: {
      label: "Děti se učí, že v cizím městě mají starším lidem vykat.",
      hint: "„vykat“ je vyjmenované slovo po V → tvrdé Y.",
    },
    bad: {
      label: "Paní učitelce musíme vždy vikat.",
      hint: "Chyba! „vykat“ má tvrdé Y.",
    },
  };
  allSteps[13] = {
    prompt: "14. Předposlední rozcestí:",
    good: {
      label: "Kdo pořád žvýká žvýkačku, může mít brzy bolavou pusu.",
      hint: "„žvýkat“ je vyjmenované slovo po V → tvrdé Ý.",
    },
    bad: {
      label: "Bratr rád celý den žvíká žvýkačku.",
      hint: "Chyba! „žvýkat“ má tvrdé Ý.",
    },
  };

  const isEasy = state.mode === "easy";
  const steps = isEasy ? allSteps.slice(0, 10) : allSteps;
  const pathCoords = fullPathCoords.slice(0, steps.length + 1);
  let stepIdx = 0,
    swapOrder = false;

  function renderSvgMaze(cur) {
    const cols = 10,
      rows = 6,
      cell = 38,
      pad = 10;
    const w = cols * cell + pad * 2,
      h = rows * cell + pad * 2;
    const isPath = (c, r) =>
      pathCoords.some(([pc, pr]) => pc === c && pr === r);
    const isVisited = (c, r) =>
      pathCoords.slice(0, cur + 1).some(([pc, pr]) => pc === c && pr === r);
    let cells = "";
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = pad + c * cell,
          y = pad + r * cell;
        if (!isPath(c, r)) {
          cells += `<rect x="${x + 2}" y="${y + 2}" width="${cell - 4}" height="${cell - 4}" rx="7" fill="#14532d" stroke="#052e16" stroke-width="1.5" />
          <text x="${x + cell / 2}" y="${y + cell / 2 + 5}" text-anchor="middle" font-size="14">🌿</text>`;
        } else {
          const v = isVisited(c, r);
          cells += `<rect x="${x + 3}" y="${y + 3}" width="${cell - 6}" height="${cell - 6}" rx="8" fill="${v ? "#fef08a" : "#dcfce7"}" stroke="${v ? "#d97706" : "#22c55e"}" stroke-width="2" />`;
        }
      }
    }
    const cc = pathCoords[Math.min(cur, pathCoords.length - 1)];
    const gc = pathCoords[pathCoords.length - 1];
    return `<svg viewBox="0 0 ${w} ${h}" class="maze-svg-board">
      <rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="14" fill="#166534" stroke="#f59e0b" stroke-width="3" />
      ${cells}
      <text x="${pad + gc[0] * cell + cell / 2}" y="${pad + gc[1] * cell + cell / 2 + 5}" text-anchor="middle" font-size="16">🏁</text>
      <circle cx="${pad + cc[0] * cell + cell / 2}" cy="${pad + cc[1] * cell + cell / 2}" r="13" fill="#fff" stroke="#d97706" stroke-width="2.5" />
      <text x="${pad + cc[0] * cell + cell / 2}" y="${pad + cc[1] * cell + cell / 2 + 5}" text-anchor="middle" font-size="15">🦦</text>
    </svg>`;
  }

  let locked = false;

  function choose(isGood, btnEl) {
    if (locked) return;
    locked = true;
    const s = steps[stepIdx];

    if (btnEl) {
      if (isGood) {
        btnEl.classList.add("maze-sign-correct");
        btnEl.style.background =
          "linear-gradient(180deg, #86efac 0%, #22c55e 100%)";
        btnEl.style.borderColor = "#14532d";
        btnEl.style.color = "#052e16";
        btnEl.style.boxShadow =
          "0 4px 0 #15803d, 0 0 18px rgba(34, 197, 94, 0.9)";
        btnEl.style.transform = "scale(1.04)";
        btnEl.innerHTML = `✅ ${s.good.label}`;
      } else {
        btnEl.classList.add("maze-sign-wrong");
        btnEl.style.background =
          "linear-gradient(180deg, #fca5a5 0%, #ef4444 100%)";
        btnEl.style.borderColor = "#7f1d1d";
        btnEl.style.color = "#ffffff";
        btnEl.style.boxShadow =
          "0 4px 0 #991b1b, 0 0 18px rgba(239, 68, 68, 0.9)";
        btnEl.innerHTML = `❌ ${s.bad.label}`;
      }
    }

    if (isGood) {
      showFeedback(`✅ Správně! ${s.good.hint}`, true);
      playSuccess();
      setTimeout(() => {
        stepIdx++;
        swapOrder = Math.random() > 0.5;
        locked = false;
        document.getElementById("station-feedback")?.classList.add("hidden");
        if (stepIdx >= steps.length) {
          container.innerHTML = `<div class="maze-layout">${renderSvgMaze(steps.length)}<div class="maze-controls-card"><div class="step-counter">Hotovo!</div><p class="maze-prompt">🦦 Vydra Vilma našla cestu z vrbového bludiště!</p></div></div>`;
          completeStation(3);
        } else {
          draw();
        }
      }, 1300);
    } else {
      state.hasAttemptedCurrent = true;
      recordMistake(3, "3. Vrbové bludiště", s.bad.hint);
      playError();
      const wentBack = stepIdx > 0;
      showFeedback(
        wentBack
          ? `❌ ${s.bad.hint} Vydra se vrací o krok zpět!`
          : `❌ ${s.bad.hint}`,
        false,
      );
      setTimeout(() => {
        if (stepIdx > 0) stepIdx--;
        locked = false;
        draw();
      }, 1300);
    }
  }

  function draw() {
    const s = steps[stepIdx];
    state.currentHint = s.good.hint;
    state.hasAttemptedCurrent = false;
    const b1 = `<button class="maze-sign-btn" onclick="window._mazePick(true, this)">🌿 ${s.good.label}</button>`;
    const b2 = `<button class="maze-sign-btn" onclick="window._mazePick(false, this)">🌿 ${s.bad.label}</button>`;
    container.innerHTML = `<div class="maze-layout">${renderSvgMaze(stepIdx)}<div class="maze-controls-card"><div class="step-counter">Rozcestí ${stepIdx + 1} z ${steps.length}</div><p class="maze-prompt">${s.prompt}</p><div class="maze-signs-col">${swapOrder ? b2 + b1 : b1 + b2}</div></div></div>`;
  }
  window._mazePick = choose;
  draw();
}

/* === 4. VYDŘÍ SVITEK (HLEDÁNÍ CHYB – 4 svitky pro 4. tř. / 2 pro 3. tř.) === */
function renderScroll(container) {
  const isEasy = state.mode === "easy";

  const standardScrolls = [
    {
      title: "1. svitek: Vydří ráno u řeky",
      hint: "Pozor na chytáky: „vír“ (točící se voda) a „vít“ (splétat věnec) se píšou s měkkým Í. Najdi 5 chyb po V!",
      tokens: [
        { t: "Malá", err: false },
        { t: "vidra", err: true, fix: "vydra" },
        { t: "Vilma", err: false },
        { t: "se", err: false },
        { t: "ráno", err: false },
        { t: "probudila", err: false },
        { t: "u", err: false },
        { t: "řeky", err: false },
        { t: "a", err: false },
        { t: "dívala", err: false },
        { t: "se", err: false },
        { t: "na", err: false },
        { t: "visokou", err: true, fix: "vysokou" },
        { t: "vrbu.", err: false },
        { t: "V", err: false },
        { t: "jejích", err: false },
        { t: "větvích", err: false },
        { t: "ještě", err: false },
        { t: "houkal", err: false },
        { t: "velký", err: false },
        { t: "vír.", err: true, fix: "výr." },
        { t: "Pod", err: false },
        { t: "stromem", err: false },
        { t: "se", err: false },
        { t: "ve", err: false },
        { t: "vodě", err: false },
        { t: "točil", err: false },
        { t: "malý", err: false },
        { t: "vír,", err: false },
        { t: "ale", err: false },
        { t: "Vilma", err: false },
        { t: "už", err: false },
        { t: "musela", err: false },
        { t: "vírazit", err: true, fix: "vyrazit" },
        { t: "na", err: false },
        { t: "cestu.", err: false },
        { t: "Cestou", err: false },
        { t: "si", err: false },
        { t: "začala", err: false },
        { t: "vít", err: false },
        { t: "věneček,", err: false },
        { t: "protože", err: false },
        { t: "v", err: false },
        { t: "dálce", err: false },
        { t: "slyšela", err: false },
        { t: "radostně", err: false },
        { t: "vískat", err: true, fix: "výskat" },
        { t: "děti.", err: false },
      ],
    },
    {
      title: "2. svitek: Výprava do údolí",
      hint: "Pozor na předponu „vy-/vý-“ a rozdíl mezi „výt“ (zvuk) a „vít“ (věnec). Najdi 5 chyb po V!",
      tokens: [
        { t: "Když", err: false },
        { t: "jsme", err: false },
        { t: "vyjeli", err: false },
        { t: "na", err: false },
        { t: "szkolní", err: false },
        { t: "vílet,", err: true, fix: "výlet," },
        { t: "měli", err: false },
        { t: "jsme", err: false },
        { t: "batohy", err: false },
        { t: "plné", err: false },
        { t: "dobrot.", err: false },
        { t: "U", err: false },
        { t: "potoka", err: false },
        { t: "bylo", err: false },
        { t: "třeba", err: false },
        { t: "nejdříve", err: false },
        { t: "vičistit", err: true, fix: "vyčistit" },
        { t: "dřevěnou", err: false },
        { t: "lávku.", err: false },
        { t: "Kolem", err: false },
        { t: "běhal", err: false },
        { t: "lesní", err: false },
        { t: "vlk", err: false },
        { t: "a", err: false },
        { t: "začal", err: false },
        { t: "na", err: false },
        { t: "kopci", err: false },
        { t: "smutně", err: false },
        { t: "vít.", err: true, fix: "výt." },
        { t: "Děti", err: false },
        { t: "se", err: false },
        { t: "nelekly,", err: false },
        { t: "protože", err: false },
        { t: "dobře", err: false },
        { t: "věděly,", err: false },
        { t: "že", err: false },
        { t: "cizím", err: false },
        { t: "lidem", err: false },
        { t: "se", err: false },
        { t: "má", err: false },
        { t: "vikat.", err: true, fix: "vykat." },
        { t: "Po", err: false },
        { t: "cestě", err: false },
        { t: "ještě", err: false },
        { t: "stihly", err: false },
        { t: "viprat", err: true, fix: "vyprat" },
        { t: "špinavé", err: false },
        { t: "šátky.", err: false },
      ],
    },
    {
      title: "3. svitek: U starého mlýna",
      hint: "Pozor na „vískat“ ve vlasech (měkké Í) a vyjmenovaná slova „vydra“, „žvýkat“, „zvyk“. Najdi 5 chyb po V!",
      tokens: [
        { t: "Na", err: false },
        { t: "lavičce", err: false },
        { t: "před", err: false },
        { t: "mlýnem", err: false },
        { t: "seděla", err: false },
        { t: "maminka", err: false },
        { t: "a", err: false },
        { t: "něžně", err: false },
        { t: "dceři", err: false },
        { t: "výskala", err: true, fix: "vískala" },
        { t: "ve", err: false },
        { t: "vlasech.", err: false },
        { t: "Malý", err: false },
        { t: "bráška", err: false },
        { t: "vedle", err: false },
        { t: "ní", err: false },
        { t: "celý", err: false },
        { t: "den", err: false },
        { t: "žvíkal", err: true, fix: "žvýkal" },
        { t: "mentolovou", err: false },
        { t: "žvýkačku.", err: false },
        { t: "Babička", err: false },
        { t: "řekla,", err: false },
        { t: "že", err: false },
        { t: "je", err: false },
        { t: "to", err: false },
        { t: "špatný", err: false },
        { t: "zvik,", err: true, fix: "zvyk," },
        { t: "a", err: false },
        { t: "raději", err: false },
        { t: "mu", err: false },
        { t: "přinesla", err: false },
        { t: "jablko.", err: false },
        { t: "Když", err: false },
        { t: "ho", err: false },
        { t: "chlapec", err: false },
        { t: "snědl,", err: false },
        { t: "pomohl", err: false },
        { t: "vystavět", err: false },
        { t: "dřevěný", err: false },
        { t: "domeček", err: false },
        { t: "pro", err: false },
        { t: "obivatele", err: true, fix: "obyvatele" },
        { t: "lesa", err: false },
        { t: "a", err: false },
        { t: "všetko", err: false },
        { t: "důkladně", err: false },
        { t: "visušil.", err: true, fix: "vysušil." },
      ],
    },
    {
      title: "4. svitek: Tajemství Vydřího trezoru",
      hint: "Poslední svitek! Pozor na „vysoko“, „vydra“, „vy-“, „výr“ a „vír“. Najdi 5 chyb po V!",
      tokens: [
        { t: "Na", err: false },
        { t: "konci", err: false },
        { t: "cesty", err: false },
        { t: "stála", err: false },
        { t: "kamenná", err: false },
        { t: "věž", err: false },
        { t: "visoko", err: true, fix: "vysoko" },
        { t: "nad", err: false },
        { t: "řekou.", err: false },
        { t: "Zvědavá", err: false },
        { t: "vidra", err: true, fix: "vydra" },
        { t: "Vilma", err: false },
        { t: "odemkla", err: false },
        { t: "bránu", err: false },
        { t: "a", err: false },
        { t: "společně", err: false },
        { t: "s", err: false },
        { t: "přáteli", err: false },
        { t: "dokázala", err: false },
        { t: "virešit", err: true, fix: "vyřešit" },
        { t: "všechny", err: false },
        { t: "hádanky.", err: false },
        { t: "Pod", err: false },
        { t: "stropem", err: false },
        { t: "je", err: false },
        { t: "pozoroval", err: false },
        { t: "moudrý", err: false },
        { t: "vír,", err: true, fix: "výr," },
        { t: "který", err: false },
        { t: "měl", err: false },
        { t: "radost,", err: false },
        { t: "že", err: false },
        { t: "si", err: false },
        { t: "vydří", err: false },
        { t: "tým", err: false },
        { t: "dokázal", err: false },
        { t: "vše", err: false },
        { t: "tak", err: false },
        { t: "krásně", err: false },
        { t: "vipracovat", err: true, fix: "vypracovat" },
        { t: "a", err: false },
        { t: "poklad", err: false },
        { t: "je", err: false },
        { t: "na", err: false },
        { t: "dosah!", err: false },
      ],
    },
  ];

  // Drobná oprava překlepů „szkolní“ -> „školní“ a „všetko“ -> „všechno“:
  standardScrolls[1].tokens[4].t = "školní";
  standardScrolls[2].tokens[45].t = "všechno";

  const easyScrolls = [
    {
      title: "1. svitek: Vydří ráno u řeky",
      hint: "Pozor na „vír“ (točící se voda) se píše s měkkým Í. Najdi 3 chyby po V!",
      tokens: [
        { t: "Malá", err: false },
        { t: "vidra", err: true, fix: "vydra" },
        { t: "Vilma", err: false },
        { t: "se", err: false },
        { t: "ráno", err: false },
        { t: "probudila", err: false },
        { t: "u", err: false },
        { t: "řeky", err: false },
        { t: "a", err: false },
        { t: "dívala", err: false },
        { t: "se", err: false },
        { t: "na", err: false },
        { t: "visokou", err: true, fix: "vysokou" },
        { t: "vrbu.", err: false },
        { t: "V", err: false },
        { t: "jejích", err: false },
        { t: "větvích", err: false },
        { t: "ještě", err: false },
        { t: "houkal", err: false },
        { t: "velký", err: false },
        { t: "vír.", err: true, fix: "výr." },
        { t: "Pod", err: false },
        { t: "stromem", err: false },
        { t: "se", err: false },
        { t: "ve", err: false },
        { t: "vodě", err: false },
        { t: "točil", err: false },
        { t: "malý", err: false },
        { t: "vír.", err: false },
      ],
    },
    {
      title: "2. svitek: Výprava do údolí",
      hint: "Pozor na předponu „vy-/vý-“ a slovo „výt“ (zvuk). Najdi 3 chyby po V!",
      tokens: [
        { t: "Když", err: false },
        { t: "jsme", err: false },
        { t: "vyjeli", err: false },
        { t: "na", err: false },
        { t: "školní", err: false },
        { t: "vílet,", err: true, fix: "výlet," },
        { t: "měli", err: false },
        { t: "jsme", err: false },
        { t: "batohy", err: false },
        { t: "plné", err: false },
        { t: "dobrot.", err: false },
        { t: "U", err: false },
        { t: "potoka", err: false },
        { t: "bylo", err: false },
        { t: "třeba", err: false },
        { t: "vičistit", err: true, fix: "vyčistit" },
        { t: "dřevěnou", err: false },
        { t: "lávku.", err: false },
        { t: "V", err: false },
        { t: "dálce", err: false },
        { t: "začal", err: false },
        { t: "vlk", err: false },
        { t: "na", err: false },
        { t: "kopci", err: false },
        { t: "smutně", err: false },
        { t: "vít.", err: true, fix: "výt." },
      ],
    },
    {
      title: "3. svitek: U starého mlýna",
      hint: "Pozor na „vískat“ ve vlasech (měkké Í) a slova „žvýkat“, „zvyk“. Najdi 3 chyby po V!",
      tokens: [
        { t: "Na", err: false },
        { t: "lavičce", err: false },
        { t: "před", err: false },
        { t: "mlýnem", err: false },
        { t: "seděla", err: false },
        { t: "maminka", err: false },
        { t: "a", err: false },
        { t: "dceři", err: false },
        { t: "výskala", err: true, fix: "vískala" },
        { t: "ve", err: false },
        { t: "vlasech.", err: false },
        { t: "Malý", err: false },
        { t: "bráška", err: false },
        { t: "celý", err: false },
        { t: "den", err: false },
        { t: "žvíkal", err: true, fix: "žvýkal" },
        { t: "žvýkačku.", err: false },
        { t: "Babička", err: false },
        { t: "řekla,", err: false },
        { t: "že", err: false },
        { t: "je", err: false },
        { t: "to", err: false },
        { t: "špatný", err: false },
        { t: "zvik.", err: true, fix: "zvyk." },
      ],
    },
    {
      title: "4. svitek: Tajemství Vydřího trezoru",
      hint: "Poslední svitek! Pozor na „vysoko“, „vydra“ a „výr“. Najdi 3 chyby po V!",
      tokens: [
        { t: "Na", err: false },
        { t: "konci", err: false },
        { t: "cesty", err: false },
        { t: "stála", err: false },
        { t: "věž", err: false },
        { t: "visoko", err: true, fix: "vysoko" },
        { t: "nad", err: false },
        { t: "řekou.", err: false },
        { t: "Zvědavá", err: false },
        { t: "vidra", err: true, fix: "vydra" },
        { t: "Vilma", err: false },
        { t: "odemkla", err: false },
        { t: "bránu", err: false },
        { t: "a", err: false },
        { t: "pod", err: false },
        { t: "stropem", err: false },
        { t: "ji", err: false },
        { t: "pozoroval", err: false },
        { t: "moudrý", err: false },
        { t: "vír.", err: true, fix: "výr." },
      ],
    },
  ];

  const scrolls = isEasy ? easyScrolls : standardScrolls;

  let sIdx = 0,
    selected = new Set(),
    evaluated = false;

  function draw() {
    const cur = scrolls[sIdx];
    const errCount = cur.tokens.filter((t) => t.err).length;
    state.currentHint = cur.hint;
    const allOk =
      evaluated &&
      [...selected].every((i) => cur.tokens[i].err) &&
      selected.size === errCount;
    const html = cur.tokens
      .map((tok, i) => {
        const sel = selected.has(i);
        let cls = "book-word",
          txt = tok.t;
        if (!evaluated && sel) cls += " book-word-selected";
        else if (evaluated && sel && tok.err) {
          cls += " found-error";
          txt = tok.fix;
        } else if (evaluated && sel && !tok.err) cls += " book-word-wrong";
        return `<span class="${cls}" onclick="window._scrollToggle(${i})">${txt}</span>`;
      })
      .join(" ");

    let btn = !evaluated
      ? `<button class="btn-primary" onclick="window._scrollCheck()">📜 Zkontrolovat (${selected.size}/${errCount})</button>`
      : allOk && sIdx < scrolls.length - 1
        ? `<button class="btn-primary" onclick="window._scrollNext()">Další svitek (${sIdx + 2}/${scrolls.length}) ➡</button>`
        : !allOk
          ? `<button class="btn-primary" onclick="window._scrollRetry()">🔄 Zkusit znovu</button>`
          : "";

    container.innerHTML = `<div style="text-align:center;margin-bottom:10px;"><span class="step-counter">${cur.title} (${sIdx + 1}/${scrolls.length}) • Označeno: ${selected.size}/${errCount}</span></div><div class="book-page">${html}</div><div style="text-align:center;margin-top:12px;">${btn}</div>`;
  }

  window._scrollToggle = (i) => {
    if (evaluated) return;
    const errCount = scrolls[sIdx].tokens.filter((t) => t.err).length;
    if (selected.has(i)) selected.delete(i);
    else if (selected.size < errCount) selected.add(i);
    draw();
  };
  window._scrollCheck = () => {
    const cur = scrolls[sIdx];
    const errCount = cur.tokens.filter((t) => t.err).length;
    if (selected.size < errCount) {
      showFeedback(
        `Označil jsi jen ${selected.size} z ${errCount} slov.`,
        false,
      );
      return;
    }
    evaluated = true;
    const ok = [...selected].filter((i) => cur.tokens[i].err).length;
    if (ok === errCount) {
      playSuccess();
      draw();
      if (sIdx < scrolls.length - 1)
        showFeedback("Výborně! Všechny chyby opraveny!", true);
      else completeStation(4);
    } else {
      state.hasAttemptedCurrent = true;
      recordMistake(
        4,
        "4. Vydří svitek",
        `v „${cur.title}“ nenalezeny všechny chyby`,
      );
      playError();
      draw();
      showFeedback(`Našel jsi ${ok} z ${errCount} chyb. Zkus to znovu!`, false);
    }
  };
  window._scrollRetry = () => {
    selected.clear();
    evaluated = false;
    draw();
  };
  window._scrollNext = () => {
    sIdx++;
    selected.clear();
    evaluated = false;
    draw();
  };
  draw();
}

/* === 5. VYDŘÍ TREZOR (SKLÁDÁNÍ SLOVA Z PÍSMENEK) === */
function renderVaultCipher(container) {
  const allLocks = [
    {
      riddle: "Zvíře s hustým kožichem, které výborně plave a miluje ryby:",
      answer: "VYDRA",
      extra: ["I", "Í"],
      hint: "Je to vyjmenované slovo po V → tvrdé Y.",
    },
    {
      riddle:
        "Noční pták s velkýma očima a péřovými oušky, který v noci houká:",
      answer: "VÝR",
      extra: ["I", "Í"],
      hint: "Pták = vyjmenované slovo VÝR s tvrdým Ý.",
    },
    {
      riddle:
        "Rychle se točící voda v řece, do které se raději nemáme přibližovat:",
      answer: "VÍR",
      extra: ["Y", "Ý"],
      hint: "Vodní VÍR není vyjmenované slovo → měkké Í.",
    },
    {
      riddle: "Opak slova nízký:",
      answer: "VYSOKÝ",
      extra: ["I", "Í"],
      hint: "Vyjmenované slovo VYSOKÝ má tvrdé Y (i na konci Ý).",
    },
    {
      riddle: "Vydávat táhlý smutný zvuk jako vlk na měsíc:",
      answer: "VÝT",
      extra: ["I", "Í"],
      hint: "Vydávat zvuk = vyjmenované slovo VÝT s tvrdým Ý.",
    },
    {
      riddle: "Splétat kytičky pampelišek do krásného věnečku:",
      answer: "VÍT",
      extra: ["Y", "Ý"],
      hint: "Splétat věneček = VÍT s měkkým Í.",
    },
    {
      riddle: "Radostně a hlasitě křičet (třeba na hřišti nebo z radosti):",
      answer: "VÝSKAT",
      extra: ["I", "Í"],
      hint: "Radostně křičet = vyjmenované slovo VÝSKAT s tvrdým Ý.",
    },
    {
      riddle: "Něco, co děláme pořád dokola, třeba čistit si ráno zuby:",
      answer: "ZVYK",
      extra: ["I", "Í"],
      hint: "Vyjmenované slovo ZVYK má tvrdé Y.",
    },
    {
      riddle: "Přežvykovat v puse třeba mentolovou placku:",
      answer: "ŽVÝKAT",
      extra: ["I", "Í"],
      hint: "Vyjmenované slovo ŽVÝKAT má tvrdé Ý.",
    },
    {
      riddle: "Cesta za poznáním, do lesa nebo na hrad s batohem na zádech:",
      answer: "VÝLET",
      extra: ["I", "Í"],
      hint: "Předpona VÝ- se píše s tvrdým Ý.",
    },
  ];

  const locks = state.mode === "easy" ? allLocks.slice(0, 6) : allLocks;
  let idx = 0;
  let pool = [];
  let chosen = [];

  function initLock() {
    const l = locks[idx];
    const chars = [...l.answer.split(""), ...(l.extra || [])];
    // Zamíchání písmenek
    for (let i = chars.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [chars[i], chars[j]] = [chars[j], chars[i]];
    }
    pool = chars.map((ch, i) => ({ id: i, ch, used: false }));
    chosen = [];
    state.currentHint = l.hint;
    state.hasAttemptedCurrent = false;
  }

  function draw() {
    const l = locks[idx];
    const slots = [];
    for (let i = 0; i < l.answer.length; i++) {
      const letter = chosen[i];
      slots.push(
        letter
          ? `<button class="vault-slot filled" onclick="window._vaultRemove(${i})" title="Klikni pro odebrání">${letter.ch}</button>`
          : `<span class="vault-slot empty">_</span>`,
      );
    }

    const tiles = pool
      .map(
        (item) => `
          <button
            class="vault-tile ${item.used ? "used" : ""}"
            ${item.used ? "disabled" : ""}
            onclick="window._vaultAdd(${item.id})"
          >
            ${item.ch}
          </button>`,
      )
      .join("");

    container.innerHTML = `
      <div class="vault-arena">
        <div class="vault-visual-wrap">
          <img
            src="images/trezor.png"
            alt="Pohádkový trezor"
            class="vault-hero-img"
            onerror="this.style.display='none'"
          />
          <div class="vault-card-overlay">
            <div class="step-counter">Zámek ${idx + 1} z ${locks.length}</div>
            <p class="vault-riddle">🔐 ${l.riddle}</p>

            <div class="vault-slots-row">
              ${slots.join("")}
            </div>

            <div class="vault-pool-row">
              ${tiles}
            </div>

            <div class="vault-actions">
              <button class="btn-wood btn-small" onclick="window._vaultClear()" ${chosen.length === 0 ? "disabled" : ""}>
                🧹 Smazat vše
              </button>
              <button class="btn-primary" onclick="window._vaultCheck()" ${chosen.length < l.answer.length ? "disabled" : ""}>
                Odemknout zámek 🔓
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  window._vaultAdd = (poolId) => {
    const l = locks[idx];
    if (chosen.length >= l.answer.length) return;
    const item = pool.find((p) => p.id === poolId);
    if (!item || item.used) return;
    item.used = true;
    chosen.push(item);
    draw();
  };

  window._vaultRemove = (chosenIdx) => {
    const [removed] = chosen.splice(chosenIdx, 1);
    if (removed) removed.used = false;
    draw();
  };

  window._vaultClear = () => {
    pool.forEach((p) => (p.used = false));
    chosen = [];
    draw();
  };

  window._vaultCheck = () => {
    const l = locks[idx];
    const val = chosen.map((c) => c.ch).join("");
    if (val === l.answer) {
      playSuccess();
      showFeedback(
        `✅ Zámek cvakl! Správné slovo je „${l.answer}“. ${l.hint}`,
        true,
      );
      idx++;
      if (idx >= locks.length) {
        container.innerHTML = `<div class="vault-arena"><div class="vault-card"><div class="step-counter">Hotovo!</div><p class="vault-riddle">🎉 Všechny zámky Vydřího trezoru jsou otevřené!</p></div></div>`;
        completeStation(5);
      } else {
        setTimeout(() => {
          document.getElementById("station-feedback")?.classList.add("hidden");
          initLock();
          draw();
        }, 1200);
      }
    } else {
      state.hasAttemptedCurrent = true;
      recordMistake(
        5,
        "5. Vydří trezor",
        `složeno „${val}“ místo „${l.answer}“`,
      );
      playError();
      showFeedback(
        `Zámek nepovolil! „${val}“ není správně. Klikni na písmenka nahoře a oprav je.`,
        false,
      );
    }
  };

  initLock();
  draw();
}

/* === TRUHLA A ODESLÁNÍ VÝSLEDKŮ === */
function openChestModal() {
  document.getElementById("chest-error")?.classList.add("hidden");
  const input = document.getElementById("final-code-input");
  if (input) {
    input.value = "";
    setTimeout(() => input.focus(), 100);
  }
  document.getElementById("modal-chest")?.classList.remove("hidden");
}
function closeChestModal() {
  document.getElementById("modal-chest")?.classList.add("hidden");
}
function checkChestCode() {
  if (document.getElementById("final-code-input").value.trim() === FINAL_CODE) {
    closeChestModal();
    showVictory();
  } else {
    state.mistakes++;
    playError();
    document.getElementById("chest-error")?.classList.remove("hidden");
  }
}

function sendResultsToGoogleSheet() {
  const parts = [];
  for (let i = 1; i <= 5; i++)
    if (state.hintsByStation[i] > 0)
      parts.push(`S${i}:${state.hintsByStation[i]}×`);
  fetch(GOOGLE_SHEET_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      event: "finish_game",
      date: new Date().toISOString(),
      code: state.classCode || "Volná hra",
      name: state.playerName,
      timeFormatted: getElapsedFormatted(),
      totalMistakes: state.mistakes,
      mistakesByStation: state.mistakesByStation,
      mistakeDetails: state.mistakeDetails.length
        ? state.mistakeDetails.join(" | ")
        : "Bez chyb",
      hintsSummary:
        state.hintsUsed > 0
          ? `${state.hintsUsed}× (${parts.join(", ")})`
          : "0×",
      modeLabel: getModeLabel(state.mode),
    }),
  }).catch(() => {});
}

function showVictory() {
  document.getElementById("guide-widget")?.classList.add("hidden");
  document.getElementById("hub-floating-btn")?.classList.add("hidden");
  document.getElementById("screen-map").classList.add("hidden");
  document.getElementById("top-bar").classList.add("hidden");
  document.getElementById("screen-victory").classList.remove("hidden");
  document.getElementById("diploma-name").textContent = state.playerName;
  document.getElementById("diploma-stats").textContent =
    state.mistakes === 0
      ? `🌟 Perfektní výprava bez jediné chyby! (Čas: ${getElapsedFormatted()}, nápovědy: ${state.hintsUsed}×)`
      : `Čas: ${getElapsedFormatted()} • Opravených zádrhelů: ${state.mistakes} • Nápovědy: ${state.hintsUsed}×`;
  playSuccess();
  sendResultsToGoogleSheet();
}

function toggleGuideHint() {
  const bubble = document.getElementById("guide-bubble");
  const hintEl = document.getElementById("guide-hint");
  if (!bubble) return;
  const isOpening = bubble.classList.contains("hidden");
  if (hintEl) {
    if (state.currentStation > 0 && !state.hasAttemptedCurrent) {
      hintEl.textContent =
        "Nejdřív to zkus sám, poutníku! Když se ti to nepovede, ráda ti poradím.";
    } else if (state.currentHint) {
      hintEl.textContent = state.currentHint;
      if (isOpening && state.currentStation >= 1 && state.currentStation <= 5) {
        state.hintsUsed++;
        state.hintsByStation[state.currentStation] =
          (state.hintsByStation[state.currentStation] || 0) + 1;
      }
    }
  }
  bubble.classList.toggle("hidden");
}

window.addEventListener("DOMContentLoaded", () => {
  const saved = sessionStorage.getItem("vydra_v_auth");
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (parsed?.classCode) {
        state.playerName = parsed.playerName || "Poutník";
        state.classCode = parsed.classCode;
        openHubScreen();
      }
    } catch (_) {}
  }
  document.getElementById("class-code")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") verifyCodeAndOpenHub();
  });
});
