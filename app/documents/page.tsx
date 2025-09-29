// src/app/documents/page.tsx
// -----------------------------------------------------------------------------
// Unified, production-ready document viewer:
// - Uses your real /api/documents endpoint (signed URLs)
// - PDF: thumbnails, page nav, zoom, rotate, fit width/height/custom, print, KB shortcuts
// - Image: zoom (buttons & Ctrl+Wheel), drag-to-pan, fit width/height, reset/100%, dblclick toggle
// - Text/Notes (.txt/.md/.csv): fetch & render, font-size +/- , wrap toggle, reset, KB shortcuts
// - Word/PPT: Office Online embed
// - Common: fullscreen, download, save offline, clean UI
// -----------------------------------------------------------------------------

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/esm/Page/AnnotationLayer.css";
import "react-pdf/dist/esm/Page/TextLayer.css";

// PDF.js worker (required by react-pdf)
pdfjs.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.js`;

type DocRow = {
  id: string;
  title: string;
  doc_type: string;
  file_ext: string;
  mime_type: string;
  created_at: string;
  url: string | null;
  // you may have more fields (subject, year, etc.) — not required for preview
};

export default function DocumentsPage() {
  // --------------------------- List state ------------------------------------
  const [docs, setDocs] = useState<DocRow[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [listErr, setListErr] = useState<string | null>(null);

  // ------------------------ Preview modal state ------------------------------
  const [previewDoc, setPreviewDoc] = useState<DocRow | null>(null);
  const [currentIndex, setCurrentIndex] = useState<number>(-1);
  const [fullscreen, setFullscreen] = useState(false);

  // Container ref for fit calculations / wheel events
  const containerRef = useRef<HTMLDivElement | null>(null);

  // ------------------------------ PDF state ----------------------------------
  const [pdfPages, setPdfPages] = useState<number | null>(null);
  const [pdfPage, setPdfPage] = useState(1);
  const [pdfScale, setPdfScale] = useState(1.2);
  const [pdfRotation, setPdfRotation] = useState<0 | 90 | 180 | 270>(0);
  const [pdfFit, setPdfFit] = useState<"width" | "height" | "custom">("custom");
  const isPDF = previewDoc?.mime_type === "application/pdf";

  // ----------------------------- Image state ---------------------------------
  const isImage = previewDoc?.mime_type?.startsWith("image/") ?? false;
  const [imgScale, setImgScale] = useState(1);
  const [imgFit, setImgFit] = useState<"width" | "height" | "custom">("custom");
  const [imgPos, setImgPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [imgDragging, setImgDragging] = useState(false);
  const [imgStart, setImgStart] = useState<{ x: number; y: number } | null>(null);
  const [imgNatural, setImgNatural] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  // ----------------------------- Text state ----------------------------------
  const isText =
    (previewDoc?.mime_type?.startsWith("text/") ?? false) ||
    ["txt", "md", "csv", "log"].includes(previewDoc?.file_ext || "");
  const [textContent, setTextContent] = useState<string>("");
  const [textFont, setTextFont] = useState(16);
  const [textWrap, setTextWrap] = useState<"wrap" | "nowrap">("wrap");

  // ---------------------------- Office embeds --------------------------------
  const isPPT =
    previewDoc?.mime_type?.includes("presentation") ||
    previewDoc?.mime_type?.includes("powerpoint") ||
    (previewDoc?.file_ext || "").includes("ppt");
  const isWord =
    previewDoc?.mime_type?.includes("word") ||
    (previewDoc?.file_ext || "").includes("doc");

  // =============================== Load list =================================
  useEffect(() => {
    (async () => {
      try {
        setListLoading(true);
        setListErr(null);
        const res = await fetch("/api/documents", { cache: "no-store" });
        if (!res.ok) throw new Error(`List failed: ${res.status}`);
        const data = await res.json();
        const rows = data.docs ?? data; // support old/new API shapes
        setDocs(rows);
      } catch (e: any) {
        setListErr(e.message || "Failed to load documents");
      } finally {
        setListLoading(false);
      }
    })();
  }, []);

  // ============================ Open/Close/Next/Prev ==========================
  const openPreview = useCallback(
    (idx: number) => {
      const d = docs[idx];
      if (!d?.url) return;
      setPreviewDoc(d);
      setCurrentIndex(idx);
      // reset PDF state
      setPdfPages(null);
      setPdfPage(1);
      setPdfScale(1.2);
      setPdfRotation(0);
      setPdfFit("custom");
      // reset image state
      setImgScale(1);
      setImgFit("custom");
      setImgPos({ x: 0, y: 0 });
      setImgNatural({ w: 0, h: 0 });
      // reset text state
      setTextContent("");
      setTextFont(16);
      setTextWrap("wrap");
    },
    [docs]
  );

  const closePreview = useCallback(() => {
    setPreviewDoc(null);
    setCurrentIndex(-1);
    setFullscreen(false);
  }, []);

  const nextDoc = useCallback(() => {
    if (currentIndex < docs.length - 1) openPreview(currentIndex + 1);
  }, [currentIndex, docs.length, openPreview]);

  const prevDoc = useCallback(() => {
    if (currentIndex > 0) openPreview(currentIndex - 1);
  }, [currentIndex, openPreview]);

  // ============================ Save Offline / Download =======================
  const saveOffline = useCallback(async (doc: DocRow) => {
    if (!doc.url) return;
    const res = await fetch(doc.url);
    const blob = await res.blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${doc.title}.${doc.file_ext}`;
    a.click();
    URL.revokeObjectURL(a.href);
  }, []);

  // ============================ PDF: load handlers ============================
  const onPdfLoadSuccess = useCallback(
    ({ numPages }: { numPages: number }) => {
      setPdfPages(numPages);
      // re-apply current fit after load
      setTimeout(() => applyPdfFit(pdfFit), 0);
    },
    [pdfFit]
  );

  const applyPdfFit = useCallback(
    (mode: "width" | "height" | "custom") => {
      if (mode === "custom" || !containerRef.current) {
        setPdfFit(mode);
        return;
      }
      const pane = containerRef.current;
      const cw = pane.clientWidth - 32; // padding safety
      const ch = pane.clientHeight - 72; // header/toolbars
      // heuristic base size (portrait A4-ish)
      const baseW = pdfRotation % 180 === 0 ? 800 : 1131;
      const baseH = pdfRotation % 180 === 0 ? 1131 : 800;
      if (mode === "width") setPdfScale(Math.max(0.4, Math.min(4, cw / baseW)));
      if (mode === "height") setPdfScale(Math.max(0.4, Math.min(4, ch / baseH)));
      setPdfFit(mode);
    },
    [pdfRotation]
  );

  // Recalc on resize / rotation / fullscreen
  useEffect(() => {
    const onResize = () => applyPdfFit(pdfFit);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [applyPdfFit, pdfFit]);

  // ============================ Image: fit & zoom/pan =========================
  const applyImgFit = useCallback(
    (mode: "width" | "height" | "custom") => {
      if (!containerRef.current || imgNatural.w === 0 || imgNatural.h === 0) {
        setImgFit(mode);
        return;
      }
      if (mode === "custom") {
        setImgFit("custom");
        return;
      }
      const cw = containerRef.current.clientWidth - 32;
      const ch = containerRef.current.clientHeight - 72;
      const scaleW = cw / imgNatural.w;
      const scaleH = ch / imgNatural.h;
      if (mode === "width") setImgScale(Math.max(0.1, Math.min(10, scaleW)));
      if (mode === "height") setImgScale(Math.max(0.1, Math.min(10, scaleH)));
      setImgPos({ x: 0, y: 0 });
      setImgFit(mode);
    },
    [imgNatural.w, imgNatural.h]
  );

  const onImageLoad = useCallback((e: React.SyntheticEvent<HTMLImageElement>) => {
    const el = e.currentTarget;
    setImgNatural({ w: el.naturalWidth, h: el.naturalHeight });
    // if already set to a fit mode, recompute scale for the new image
    if (imgFit !== "custom") setTimeout(() => applyImgFit(imgFit), 0);
  }, [applyImgFit, imgFit]);

  // Drag to pan
  const onImgMouseDown = useCallback((e: React.MouseEvent) => {
    setImgDragging(true);
    setImgStart({ x: e.clientX - imgPos.x, y: e.clientY - imgPos.y });
  }, [imgPos.x, imgPos.y]);

  const onImgMouseMove = useCallback((e: React.MouseEvent) => {
    if (!imgDragging || !imgStart) return;
    setImgPos({ x: e.clientX - imgStart.x, y: e.clientY - imgStart.y });
  }, [imgDragging, imgStart]);

  const onImgMouseUp = useCallback(() => {
    setImgDragging(false);
    setImgStart(null);
  }, []);

  const onContainerWheel = useCallback((e: React.WheelEvent) => {
    // Ctrl + wheel => zoom image
    if (isImage && e.ctrlKey) {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.1 : 0.1;
      setImgScale((s) => Math.max(0.1, Math.min(10, +(s + delta).toFixed(2))));
      setImgFit("custom");
    }
  }, [isImage]);

  const resetImage = useCallback(() => {
    setImgScale(1);
    setImgPos({ x: 0, y: 0 });
    setImgFit("custom");
  }, []);

  // Double-click toggles fit <-> 100%
  const onImageDblClick = useCallback(() => {
    if (imgFit === "custom" && Math.abs(imgScale - 1) < 0.01) {
      applyImgFit("width");
    } else {
      resetImage();
    }
  }, [applyImgFit, imgFit, imgScale, resetImage]);

  // ============================ Text loader & controls ========================
  useEffect(() => {
    (async () => {
      if (previewDoc && isText && previewDoc.url) {
        const res = await fetch(previewDoc.url);
        const txt = await res.text();
        setTextContent(txt);
      }
    })();
  }, [previewDoc, isText]);

  const resetText = useCallback(() => {
    setTextFont(16);
    setTextWrap("wrap");
  }, []);

  // ============================ Keyboard shortcuts ============================
  useEffect(() => {
    if (!previewDoc) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || (e.target as HTMLElement)?.isContentEditable) return;

      // Common
      if (e.key === "Escape") { e.preventDefault(); closePreview(); return; }
      if (e.key === "f" || e.key === "F") { e.preventDefault(); setFullscreen((v) => !v); return; }
      if (e.key === "ArrowLeft") { e.preventDefault(); prevDoc(); return; }
      if (e.key === "ArrowRight") { e.preventDefault(); nextDoc(); return; }

      // PDF
      if (isPDF) {
        if (e.key === "ArrowUp") { e.preventDefault(); setPdfPage((p) => Math.max(1, p - 1)); return; }
        if (e.key === "ArrowDown") { e.preventDefault(); setPdfPage((p) => (pdfPages ? Math.min(pdfPages, p + 1) : p)); return; }
        if (e.key === "+" || e.key === "=") { e.preventDefault(); setPdfScale((s) => Math.min(4, s + 0.2)); setPdfFit("custom"); return; }
        if (e.key === "-") { e.preventDefault(); setPdfScale((s) => Math.max(0.4, s - 0.2)); setPdfFit("custom"); return; }
        if (e.key === "r" || e.key === "R") { e.preventDefault(); setPdfRotation((r) => ((r + 90) % 360) as 0 | 90 | 180 | 270); setTimeout(() => applyPdfFit(pdfFit), 0); return; }
        if (e.key === "w" || e.key === "W") { e.preventDefault(); applyPdfFit("width"); return; }
        if (e.key === "h" || e.key === "H") { e.preventDefault(); applyPdfFit("height"); return; }
        if (e.key === "c" || e.key === "C") { e.preventDefault(); setPdfFit("custom"); return; }
        if (e.key === "p" || e.key === "P") { e.preventDefault(); const w = window.open(previewDoc.url!, "_blank"); setTimeout(() => w?.print(), 300); return; }
      }

      // Image
      if (isImage) {
        if (e.key === "+" || e.key === "=") { e.preventDefault(); setImgScale((s) => Math.min(10, s + 0.1)); setImgFit("custom"); return; }
        if (e.key === "-") { e.preventDefault(); setImgScale((s) => Math.max(0.1, s - 0.1)); setImgFit("custom"); return; }
        if (e.key === "0") { e.preventDefault(); resetImage(); return; }
        if (e.key === "w" || e.key === "W") { e.preventDefault(); applyImgFit("width"); return; }
        if (e.key === "h" || e.key === "H") { e.preventDefault(); applyImgFit("height"); return; }
        if (e.key === "c" || e.key === "C") { e.preventDefault(); setImgFit("custom"); return; }
      }

      // Text
      if (isText) {
        if (e.key === "+" || e.key === "=") { e.preventDefault(); setTextFont((f) => Math.min(40, f + 2)); return; }
        if (e.key === "-") { e.preventDefault(); setTextFont((f) => Math.max(10, f - 2)); return; }
        if (e.key === "0") { e.preventDefault(); resetText(); return; }
        if (e.key === "w" || e.key === "W") { e.preventDefault(); setTextWrap((w) => (w === "wrap" ? "nowrap" : "wrap")); return; }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [previewDoc, isPDF, pdfPages, pdfFit, applyPdfFit, isImage, applyImgFit, resetImage, isText, resetText, nextDoc, prevDoc, closePreview]);

  // ================================ Render ===================================
  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Documents</h1>

      {listLoading && <p>Loading documents…</p>}
      {listErr && <p className="text-red-600">Error: {listErr}</p>}

      {!listLoading && !listErr && (
        <table className="w-full border-collapse border">
          <thead>
            <tr className="bg-gray-200">
              <th className="px-4 py-2 border text-left">Title</th>
              <th className="px-4 py-2 border">Type</th>
              <th className="px-4 py-2 border">Uploaded</th>
              <th className="px-4 py-2 border">Actions</th>
            </tr>
          </thead>
          <tbody>
            {docs.map((d, i) => (
              <tr key={d.id}>
                <td className="px-4 py-2 border">{d.title}</td>
                <td className="px-4 py-2 border text-center">{d.doc_type}</td>
                <td className="px-4 py-2 border text-center">{new Date(d.created_at).toLocaleString()}</td>
                <td className="px-4 py-2 border text-center">
                  <button onClick={() => openPreview(i)} className="px-2 py-1 bg-purple-600 text-white rounded mr-2">
                    Preview
                  </button>
                  <a href={d.url || "#"} download className="px-2 py-1 bg-blue-600 text-white rounded mr-2">
                    Download
                  </a>
                  <button onClick={() => saveOffline(d)} className="px-2 py-1 bg-green-600 text-white rounded">
                    Save Offline
                  </button>
                </td>
              </tr>
            ))}
            {docs.length === 0 && (
              <tr>
                <td className="px-4 py-8 border text-center" colSpan={4}>No documents available.</td>
              </tr>
            )}
          </tbody>
        </table>
      )}

      {/* Preview Modal */}
      {previewDoc && (
        <div className={`fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50 ${fullscreen ? "p-0" : "p-4"}`}>
          <div className={`bg-white dark:bg-gray-900 rounded-lg shadow-xl flex flex-col ${fullscreen ? "w-screen h-screen" : "w-11/12 h-5/6"}`}>
            {/* Header / Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-2 border-b">
              <div className="flex items-center gap-2">
                <h2 className="font-semibold truncate">{previewDoc.title}</h2>
                <span className="text-xs text-gray-500">({previewDoc.mime_type})</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {/* PDF controls */}
                {isPDF && (
                  <>
                    <button onClick={() => setPdfPage((p) => Math.max(1, p - 1))} disabled={pdfPage <= 1} className="px-2 py-1 border rounded disabled:opacity-50" title="Prev Page (↑)">↑ Page</button>
                    <span className="text-sm px-1">Page {pdfPage} / {pdfPages ?? "…"}</span>
                    <button onClick={() => setPdfPage((p) => (pdfPages ? Math.min(pdfPages, p + 1) : p))} disabled={pdfPage >= (pdfPages || 1)} className="px-2 py-1 border rounded disabled:opacity-50" title="Next Page (↓)">↓ Page</button>
                    <button onClick={() => { setPdfScale((s) => Math.min(4, s + 0.2)); setPdfFit("custom"); }} className="px-2 py-1 border rounded" title="Zoom In (+)">Zoom+</button>
                    <button onClick={() => { setPdfScale((s) => Math.max(0.4, s - 0.2)); setPdfFit("custom"); }} className="px-2 py-1 border rounded" title="Zoom Out (-)">Zoom–</button>
                    <button onClick={() => { setPdfRotation((r) => ((r + 90) % 360) as 0 | 90 | 180 | 270); setTimeout(() => applyPdfFit(pdfFit), 0); }} className="px-2 py-1 border rounded" title="Rotate (R)">Rotate</button>
                    <button onClick={() => applyPdfFit("width")} className={`px-2 py-1 border rounded ${pdfFit === "width" ? "bg-gray-200" : ""}`} title="Fit Width (W)">Fit W</button>
                    <button onClick={() => applyPdfFit("height")} className={`px-2 py-1 border rounded ${pdfFit === "height" ? "bg-gray-200" : ""}`} title="Fit Height (H)">Fit H</button>
                    <button onClick={() => setPdfFit("custom")} className={`px-2 py-1 border rounded ${pdfFit === "custom" ? "bg-gray-200" : ""}`} title="Custom (C)">Custom</button>
                    <button onClick={() => { const w = window.open(previewDoc.url!, "_blank"); setTimeout(() => w?.print(), 300); }} className="px-2 py-1 border rounded" title="Print (P)">Print</button>
                  </>
                )}

                {/* Image controls */}
                {isImage && (
                  <>
                    <button onClick={() => { setImgScale((s) => Math.min(10, +(s + 0.1).toFixed(2))); setImgFit("custom"); }} className="px-2 py-1 border rounded" title="Zoom In (+)">Zoom+</button>
                    <button onClick={() => { setImgScale((s) => Math.max(0.1, +(s - 0.1).toFixed(2))); setImgFit("custom"); }} className="px-2 py-1 border rounded" title="Zoom Out (-)">Zoom–</button>
                    <button onClick={() => applyImgFit("width")} className={`px-2 py-1 border rounded ${imgFit === "width" ? "bg-gray-200" : ""}`} title="Fit Width (W)">Fit W</button>
                    <button onClick={() => applyImgFit("height")} className={`px-2 py-1 border rounded ${imgFit === "height" ? "bg-gray-200" : ""}`} title="Fit Height (H)">Fit H</button>
                    <button onClick={resetImage} className="px-2 py-1 border rounded" title="Reset (0)">Reset</button>
                    <span className="text-sm px-1">Drag to pan • Ctrl+Wheel to zoom • Dbl-click toggle</span>
                  </>
                )}

                {/* Text controls */}
                {isText && (
                  <>
                    <button onClick={() => setTextFont((f) => Math.min(40, f + 2))} className="px-2 py-1 border rounded" title="Font Bigger (+)">A+</button>
                    <button onClick={() => setTextFont((f) => Math.max(10, f - 2))} className="px-2 py-1 border rounded" title="Font Smaller (-)">A–</button>
                    <button onClick={() => setTextWrap((w) => (w === "wrap" ? "nowrap" : "wrap"))} className="px-2 py-1 border rounded" title="Toggle Wrap (W)">{textWrap === "wrap" ? "No-Wrap" : "Wrap"}</button>
                    <button onClick={resetText} className="px-2 py-1 border rounded" title="Reset (0)">Reset</button>
                  </>
                )}

                {/* Common controls */}
                <button onClick={() => setFullscreen((v) => !v)} className="px-2 py-1 border rounded">{fullscreen ? "Exit Fullscreen" : "Fullscreen"}</button>
                <a href={previewDoc.url || "#"} download className="px-2 py-1 border rounded">Download</a>
                <button onClick={() => saveOffline(previewDoc)} className="px-2 py-1 border rounded">Save Offline</button>
                <button onClick={closePreview} className="px-2 py-1 rounded bg-red-600 text-white" title="Esc">Close</button>
              </div>
            </div>

            {/* Content area */}
            <div ref={containerRef} className="flex-1 overflow-hidden p-2" onWheel={onContainerWheel}>
              {/* PDF viewer with thumbnails + main page */}
              {isPDF && (
                <div className="w-full h-full flex overflow-hidden">
                  {/* Thumbnails */}
                  <div className="w-36 overflow-y-auto border-r p-2 bg-gray-50 dark:bg-gray-800">
                    {pdfPages && previewDoc.url && (
                      <Document file={previewDoc.url}>
                        {Array.from(new Array(pdfPages), (_, i) => (
                          <div
                            key={`thumb-${i + 1}`}
                            className={`mb-2 cursor-pointer border ${pdfPage === i + 1 ? "border-blue-500" : ""}`}
                            onClick={() => setPdfPage(i + 1)}
                            title={`Page ${i + 1}`}
                          >
                            <Page
                              pageNumber={i + 1}
                              width={120}
                              scale={0.3}
                              renderTextLayer={false}
                              renderAnnotationLayer={false}
                            />
                          </div>
                        ))}
                      </Document>
                    )}
                  </div>
                  {/* Main PDF pane */}
                  <div className="flex-1 overflow-auto flex justify-center items-start">
                    {previewDoc.url && (
                      <Document file={previewDoc.url} onLoadSuccess={onPdfLoadSuccess} className="flex justify-center">
                        <Page
                          pageNumber={pdfPage}
                          scale={pdfScale}
                          rotate={pdfRotation}
                          renderTextLayer
                          renderAnnotationLayer
                        />
                      </Document>
                    )}
                  </div>
                </div>
              )}

              {/* Image viewer with zoom/pan */}
              {isImage && previewDoc.url && (
                <div
                  className="w-full h-full overflow-hidden relative bg-gray-50 dark:bg-gray-800"
                  onMouseMove={onImgMouseMove}
                  onMouseUp={onImgMouseUp}
                  onMouseLeave={onImgMouseUp}
                >
                  <img
                    src={previewDoc.url}
                    alt={previewDoc.title}
                    onLoad={onImageLoad}
                    onMouseDown={onImgMouseDown}
                    onDoubleClick={onImageDblClick}
                    draggable={false}
                    style={{
                      transform: `translate(${imgPos.x}px, ${imgPos.y}px) scale(${imgScale})`,
                      transformOrigin: "0 0",
                      cursor: imgDragging ? "grabbing" : "grab",
                      userSelect: "none",
                      maxWidth: "none",
                      maxHeight: "none",
                    }}
                  />
                </div>
              )}

              {/* Text / notes viewer */}
              {isText && (
                <div className="w-full h-full overflow-auto">
                  <pre
                    className={`p-4 rounded bg-gray-50 dark:bg-gray-800 ${textWrap === "wrap" ? "whitespace-pre-wrap" : "whitespace-pre"}`}
                    style={{ fontSize: `${textFont}px`, lineHeight: "1.5" }}
                  >
                    {textContent}
                  </pre>
                </div>
              )}

              {/* Office viewers */}
              {isPPT && previewDoc.url && (
                <iframe
                  src={`https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(previewDoc.url)}`}
                  className="w-full h-full"
                  title="PPT Viewer"
                />
              )}
              {isWord && previewDoc.url && (
                <iframe
                  src={`https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(previewDoc.url)}`}
                  className="w-full h-full"
                  title="Word Viewer"
                />
              )}

              {/* Fallback */}
              {!isPDF && !isImage && !isText && !isPPT && !isWord && (
                <p className="text-center mt-10">Preview not supported. Please download.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}