"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { PDFDocument } from "pdf-lib";

type Rect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

type Block = Rect & {
  id: string;
  gap: number;
};

type PageBlocks = Record<number, Block[]>;

export default function StretchPage() {
  const sourceCanvasRef = useRef<HTMLCanvasElement>(null);
  const displayCanvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [pdfDoc, setPdfDoc] = useState<any>(null);
  const [pageNum, setPageNum] = useState(1);

  const [currentSelection, setCurrentSelection] = useState<Rect | null>(null);
  const [pageBlocks, setPageBlocks] = useState<PageBlocks>({});

  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(
    null
  );
  const [isDragging, setIsDragging] = useState(false);

  const [gap, setGap] = useState(120);
  const [busy, setBusy] = useState(false);

  const currentBlocks = useMemo(() => {
    return pageBlocks[pageNum] || [];
  }, [pageBlocks, pageNum]);

  useEffect(() => {
    const init = async () => {
      const pdfjsLib = await import("pdfjs-dist");
      pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;
    };
    init();
  }, []);

  useEffect(() => {
    if (!file) return;

    const loadPdf = async () => {
      const pdfjsLib = await import("pdfjs-dist");
      const buffer = await file.arrayBuffer();
      const loaded = await pdfjsLib.getDocument({ data: buffer }).promise;

      setPdfDoc(loaded);
      setPageNum(1);
      setCurrentSelection(null);
      setPageBlocks({});
    };

    loadPdf();
  }, [file]);

  useEffect(() => {
    if (!pdfDoc || !sourceCanvasRef.current) return;

    let cancelled = false;

    const renderCurrentPage = async () => {
      const page = await pdfDoc.getPage(pageNum);
      const viewport = page.getViewport({ scale: 1.4 });

      const canvas = sourceCanvasRef.current!;
      const ctx = canvas.getContext("2d")!;
      canvas.width = viewport.width;
      canvas.height = viewport.height;

      const renderTask = page.render({
        canvasContext: ctx,
        viewport,
      });

      await renderTask.promise;

      if (!cancelled) {
        redrawDisplay();
      }
    };

    renderCurrentPage();

    return () => {
      cancelled = true;
    };
  }, [pdfDoc, pageNum]);

  useEffect(() => {
    redrawDisplay();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentBlocks, currentSelection, gap]);

  const getShiftBeforeY = (blocks: Block[], y: number) => {
    return blocks
      .filter((b) => b.y < y)
      .reduce((sum, b) => sum + b.gap, 0);
  };

  const drawBox = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    color = "#3b82f6"
  ) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.fillStyle =
      color === "#ef4444"
        ? "rgba(239,68,68,0.12)"
        : "rgba(59,130,246,0.12)";
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);
    ctx.restore();
  };

  const composeCanvas = (
    sourceCanvas: HTMLCanvasElement,
    blocks: Block[],
    draftSelection?: Rect | null,
    showBoxes: boolean = true
  ) => {
    const outCanvas = document.createElement("canvas");
    const sorted = [...blocks].sort((a, b) => a.y - b.y);
    const totalGap = sorted.reduce((sum, b) => sum + b.gap, 0);

    outCanvas.width = sourceCanvas.width;
    outCanvas.height = sourceCanvas.height + totalGap;

    const ctx = outCanvas.getContext("2d")!;
    ctx.clearRect(0, 0, outCanvas.width, outCanvas.height);

    let currentY = 0;
    let shift = 0;

    for (const block of sorted) {
      const splitY = block.y + block.height;

      ctx.drawImage(
        sourceCanvas,
        0,
        currentY,
        sourceCanvas.width,
        splitY - currentY,
        0,
        currentY + shift,
        sourceCanvas.width,
        splitY - currentY
      );

      ctx.fillStyle = "white";
      ctx.fillRect(0, splitY + shift, outCanvas.width, block.gap);

      if (showBoxes) {
        ctx.strokeStyle = "#d1d5db";
        ctx.lineWidth = 1;

        ctx.beginPath();
        ctx.moveTo(0, splitY + shift);
        ctx.lineTo(outCanvas.width, splitY + shift);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, splitY + shift + block.gap);
        ctx.lineTo(outCanvas.width, splitY + shift + block.gap);
        ctx.stroke();
      }

      shift += block.gap;
      currentY = splitY;
    }

    ctx.drawImage(
      sourceCanvas,
      0,
      currentY,
      sourceCanvas.width,
      sourceCanvas.height - currentY,
      0,
      currentY + shift,
      sourceCanvas.width,
      sourceCanvas.height - currentY
    );

    if (showBoxes) {
      for (const b of sorted) {
        drawBox(
          ctx,
          b.x,
          b.y + getShiftBeforeY(sorted, b.y),
          b.width,
          b.height,
          "#3b82f6"
        );
      }

      if (draftSelection) {
        drawBox(
          ctx,
          draftSelection.x,
          draftSelection.y + getShiftBeforeY(sorted, draftSelection.y),
          draftSelection.width,
          draftSelection.height,
          "#ef4444"
        );
      }
    }

    return outCanvas;
  };

  const redrawDisplay = () => {
    const source = sourceCanvasRef.current;
    const display = displayCanvasRef.current;
    if (!source || !display || !source.width || !source.height) return;

    const composed = composeCanvas(source, currentBlocks, currentSelection, true);

    display.width = composed.width;
    display.height = composed.height;

    const ctx = display.getContext("2d")!;
    ctx.clearRect(0, 0, display.width, display.height);
    ctx.drawImage(composed, 0, 0);
  };

  const getRelativePosition = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = containerRef.current!.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!pdfDoc) return;
    const pos = getRelativePosition(e);
    setDragStart(pos);
    setCurrentSelection({
      x: pos.x,
      y: pos.y,
      width: 0,
      height: 0,
    });
    setIsDragging(true);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDragging || !dragStart) return;

    const pos = getRelativePosition(e);

    setCurrentSelection({
      x: Math.min(dragStart.x, pos.x),
      y: Math.min(dragStart.y, pos.y),
      width: Math.abs(pos.x - dragStart.x),
      height: Math.abs(pos.y - dragStart.y),
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    setDragStart(null);
  };

  const addBlockToCurrentPage = () => {
    if (!currentSelection) return;

    const newBlock: Block = {
      ...currentSelection,
      id: crypto.randomUUID(),
      gap,
    };

    setPageBlocks((prev) => ({
      ...prev,
      [pageNum]: [...(prev[pageNum] || []), newBlock],
    }));

    setCurrentSelection(null);
  };

  const clearCurrentPageBlocks = () => {
    setPageBlocks((prev) => ({
      ...prev,
      [pageNum]: [],
    }));
    setCurrentSelection(null);
  };

  const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const toRealArrayBuffer = (bytes: Uint8Array) => {
    return bytes.buffer.slice(
      bytes.byteOffset,
      bytes.byteOffset + bytes.byteLength
    ) as ArrayBuffer;
  };

  const exportCurrentPagePdf = async () => {
    const source = sourceCanvasRef.current;
    if (!source) return;

    setBusy(true);
    try {
      const exportCanvas = composeCanvas(source, currentBlocks, null, false);

      const pdf = await PDFDocument.create();
      const pngUrl = exportCanvas.toDataURL("image/png");
      const pngBytes = await fetch(pngUrl).then((r) => r.arrayBuffer());
      const embedded = await pdf.embedPng(pngBytes);

      const page = pdf.addPage([exportCanvas.width, exportCanvas.height]);
      page.drawImage(embedded, {
        x: 0,
        y: 0,
        width: exportCanvas.width,
        height: exportCanvas.height,
      });

      const bytes = await pdf.save();
      const pdfArrayBuffer = toRealArrayBuffer(bytes);

      downloadBlob(
        new Blob([pdfArrayBuffer], { type: "application/pdf" }),
        `stretch-page-${pageNum}.pdf`
      );
    } finally {
      setBusy(false);
    }
  };

  const renderPdfPageToCanvas = async (doc: any, targetPageNum: number) => {
    const page = await doc.getPage(targetPageNum);
    const viewport = page.getViewport({ scale: 1.4 });

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d")!;
    canvas.width = viewport.width;
    canvas.height = viewport.height;

    await page.render({
      canvasContext: ctx,
      viewport,
    }).promise;

    return canvas;
  };

  const exportWholePdf = async () => {
    if (!pdfDoc) return;

    setBusy(true);
    try {
      const outputPdf = await PDFDocument.create();

      for (let p = 1; p <= pdfDoc.numPages; p++) {
        const sourceCanvas = await renderPdfPageToCanvas(pdfDoc, p);
        const blocks = pageBlocks[p] || [];
        const composed = composeCanvas(sourceCanvas, blocks, null, false);

        const pngUrl = composed.toDataURL("image/png");
        const pngBytes = await fetch(pngUrl).then((r) => r.arrayBuffer());
        const embedded = await outputPdf.embedPng(pngBytes);

        const page = outputPdf.addPage([composed.width, composed.height]);
        page.drawImage(embedded, {
          x: 0,
          y: 0,
          width: composed.width,
          height: composed.height,
        });
      }

      const bytes = await outputPdf.save();
      const pdfArrayBuffer = toRealArrayBuffer(bytes);

      downloadBlob(
        new Blob([pdfArrayBuffer], { type: "application/pdf" }),
        `stretch-export.pdf`
      );
    } finally {
      setBusy(false);
    }
  };

  const buttonBase =
    "inline-flex items-center justify-center rounded-xl border border-[#d1d5db] bg-white px-4 py-2.5 text-sm font-medium text-[#111827] shadow-sm transition hover:bg-[#f8fafc] disabled:cursor-not-allowed disabled:opacity-50";

  const primaryButton =
    "inline-flex items-center justify-center rounded-xl bg-[#0f172a] px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50";

  const pagerButton =
    "inline-flex h-11 min-w-[92px] items-center justify-center rounded-full border border-white/30 bg-white/85 px-4 text-sm font-medium text-[#111827] shadow-[0_8px_30px_rgba(15,23,42,0.12)] backdrop-blur transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <main className="min-h-screen bg-[#f5f7fb] px-6 py-8">
      <div className="mx-auto max-w-6xl">
        <div className="rounded-[28px] border border-[#e5e7eb] bg-white p-6 shadow-[0_10px_40px_rgba(15,23,42,0.08)] md:p-8">
          <div className="mb-8 text-center">
            <div className="mb-3 inline-flex items-center rounded-full border border-[#e5e7eb] bg-[#f8fafc] px-3 py-1 text-sm text-[#475569]">
              Stretch Mode
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-[#111827] md:text-4xl">
              自由拉伸模式
            </h1>
            <p className="mx-auto mt-3 max-w-2xl text-sm leading-7 text-[#64748b] md:text-base">
              上传 PDF，在当前页框选区域，然后在选区下方插入空白，让页内笔记更自然地延展开来。
            </p>
          </div>

          <div className="mb-6 flex flex-wrap items-center justify-center gap-3">
            <label className="cursor-pointer">
              <span className={buttonBase}>📄 上传 PDF</span>
              <input
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={(e) => {
                  const selected = e.target.files?.[0];
                  if (selected) setFile(selected);
                }}
              />
            </label>

            <div className="max-w-[280px] truncate rounded-xl border border-[#e5e7eb] bg-[#f8fafc] px-4 py-2.5 text-sm text-[#64748b]">
              {file ? file.name : "尚未选择文件"}
            </div>

            {pdfDoc && (
              <span className="rounded-xl border border-[#e5e7eb] bg-[#f8fafc] px-4 py-2.5 text-sm text-[#64748b]">
                当前页空白数：{currentBlocks.length}
              </span>
            )}
          </div>

          {currentSelection && (
            <div className="mb-6 rounded-2xl border border-[#e5e7eb] bg-[#fcfcfd] p-4">
              <div className="flex flex-wrap items-center justify-center gap-6">
                <div className="flex items-center gap-4">
                  <label className="text-sm font-medium text-[#374151]">
                    空白高度：{gap}px
                  </label>
                  <input
                    type="range"
                    min={60}
                    max={300}
                    step={20}
                    value={gap}
                    onChange={(e) => setGap(Number(e.target.value))}
                    className="w-56"
                  />
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={addBlockToCurrentPage}
                    className={primaryButton}
                  >
                    插入空白
                  </button>

                  <button
                    type="button"
                    onClick={() => setCurrentSelection(null)}
                    className={buttonBase}
                  >
                    取消选区
                  </button>
                </div>
              </div>
            </div>
          )}

          {pdfDoc && (
            <div className="mb-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={clearCurrentPageBlocks}
                className={buttonBase}
              >
                清空本页
              </button>

              <button
                type="button"
                onClick={exportCurrentPagePdf}
                className={buttonBase}
                disabled={busy}
              >
                导出当前页
              </button>

              <button
                type="button"
                onClick={exportWholePdf}
                className={primaryButton}
                disabled={busy}
              >
                导出整本 PDF
              </button>
            </div>
          )}

          <div className="flex justify-center pb-24">
            <div
              ref={containerRef}
              className={`relative overflow-hidden rounded-2xl border border-[#dbe2ea] bg-white shadow-sm ${
                pdfDoc ? "cursor-crosshair" : ""
              }`}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
            >
              <canvas ref={sourceCanvasRef} className="hidden" />
              <canvas
                ref={displayCanvasRef}
                className={`block max-w-full ${
                  pdfDoc ? "" : "min-h-[360px] min-w-[280px]"
                }`}
              />
              {!pdfDoc && (
                <div className="absolute inset-0 flex items-center justify-center text-sm text-[#94a3b8]">
                  上传 PDF 后，在这里框选区域
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {pdfDoc && (
        <div className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-4">
          <div className="pointer-events-auto flex items-center gap-3 rounded-full border border-white/40 bg-white/70 px-3 py-3 shadow-[0_20px_60px_rgba(15,23,42,0.18)] backdrop-blur-xl">
            <button
              type="button"
              onClick={() => {
                setPageNum((p) => Math.max(1, p - 1));
                setCurrentSelection(null);
              }}
              disabled={pageNum === 1}
              className={pagerButton}
            >
              上一页
            </button>

            <div className="min-w-[104px] text-center text-sm font-medium text-[#475569]">
              第 {pageNum} / {pdfDoc.numPages} 页
            </div>

            <button
              type="button"
              onClick={() => {
                setPageNum((p) => Math.min(pdfDoc.numPages, p + 1));
                setCurrentSelection(null);
              }}
              disabled={pageNum === pdfDoc.numPages}
              className={pagerButton}
            >
              下一页
            </button>
          </div>
        </div>
      )}
    </main>
  );
}