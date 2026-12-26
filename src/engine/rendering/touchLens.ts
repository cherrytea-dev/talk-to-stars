// Sample the rendered frame immediately after drawing, before WebGL discards it.
export class TouchLens {
  private lens?: HTMLCanvasElement;
  private point?: { x: number; y: number };

  setPoint(point: { x: number; y: number } | null) {
    this.point = point ?? undefined;
    if (!point) this.lens?.remove();
  }

  draw(source: HTMLCanvasElement) {
    if (!this.point || !source.parentElement) return;
    if (!this.lens) {
      this.lens = document.createElement("canvas");
      this.lens.width = this.lens.height = 240;
      this.lens.className = "touch-lens";
      this.lens.setAttribute("aria-hidden", "true");
    }
    const lens = this.lens;
    const ctx = lens.getContext("2d");
    if (!ctx) return;
    if (!lens.isConnected) source.parentElement.append(lens);
    const rect = source.getBoundingClientRect();
    const x = this.point.x - rect.left,
      y = this.point.y - rect.top;
    const sx = source.width / rect.width,
      sy = source.height / rect.height;
    lens.style.left = Math.max(2, Math.min(rect.width - 122, x - 60)) + "px";
    lens.style.top = Math.max(2, Math.min(rect.height - 122, y >= 156 ? y - 154 : y + 34)) + "px";
    ctx.clearRect(0, 0, 240, 240);
    ctx.drawImage(source, (x - 20) * sx, (y - 20) * sy, 40 * sx, 40 * sy, 0, 0, 240, 240);
    ctx.beginPath();
    ctx.arc(120, 120, 15, 0, Math.PI * 2);
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#cafaff";
    ctx.stroke();
  }
}
