/* CSUN Map Challenge*/
const DEBUG = false;

/*-------------Topic #1 partA------*/

const LOCATIONS = [
  { name: "Oviatt (University) Library", grid: "D4",
    bounds: { south: 34.2397, north: 34.2408, west: -118.5300, east: -118.5284 } },
  { name: "Bayramian Hall", grid: "C4",
    bounds: { south: 34.2403, north: 34.2410, west: -118.5311, east: -118.5301 } },
    /*bounds: { south: 34.2403, north: 34.2410, west: -118.5314, east: -118.5304 } },*/
  { name: "University Student Union", grid: "F4",
    bounds: { south: 34.2398, north: 34.2408, west: -118.5265, east: -118.5254 } },
  { name: "Student Recreation Center", grid: "G4",
    bounds: { south: 34.2394, north: 34.2407, west: -118.5253, east: -118.5246 } },
  { name: "Chaparral Hall", grid: "F3",
    bounds: { south: 34.2380, north: 34.2388, west: -118.5272, east: -118.5260 } }
  
];

const MAP_CENTER = { lat: 34.2400, lng: -118.5275 };
const HS_KEY = "csunMapHighScore";

/* ---------- Topic #1 partB ---------- */
let map, answerRect, guessMarker;
let current = 0;          // startGame(): back to the first location
let score = 0;
let awaitingGuess = false;
let startTime = 0, timerId = null;
let results = [];         // true/false per round

/* ---------- Google Maps callback ---------- */
function initMap() {
  map = new google.maps.Map(document.getElementById("map"), {
    center: MAP_CENTER,
    zoom: 16, minZoom: 16, maxZoom: 16,
    mapTypeId: "satellite",          // no labels -> doesn't give away answers
    tilt: 0,
    // Turn OFF all panning / zooming
    draggable: false,
    zoomControl: false,
    scrollwheel: false,
    disableDoubleClickZoom: true,    // we use double-click for answers
    gestureHandling: "none",
    keyboardShortcuts: false,
    disableDefaultUI: true
  });

  map.addListener("dblclick", onMapDoubleClick);

  if (DEBUG) {
    LOCATIONS.forEach(l => new google.maps.Rectangle({
      map, bounds: l.bounds, clickable: false,
      strokeColor: "#ffd300", strokeWeight: 1, fillOpacity: 0.15, fillColor: "#ffd300"
    }));
    map.addListener("dblclick", e =>
      console.log(e.latLng.lat().toFixed(5), e.latLng.lng().toFixed(5)));
  }
  setupUI();
}

/* ---------- UI wiring (jQuery) ---------- */
function setupUI() {
  buildProgressDots();
  showHighScore();
  $("#actionBtn").on("click", onActionClick);
  $("#resetHS").on("click", () => { localStorage.removeItem(HS_KEY); showHighScore(); });
}

function buildProgressDots() {
  $("#progress").empty();
  LOCATIONS.forEach(() => $("#progress").append('<div class="dot"></div>')); // iterate array
}

/* Button does three jobs: Start / Next / Play again */
function onActionClick() {
  const state = $("#actionBtn").data("state");
  if (state === "next") { current++; startRound(); }
  else { startGame(); }
}

/* ---------- Game flow ---------- */
function startGame() {
  current = 0; score = 0; results = [];
  clearOverlays();
  buildProgressDots();
  $("#score").text(0); //--*** set score to 0 at the start of the game
  $("#meter").css("width", "0%");
  $("#sidebar").removeClass("correct wrong done"); //%%% startGame()
  startTime = Date.now();
  clearInterval(timerId);
  timerId = setInterval(updateTimer, 100);
  startRound();
}

