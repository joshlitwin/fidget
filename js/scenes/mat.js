export default {
  id: 'mat',
  name: 'Desk mat',
  preview(g, w, h) { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.7); gr.addColorStop(0, '#2a2e35'); gr.addColorStop(1, '#17191d'); g.fillStyle = gr; g.fillRect(0, 0, w, h); },
  draw(g, s) {
    const gr = g.createRadialGradient(s.cx, s.cy, 0, s.cx, s.cy, Math.max(s.W, s.H) * 0.7);
    gr.addColorStop(0, '#2a2e35'); gr.addColorStop(1, '#17191d');
    g.fillStyle = gr; g.fillRect(0, 0, s.W, s.H);
  },
};
