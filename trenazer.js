/* ==========================================================================
   POHÁDKOVÝ TRENAŽÉR – Vyjmenovaná slova po V (Vydří údolí)
   5 stanovišť × 5 sad po 6 úkolech + Velký mix
   + průběžné ukládání výsledků do Google Sheets podle sessionId
   ========================================================================== */

const GOOGLE_SHEET_URL =
  "https://script.google.com/macros/s/AKfycbwFzFmpCKBIDL7t7Jho5SZaaWt_gHnTV6IhaJNLzxCV6yZBvulZIn0QZSIoQzdVVInu/exec";

const trainerState = {
  playerName: "Poutník",
  classCode: "",
  level: "standard", // "easy" (3. třída) | "standard" (4. třída)
  discipline: "archery",
  setIdx: 0, // 0..4 (Sada 1..5)
  completed: {},
  tasks: [],
  idx: 0,
  correct: 0,
  streak: 0,
  bestStreak: 0,
  answered: false,
  soundOn: false,
  mistakeDetails: [],
  resultsSent: false,
  sessionId: "",
};

/* === ZVUKY === */
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playTone(freq, type = "sine", duration = 0.16) {
  if (!trainerState.soundOn) return;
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
  playTone(523.25, "triangle", 0.13);
  setTimeout(() => playTone(659.25, "triangle", 0.13), 110);
  setTimeout(() => playTone(783.99, "triangle", 0.22), 220);
}

function playError() {
  playTone(210, "sawtooth", 0.24);
}

function toggleSound() {
  trainerState.soundOn = !trainerState.soundOn;
  const btn = document.getElementById("btn-sound");
  if (btn) btn.textContent = trainerState.soundOn ? "🔊" : "🔇";
}

function recordTrainerMistake(task) {
  let label = "";
  if (task.type === "archery" || task.type === "vault") {
    label = task.correct;
  } else if (task.type === "pantry") {
    label = task.word;
  } else if (task.type === "maze") {
    label = task.bad;
  } else if (task.type === "scroll") {
    label = task.fix.replace(/[.,!?]/g, "");
  }
  if (label && !trainerState.mistakeDetails.includes(label)) {
    trainerState.mistakeDetails.push(label);
  }
}

/* === PRŮBĚŽNÉ I FINÁLNÍ ULOŽENÍ VÝSLEDKŮ === */
function syncTrainerProgress(isFinished = false) {
  if (!GOOGLE_SHEET_URL || !trainerState.sessionId) return;

  const total = trainerState.tasks.length;
  const answeredCount = Math.min(
    trainerState.idx + (trainerState.answered ? 1 : 0),
    total,
  );
  const mistakesCount = Math.max(0, answeredCount - trainerState.correct);
  const stationNumMap = {
    archery: 1,
    pantry: 2,
    maze: 3,
    scroll: 4,
    vault: 5,
  };
  const stNum = stationNumMap[trainerState.discipline];
  const mBySt = stNum ? { [stNum]: mistakesCount } : {};
  const lvlLabel = trainerState.level === "easy" ? "3. třída" : "4. třída";
  const discTitle =
    DISCIPLINE_META[trainerState.discipline]?.title || "Trenažér po V";
  const mistakesText = trainerState.mistakeDetails.length
    ? ` | chyby: ${trainerState.mistakeDetails.join(", ")}`
    : "";
  const statusText = isFinished
    ? "Dokončeno"
    : `Rozehráno (${answeredCount}/${total})`;

  fetch(GOOGLE_SHEET_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({
      sessionId: trainerState.sessionId,
      code: trainerState.classCode || "Volná hra",
      name: trainerState.playerName,
      timeFormatted: statusText,
      totalMistakes: mistakesCount,
      mistakesByStation: mBySt,
      mistakeDetails: `${discTitle} – Sada ${trainerState.setIdx + 1} (${trainerState.correct}/${answeredCount})${mistakesText}`,
      hintsSummary: "0×",
      modeLabel: `Trenažér po V (${lvlLabel})`,
    }),
  }).catch(() => {});
}

