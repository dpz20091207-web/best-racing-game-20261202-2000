// shots.js — deterministic screenshot scenes (?shot=play|start|drift|end&seed=1).
// Each scene puts the real game into a rich moment: pack racing, the grid,
// a smoky drift, and the results table. No editing, just the game itself.
export function applyShot(state, name, api) {
  api.resetRace();
  if (name === "start") {
    state.mode = "countdown";
    state.countT = 1.7; // two red lights lit, big "2"
    api.snapCamera(0.86);
    return;
  }
  if (name === "drift") {
    // everyone mid-race, player sliding through the hairpin with smoke
    api.placePack(150, 2);
    state.mode = "race"; state.time = 74.2;
    api.simulate(2.6, true);
    state.player.drifting = true;
    api.snapCamera(0.92);
    return;
  }
  if (name === "end") {
    api.placePack(6, 3);
    state.mode = "race"; state.time = 168.4;
    api.simulate(3.2, false);
    for (const car of state.cars) {
      car.finished = true;
      car.finishTime = 164 + (state.cars[0].prog - car.prog) / 16 + (car.isPlayer ? 0 : 1.5);
    }
    state.player.bestLap = 52.8;
    state.mode = "finish";
    api.snapCamera(0.8);
    return;
  }
  // default "play": the cover — full pack charging past the finish line, lap 2
  api.placePack(20, 2);
  state.mode = "race"; state.time = 58.6;
  state.player.bestLap = 54.3;
  api.simulate(1.3, false);
  state.banner = "LAP 2"; state.bannerT = 1.6;
  api.snapCamera(0.60);
}
