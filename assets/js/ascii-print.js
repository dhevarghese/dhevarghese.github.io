// Typeset a print on a fixed character grid. Pale ink washes retain the large
// shapes, while diagonals, uprights, and density give individual cells detail.
export function typesetPrint(image, canvas, { columns, dusk = false, nightImage = false }) {
  const width = canvas.width;
  const height = canvas.height;
  const cellWidth = width / columns;
  const rows = Math.round(height / (cellWidth * 1.52));
  const cellHeight = height / rows;
  const sample = document.createElement("canvas");
  sample.width = columns;
  sample.height = rows;
  const read = sample.getContext("2d", {willReadFrequently: true});
  const pen = canvas.getContext("2d");
  if (!read || !pen) return false;
  read.drawImage(image, 0, 0, columns, rows);
  const {data} = read.getImageData(0, 0, columns, rows);
  const light = new Float32Array(columns * rows);
  for (let i = 0; i < light.length; i++) {
    light[i] = (0.22 * data[4*i] + 0.67 * data[4*i+1] + 0.11 * data[4*i+2]) / 255;
  }
  const paper = dusk ? "#0d292b" : "#f6eed8";
  const greens = dusk ? ["#4c726c", "#87b3a2", "#c0d5af"] : ["#9bab8f", "#487564", "#183f38"];
  const copper = dusk ? ["#bd844e", "#e8ac67", "#ffe1a0"] : ["#b78858", "#ac642e", "#784422"];
  pen.fillStyle = paper;
  pen.fillRect(0, 0, width, height);
  pen.font = "bold " + Math.round(cellHeight * 1.08) + "px monospace";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  const density = " .,:-=+*ox%#@";
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      const i = row * columns + col;
      const strength = nightImage ? Math.min(1, light[i] * 1.55) : Math.min(1, (1 - light[i]) * 1.3);
      const warm = data[4*i] > data[4*i+1] * 1.18 && data[4*i] - data[4*i+2] > 23;
      const ink = warm ? copper : greens;
      const x = col * cellWidth;
      const y = row * cellHeight;
      if (strength > 0.38) {
        pen.globalAlpha = (strength - 0.38) * 0.57;
        pen.fillStyle = ink[2];
        pen.fillRect(Math.floor(x), Math.floor(y), Math.ceil(cellWidth), Math.ceil(cellHeight));
      }
      const index = Math.min(density.length - 1, Math.floor(strength * density.length));
      if (!index) continue;
      let glyph = density[index];
      if (col > 0 && row > 0 && strength < 0.87) {
        const dx = light[i] - light[i-1];
        const dy = light[i] - light[i-columns];
        if (Math.abs(dx) + Math.abs(dy) > 0.23) {
          glyph = Math.abs(dx) > 2 * Math.abs(dy) ? "|" : Math.abs(dy) > 2 * Math.abs(dx) ? "-" : dx * dy > 0 ? "/" : "\\";
        }
      }
      pen.globalAlpha = 1;
      pen.fillStyle = ink[strength > 0.55 ? 2 : strength > 0.25 ? 1 : 0];
      pen.fillText(glyph, x + cellWidth / 2, y + cellHeight * 0.51);
    }
  }
  pen.globalAlpha = 1;
  return true;
}
