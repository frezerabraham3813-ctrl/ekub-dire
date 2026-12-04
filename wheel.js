// The spinning wheel: drawing it and animating a draw.
var WHEEL_COLORS = ["#e8814a", "#f2b84b", "#6aa84f", "#4a90c2", "#a55eb5", "#d9534f", "#2c9c8f", "#c9a227"];

function drawWheel(names) {
  var ctx = $("wheel").getContext("2d");
  var n = names.length;
  var R = 380;                                // canvas is 760x760
  ctx.clearRect(0, 0, 760, 760);

  if (!n) {
    ctx.fillStyle = "#999";
    ctx.beginPath(); ctx.arc(R, R, R - 6, 0, 7); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = "bold 40px sans-serif"; ctx.textAlign = "center";
    ctx.fillText(t("nomem"), R, R);
    return;
  }

  var slice = 2 * Math.PI / n;
  for (var i = 0; i < n; i++) {
    var start = -Math.PI / 2 + i * slice;     // first slice starts at the top
    ctx.beginPath();
    ctx.moveTo(R, R);
    ctx.arc(R, R, R - 6, start, start + slice);
    ctx.closePath();
    ctx.fillStyle = WHEEL_COLORS[i % WHEEL_COLORS.length];
    ctx.fill();
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 3; ctx.stroke();

    ctx.save();
    ctx.translate(R, R);
    ctx.rotate(start + slice / 2);
    ctx.textAlign = "right"; ctx.fillStyle = "#fff";
    ctx.font = "bold " + (n > 14 ? 26 : 34) + "px sans-serif";
    var label = names[i];
    if (label.length > 14) label = label.slice(0, 13) + "…";
    ctx.fillText(label, R - 30, 11);
    ctx.restore();
  }

  // centre hub
  ctx.beginPath(); ctx.arc(R, R, 34, 0, 7);
  ctx.fillStyle = "#fff"; ctx.fill();
  ctx.strokeStyle = "#999"; ctx.stroke();
}

// Runs on every device when a new draw row arrives (Realtime)
function playDraw(draw) {
  var wheel = $("wheel");
  var n = draw.names.length;
  var centre = (draw.winner_index + 0.5) * 360 / n;   // degrees from the top
  var rotation = 360 * 6 + ((360 - centre) % 360);    // 6 full turns, then land on the winner

  state.animating = true;
  $("res").textContent = "";
  drawWheel(draw.names);                               // show the names as they were at draw time

  wheel.style.transition = "none";
  wheel.style.transform = "rotate(0deg)";
  void wheel.offsetWidth;                              // force reflow so the animation restarts
  wheel.style.transition = "transform 5s cubic-bezier(.12,.6,.1,1)";
  wheel.style.transform = "rotate(" + rotation + "deg)";

  setTimeout(function () {
    $("res").textContent = "🎉 " + draw.names[draw.winner_index];
    setTimeout(function () {
      state.animating = false;
      wheel.style.transition = "none";
      wheel.style.transform = "rotate(0deg)";
      loadAll();                                       // refresh winners list and wheel
    }, 3000);
  }, 5200);
}