function startRound() {
  clearOverlays();
  awaitingGuess = true;
  const loc = LOCATIONS[current];

  /* --Topic #2 
  1. startRound() sets the round counter, the prompt and clears the feedback:
  2. onMapDoubleClick() updates the score and the correct/wrong message:
  
  
  -- */ 

  $("#sidebar").removeClass("correct wrong"); //%%% startRound()
  $("#round").text(`${current + 1}/${LOCATIONS.length}`); // ***startRound()
  $("#prompt").text(`Double-click on: ${loc.name}`);
  $("#feedback").text("").removeClass("correct wrong");
  $("#actionBtn").hide();

  $(".dot").removeClass("current").eq(current).addClass("current");
}

function onMapDoubleClick(e) {
  if (!awaitingGuess) return;           // ignore clicks between rounds
  awaitingGuess = false;

  const loc = LOCATIONS[current];
  const b = loc.bounds;
  const lat = e.latLng.lat(), lng = e.latLng.lng();
  const correct = lat >= b.south && lat <= b.north && lng >= b.west && lng <= b.east;

  // Show the user's guess
  guessMarker = new google.maps.Marker({ position: e.latLng, map: map });

  // Draw the real area: green if right, red if wrong
  answerRect = new google.maps.Rectangle({
    map, bounds: b, clickable: false,
    strokeColor: correct ? "#3fd16a" : "#ff4d4d", strokeWeight: 2,
    fillColor:   correct ? "#3fd16a" : "#ff4d4d", fillOpacity: 0.45
  });

  results.push(correct);
  if (correct) score++;

  /* Update sidebar dynamically 
  :*/
  $("#score").text(score);//--  ***onMapDoubleClick() updates the score and the correct/wrong message
  $("#meter").css("width", (score / LOCATIONS.length * 100) + "%");
  $(".dot").eq(current).removeClass("current").addClass(correct ? "correct" : "wrong"); //%%%-- onMapDoubleClick()
  $("#sidebar").addClass(correct ? "correct" : "wrong"); //%%%-- on #feedback
  $("#feedback")
    .addClass(correct ? "correct" : "wrong")
    .text(correct ? `Correct! That's ${loc.name} (${loc.grid}).`
                  : `Wrong! ${loc.name} (${loc.grid}) is highlighted in red.`);

  animateMap(correct ? "pulse" : "shake");

  const last = current === LOCATIONS.length - 1;
  if (last) endGame();
  else $("#actionBtn").text("Next Location ▶").data("state", "next").show();
}

function endGame() {
  clearInterval(timerId);
  updateTimer();
  const secs = (Date.now() - startTime) / 1000;

  $("#sidebar").addClass("done"); //%%% -- endGame()
  $("#round").text("Done"); //--***endgame() sets the round counter, the prompt and clears the feedback
  $("#prompt").text(`You got ${score} out of ${LOCATIONS.length} correct!`);

  const newBest = saveHighScore(score, secs);
  if (newBest) $("#feedback").append("<br>New high score!");

  showHighScore();
  $("#actionBtn").text("Play Again ↻").data("state", "start").show();
}

/* ---------- Extras: timer, animation, high score ---------- */
function updateTimer() {
  $("#timer").text(((Date.now() - startTime) / 1000).toFixed(1) + "s"); //***updateTimer(), every 0.1s
}

function animateMap(cls) {
  const $w = $(".map-wrap");
  $w.removeClass("shake pulse");
  void $w[0].offsetWidth;               // restart CSS animation
  $w.addClass(cls);
}

function saveHighScore(s, secs) {
  const best = getHighScore();
  // Better = more correct answers, tie broken by faster time
  if (!best || s > best.score || (s === best.score && secs < best.time)) {
    try { localStorage.setItem(HS_KEY, JSON.stringify({ score: s, time: secs })); } catch (e) {}
    return true;
  }
  return false;
}

function getHighScore() {
  try { return JSON.parse(localStorage.getItem(HS_KEY)); } catch (e) { return null; }
}

function showHighScore() {
  const hs = getHighScore();
  $("#highscore").text(hs ? `${hs.score}/${LOCATIONS.length} correct in ${hs.time.toFixed(1)}s`
                          : "No games played yet.");
}

function clearOverlays() {
  if (answerRect) answerRect.setMap(null);
  if (guessMarker) guessMarker.setMap(null);
}