/* === BANKA ÚLOH: 5 STANOVIŠŤ × 5 SAD PO 6 ÚKOLECH === */
const BANK = {
  archery: [
    // Sada 1
    {
      level: "easy",
      sentence: "U řeky si postavila pelíšek malá ___.",
      options: ["vydra", "vidra"],
      correct: "vydra",
      explain: "„vydra“ je vyjmenované slovo po V → tvrdé Y.",
    },
    {
      level: "easy",
      sentence: "Na kopci stála velmi ___ věž.",
      options: ["vysoká", "visoká"],
      correct: "vysoká",
      explain: "„vysoký“ je vyjmenované slovo po V → tvrdé Y.",
    },
    {
      level: "easy",
      sentence: "V noci v lese houkal velký ___.",
      options: ["výr", "vír"],
      correct: "výr",
      explain: "Pták „výr“ je vyjmenované slovo po V → tvrdé Ý.",
    },
    {
      level: "easy",
      sentence: "Lodičku zachytil silný vodní ___.",
      options: ["vír", "výr"],
      correct: "vír",
      explain: "Chyták! Točící se voda „vír“ má měkké Í.",
    },
    {
      level: "easy",
      sentence: "Vlk v noci smutně ___ na měsíc.",
      options: ["vyje", "vije"],
      correct: "vyje",
      explain: "Vydávat zvuk „výt“ je vyjmenované slovo po V → tvrdé Y.",
    },
    {
      level: "easy",
      sentence: "Děvčata budou na louce ___ věnečky.",
      options: ["vít", "výt"],
      correct: "vít",
      explain: "Chyták! Splétat věnec „vít“ má měkké Í.",
    },
    // Sada 2
    {
      level: "easy",
      sentence: "Děti začaly na hřišti radostně ___.",
      options: ["výskat", "vískat"],
      correct: "výskat",
      explain: "Radostně křičet „výskat“ je vyjmenované slovo → tvrdé Ý.",
    },
    {
      level: "easy",
      sentence: "Maminka bude dceři ___ ve vlasech.",
      options: ["vískat", "výskat"],
      correct: "vískat",
      explain: "Chyták! „vískat“ ve vlasech má měkké Í.",
    },
    {
      level: "easy",
      sentence: "Starším lidem máme slušně ___.",
      options: ["vykat", "vikat"],
      correct: "vykat",
      explain: "„vykat“ je vyjmenované slovo po V → tvrdé Y.",
    },
    {
      level: "easy",
      sentence: "Čistit si ráno zuby je dobrý ___.",
      options: ["zvyk", "zvik"],
      correct: "zvyk",
      explain: "„zvyk“ je vyjmenované slovo po V → tvrdé Y.",
    },
    {
      level: "easy",
      sentence: "Bratr rád celý den ___ žvýkačku.",
      options: ["žvýká", "žvíká"],
      correct: "žvýká",
      explain: "„žvýkat“ je vyjmenované slovo po V → tvrdé Ý.",
    },
    {
      level: "easy",
      sentence: "V sobotu jsme jeli na školní ___.",
      options: ["výlet", "vílet"],
      correct: "výlet",
      explain: "Předpona „vý-“ se píše s tvrdým Ý.",
    },
    // Sada 3
    {
      level: "standard",
      sentence: "Kolem nás letěl rychlý ___ větru.",
      options: ["vír", "výr"],
      correct: "vír",
      explain: "Točící se vzduch „vír“ má měkké Í.",
    },
    {
      level: "standard",
      sentence: "Učitelka pochválila ___ chování třídy.",
      options: ["výborné", "víborné"],
      correct: "výborné",
      explain: "Předpona „vý-“ má tvrdé Ý.",
    },
    {
      level: "standard",
      sentence: "Nezapomeň si večer ___ boty.",
      options: ["vyčistit", "vičistit"],
      correct: "vyčistit",
      explain: "Předpona „vy-“ má tvrdé Y.",
    },
    {
      level: "standard",
      sentence: "Letadlo letělo opravdu ___ nad mraky.",
      options: ["vysoko", "visoko"],
      correct: "vysoko",
      explain: "Příbuzné ke slovu „vysoký“ → tvrdé Y.",
    },
    {
      level: "standard",
      sentence: "Poznáš všechny ___ naší vesnice?",
      options: ["obyvatele", "obivatele"],
      correct: "obyvatele",
      explain: "„obyvatel“ je příbuzné k „být“/„vy“, ale po V vždy tvrdé Y.",
    },
    {
      level: "standard",
      sentence: "Na okně ráno ___ krásná květina.",
      options: ["vyrostla", "virostla"],
      correct: "vyrostla",
      explain: "Předpona „vy-“ má tvrdé Y.",
    },
    // Sada 4
    {
      level: "standard",
      sentence: "Teta musela rychle ___ špinavé prádlo.",
      options: ["vyprat", "viprat"],
      correct: "vyprat",
      explain: "Předpona „vy-“ má tvrdé Y.",
    },
    {
      level: "standard",
      sentence: "Slyšel jsi v dálce to psí ___?",
      options: ["vytí", "vití"],
      correct: "vytí",
      explain: "Příbuzné ke slovu „výt“ → tvrdé Y.",
    },
    {
      level: "standard",
      sentence: "Babička ušila na zimu teplý ___.",
      options: ["výběr", "víběr"],
      correct: "výběr",
      explain: "Předpona „vý-“ má tvrdé Ý.",
    },
    {
      level: "standard",
      sentence: "Z úlu vyletěl ___ včel.",
      options: ["roj", "výr"],
      correct: "roj",
      explain: "Chyták na pozornost – správně je „roj“ včel.",
    },
    {
      level: "standard",
      sentence: "Vydra si musela důkladně ___ kožíšek.",
      options: ["vysušit", "visušit"],
      correct: "vysušit",
      explain: "Předpona „vy-“ má tvrdé Y.",
    },
    {
      level: "standard",
      sentence: "Děti se učí správně ___ všechny úkoly.",
      options: ["vypracovat", "vipracovat"],
      correct: "vypracovat",
      explain: "Předpona „vy-“ má tvrdé Y.",
    },
    // Sada 5
    {
      level: "standard",
      sentence: "Vydří ___ má hustý hnědý kožich.",
      options: ["mládě", "výr"],
      correct: "mládě",
      explain: "Chyták – do věty patří „mládě“.",
    },
    {
      level: "standard",
      sentence: "V zoo jsme viděli obrovského ___ velkého.",
      options: ["výra", "víra"],
      correct: "výra",
      explain: "Pták „výr“ má tvrdé Ý.",
    },
    {
      level: "standard",
      sentence: "Rybář musí opatrně ___ za sítí.",
      options: ["vytáhnout", "vitáhnout"],
      correct: "vytáhnout",
      explain: "Předpona „vy-“ má tvrdé Y.",
    },
    {
      level: "standard",
      sentence: "Po dlouhém běhu jsem musel ___.",
      options: ["vydechnout", "videchnout"],
      correct: "vydechnout",
      explain: "Předpona „vy-“ má tvrdé Y.",
    },
    {
      level: "standard",
      sentence: "Na věnečku se budou ___ modré květy.",
      options: ["vít", "výt"],
      correct: "vít",
      explain: "Splétat věneček = „vít“ (měkké Í).",
    },
    {
      level: "standard",
      sentence: "Tento ___ je opravdu těžký!",
      options: ["výraz", "víraz"],
      correct: "výraz",
      explain: "Předpona „vý-“ má tvrdé Ý.",
    },
  ],

  pantry: [
    // Sada 1
    {
      level: "easy",
      word: "vydří",
      options: ["VYDRA", "VYSOKÝ", "VÝR", "🚫 Chyták (I/Í)"],
      correct: "VYDRA",
      explain: "„vydří“ patří ke slovu VYDRA.",
    },
    {
      level: "easy",
      word: "vysoko",
      options: ["VYDRA", "VYSOKÝ", "VÝT", "🚫 Chyták (I/Í)"],
      correct: "VYSOKÝ",
      explain: "„vysoko“ patří ke slovu VYSOKÝ.",
    },
    {
      level: "easy",
      word: "výrův",
      options: ["VÝR", "VÝSKAT", "VYKAT", "🚫 Chyták (I/Í)"],
      correct: "VÝR",
      explain: "„výrův“ patří ke slovu VÝR.",
    },
    {
      level: "easy",
      word: "vír (vodní)",
      options: ["VÝR", "VYDRA", "VÝT", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      explain: "Chyták! Vodní „vír“ má měkké Í.",
    },
    {
      level: "easy",
      word: "vytí",
      options: ["VÝT", "VÝSKAT", "ZVYK", "🚫 Chyták (I/Í)"],
      correct: "VÝT",
      explain: "„vytí“ patří ke slovu VÝT.",
    },
    {
      level: "easy",
      word: "vít (věnec)",
      options: ["VÝT", "VYSOKÝ", "ŽVÝKAT", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      explain: "Chyták! Splétat „vít“ má měkké Í.",
    },
    // Sada 2
    {
      level: "easy",
      word: "výskot",
      options: ["VÝSKAT", "VYKAT", "ZVYK", "🚫 Chyták (I/Í)"],
      correct: "VÝSKAT",
      explain: "„výskot“ patří ke slovu VÝSKAT.",
    },
    {
      level: "easy",
      word: "vískat (ve vlasech)",
      options: ["VÝSKAT", "VYKAT", "VÝR", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      explain: "Chyták! „vískat“ ve vlasech má měkké Í.",
    },
    {
      level: "easy",
      word: "vykání",
      options: ["VYKAT", "ZVYK", "ŽVÝKAT", "🚫 Chyták (I/Í)"],
      correct: "VYKAT",
      explain: "„vykání“ patří ke slovu VYKAT.",
    },
    {
      level: "easy",
      word: "zlozvyk",
      options: ["ZVYK", "ŽVÝKAT", "VYSOKÝ", "🚫 Chyták (I/Í)"],
      correct: "ZVYK",
      explain: "„zlozvyk“ patří ke slovu ZVYK.",
    },
    {
      level: "easy",
      word: "žvýkačka",
      options: ["ŽVÝKAT", "VYDRA", "VÝT", "🚫 Chyták (I/Í)"],
      correct: "ŽVÝKAT",
      explain: "„žvýkačka“ patří ke slovu ŽVÝKAT.",
    },
    {
      level: "easy",
      word: "vítr",
      options: ["VÝR", "VYKAT", "ZVYK", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      explain: "Chyták! „vítr“ má měkké Í.",
    },
    // Sada 3
    {
      level: "standard",
      word: "výšina",
      options: ["VYSOKÝ", "VÝR", "VYDRA", "🚫 Chyták (I/Í)"],
      correct: "VYSOKÝ",
      explain: "„výšina“ je příbuzné ke slovu VYSOKÝ.",
    },
    {
      level: "standard",
      word: "zvyknout si",
      options: ["ZVYK", "ŽVÝKAT", "VYKAT", "🚫 Chyták (I/Í)"],
      correct: "ZVYK",
      explain: "„zvyknout si“ patří ke slovu ZVYK.",
    },
    {
      level: "standard",
      word: "přežvykovat",
      options: ["ŽVÝKAT", "ZVYK", "VÝT", "🚫 Chyták (I/Í)"],
      correct: "ŽVÝKAT",
      explain: "„přežvykovat“ patří ke slovu ŽVÝKAT.",
    },
    {
      level: "standard",
      word: "vítat",
      options: ["VÝT", "VÝSKAT", "VYSOKÝ", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      explain: "Chyták! „vítat“ má měkké Í.",
    },
    {
      level: "standard",
      word: "výlet",
      options: ["Předpona VÝ-", "VYDRA", "ZVYK", "🚫 Chyták (I/Í)"],
      correct: "Předpona VÝ-",
      explain: "„výlet“ má předponu VÝ-.",
    },
    {
      level: "standard",
      word: "vyčistit",
      options: ["Předpona VY-", "VÝR", "ŽVÝKAT", "🚫 Chyták (I/Í)"],
      correct: "Předpona VY-",
      explain: "„vyčistit“ má předponu VY-.",
    },
    // Sada 4
    {
      level: "standard",
      word: "vyrazit",
      options: ["Předpona VY-", "VYSOKÝ", "VÝT", "🚫 Chyták (I/Í)"],
      correct: "Předpona VY-",
      explain: "„vyrazit“ má předponu VY-.",
    },
    {
      level: "standard",
      word: "vítěz",
      options: ["Předpona VÝ-", "VÝT", "VYKAT", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      explain: "Chyták! „vítěz“ má měkké Í.",
    },
    {
      level: "standard",
      word: "výborný",
      options: ["Předpona VÝ-", "ZVYK", "VYDRA", "🚫 Chyták (I/Í)"],
      correct: "Předpona VÝ-",
      explain: "„výborný“ má předponu VÝ-.",
    },
    {
      level: "standard",
      word: "vysušit",
      options: ["Předpona VY-", "VÝSKAT", "VÝR", "🚫 Chyták (I/Í)"],
      correct: "Předpona VY-",
      explain: "„vysušit“ má předponu VY-.",
    },
    {
      level: "standard",
      word: "víko",
      options: ["VÝR", "Předpona VÝ-", "VYSOKÝ", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      explain: "Chyták! „víko“ má měkké Í.",
    },
    {
      level: "standard",
      word: "vyprat",
      options: ["Předpona VY-", "ZVYK", "VÝT", "🚫 Chyták (I/Í)"],
      correct: "Předpona VY-",
      explain: "„vyprat“ má předponu VY-.",
    },
    // Sada 5
    {
      level: "standard",
      word: "výška",
      options: ["VYSOKÝ", "VÝR", "VYDRA", "🚫 Chyták (I/Í)"],
      correct: "VYSOKÝ",
      explain: "„výška“ patří ke slovu VYSOKÝ.",
    },
    {
      level: "standard",
      word: "vidlička",
      options: ["VYDRA", "Předpona VY-", "VÝT", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      explain: "Chyták! „vidlička“ má měkké I.",
    },
    {
      level: "standard",
      word: "vypracovat",
      options: ["Předpona VY-", "VYKAT", "ŽVÝKAT", "🚫 Chyták (I/Í)"],
      correct: "Předpona VY-",
      explain: "„vypracovat“ má předponu VY-.",
    },
    {
      level: "standard",
      word: "zavýt",
      options: ["VÝT", "VÝSKAT", "ZVYK", "🚫 Chyták (I/Í)"],
      correct: "VÝT",
      explain: "„zavýt“ patří ke slovu VÝT.",
    },
    {
      level: "standard",
      word: "víla",
      options: ["VÝR", "VYDRA", "VYSOKÝ", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      explain: "Chyták! „víla“ má měkké Í.",
    },
    {
      level: "standard",
      word: "výběr",
      options: ["Předpona VÝ-", "VYKAT", "VÝT", "🚫 Chyták (I/Í)"],
      correct: "Předpona VÝ-",
      explain: "„výběr“ má předponu VÝ-.",
    },
  ],

  maze: [
    // Sada 1 (3. třída)
    {
      level: "easy",
      good: "U řeky si postavila hrad malá vydra.",
      bad: "Ve vodě plavala šikovná vidra.",
      explain: "„vydra“ je vyjmenované slovo po V → tvrdé Y.",
    },
    {
      level: "easy",
      good: "Kolem hradu rostla vysoká zeď.",
      bad: "Na kopci stála visoká věž.",
      explain: "„vysoký“ je vyjmenované slovo po V → tvrdé Y.",
    },
    {
      level: "easy",
      good: "V lese v noci houkal velký výr.",
      bad: "Na větvi seděl hnědý vír.",
      explain: "Pták „výr“ má tvrdé Ý (vír je točící se voda nebo vzduch).",
    },
    {
      level: "easy",
      good: "Lodičku zachytil silný vodní vír.",
      bad: "U břehu se točil hluboký výr.",
      explain: "Točící se voda „vír“ má měkké Í.",
    },
    {
      level: "easy",
      good: "Vlci v noci často vyjí na měsíc.",
      bad: "Pes začal smutně vít u branky.",
      explain: "Vydávat zvuk „výt“ má tvrdé Y.",
    },
    {
      level: "easy",
      good: "Děvčata budou na louce vít věnečky.",
      bad: "Sestřička umí hezky výt věneček.",
      explain: "Splétat věneček „vít“ má měkké Í.",
    },
    // Sada 2 (3. třída)
    {
      level: "easy",
      good: "Děti začaly na hřišti radostně výskat.",
      bad: "Malý bráška začal z radosti vískat.",
      explain: "Radostně křičet „výskat“ má tvrdé Ý.",
    },
    {
      level: "easy",
      good: "Maminka bude dceři vískat ve vlasech.",
      bad: "Babička mi ráda výská ve vlasech.",
      explain: "„vískat“ ve vlasech má měkké Í.",
    },
    {
      level: "easy",
      good: "Starším lidem máme slušně vykat.",
      bad: "Paní učitelce musíme vždy vikat.",
      explain: "„vykat“ je vyjmenované slovo po V → tvrdé Y.",
    },
    {
      level: "easy",
      good: "Čistit si ráno zuby je dobrý zvyk.",
      bad: "Pozdě vstávat je opravdu špatný zvik.",
      explain: "„zvyk“ je vyjmenované slovo po V → tvrdé Y.",
    },
    {
      level: "easy",
      good: "Bratr rád celý den žvýká žvýkačku.",
      bad: "Kluk si v puse potichu žvíká placku.",
      explain: "„žvýkat“ je vyjmenované slovo po V → tvrdé Ý.",
    },
    {
      level: "easy",
      good: "V sobotu jsme vyjeli na školní výlet.",
      bad: "O víkendu pojedeme na dlouhý vílet.",
      explain: "Předpona „vý-“ se píše s tvrdým Ý.",
    },
    // Sada 3 (4. třída)
    {
      level: "standard",
      good: "Ráno jsme museli vyčistit zablácené boty.",
      bad: "Nezapomeň si večer vičistit zuby.",
      explain: "Předpona „vy-“ má vždy tvrdé Y.",
    },
    {
      level: "standard",
      good: "Na věži vlál prapor vysoko ve větru.",
      bad: "Letadlo letělo hodně visoko nad mraky.",
      explain: "„vysoko“ je příbuzné ke slovu VYSOKÝ.",
    },
    {
      level: "standard",
      good: "Znáte všechny obyvatele naší vesnice?",
      bad: "Na ostrově potkali přátelské obivatele.",
      explain: "„obyvatel“ má tvrdé Y.",
    },
    {
      level: "standard",
      good: "Teta musela rychle vyprat špinavé prádlo.",
      bad: "Vydra si potřebovala viprat mokrou šálu.",
      explain: "Předpona „vy-“ má vždy tvrdé Y.",
    },
    {
      level: "standard",
      good: "Mokrý kabát je třeba dobře vysušit.",
      bad: "Na slunci se nám brzy visušil ručník.",
      explain: "Předpona „vy-“ má vždy tvrdé Y.",
    },
    {
      level: "standard",
      good: "Dokázali jsme vypracovat všechny úkoly.",
      bad: "Děti se učí správně vipracovat zadání.",
      explain: "Předpona „vy-“ má vždy tvrdé Y.",
    },
  ],

  scroll: [
    // Sada 1
    {
      level: "easy",
      tokens: ["Malá", "vidra", "plave", "rychle."],
      errIdx: 1,
      fix: "vydra",
      explain: "„vydra“ je vyjmenované slovo po V.",
    },
    {
      level: "easy",
      tokens: ["Na", "kopci", "je", "visoká", "věž."],
      errIdx: 3,
      fix: "vysoká",
      explain: "„vysoký“ má tvrdé Y.",
    },
    {
      level: "easy",
      tokens: ["V", "lese", "houká", "velký", "vír."],
      errIdx: 4,
      fix: "výr.",
      explain: "Pták „výr“ má tvrdé Ý.",
    },
    {
      level: "easy",
      tokens: ["V", "řece", "je", "vodní", "výr."],
      errIdx: 4,
      fix: "vír.",
      explain: "Vodní „vír“ má měkké Í.",
    },
    {
      level: "easy",
      tokens: ["Pes", "začal", "smutně", "vít."],
      errIdx: 3,
      fix: "výt.",
      explain: "Zvuk „výt“ má tvrdé Y.",
    },
    {
      level: "easy",
      tokens: ["Budeme", "výt", "věnečky."],
      errIdx: 1,
      fix: "vít",
      explain: "Splétat věnec „vít“ má měkké Í.",
    },
    // Sada 2
    {
      level: "easy",
      tokens: ["Děti", "radostí", "vískaly."],
      errIdx: 2,
      fix: "výskaly.",
      explain: "Radostně křičet „výskat“ má tvrdé Ý.",
    },
    {
      level: "easy",
      tokens: ["Máma", "mi", "výskala", "vlasy."],
      errIdx: 2,
      fix: "vískala",
      explain: "„vískat“ ve vlasech má měkké Í.",
    },
    {
      level: "easy",
      tokens: ["Starším", "lidém", "musíme", "vikat."],
      errIdx: 3,
      fix: "vykat.",
      explain: "„vykat“ má tvrdé Y.",
    },
    {
      level: "easy",
      tokens: ["Je", "to", "špatný", "zvik."],
      errIdx: 3,
      fix: "zvyk.",
      explain: "„zvyk“ má tvrdé Y.",
    },
    {
      level: "easy",
      tokens: ["Celý", "den", "žvíkal", "žvýkačku."],
      errIdx: 2,
      fix: "žvýkal",
      explain: "„žvýkat“ má tvrdé Ý.",
    },
    {
      level: "easy",
      tokens: ["Jeli", "jsme", "na", "vílet."],
      errIdx: 3,
      fix: "výlet.",
      explain: "Předpona „vý-“ má tvrdé Ý.",
    },
  ],

  vault: [
    // Sada 1
    {
      level: "easy",
      question: "Zvíře s hustým kožichem, které miluje ryby:",
      options: ["vydra", "vidra", "výr"],
      correct: "vydra",
      explain: "„vydra“ je vyjmenované slovo po V.",
    },
    {
      level: "easy",
      question: "Opak slova nízký:",
      options: ["vysoký", "visoký", "výlet"],
      correct: "vysoký",
      explain: "„vysoký“ je vyjmenované slovo po V.",
    },
    {
      level: "easy",
      question: "Noční pták s velkýma očima:",
      options: ["výr", "vír", "vít"],
      correct: "výr",
      explain: "Pták „výr“ má tvrdé Ý.",
    },
    {
      level: "easy",
      question: "Rychle se točící voda v řece:",
      options: ["vír", "výr", "výt"],
      correct: "vír",
      explain: "Vodní „vír“ má měkké Í.",
    },
    {
      level: "easy",
      question: "Vydávat táhlý smutný zvuk jako vlk:",
      options: ["výt", "vít", "vykat"],
      correct: "výt",
      explain: "Zvuk „výt“ má tvrdé Y.",
    },
    {
      level: "easy",
      question: "Splétat kytičky do věnečku:",
      options: ["vít", "výt", "zvyk"],
      correct: "vít",
      explain: "Splétat „vít“ má měkké Í.",
    },
    // Sada 2
    {
      level: "easy",
      question: "Radostně a hlasitě křičet:",
      options: ["výskat", "vískat", "vykat"],
      correct: "výskat",
      explain: "„výskat“ (křičet) má tvrdé Ý.",
    },
    {
      level: "easy",
      question: "Jemně probírat vlasy prsty:",
      options: ["vískat", "výskat", "žvýkat"],
      correct: "vískat",
      explain: "„vískat“ ve vlasech má měkké Í.",
    },
    {
      level: "easy",
      question: "Slušně oslovovat starší lidi:",
      options: ["vykat", "vikat", "vítr"],
      correct: "vykat",
      explain: "„vykat“ má tvrdé Y.",
    },
    {
      level: "easy",
      question: "Něco, co děláme pravidelně každý den:",
      options: ["zvyk", "zvik", "výlet"],
      correct: "zvyk",
      explain: "„zvyk“ má tvrdé Y.",
    },
    {
      level: "easy",
      question: "Přežvykovat v puse třeba žvýkačku:",
      options: ["žvýkat", "žvíkat", "vysoký"],
      correct: "žvýkat",
      explain: "„žvýkat“ má tvrdé Ý.",
    },
    {
      level: "easy",
      question: "Cesta do lesa nebo na hrad s batohem:",
      options: ["výlet", "vílet", "vír"],
      correct: "výlet",
      explain: "Předpona „vý-“ má tvrdé Ý.",
    },
  ],
};

const DISCIPLINE_META = {
  archery: {
    title: "1. Říční lukostřelba (i/y ve větách)",
    bg: "images/stanoviste-1.jpg",
  },
  pantry: {
    title: "2. Vydří spižírna (třídění slov)",
    bg: "images/stanoviste-2.jpg",
  },
  maze: {
    title: "3. Vrbové bludiště (správná věta)",
    bg: "images/stanoviste-3.jpg",
  },
  scroll: {
    title: "4. Vydří svitek (lovec chyb)",
    bg: "images/stanoviste-4.jpg",
  },
  vault: {
    title: "5. Vydří trezor (hádanky)",
    bg: "images/stanoviste-5.jpg",
  },
  mix: {
    title: "🎲 Velký mix po V (všech 5 stanovišť)",
    bg: "images/mapa-udoli.jpg",
  },
};

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function setTrainerLevel(lvl) {
  trainerState.level = lvl;
  document
    .getElementById("lvl-easy")
    ?.classList.toggle("active", lvl === "easy");
  document
    .getElementById("lvl-standard")
    ?.classList.toggle("active", lvl === "standard");
}

function showTrainerMenu() {
  document.getElementById("trainer-screen").classList.add("hidden");
  document.getElementById("btn-back-menu").classList.add("hidden");
  document.getElementById("trainer-menu").classList.remove("hidden");
}

function buildTaskPool(discipline, setIdx) {
  const mapTyped = (type, list) => list.map((item) => ({ ...item, type }));

  if (discipline === "mix") {
    const all = [
      ...mapTyped("archery", BANK.archery),
      ...mapTyped("pantry", BANK.pantry),
      ...mapTyped("maze", BANK.maze),
      ...mapTyped("scroll", BANK.scroll),
      ...mapTyped("vault", BANK.vault),
    ];
    const filtered =
      trainerState.level === "easy"
        ? all.filter((i) => i.level === "easy")
        : all;
    return shuffle(filtered).slice(0, 10);
  }

  const list = mapTyped(discipline, BANK[discipline] || []);
  const start = setIdx * 6;
  const slice = list.slice(start, start + 6);
  return shuffle(slice.length ? slice : list.slice(0, 6));
}

function renderSetSelector(discipline) {
  const el = document.getElementById("set-selector");
  if (!el) return;
  if (discipline === "mix") {
    el.innerHTML = "";
    return;
  }
  const totalSets = Math.ceil((BANK[discipline]?.length || 6) / 6);
  el.innerHTML = Array.from({ length: totalSets }, (_, i) => i)
    .map(
      (i) => `
      <button
        type="button"
        class="set-pill-btn ${trainerState.setIdx === i ? "active" : ""}"
        onclick="startDiscipline('${discipline}', ${i})"
      >
        Sada ${i + 1}
      </button>`,
    )
    .join("");
}

function startDiscipline(discipline, setIdx = 0) {
  trainerState.discipline = discipline;
  trainerState.setIdx = setIdx;
  trainerState.tasks = buildTaskPool(discipline, setIdx);
  trainerState.idx = 0;
  trainerState.correct = 0;
  trainerState.streak = 0;
  trainerState.bestStreak = 0;
  trainerState.answered = false;
  trainerState.mistakeDetails = [];
  trainerState.resultsSent = false;
  trainerState.sessionId = `tr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const meta = DISCIPLINE_META[discipline] || DISCIPLINE_META.archery;

  document.getElementById("trainer-menu").classList.add("hidden");
  document.getElementById("btn-back-menu").classList.remove("hidden");
  document.getElementById("trainer-screen").classList.remove("hidden");

  const bgEl = document.getElementById("trainer-station-bg");
  if (bgEl) bgEl.style.backgroundImage = `url('${meta.bg}')`;

  document.getElementById("arena-title").textContent = meta.title;
  document.getElementById("arena-level-tag").textContent =
    trainerState.level === "easy" ? "🌿 3. třída" : "🦦 4. třída";

  renderSetSelector(discipline);
  renderCurrentTask();

  if (GOOGLE_SHEET_URL) {
    const lvlLabel = trainerState.level === "easy" ? "3. třída" : "4. třída";
    const setLabel = discipline === "mix" ? "" : ` – Sada ${setIdx + 1}`;
    fetch(GOOGLE_SHEET_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        event: "start_game",
        code: trainerState.classCode || "Volná hra",
        name: trainerState.playerName,
        modeLabel: `Trenažér po V – ${meta.title}${setLabel} (${lvlLabel})`,
      }),
    }).catch(() => {});
  }
  syncTrainerProgress(false);
}

function updateStatsBar() {
  const total = trainerState.tasks.length;
  const currentNum = Math.min(trainerState.idx + 1, total);
  document.getElementById("stat-progress").textContent =
    `Úkol ${currentNum} / ${total}`;
  document.getElementById("stat-correct").textContent =
    `✅ Správně: ${trainerState.correct}`;
  document.getElementById("stat-streak").textContent =
    `🔥 Série: ${trainerState.streak}`;
}

/* === SVG BLUDIŠTĚ PRO 3. STANOVIŠTĚ === */
function renderTrainerMazeSvg(cur, totalSteps) {
  const pathCoords = [
    [0, 1],
    [1, 1],
    [1, 2],
    [2, 2],
    [3, 2],
    [3, 1],
    [4, 1],
  ].slice(0, totalSteps + 1);
  const cols = 5,
    rows = 4,
    cell = 44,
    pad = 10;
  const w = cols * cell + pad * 2,
    h = rows * cell + pad * 2;
  const isPath = (c, r) => pathCoords.some(([pc, pr]) => pc === c && pr === r);
  const isVisited = (c, r) =>
    pathCoords.slice(0, cur + 1).some(([pc, pr]) => pc === c && pr === r);

  let cells = "";
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = pad + c * cell,
        y = pad + r * cell;
      if (!isPath(c, r)) {
        cells += `<rect x="${x + 2}" y="${y + 2}" width="${cell - 4}" height="${cell - 4}" rx="7" fill="#14532d" stroke="#052e16" stroke-width="1.5" />
        <text x="${x + cell / 2}" y="${y + cell / 2 + 5}" text-anchor="middle" font-size="16">🌿</text>`;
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
    <text x="${pad + gc[0] * cell + cell / 2}" y="${pad + gc[1] * cell + cell / 2 + 5}" text-anchor="middle" font-size="18">🏁</text>
    <circle cx="${pad + cc[0] * cell + cell / 2}" cy="${pad + cc[1] * cell + cell / 2}" r="14" fill="#fff" stroke="#d97706" stroke-width="2.5" />
    <text x="${pad + cc[0] * cell + cell / 2}" y="${pad + cc[1] * cell + cell / 2 + 5}" text-anchor="middle" font-size="16">🦦</text>
  </svg>`;
}

function renderCurrentTask() {
  trainerState.answered = false;
  updateStatsBar();

  document.getElementById("arena-feedback").classList.add("hidden");
  document.getElementById("arena-next-wrap").classList.add("hidden");

  const task = trainerState.tasks[trainerState.idx];
  const content = document.getElementById("arena-content");

  if (task.type === "archery") {
    content.innerHTML = `
      <div class="archery-sentence-card" style="margin-bottom: 14px;">
        <div class="step-counter">Doplň správné slovo do věty</div>
        <div>${task.sentence}</div>
      </div>
      <div class="targets-row">
        ${task.options
          .map(
            (opt) => `
          <button class="wood-target-btn" data-opt="${opt}" onclick="handleChoice(this, '${opt}')">
            <span class="target-word">${opt}</span>
            <span class="target-sub">🏹 Vystřelit šíp</span>
          </button>`,
          )
          .join("")}
      </div>`;
  } else if (task.type === "pantry") {
    const opts = shuffle(task.options);
    content.innerHTML = `
      <div class="archery-sentence-card" style="margin-bottom: 14px;">
        <div class="step-counter">Kam patří toto slovo?</div>
        <div style="font-size: 1.7rem; color: #78350f;">🧺 ${task.word}</div>
      </div>
      <div class="trainer-options-grid">
        ${opts
          .map(
            (opt) => `
          <button class="trainer-choice-btn" data-opt="${opt}" onclick="handleChoice(this, '${opt}')">
            ${opt.startsWith("🚫") ? opt : "🧺 " + opt}
          </button>`,
          )
          .join("")}
      </div>`;
  } else if (task.type === "maze") {
    const pair = shuffle([
      { text: task.good, ok: true },
      { text: task.bad, ok: false },
    ]);
    content.innerHTML = `
      <div class="maze-layout">
        ${renderTrainerMazeSvg(trainerState.idx, trainerState.tasks.length)}
        <div class="maze-controls-card">
          <div class="step-counter">Rozcestí ${trainerState.idx + 1} z ${trainerState.tasks.length}</div>
          <p class="maze-prompt">Která věta je napsaná pravopisně správně?</p>
          <div class="maze-signs-col">
            ${pair
              .map(
                (item) => `
              <button class="maze-sign-btn" data-ok="${item.ok}" onclick="handleSentenceChoice(this, ${item.ok})">
                🌿 ${item.text}
              </button>`,
              )
              .join("")}
          </div>
        </div>
      </div>`;
  } else if (task.type === "scroll") {
    content.innerHTML = `
      <div class="archery-sentence-card" style="margin-bottom: 14px;">
        <div class="step-counter">Klikni na 1 chybně napsané slovo ve větě</div>
      </div>
      <div class="book-page" style="text-align: center; font-size: 1.4rem;">
        ${task.tokens
          .map(
            (tok, i) => `
          <span class="book-word" id="spot-tok-${i}" onclick="handleSpotClick(${i})">${tok}</span>`,
          )
          .join(" ")}
      </div>`;
  } else if (task.type === "vault") {
    const opts = shuffle(task.options);
    content.innerHTML = `
      <div class="vault-arena">
        <div class="vault-visual-wrap">
          <img
            src="images/trezor.png"
            alt="Pohádkový trezor"
            class="vault-hero-img"
            onerror="this.style.display='none'"
          />
          <div class="vault-card-overlay">
            <div class="step-counter">Hádanka vydry Vilmy</div>
            <p class="vault-riddle">🔐 ${task.question}</p>
            <div class="trainer-options-grid">
              ${opts
                .map(
                  (opt) => `
                <button class="trainer-choice-btn" data-opt="${opt}" onclick="handleChoice(this, '${opt}')">
                  ${opt}
                </button>`,
                )
                .join("")}
            </div>
          </div>
        </div>
      </div>`;
  }
}

function finishTaskStep(isOk, explanation) {
  trainerState.answered = true;
  const fb = document.getElementById("arena-feedback");

  if (isOk) {
    trainerState.correct++;
    trainerState.streak++;
    if (trainerState.streak > trainerState.bestStreak)
      trainerState.bestStreak = trainerState.streak;
    playSuccess();
    fb.textContent = `✅ Správně! ${explanation}`;
    fb.className = "feedback-box ok";
  } else {
    trainerState.streak = 0;
    recordTrainerMistake(trainerState.tasks[trainerState.idx]);
    playError();
    fb.textContent = `❌ Tentokrát to nevyšlo. ${explanation}`;
    fb.className = "feedback-box err";
  }

  fb.classList.remove("hidden");
  updateStatsBar();
  document.getElementById("arena-next-wrap").classList.remove("hidden");
  syncTrainerProgress(false);
}

function handleChoice(btnEl, picked) {
  if (trainerState.answered) return;
  const task = trainerState.tasks[trainerState.idx];
  const isOk = picked === task.correct;

  document
    .querySelectorAll("#arena-content button")
    .forEach((b) => (b.disabled = true));
  if (isOk) {
    btnEl.classList.add("ans-correct");
  } else {
    btnEl.classList.add("ans-wrong");
    document.querySelectorAll("#arena-content button").forEach((b) => {
      if (b.dataset.opt === task.correct) b.classList.add("ans-correct");
    });
  }
  finishTaskStep(isOk, task.explain);
}

function handleSentenceChoice(btnEl, isOk) {
  if (trainerState.answered) return;
  const task = trainerState.tasks[trainerState.idx];

  document
    .querySelectorAll("#arena-content button")
    .forEach((b) => (b.disabled = true));
  if (isOk) {
    btnEl.classList.add("ans-correct");
  } else {
    btnEl.classList.add("ans-wrong");
    document.querySelectorAll("#arena-content button").forEach((b) => {
      if (b.dataset.ok === "true") b.classList.add("ans-correct");
    });
  }
  finishTaskStep(isOk, task.explain);
}

function handleSpotClick(clickedIdx) {
  if (trainerState.answered) return;
  const task = trainerState.tasks[trainerState.idx];
  const isOk = clickedIdx === task.errIdx;

  const rightEl = document.getElementById(`spot-tok-${task.errIdx}`);
  if (rightEl) {
    rightEl.classList.add("found-error");
    rightEl.textContent = task.fix;
  }
  if (!isOk) {
    const wrongEl = document.getElementById(`spot-tok-${clickedIdx}`);
    if (wrongEl) wrongEl.classList.add("book-word-wrong");
  }
  finishTaskStep(isOk, task.explain);
}

function nextTrainerTask() {
  trainerState.idx++;
  if (trainerState.idx >= trainerState.tasks.length) {
    showTrainerSummary();
  } else {
    renderCurrentTask();
  }
}

function updateStarsBar() {
  const keys = ["archery", "pantry", "maze", "scroll", "vault"];
  let earned = 0;
  keys.forEach((key) => {
    const el = document.getElementById(`star-${key}`);
    if (!el) return;
    if (trainerState.completed[key]) {
      earned++;
      el.textContent = "⭐";
      el.classList.add("unlocked");
    } else {
      el.textContent = "☆";
      el.classList.remove("unlocked");
    }
  });
  return earned;
}

function showTrainerSummary() {
  const total = trainerState.tasks.length;
  const pct = Math.round((trainerState.correct / total) * 100);
  document.getElementById("arena-feedback").classList.add("hidden");
  document.getElementById("arena-next-wrap").classList.add("hidden");

  let earnedNewStar = false;
  if (pct >= 60 && trainerState.discipline !== "mix") {
    if (!trainerState.completed[trainerState.discipline]) earnedNewStar = true;
    trainerState.completed[trainerState.discipline] = true;
    const pin = document.getElementById(`tpin-${trainerState.discipline}`);
    if (pin) {
      pin.classList.add("done");
      pin.querySelector(".pin-check")?.classList.remove("hidden");
    }
  }

  if (!trainerState.resultsSent) {
    trainerState.resultsSent = true;
    syncTrainerProgress(true);
  }

  const totalStars = updateStarsBar();
  const totalSets = Math.ceil((BANK[trainerState.discipline]?.length || 6) / 6);
  const nextSet = (trainerState.setIdx + 1) % totalSets;

  let medal = "🌟";
  let msg = "Skvělá práce! Vyjmenovaná slova po V máš v malíčku!";
  if (pct < 60) {
    medal = "🌿";
    msg =
      "Dobrý začátek! Získej alespoň 60 %, ať se ti rozsvítí zlatá hvězdička ⭐.";
  } else if (totalStars === 5) {
    medal = "🏆";
    msg =
      "NEUVĚŘITELNÉ! Nasbíral jsi všech 5 zlatých hvězdiček ze všech stanovišť!";
  } else if (earnedNewStar) {
    medal = "⭐";
    msg = `Paráda! Získáváš zlatou hvězdičku za toto stanoviště (máš už ${totalStars} z 5)!`;
  } else if (pct < 90) {
    medal = "🏅";
    msg = "Moc pěkný výsledek! Zkus další sadu, ať to máš bez jediné chyby.";
  }

  playSuccess();

  document.getElementById("arena-content").innerHTML = `
    <div style="text-align: center; padding: 16px 8px;">
      <div style="font-size: 3.4rem; margin-bottom: 8px;">${medal}</div>
      <h2>${totalStars === 5 ? "Mistr vyjmenovaných slov po V!" : "Trénink dokončen!"}</h2>
      <p class="intro-story" style="margin: 10px 0 16px;">${msg}</p>
      <div class="score-pills" style="justify-content: center; margin-bottom: 20px;">
        <span class="pill-stat ok">✅ Úspěšnost: ${trainerState.correct} / ${total} (${pct} %)</span>
        <span class="pill-stat">🔥 Nejdelší série: ${trainerState.bestStreak}</span>
        <span class="pill-stat">⭐ Hvězdičky: ${totalStars} / 5</span>
      </div>
      <div style="display: flex; gap: 12px; justify-content: center; flex-wrap: wrap;">
        ${
          trainerState.discipline !== "mix"
            ? `<button class="btn-primary" onclick="startDiscipline('${trainerState.discipline}', ${nextSet})">➡ Další sada (Sada ${nextSet + 1})</button>`
            : ""
        }
        <button class="btn-wood" onclick="startDiscipline('${trainerState.discipline}', ${trainerState.setIdx})">
          🔄 Zkusit znovu
        </button>
        <button class="btn-wood" onclick="showTrainerMenu()">
          🗺️ Zpět na mapu trenažéru
        </button>
      </div>
    </div>`;
}

/* === NAČTENÍ JMÉNA Z PŘIHLÁŠENÍ === */
window.addEventListener("DOMContentLoaded", () => {
  const saved = sessionStorage.getItem("vydra_v_auth");
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (parsed && parsed.playerName) {
        trainerState.playerName = parsed.playerName;
        trainerState.classCode = parsed.classCode || "";
      }
    } catch (_) {}
  }

  const badge = document.getElementById("player-badge");
  if (badge) {
    badge.textContent = trainerState.classCode
      ? `${trainerState.playerName} (${trainerState.classCode})`
      : trainerState.playerName;
  }
});
