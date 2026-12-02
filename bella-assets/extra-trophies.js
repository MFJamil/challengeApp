// Award a completed bicycle mission to the player reported by the iframe.
// The selected player may have changed while the completion event was queued.
window.addEventListener('message', function (event) {
  if (event.source !== document.getElementById('bikeFrame')?.contentWindow)
    return;
  if (!event.data || event.data.kind !== 'bikeMissionCompleted') return;
  const playerId = event.data.playerId;
  if (!challengeUsers.has(playerId)) return;
  const st = state('bike', playerId);
  st.trophies = (Number(st.trophies) || 0) + 1;
  st.perfect = (Number(st.perfect) || 0) + 1;
  awardDaily('bike', playerId);
  save();
  challengeLog('info', 'Activity', 'Bicycle challenge completed');
  if (who === playerId) updateStats();
});

// Bella hat bereits einen Fahrrad-Pokal verdient (von Mama bestätigt).
// Maximal auf 1 setzen, niemals bei erneutem Öffnen wieder addieren.
(function () {
  const p = data.profiles.Bella;
  if (!p) return;
  p.bike ||= { trophies: 0, perfect: 0, level: 1 };
  p.bike.trophies = Math.max(1, Number(p.bike.trophies) || 0);
  p.daily ||= {};
  p.daily['2026-11-10'] ||= {};
  p.daily['2026-11-10'].bike = Math.max(
    1,
    Number(p.daily['2026-11-10'].bike) || 0,
  );
  save();
  if (who === 'Bella') updateStats();
})();
