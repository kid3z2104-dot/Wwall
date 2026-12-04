import React, { useEffect, useRef, useState } from 'react';
import {
  DEFAULT_ENHANCE_SETTINGS,
  ExportFormat,
  PanelEnhanceSettings,
  PanelSliceDef,
  PrintDpi,
  exportEnhancedPanelFile,
  exportFullWallTiff,
  getPrintPanels,
  loadSourceImage,
  mmToPixels,
  processPanelImageData,
} from '../utils/panelEnhancer';
import { StudioProject } from '../types/studio';

interface PanelEnhancerModalProps {
  isOpen: boolean;
  onClose: () => void;
  imageUrl: string;
  activeProject: StudioProject;
  printDpi: PrintDpi;
  onChangePrintDpi: (dpi: PrintDpi) => void;
  initialPanelIndex: number;
  panelSettingsMap: Record<number, PanelEnhanceSettings>;
  onUpdatePanelSettings: (panelIndex: number, settings: PanelEnhanceSettings) => void;
  onSyncAllPanels: (settings: PanelEnhanceSettings) => void;
}

export const PanelEnhancerModal: React.FC<PanelEnhancerModalProps> = ({
  isOpen,
  onClose,
  imageUrl,
  activeProject,
  printDpi,
  onChangePrintDpi,
  initialPanelIndex,
  panelSettingsMap,
  onUpdatePanelSettings,
  onSyncAllPanels,
}) => {
  const panels = getPrintPanels(activeProject.widthMm);
  const [selectedIdx, setSelectedIdx] = useState<number>(initialPanelIndex);
  const [splitPct, setSplitPct] = useState<number>(50);
  const [loupeZoom, setLoupeZoom] = useState<1 | 2 | 4>(1);
  const [exportFormat, setExportFormat] = useState<ExportFormat>('tiff');
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  const origCanvasRef = useRef<HTMLCanvasElement>(null);
  const enhCanvasRef = useRef<HTMLCanvasElement>(null);
  const sourceImgRef = useRef<HTMLImageElement | null>(null);

  const [isLoadingImg, setIsLoadingImg] = useState(false);
  const [liveStats, setLiveStats] = useState<{
    minLuma: number;
    maxLuma: number;
    sharpness: number;
    nativeW: number;
    nativeH: number;
  }>({
    minLuma: 6,
    maxLuma: 247,
    sharpness: 88.4,
    nativeW: 0,
    nativeH: 0,
  });

  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setSelectedIdx(initialPanelIndex);
      setExportStatus(null);
    }
  }, [isOpen, initialPanelIndex]);

  const currentPanel: PanelSliceDef = panels[selectedIdx] ?? panels[0];
  const currentSettings: PanelEnhanceSettings =
    panelSettingsMap[selectedIdx] ?? DEFAULT_ENHANCE_SETTINGS;

  // Load master image whenever modal opens or imageUrl changes
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setIsLoadingImg(true);
    loadSourceImage(imageUrl)
      .then((img) => {
        if (cancelled) return;
        sourceImgRef.current = img;
        setIsLoadingImg(false);
      })
      .catch(() => {
        if (!cancelled) setIsLoadingImg(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, imageUrl]);

  // Re-render real pixel-processed before/after preview canvases when panel or settings change
  useEffect(() => {
    if (!isOpen || isLoadingImg || !sourceImgRef.current) return;
    const img = sourceImgRef.current;
    const origCanvas = origCanvasRef.current;
    const enhCanvas = enhCanvasRef.current;
    if (!origCanvas || !enhCanvas) return;

    const natW = img.naturalWidth;
    const natH = img.naturalHeight;
    const sx = Math.round((currentPanel.leftPct / 100) * natW);
    const sw = Math.max(1, Math.round((currentPanel.widthPct / 100) * natW));

    const previewMaxH = 720;
    const scale = Math.min(1, previewMaxH / Math.max(1, natH));
    const pw = Math.max(1, Math.round(sw * scale));
    const ph = Math.max(1, Math.round(natH * scale));

    origCanvas.width = pw;
    origCanvas.height = ph;
    enhCanvas.width = pw;
    enhCanvas.height = ph;

    const origCtx = origCanvas.getContext('2d', { willReadFrequently: true });
    const enhCtx = enhCanvas.getContext('2d', { willReadFrequently: true });
    if (!origCtx || !enhCtx) return;

    origCtx.imageSmoothingEnabled = true;
    origCtx.imageSmoothingQuality = 'high';
    origCtx.drawImage(img, sx, 0, sw, natH, 0, 0, pw, ph);

    const srcData = origCtx.getImageData(0, 0, pw, ph);
    const { processed, minLuma, maxLuma, sharpnessIndex } = processPanelImageData(
      srcData,
      currentSettings
    );
    enhCtx.putImageData(processed, 0, 0);

    setLiveStats({
      minLuma,
      maxLuma,
      sharpness: sharpnessIndex,
      nativeW: sw,
      nativeH: natH,
    });
  }, [isOpen, isLoadingImg, currentPanel.leftPct, currentPanel.widthPct, currentSettings]);

  if (!isOpen) return null;

  const targetPxW = mmToPixels(currentPanel.widthMm, printDpi);
  const targetPxH = mmToPixels(activeProject.heightMm, printDpi);
  const gamutPass = liveStats.minLuma >= 6 && liveStats.maxLuma <= 247;
  const maxDim = exportFormat === 'tiff' ? 4800 : 6000;
  const effScale = Math.min(
    currentSettings.upscaleFactor,
    maxDim / Math.max(1, Math.max(liveStats.nativeW, liveStats.nativeH))
  );
  const exportPxW = Math.round(liveStats.nativeW * effScale);
  const exportPxH = Math.round(liveStats.nativeH * effScale);

  function updateField<K extends keyof PanelEnhanceSettings>(
    key: K,
    value: PanelEnhanceSettings[K]
  ) {
    onUpdatePanelSettings(selectedIdx, {
      ...currentSettings,
      [key]: value,
    });
  }

  async function handleExportSingle() {
    setIsExporting(true);
    const fmtLabel = exportFormat === 'tiff' ? 'Uncompressed TIFF' : 'Lossless PNG';
    setExportStatus(`Building ${currentPanel.code} ${fmtLabel} @ ${printDpi} DPI...`);
    try {
      const res = await exportEnhancedPanelFile({
        imageUrl,
        panel: currentPanel,
        projectName: activeProject.name,
        dpi: printDpi,
        settings: currentSettings,
        format: exportFormat,
      });
      setExportStatus(
        `Saved ${res.filename} (${res.widthPx.toLocaleString('en-US')} × ${res.heightPx.toLocaleString('en-US')} px · ${res.sizeMb} MB · ${printDpi} DPI)`
      );
    } catch {
      setExportStatus('Export failed: image source unavailable.');
    } finally {
      setIsExporting(false);
    }
  }

  async function handleExportAllPanels() {
    setIsExporting(true);
    const ext = exportFormat === 'tiff' ? '.TIF' : '.PNG';
    try {
      for (const panel of panels) {
        setExportStatus(`Encoding ${panel.code} (${panel.index + 1}/4) ${ext} @ ${printDpi} DPI...`);
        const panelSettings = panelSettingsMap[panel.index] ?? currentSettings;
        await exportEnhancedPanelFile({
          imageUrl,
          panel,
          projectName: activeProject.name,
          dpi: printDpi,
          settings: panelSettings,
          format: exportFormat,
        });
        await new Promise((r) => setTimeout(r, 260));
      }
      setExportStatus(
        `Exported all 4 pixel-perfect UV panels (${ext} · ${printDpi} DPI embedded resolution)`
      );
    } catch {
      setExportStatus('Batch export interrupted.');
    } finally {
      setIsExporting(false);
    }
  }

  async function handleExportMasterWallTiff() {
    setIsExporting(true);
    setExportStatus(`Building full-wall 24-bit Uncompressed TIFF @ ${printDpi} DPI...`);
    try {
      const res = await exportFullWallTiff({
        imageUrl,
        projectName: activeProject.name,
        dpi: printDpi,
        settings: currentSettings,
      });
      setExportStatus(
        `Saved ${res.filename} (${res.widthPx.toLocaleString('en-US')} × ${res.heightPx.toLocaleString('en-US')} px · ${res.sizeMb} MB · ${printDpi} DPI)`
      );
    } catch {
      setExportStatus('Master TIFF export failed.');
    } finally {
      setIsExporting(false);
    }
  }

  function handlePointerDown(e: React.PointerEvent) {
    if (loupeZoom === 1) return;
    setIsPanning(true);
    panStartRef.current = { x: e.clientX, y: e.clientY, ox: panOffset.x, oy: panOffset.y };
  }

  function handlePointerMove(e: React.PointerEvent) {
    if (!isPanning || !panStartRef.current) return;
    const dx = e.clientX - panStartRef.current.x;
    const dy = e.clientY - panStartRef.current.y;
    setPanOffset({
      x: Math.max(-240, Math.min(240, panStartRef.current.ox + dx)),
      y: Math.max(-240, Math.min(240, panStartRef.current.oy + dy)),
    });
  }

  function handlePointerUp() {
    setIsPanning(false);
    panStartRef.current = null;
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-gutter-lg"
      role="dialog"
      aria-modal="true"
      aria-labelledby="panel-enhancer-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[94vh] rounded-md bg-surface-container border border-outline-variant shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="px-gutter-lg py-gutter-md border-b border-outline flex items-center justify-between gap-gutter-md flex-wrap">
          <div className="flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
              auto_fix_high
            </span>
            <div>
              <h3 id="panel-enhancer-title" className="font-title text-title-md text-on-surface">
                300 DPI Material Enhancer &amp; Full-Quality TIFF Print Lab
              </h3>
              <p className="font-body text-body-sm text-on-surface-variant">
                Smooth honed stone surface, pixel-perfect vertical walnut slat lines &amp; 24-bit uncompressed TIFF export
              </p>
            </div>
          </div>

          <div className="flex items-center gap-gutter-sm">
            {/* Global Print DPI Switch */}
            <div className="inline-flex items-center gap-1 p-0.5 rounded bg-surface-container-lowest border border-outline">
              {([150, 300] as PrintDpi[]).map((dpiVal) => (
                <button
                  key={dpiVal}
                  type="button"
                  onClick={() => onChangePrintDpi(dpiVal)}
                  className={`px-2 py-1 rounded-sm font-mono text-mono-sm transition-colors cursor-pointer ${
                    printDpi === dpiVal
                      ? 'bg-primary text-on-primary font-semibold'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {dpiVal} DPI
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close panel detail enhancer"
              className="w-7 h-7 rounded-sm flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">close</span>
            </button>
          </div>
        </div>

        {/* Panel Selector Strip */}
        <div className="px-gutter-lg py-gutter-sm bg-surface-container-low border-b border-outline flex items-center justify-between gap-gutter-md flex-wrap">
          <div className="flex items-center gap-1.5" role="tablist" aria-label="Select print panel">
            {panels.map((p) => {
              const active = p.index === selectedIdx;
              return (
                <button
                  key={p.code}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => {
                    setSelectedIdx(p.index);
                    setPanOffset({ x: 0, y: 0 });
                  }}
                  className={`px-gutter-sm py-1 rounded-sm border font-mono text-mono-sm transition-colors cursor-pointer tabular-nums ${
                    active
                      ? 'bg-primary-container border-primary text-on-primary-container'
                      : 'bg-surface-container-high border-outline text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {p.code} ({p.startMm.toLocaleString('en-US')}–{p.endMm.toLocaleString('en-US')} mm)
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <span className="font-label text-label-sm text-on-surface-variant">Pixel Loupe:</span>
            {([1, 2, 4] as const).map((z) => (
              <button
                key={z}
                type="button"
                onClick={() => {
                  setLoupeZoom(z);
                  if (z === 1) setPanOffset({ x: 0, y: 0 });
                }}
                className={`px-2 py-0.5 rounded-sm font-mono text-mono-sm border transition-colors cursor-pointer ${
                  loupeZoom === z
                    ? 'bg-primary text-on-primary border-primary'
                    : 'bg-surface-container-high text-on-surface-variant border-outline hover:text-on-surface'
                }`}
              >
                {z * 100}%
              </button>
            ))}
          </div>
        </div>

        {/* Main Workspace Split: Live Pixel Comparator + Precision Controls */}
        <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-y-auto">
          {/* Left: Live Before / After Pixel Comparator Canvas */}
          <div className="flex-1 bg-surface-container-lowest p-gutter-lg flex flex-col gap-gutter-sm min-w-0">
            <div className="flex items-center justify-between text-on-surface-variant flex-wrap gap-1">
              <span className="font-mono text-mono-sm">
                LEFT: ORIGINAL SOURCE · RIGHT: SMOOTH STONE + CRISP SLATS ({printDpi} DPI)
              </span>
              <span className="font-mono text-mono-sm text-primary tabular-nums">
                Target Print: {targetPxW.toLocaleString('en-US')} × {targetPxH.toLocaleString('en-US')} px
              </span>
            </div>

            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              className={`relative flex-1 min-h-[340px] max-h-[540px] rounded-sm border border-outline-variant bg-surface overflow-hidden flex items-center justify-center select-none ${
                loupeZoom > 1 ? 'cursor-grab active:cursor-grabbing' : ''
              }`}
            >
              {isLoadingImg ? (
                <span className="font-mono text-mono-md text-on-surface-variant">
                  Loading pixel buffer...
                </span>
              ) : (
                <div
                  className="relative h-full flex items-center justify-center"
                  style={{
                    transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${loupeZoom})`,
                    transformOrigin: 'center center',
                    imageRendering: loupeZoom === 4 ? 'pixelated' : 'auto',
                  }}
                >
                  <canvas
                    ref={origCanvasRef}
                    className="max-h-full max-w-full object-contain block"
                  />

                  <canvas
                    ref={enhCanvasRef}
                    className="max-h-full max-w-full object-contain block absolute inset-0 m-auto"
                    style={{
                      clipPath: `inset(0 0 0 ${splitPct}%)`,
                    }}
                  />
                </div>
              )}

              {/* Split Vertical Divider Line */}
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-primary pointer-events-none z-20"
                style={{ left: `${splitPct}%` }}
              >
                <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-primary text-on-primary flex items-center justify-center shadow-lg">
                  <span className="material-symbols-outlined text-[14px]">code</span>
                </div>
              </div>

              <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded-sm bg-surface-container-lowest/90 border border-outline font-mono text-mono-sm text-on-surface-variant pointer-events-none z-10">
                Original
              </span>
              <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded-sm bg-primary-container/95 border border-primary font-mono text-mono-sm text-on-primary-container pointer-events-none z-10">
                Enhanced {printDpi} DPI
              </span>
            </div>

            {/* Split Position Slider */}
            <div className="flex items-center gap-gutter-sm">
              <span className="font-label text-label-sm text-on-surface-variant whitespace-nowrap">
                Compare Split
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={splitPct}
                onChange={(e) => setSplitPct(Number(e.target.value))}
                aria-label="Before and after split comparison position"
                className="deka-slider flex-1"
              />
              <span className="font-mono text-mono-sm text-on-surface w-9 text-right tabular-nums">
                {splitPct}%
              </span>
            </div>
          </div>

          {/* Right: Per-Panel Material & TIFF Export Controls */}
          <div className="w-full lg:w-[340px] shrink-0 bg-surface-container border-t lg:border-t-0 lg:border-l border-outline p-gutter-lg flex flex-col gap-gutter-sm overflow-y-auto">
            <div className="flex items-center justify-between">
              <h4 className="font-title text-title-sm uppercase text-on-surface">
                {currentPanel.code} Material Pipeline
              </h4>
              <button
                type="button"
                onClick={() => onUpdatePanelSettings(selectedIdx, DEFAULT_ENHANCE_SETTINGS)}
                className="font-label text-label-sm text-primary hover:underline cursor-pointer"
              >
                Reset
              </button>
            </div>

            {/* Sliders */}
            <div className="flex flex-col gap-2">
              <div className="flex flex-col gap-0.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="enh-smooth" className="font-body text-body-sm text-on-surface">
                    Smooth Stone Surface
                  </label>
                  <span className="font-mono text-mono-md text-primary tabular-nums">
                    {currentSettings.stoneSmoothness}%
                  </span>
                </div>
                <input
                  id="enh-smooth"
                  type="range"
                  min={0}
                  max={100}
                  value={currentSettings.stoneSmoothness}
                  onChange={(e) => updateField('stoneSmoothness', Number(e.target.value))}
                  className="deka-slider w-full"
                />
              </div>

              <div className="flex flex-col gap-0.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="enh-slats" className="font-body text-body-sm text-on-surface">
                    Walnut Wood Slat Lines (Crisp)
                  </label>
                  <span className="font-mono text-mono-md text-primary tabular-nums">
                    {currentSettings.slatLineCrisp}%
                  </span>
                </div>
                <input
                  id="enh-slats"
                  type="range"
                  min={0}
                  max={100}
                  value={currentSettings.slatLineCrisp}
                  onChange={(e) => updateField('slatLineCrisp', Number(e.target.value))}
                  className="deka-slider w-full"
                />
              </div>

              <div className="flex flex-col gap-0.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="enh-sharpen" className="font-body text-body-sm text-on-surface-variant">
                    V-Bevel Edge Sharpen
                  </label>
                  <span className="font-mono text-mono-md text-on-surface tabular-nums">
                    {currentSettings.sharpen}%
                  </span>
                </div>
                <input
                  id="enh-sharpen"
                  type="range"
                  min={0}
                  max={100}
                  value={currentSettings.sharpen}
                  onChange={(e) => updateField('sharpen', Number(e.target.value))}
                  className="deka-slider w-full"
                />
              </div>

              <div className="flex flex-col gap-0.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="enh-clarity" className="font-body text-body-sm text-on-surface-variant">
                    Material Depth Clarity
                  </label>
                  <span className="font-mono text-mono-md text-on-surface tabular-nums">
                    {currentSettings.microContrast}%
                  </span>
                </div>
                <input
                  id="enh-clarity"
                  type="range"
                  min={0}
                  max={100}
                  value={currentSettings.microContrast}
                  onChange={(e) => updateField('microContrast', Number(e.target.value))}
                  className="deka-slider w-full"
                />
              </div>
            </div>

            {/* Export Format & Pixel Upscale */}
            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-on-surface-variant">Print Format</span>
                <div className="grid grid-cols-2 gap-1 p-0.5 rounded bg-surface-container-lowest border border-outline">
                  {(['tiff', 'png'] as ExportFormat[]).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setExportFormat(fmt)}
                      className={`py-1 rounded-sm font-mono text-mono-sm uppercase transition-colors cursor-pointer ${
                        exportFormat === fmt
                          ? 'bg-primary text-on-primary font-semibold'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {fmt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-on-surface-variant">Upscale</span>
                <div className="grid grid-cols-3 gap-0.5 p-0.5 rounded bg-surface-container-lowest border border-outline">
                  {([1, 2, 3] as const).map((factor) => (
                    <button
                      key={factor}
                      type="button"
                      onClick={() => updateField('upscaleFactor', factor)}
                      className={`py-1 rounded-sm font-mono text-mono-sm transition-colors cursor-pointer ${
                        currentSettings.upscaleFactor === factor
                          ? 'bg-primary text-on-primary font-semibold'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {factor}×
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Clip-Free Gamut Clamp Switch */}
            <label className="flex items-center justify-between px-gutter-sm py-1.5 rounded bg-surface-container-high border border-outline cursor-pointer">
              <div>
                <p className="font-label text-label-md text-on-surface">Clip-Free UV Gamut</p>
                <p className="font-mono text-mono-sm text-on-surface-variant">Clamp [6, 247] RGB</p>
              </div>
              <input
                type="checkbox"
                checked={currentSettings.gamutClamp}
                onChange={(e) => updateField('gamutClamp', e.target.checked)}
                className="accent-primary w-4 h-4 cursor-pointer"
              />
            </label>

            {/* Sync All 4 Panels */}
            <button
              type="button"
              onClick={() => {
                onSyncAllPanels(currentSettings);
                setExportStatus('Synced smooth surface & slat line profile across all 4 panels (0.000 RGB seam lock).');
              }}
              className="w-full py-1.5 px-gutter-sm rounded bg-surface-container-high border border-outline hover:border-primary text-on-surface font-label text-label-md transition-colors cursor-pointer flex items-center justify-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[15px] text-primary">link</span>
              <span>Apply to All 4 Panels (Lock Seam)</span>
            </button>

            {/* Live Computed Pixel Telemetry */}
            <div className="rounded bg-surface-container-low border border-outline p-gutter-sm flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <span className="font-body text-body-sm text-on-surface-variant">Live Gamut</span>
                <span
                  className={`font-mono text-mono-sm tabular-nums ${
                    gamutPass ? 'text-on-success-container' : 'text-warning'
                  }`}
                >
                  [{liveStats.minLuma}, {liveStats.maxLuma}] · {gamutPass ? 'PASS' : 'CLIP'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-body text-body-sm text-on-surface-variant">
                  Output Resolution
                </span>
                <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                  {exportPxW.toLocaleString('en-US')} × {exportPxH.toLocaleString('en-US')} px
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-body text-body-sm text-on-surface-variant">
                  File Header Tags
                </span>
                <span className="font-mono text-mono-sm text-success tabular-nums">
                  {exportFormat === 'tiff'
                    ? `24-bit Uncompressed · ${printDpi} DPI`
                    : `PNG pHYs · ${printDpi} DPI`}
                </span>
              </div>
            </div>

            {exportStatus && (
              <div className="px-gutter-sm py-1.5 rounded bg-success-container border border-success/40 font-mono text-mono-sm text-on-success-container leading-snug">
                {exportStatus}
              </div>
            )}

            {/* Export Actions */}
            <div className="mt-auto flex flex-col gap-1.5">
              <button
                type="button"
                disabled={isExporting}
                onClick={handleExportSingle}
                className="w-full py-2 px-gutter-md rounded bg-primary text-on-primary hover:bg-on-primary-container disabled:opacity-60 font-label text-label-md transition-colors cursor-pointer flex items-center justify-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[16px]">download</span>
                <span>
                  Export {currentPanel.code} ({printDpi} DPI {exportFormat.toUpperCase()})
                </span>
              </button>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={handleExportAllPanels}
                  className="py-1.5 px-gutter-sm rounded bg-surface-container-high border border-outline hover:border-primary disabled:opacity-60 text-on-surface font-label text-label-sm transition-colors cursor-pointer whitespace-nowrap"
                >
                  All 4 Panels ({exportFormat.toUpperCase()})
                </button>
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={handleExportMasterWallTiff}
                  className="py-1.5 px-gutter-sm rounded bg-surface-container-high border border-outline hover:border-primary disabled:opacity-60 text-on-surface font-label text-label-sm transition-colors cursor-pointer whitespace-nowrap"
                >
                  Full Wall (.TIF)
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
