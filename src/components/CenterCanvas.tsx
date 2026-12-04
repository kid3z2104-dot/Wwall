import React, { useState, useRef, useEffect } from 'react';
import {
  DESIGN_PRESETS,
  PlacedRigItem,
  RIG_GEAR_CATALOG,
  StudioProject,
  ViewMode,
  WallLayer,
} from '../types/studio';
import {
  DEFAULT_ENHANCE_SETTINGS,
  PanelEnhanceSettings,
  PrintDpi,
  exportEnhancedPanelFile,
  getPrintPanels,
  mmToPixels,
} from '../utils/panelEnhancer';

interface CenterCanvasProps {
  activeProject: StudioProject;
  viewMode: ViewMode;
  focalLength: 18 | 20 | 24 | 28;
  distanceM: number;
  cameraHeightM: number;
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  showGuides: boolean;
  onToggleGuides: () => void;
  showSafeFrame: boolean;
  onToggleSafeFrame: () => void;
  showPanelCuts: boolean;
  onTogglePanelCuts: () => void;
  layers: WallLayer[];
  selectedLayerId: string;
  onSelectLayer: (id: string) => void;
  activePresetId: 1 | 2 | 3;
  placedGear: PlacedRigItem[];
  onDropGear: (gearId: string, xPct: number, yPct: number) => void;
  onMovePlacedGear: (instanceId: string, xPct: number, yPct: number) => void;
  onRemovePlacedGear: (instanceId: string) => void;
  printDpi: PrintDpi;
  panelSettingsMap: Record<number, PanelEnhanceSettings>;
  onOpenPanelEnhancer: (panelIndex: number) => void;
}

export const CenterCanvas: React.FC<CenterCanvasProps> = ({
  activeProject,
  viewMode,
  focalLength,
  distanceM,
  cameraHeightM,
  zoom,
  onZoomIn,
  onZoomOut,
  showGuides,
  onToggleGuides,
  showSafeFrame,
  onToggleSafeFrame,
  showPanelCuts,
  onTogglePanelCuts,
  layers,
  selectedLayerId,
  onSelectLayer,
  activePresetId,
  placedGear,
  onDropGear,
  onMovePlacedGear,
  onRemovePlacedGear,
  printDpi,
  panelSettingsMap,
  onOpenPanelEnhancer,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [draggingInstanceId, setDraggingInstanceId] = useState<string | null>(null);
  const [selectedPanelIdx, setSelectedPanelIdx] = useState<number>(1);
  const [printLayoutScope, setPrintLayoutScope] = useState<'single' | 'array'>('single');
  const [downloadingPanel, setDownloadingPanel] = useState<string | null>(null);
  const viewportRef = useRef<HTMLDivElement>(null);

  const activePreset = DESIGN_PRESETS.find((p) => p.id === activePresetId)!;

  useEffect(() => {
    setImgFailed(false);
  }, [activePreset.previewImage]);

  const isVisible = (zoneType: WallLayer['zoneType']) =>
    layers.find((l) => l.zoneType === zoneType)?.visible ?? true;

  const modeLabelMap: Record<ViewMode, string> = {
    elevation: `2D Architectural Elevation • ${activeProject.widthMm.toLocaleString('en-US')} × ${activeProject.heightMm.toLocaleString('en-US')} mm`,
    framing: `16:9 Broadcast Feed • Cam A (${focalLength}mm)`,
    floorplan: '3D Studio Floor Plan • Top-Down Rig',
    print:
      activeProject.bayCount > 1
        ? `UV Print Split • ${activeProject.bayCount} Bays (${(activeProject.totalArrayWidthMm / 1000).toFixed(3)} m) @ ${printDpi} DPI`
        : `Print Split Schedule • 4 Panels @ ${printDpi} DPI`,
  };

  // Calculate optical framing simulation scale relative to 24mm @ 3.0m
  const baselineWidthM = (36 / 24) * 3.0; // 4.5m
  const currentWidthM = (36 / focalLength) * distanceM;
  const opticalScale = Math.min(1.45, Math.max(0.72, baselineWidthM / currentWidthM));
  const combinedScale = (zoom / 100) * (viewMode === 'framing' ? opticalScale : 1);
  const verticalShiftPct = viewMode === 'framing' ? (cameraHeightM - 1.65) * 8 : 0;

  const printPanels = getPrintPanels(activeProject.widthMm);
  const singleBayPxW = mmToPixels(activeProject.widthMm, printDpi);
  const singleBayPxH = mmToPixels(activeProject.heightMm, printDpi);
  const totalArrayPxW = mmToPixels(activeProject.totalArrayWidthMm, printDpi);

  async function handleExportPanelCrop(panelIdx: number) {
    const panel = printPanels[panelIdx];
    if (!panel) return;
    setDownloadingPanel(panel.code);
    try {
      const settings = panelSettingsMap[panelIdx] ?? DEFAULT_ENHANCE_SETTINGS;
      await exportEnhancedPanelFile({
        imageUrl: activePreset.previewImage,
        panel,
        projectName: activeProject.name,
        dpi: printDpi,
        settings,
        format: 'tiff',
      });
    } catch {
      const a = document.createElement('a');
      a.href = activePreset.previewImage;
      a.download = `${activeProject.name}_${panel.code.replace(/\s+/g, '_')}_${printDpi}DPI.jpg`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } finally {
      setTimeout(() => setDownloadingPanel(null), 600);
    }
  }

  function getRelativePct(clientX: number, clientY: number) {
    if (!viewportRef.current) return { xPct: 50, yPct: 50 };
    const rect = viewportRef.current.getBoundingClientRect();
    const xPct = Math.min(95, Math.max(5, ((clientX - rect.left) / rect.width) * 100));
    const yPct = Math.min(95, Math.max(5, ((clientY - rect.top) / rect.height) * 100));
    return { xPct, yPct };
  }

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    setIsDragOver(true);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragOver(false);
    const { xPct, yPct } = getRelativePct(e.clientX, e.clientY);

    const movedId = e.dataTransfer.getData('application/deka-instance-id');
    if (movedId) {
      onMovePlacedGear(movedId, xPct, yPct);
      setDraggingInstanceId(null);
      return;
    }

    const gearId = e.dataTransfer.getData('application/deka-gear-id');
    if (gearId) {
      onDropGear(gearId, xPct, yPct);
    }
  }

  // Horizontal FOV degrees for Full Frame (36mm sensor width)
  const fovDeg = Math.round((2 * Math.atan(36 / (2 * focalLength)) * 180) / Math.PI);

  const getGearIcon = (gearId: string) =>
    RIG_GEAR_CATALOG.find((g) => g.id === gearId)?.iconName ?? 'devices';

  return (
    <main className="flex-1 bg-surface-container-lowest relative flex flex-col justify-between p-gutter-lg overflow-hidden min-w-0">
      {/* Canvas Header Meta Strip */}
      <div className="flex items-center justify-between gap-gutter-md mb-gutter-sm flex-wrap">
        <div className="flex items-center gap-gutter-sm flex-wrap">
          <span className="inline-flex items-center gap-1.5 px-gutter-sm py-0.5 rounded-sm bg-surface-container border border-outline">
            <span className="material-symbols-outlined text-[14px] text-primary" aria-hidden="true">
              {viewMode === 'elevation'
                ? 'architecture'
                : viewMode === 'floorplan'
                  ? 'view_in_ar'
                  : viewMode === 'print'
                    ? 'view_column'
                    : 'videocam'}
            </span>
            <span className="font-label text-label-sm text-on-surface whitespace-nowrap">
              {modeLabelMap[viewMode]}
            </span>
          </span>
          <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
            {activeProject.gridWidthMm.toLocaleString('en-US')} ×{' '}
            {activeProject.heightMm.toLocaleString('en-US')} mm Calibration Grid
          </span>
        </div>

        <div className="flex items-center gap-gutter-sm">
          <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
            REC 4K DCI • 25fps
          </span>
        </div>
      </div>

      {/* Architectural Rulers + 16:9 Viewport Container */}
      <div className="flex-1 flex items-center justify-center my-gutter-sm">
        <div className="w-full max-w-4xl flex flex-col">
          {/* Horizontal Millimeter Ruler (0 to 4,200 mm) */}
          <div className="flex items-end pl-10 pb-1">
            <div className="w-full flex items-end justify-between border-b border-outline-variant pb-1 px-1">
              <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">0</span>
              <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">900</span>
              <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">1,600</span>
              <span className="font-mono text-mono-sm text-primary tabular-nums">
                {Math.round(activeProject.gridWidthMm / 2).toLocaleString('en-US')}
              </span>
              <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">3,300</span>
              <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                {activeProject.gridWidthMm.toLocaleString('en-US')} mm
              </span>
            </div>
          </div>

          {/* Vertical Ruler + 16:9 Viewport */}
          <div className="flex items-stretch">
            {/* Vertical Millimeter Ruler (0 to 2,500 mm) */}
            <div className="w-10 pr-1.5 flex flex-col justify-between items-end border-r border-outline-variant py-1 shrink-0">
              <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                {activeProject.heightMm.toLocaleString('en-US')}
              </span>
              <span className="font-mono text-mono-sm text-warning tabular-nums">1,600</span>
              <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">1,200</span>
              <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">200</span>
              <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">0</span>
            </div>

            {/* 16:9 Viewport Frame */}
            <div
              ref={viewportRef}
              onDragOver={handleDragOver}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={handleDrop}
              className={`relative flex-1 aspect-video bg-surface-container overflow-hidden border rounded-sm transition-colors duration-100 ${
                isDragOver ? 'border-primary ring-1 ring-primary/50' : 'border-outline-variant'
              }`}
            >
              {/* MODE 1: 16:9 Broadcast Camera Framing */}
              {viewMode === 'framing' && (
                <>
                  <div
                    className="w-full h-full transition-transform duration-200 ease-out"
                    style={{
                      transform: `scale(${combinedScale.toFixed(3)}) translateY(${verticalShiftPct.toFixed(2)}%)`,
                    }}
                  >
                    {!imgFailed ? (
                      <img
                        src={activePreset.previewImage}
                        alt={
                          activePresetId === 3
                            ? '150 DPI UV wall design of V-beveled travertine stone with warm backlit LED channels and espresso walnut fluted slats'
                            : '16:9 broadcast camera preview of dark luxury livestream studio wall with travertine wave arch and walnut fluted wings'
                        }
                        referrerPolicy="no-referrer"
                        onError={() => setImgFailed(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-b from-surface-container-low via-surface-container to-surface-container-lowest flex flex-col items-center justify-center gap-2">
                        <span className="material-symbols-outlined text-[40px] text-primary">
                          panorama
                        </span>
                        <span className="font-label text-label-md text-on-surface">
                          {activePreset.label} — Broadcast Backdrop Preview
                        </span>
                      </div>
                    )}

                    {/* Layer visibility visual masks */}
                    {!isVisible('upper') && (
                      <div className="absolute top-0 left-0 right-0 h-[36%] bg-surface-container-lowest/85 border-b border-outline flex items-center justify-center">
                        <span className="font-mono text-mono-sm text-on-surface-variant">
                          Upper Matte Zone Hidden
                        </span>
                      </div>
                    )}
                    {!isVisible('floor') && (
                      <div className="absolute bottom-0 left-0 right-0 h-[8%] bg-surface-container-lowest/90 border-t border-outline" />
                    )}
                    {!isVisible('wave') && (
                      <div
                        className="absolute left-[18%] right-[18%] bg-surface-container-low/75 border border-dashed border-outline-variant rounded-sm flex items-center justify-center"
                        style={{ top: '14%', height: '72%' }}
                      >
                        <span className="font-mono text-mono-sm text-on-surface-variant">
                          Sculpted Travertine Stone Relief Hidden
                        </span>
                      </div>
                    )}
                    {!isVisible('flutes') && (
                      <>
                        <div className="absolute left-0 top-[14%] bottom-[8%] w-[24%] bg-surface-container-lowest/80" />
                        <div className="absolute right-0 top-[14%] bottom-[8%] w-[24%] bg-surface-container-lowest/80" />
                      </>
                    )}

                    {/* Preset indicator accent geometry for Opt 1 */}
                    {activePresetId === 1 && (
                      <div className="absolute inset-x-[26%] top-[34%] bottom-[12%] border-2 border-primary/50 pointer-events-none" />
                    )}
                  </div>

                  {/* Subtle Vignette Scrim for Overlay Readability */}
                  <div className="absolute inset-0 bg-gradient-to-t from-surface-container-lowest/60 via-transparent to-surface-container-lowest/30 pointer-events-none" />
                </>
              )}

              {/* MODE 2: 2D Architectural Elevation */}
              {viewMode === 'elevation' && (
                <div
                  className="w-full h-full bg-surface-container-lowest p-4 flex items-center justify-center transition-transform duration-200 ease-out"
                  style={{ transform: `scale(${zoom / 100})` }}
                >
                  <svg
                    viewBox="0 0 420 250"
                    className="w-full h-full border border-outline-variant bg-surface"
                    aria-label="2D Architectural Wall Elevation"
                  >
                    {/* Calibration grid lines */}
                    {[90, 210, 330].map((x) => (
                      <line
                        key={x}
                        x1={x}
                        y1={0}
                        x2={x}
                        y2={250}
                        stroke="#2A2D34"
                        strokeWidth="0.6"
                        strokeDasharray="3 3"
                      />
                    ))}
                    <line x1={0} y1={90} x2={420} y2={90} stroke="#2A2D34" strokeWidth="0.6" />
                    <line x1={0} y1={230} x2={420} y2={230} stroke="#2A2D34" strokeWidth="0.6" />

                    {/* Zone 1: Upper Matte Zone (>1,600 mm -> top 90 units) */}
                    {isVisible('upper') && (
                      <g
                        onClick={() => onSelectLayer('upper-matte')}
                        className="cursor-pointer"
                      >
                        <rect
                          x={10}
                          y={0}
                          width={400}
                          height={90}
                          fill="#121316"
                          stroke={selectedLayerId === 'upper-matte' ? '#C5A065' : '#2A2D34'}
                          strokeWidth={selectedLayerId === 'upper-matte' ? 1.5 : 0.7}
                        />
                        <text x={20} y={48} fill="#9CA3AF" fontSize="8" fontFamily="Source Code Pro">
                          UPPER MATTE ZONE (&gt;1,600 mm Charcoal Acoustic)
                        </text>
                      </g>
                    )}

                    {/* Zone 4: Left & Right Architectural Wings */}
                    {isVisible('wings') && (
                      <g onClick={() => onSelectLayer('arch-wings')} className="cursor-pointer">
                        <rect
                          x={10}
                          y={90}
                          width={140}
                          height={140}
                          fill="#22252B"
                          stroke={selectedLayerId === 'arch-wings' ? '#C5A065' : '#3A3E47'}
                          strokeWidth={selectedLayerId === 'arch-wings' ? 1.5 : 0.7}
                        />
                        <rect
                          x={270}
                          y={90}
                          width={140}
                          height={140}
                          fill="#22252B"
                          stroke={selectedLayerId === 'arch-wings' ? '#C5A065' : '#3A3E47'}
                          strokeWidth={selectedLayerId === 'arch-wings' ? 1.5 : 0.7}
                        />
                      </g>
                    )}

                    {/* Zone 5: Espresso Walnut Fluted Slats (16 half-round flutes per wing) */}
                    {isVisible('flutes') && (
                      <g onClick={() => onSelectLayer('walnut-flutes')} className="cursor-pointer">
                        {Array.from({ length: 16 }).map((_, idx) => (
                          <g key={`flute-l-${idx}`}>
                            <rect
                              x={16 + idx * 8.2}
                              y={94}
                              width={4.8}
                              height={132}
                              rx={1.5}
                              fill="#3D281D"
                              stroke={selectedLayerId === 'walnut-flutes' ? '#C5A065' : '#583A2A'}
                              strokeWidth="0.4"
                            />
                            <rect
                              x={276 + idx * 8.2}
                              y={94}
                              width={4.8}
                              height={132}
                              rx={1.5}
                              fill="#3D281D"
                              stroke={selectedLayerId === 'walnut-flutes' ? '#C5A065' : '#583A2A'}
                              strokeWidth="0.4"
                            />
                          </g>
                        ))}
                      </g>
                    )}

                    {/* Zone 2: MC Central Hero Zone */}
                    {isVisible('hero') && (
                      <g onClick={() => onSelectLayer('mc-hero')} className="cursor-pointer">
                        <rect
                          x={150}
                          y={90}
                          width={120}
                          height={140}
                          fill="#16181C"
                          stroke={selectedLayerId === 'mc-hero' ? '#C5A065' : '#3A3E47'}
                          strokeWidth={selectedLayerId === 'mc-hero' ? 1.5 : 0.7}
                        />
                        <text
                          x={210}
                          y={168}
                          textAnchor="middle"
                          fill="#9CA3AF"
                          fontSize="7"
                          fontFamily="Source Code Pro"
                        >
                          MC CENTRAL HERO (1,200 mm)
                        </text>
                      </g>
                    )}

                    {/* Zone 3: Sculpted Travertine Wave Ribbon / V-Bevel Stone Relief */}
                    {isVisible('wave') && (
                      <g onClick={() => onSelectLayer('wave-ribbon')} className="cursor-pointer">
                        {activePresetId === 2 && (
                          <path
                            d="M 10 112 Q 210 74 410 112 L 410 128 Q 210 92 10 128 Z"
                            fill="#C7B9A5"
                            stroke="#C5A065"
                            strokeWidth={selectedLayerId === 'wave-ribbon' ? 2 : 1.1}
                          />
                        )}
                        {activePresetId === 1 && (
                          <rect
                            x={142}
                            y={86}
                            width={136}
                            height={16}
                            rx={2}
                            fill="#C7B9A5"
                            stroke="#C5A065"
                            strokeWidth={selectedLayerId === 'wave-ribbon' ? 2 : 1.1}
                          />
                        )}
                        {activePresetId === 3 && (
                          <g>
                            {/* Faceted V-Bevel Stone Monolith matching 150 DPI UV Design */}
                            <polygon
                              points="44,34 376,34 316,230 104,230"
                              fill="#8E857B"
                              fillOpacity="0.92"
                              stroke={selectedLayerId === 'wave-ribbon' ? '#E8C082' : '#C5A065'}
                              strokeWidth={selectedLayerId === 'wave-ribbon' ? 1.8 : 1}
                            />
                            {/* Inner V-bevel illuminated LED channels */}
                            <line x1="108" y1="34" x2="178" y2="230" stroke="#F8D89C" strokeWidth="1.6" />
                            <line x1="312" y1="34" x2="242" y2="230" stroke="#F8D89C" strokeWidth="1.6" />
                            {/* Vertical stone panel joint lines */}
                            <line x1="178" y1="34" x2="178" y2="230" stroke="#2A2D34" strokeWidth="0.9" />
                            <line x1="242" y1="34" x2="242" y2="230" stroke="#2A2D34" strokeWidth="0.9" />
                            {/* Top & Bottom warm LED soffit wash */}
                            <line x1="44" y1="35" x2="376" y2="35" stroke="#F8D89C" strokeWidth="1.4" />
                            <line x1="104" y1="229" x2="176" y2="229" stroke="#F8D89C" strokeWidth="1.4" />
                            <line x1="244" y1="229" x2="316" y2="229" stroke="#F8D89C" strokeWidth="1.4" />
                            <text
                              x={210}
                              y={128}
                              textAnchor="middle"
                              fill="#121316"
                              fontSize="7"
                              fontWeight="600"
                              fontFamily="Source Code Pro"
                            >
                              V-BEVEL STONE + LED
                            </text>
                          </g>
                        )}
                      </g>
                    )}

                    {/* Zone 6: Faux-Floor Transition Strip (200mm) */}
                    {isVisible('floor') && (
                      <g onClick={() => onSelectLayer('floor-strip')} className="cursor-pointer">
                        <rect
                          x={10}
                          y={230}
                          width={400}
                          height={20}
                          fill="#0C0D0F"
                          stroke={selectedLayerId === 'floor-strip' ? '#C5A065' : '#2A2D34'}
                          strokeWidth={selectedLayerId === 'floor-strip' ? 1.5 : 0.7}
                        />
                        <text x={20} y={243} fill="#9CA3AF" fontSize="6.5" fontFamily="Source Code Pro">
                          200 mm FAUX-FLOOR TRANSITION STRIP
                        </text>
                      </g>
                    )}
                  </svg>
                </div>
              )}

              {/* MODE 3: 3D Studio Floor Plan */}
              {viewMode === 'floorplan' && (
                <div
                  className="w-full h-full bg-surface-container-lowest p-4 flex flex-col justify-between transition-transform duration-200 ease-out"
                  style={{ transform: `scale(${zoom / 100})` }}
                >
                  <div className="relative w-full h-full border border-outline-variant bg-surface rounded-sm overflow-hidden">
                    {/* Top Backdrop Wall Footprint */}
                    <div className="absolute top-3 left-[6%] right-[6%] h-6 bg-surface-container-high border border-primary/70 flex items-center justify-between px-3">
                      <span className="font-mono text-mono-sm text-on-surface">
                        DEKA Wall ({activeProject.widthMm.toLocaleString('en-US')} mm)
                      </span>
                      <span className="font-mono text-mono-sm text-primary">
                        {activePreset.label} · +{activePreset.waveDepthMm} mm relief
                      </span>
                    </div>

                    {/* Camera A FOV Cone dynamically reflecting focalLength & distanceM */}
                    {(() => {
                      const camTopPct = Math.min(86, Math.max(24, 16 + (distanceM / 5.0) * 68));
                      const halfSpreadPct = Math.min(44, Math.max(16, (fovDeg / 95) * 42));
                      return (
                        <svg
                          viewBox="0 0 100 100"
                          preserveAspectRatio="none"
                          className="absolute inset-0 w-full h-full pointer-events-none"
                        >
                          <polygon
                            points={`50,${camTopPct} ${50 - halfSpreadPct},9 ${50 + halfSpreadPct},9`}
                            fill="rgba(197, 160, 101, 0.14)"
                            stroke="#C5A065"
                            strokeWidth="0.35"
                            strokeDasharray="1.5 1.5"
                          />
                          {/* Distance measurement line */}
                          <line
                            x1="50"
                            y1="10"
                            x2="50"
                            y2={camTopPct}
                            stroke="#C5A065"
                            strokeWidth="0.3"
                          />
                        </svg>
                      );
                    })()}

                    {/* Camera Distance Label */}
                    <div
                      className="absolute left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-sm bg-surface-container-lowest/90 border border-primary/50 pointer-events-none"
                      style={{
                        top: `${Math.min(72, Math.max(22, 12 + (distanceM / 5.0) * 32))}%`,
                      }}
                    >
                      <span className="font-mono text-mono-sm text-primary tabular-nums">
                        {distanceM.toFixed(1)} m • {focalLength}mm ({fovDeg}° HFOV)
                      </span>
                    </div>

                    {/* Dynamic Cam A Icon at simulated distance */}
                    <div
                      className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none"
                      style={{
                        top: `${Math.min(86, Math.max(24, 16 + (distanceM / 5.0) * 68))}%`,
                      }}
                    >
                      <div className="px-2 py-1 rounded bg-primary text-on-primary flex items-center gap-1 shadow">
                        <span className="material-symbols-outlined text-[14px]">videocam</span>
                        <span className="font-mono text-mono-sm font-semibold">Cam A</span>
                      </div>
                    </div>

                    {/* Grid floor lines */}
                    <div
                      className="absolute inset-0 pointer-events-none opacity-20"
                      style={{
                        backgroundImage:
                          'linear-gradient(to right, #3A3E47 1px, transparent 1px), linear-gradient(to bottom, #3A3E47 1px, transparent 1px)',
                        backgroundSize: '40px 40px',
                      }}
                    />
                  </div>
                </div>
              )}

              {/* MODE 4: Print Split Schedule */}
              {viewMode === 'print' && (
                <div className="w-full h-full bg-surface-container-lowest p-3 flex flex-col gap-2.5">
                  {/* Top Print Run Switcher & Spec Summary */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="inline-flex items-center gap-1 p-0.5 rounded bg-surface-container border border-outline">
                      <button
                        type="button"
                        onClick={() => setPrintLayoutScope('single')}
                        className={`px-2 py-0.5 rounded-sm font-label text-label-sm transition-colors cursor-pointer ${
                          printLayoutScope === 'single'
                            ? 'bg-primary text-on-primary'
                            : 'text-on-surface-variant hover:text-on-surface'
                        }`}
                      >
                        Single Bay (4,200 mm · 4 Panels)
                      </button>
                      <button
                        type="button"
                        onClick={() => setPrintLayoutScope('array')}
                        className={`px-2 py-0.5 rounded-sm font-label text-label-sm transition-colors cursor-pointer ${
                          printLayoutScope === 'array'
                            ? 'bg-primary text-on-primary'
                            : 'text-on-surface-variant hover:text-on-surface'
                        }`}
                      >
                        {activeProject.bayCount > 1
                          ? `${activeProject.bayCount}-Bay UV Run (${(activeProject.totalArrayWidthMm / 1000).toFixed(3)} m)`
                          : '4-Bay UV Run (16.802 m)'}
                      </button>
                    </div>

                    <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                      {printLayoutScope === 'single'
                        ? `${singleBayPxW.toLocaleString('en-US')} × ${singleBayPxH.toLocaleString('en-US')} px · ${printDpi} DPI UV`
                        : `${totalArrayPxW.toLocaleString('en-US')} × ${singleBayPxH.toLocaleString('en-US')} px · ${activeProject.bayCount * 4} UV Sheets (${activeProject.totalArrayWidthMm.toLocaleString('en-US')} × ${activeProject.heightMm.toLocaleString('en-US')} mm)`}
                    </span>
                  </div>

                  {/* Single Bay: 4 Cropped UV Print Panels */}
                  {printLayoutScope === 'single' ? (
                    <div className="flex-1 grid grid-cols-4 gap-2 min-h-0">
                      {printPanels.map((panel, idx) => {
                        const pxW = mmToPixels(panel.widthMm, printDpi);
                        const pxH = singleBayPxH;
                        const isSelected = selectedPanelIdx === idx;
                        const bgSizeX = `${(100 / panel.widthPct) * 100}%`;
                        const bgPosX =
                          panel.widthPct < 100
                            ? `${(panel.leftPct / (100 - panel.widthPct)) * 100}%`
                            : '0%';
                        const pSettings = panelSettingsMap[idx] ?? DEFAULT_ENHANCE_SETTINGS;
                        return (
                          <div
                            key={panel.code}
                            onClick={() => setSelectedPanelIdx(idx)}
                            className={`relative rounded-sm border overflow-hidden flex flex-col justify-between p-2 text-left transition-colors duration-100 cursor-pointer ${
                              isSelected
                                ? 'border-primary ring-1 ring-primary/50'
                                : 'border-outline-variant hover:border-primary/60'
                            }`}
                          >
                            {/* Actual cropped UV artwork preview behind scrim */}
                            <div
                              className="absolute inset-0 bg-no-repeat"
                              style={{
                                backgroundImage: `url(${activePreset.previewImage})`,
                                backgroundSize: `${bgSizeX} 100%`,
                                backgroundPosition: `${bgPosX} center`,
                              }}
                              aria-hidden="true"
                            />
                            <div
                              className="absolute inset-0 bg-gradient-to-b from-surface-container-lowest/85 via-surface-container-lowest/30 to-surface-container-lowest/92"
                              aria-hidden="true"
                            />

                            <div className="relative z-10 flex items-center justify-between gap-1">
                              <span className="font-title text-title-sm text-on-surface">
                                {panel.code}
                              </span>
                              <span className="font-mono text-mono-sm text-success">
                                {printDpi} DPI
                              </span>
                            </div>

                            <div className="relative z-10 mt-auto flex flex-col gap-0.5">
                              <span className="font-mono text-mono-md text-primary tabular-nums">
                                {panel.startMm.toLocaleString('en-US')}–
                                {panel.endMm.toLocaleString('en-US')} mm
                              </span>
                              <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                                {pxW.toLocaleString('en-US')} × {pxH.toLocaleString('en-US')} px
                              </span>
                              <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                                Smooth {pSettings.stoneSmoothness}% · Slats {pSettings.slatLineCrisp}%
                              </span>
                              <div className="pt-1 mt-1 border-t border-outline/80 flex items-center justify-between gap-1">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onOpenPanelEnhancer(idx);
                                  }}
                                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-sm bg-primary-container/90 border border-primary/70 text-on-primary-container hover:bg-primary hover:text-on-primary transition-colors font-mono text-mono-sm cursor-pointer"
                                >
                                  <span className="material-symbols-outlined text-[12px]">
                                    auto_fix_high
                                  </span>
                                  <span>Enhance</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleExportPanelCrop(idx);
                                  }}
                                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-sm bg-surface-container-lowest/90 border border-outline-variant text-on-surface hover:border-primary hover:text-primary transition-colors font-mono text-mono-sm cursor-pointer"
                                >
                                  <span className="material-symbols-outlined text-[12px]">
                                    download
                                  </span>
                                  <span>{downloadingPanel === panel.code ? 'Saved' : 'TIFF'}</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    /* 4-Bay Continuous 16.802m UV Array Preview */
                    <div className="flex-1 flex flex-col justify-center gap-2 min-h-0">
                      <div className="grid grid-cols-4 gap-1 border border-primary/60 p-1.5 rounded-sm bg-surface-container">
                        {[0, 1, 2, 3].map((bayIdx) => {
                          const startMm = bayIdx * 4200 + (bayIdx > 0 ? bayIdx : 0);
                          const endMm = bayIdx === 3 ? 16802 : startMm + 4200;
                          return (
                            <div
                              key={bayIdx}
                              className="flex flex-col gap-1 border border-outline-variant rounded-sm overflow-hidden bg-surface-container-lowest"
                            >
                              <div className="relative aspect-[42/25] w-full overflow-hidden">
                                <img
                                  src={activePreset.previewImage}
                                  alt={`Bay ${bayIdx + 1} UV print module`}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                                {/* 4-panel cut marks per bay */}
                                <span className="absolute top-0 bottom-0 left-[21.4%] border-l border-dashed border-error/70" />
                                <span className="absolute top-0 bottom-0 left-[50%] border-l border-dashed border-error/70" />
                                <span className="absolute top-0 bottom-0 left-[78.6%] border-l border-dashed border-error/70" />
                              </div>
                              <div className="px-1.5 py-1 flex items-center justify-between">
                                <span className="font-title text-label-sm text-on-surface">
                                  Bay {bayIdx + 1}
                                </span>
                                <span className="font-mono text-mono-sm text-primary tabular-nums">
                                  {(startMm / 1000).toFixed(2)}–{(endMm / 1000).toFixed(2)}m
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <div className="px-2 py-1.5 rounded-sm bg-surface-container border border-outline flex items-center justify-between flex-wrap gap-2">
                        <span className="font-body text-body-sm text-on-surface-variant">
                          4× Replicated V-Bevel Stone + Walnut Flutes (4,200 × 2,500 mm per bay + 2 mm joint tolerance)
                        </span>
                        <span className="font-mono text-mono-sm text-success tabular-nums">
                          Total 16,802 × 2,500 mm · 16 Panels @ {printDpi} DPI
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Placed Rig Gear Pins (Rendered across Framing & Floor Plan modes) */}
              {(viewMode === 'framing' || viewMode === 'floorplan') &&
                placedGear.map((item) => (
                  <div
                    key={item.instanceId}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('application/deka-instance-id', item.instanceId);
                      setDraggingInstanceId(item.instanceId);
                    }}
                    onDragEnd={() => setDraggingInstanceId(null)}
                    style={{ left: `${item.xPct}%`, top: `${item.yPct}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 group cursor-grab active:cursor-grabbing ${
                      draggingInstanceId === item.instanceId ? 'opacity-60' : ''
                    }`}
                  >
                    <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-sm bg-surface-container-lowest/90 border border-primary text-on-surface shadow-md">
                      <span className="material-symbols-outlined text-[13px] text-primary">
                        {getGearIcon(item.gearId)}
                      </span>
                      <span className="font-mono text-mono-sm whitespace-nowrap">{item.name}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemovePlacedGear(item.instanceId);
                        }}
                        aria-label={`Remove ${item.name}`}
                        className="ml-0.5 text-on-surface-variant hover:text-error cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[12px]">close</span>
                      </button>
                    </div>
                  </div>
                ))}

              {/* Overlay 1: Red/Amber Dashed Line at 1,600 mm (36% from top) & Safe Zone */}
              {showGuides && viewMode !== 'print' && (
                <div className="absolute inset-0 pointer-events-none">
                  <div
                    className="absolute left-0 right-0 border-t-2 border-dashed border-warning flex justify-end pr-gutter-sm"
                    style={{ top: '36%' }}
                  >
                    <span className="font-mono text-mono-sm bg-surface-container-lowest/90 text-warning px-1.5 py-0.5 rounded-sm -mt-3 border border-warning/40">
                      1,600 mm — Max Relief Height / Camera Top Crop
                    </span>
                  </div>

                  {/* Center Crosshair & MC Head & Shoulders Safe Zone */}
                  <div
                    className="absolute border border-dashed border-primary/90 bg-primary/10 rounded-sm flex flex-col items-center justify-end p-1"
                    style={{ left: '43%', width: '14%', top: '14%', height: '28%' }}
                  >
                    <div className="w-3 h-3 relative mb-auto mt-auto">
                      <span className="absolute left-1/2 top-0 bottom-0 w-px bg-primary" />
                      <span className="absolute top-1/2 left-0 right-0 h-px bg-primary" />
                    </div>
                  </div>
                  <div className="absolute left-1/2 -translate-x-1/2" style={{ top: '43%' }}>
                    <span className="font-mono text-mono-sm bg-surface-container-lowest/90 text-on-primary-container px-2 py-0.5 rounded-sm border border-primary/50 whitespace-nowrap">
                      MC Head &amp; Shoulders Safe Zone: 45–55% X, 11–38% Y
                    </span>
                  </div>
                </div>
              )}

              {/* Overlay 2: 16:9 Camera Safe Frame Brackets */}
              {showSafeFrame && viewMode !== 'print' && (
                <div className="absolute inset-4 border border-on-surface/30 pointer-events-none">
                  <span className="absolute -top-px -left-px w-3 h-3 border-t-2 border-l-2 border-primary" />
                  <span className="absolute -top-px -right-px w-3 h-3 border-t-2 border-r-2 border-primary" />
                  <span className="absolute -bottom-px -left-px w-3 h-3 border-b-2 border-l-2 border-primary" />
                  <span className="absolute -bottom-px -right-px w-3 h-3 border-b-2 border-r-2 border-primary" />
                </div>
              )}

              {/* Overlay 3: Print Panel Cuts (900 / 2,100 / 3,300 mm) */}
              {showPanelCuts && viewMode !== 'print' && (
                <div className="absolute inset-0 pointer-events-none">
                  <div
                    className="absolute top-0 bottom-0 border-l border-dashed border-error/80 pl-1 pt-1"
                    style={{ left: '21.4%' }}
                  >
                    <span className="font-mono text-mono-sm bg-surface-container-lowest/90 text-error px-1 py-0.5 rounded-sm inline-block">
                      900 mm
                    </span>
                  </div>
                  <div
                    className="absolute top-0 bottom-0 border-l border-dashed border-error/80 pl-1 pt-1"
                    style={{ left: '50%' }}
                  >
                    <span className="font-mono text-mono-sm bg-surface-container-lowest/90 text-error px-1 py-0.5 rounded-sm inline-block">
                      2,100 mm
                    </span>
                  </div>
                  <div
                    className="absolute top-0 bottom-0 border-l border-dashed border-error/80 pl-1 pt-1"
                    style={{ left: '78.6%' }}
                  >
                    <span className="font-mono text-mono-sm bg-surface-container-lowest/90 text-error px-1 py-0.5 rounded-sm inline-block">
                      3,300 mm
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Floating Toolbar inside Canvas */}
      <div className="flex justify-center pt-gutter-sm">
        <div className="inline-flex flex-wrap items-center gap-gutter-xs p-1.5 rounded-md bg-surface-container border border-outline shadow-lg">
          {/* Zoom Controls */}
          <div className="flex items-center gap-1 pr-gutter-sm border-r border-outline">
            <button
              type="button"
              onClick={onZoomOut}
              aria-label="Zoom out"
              className="w-7 h-7 rounded-sm flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                remove
              </span>
            </button>
            <span className="font-mono text-mono-md text-on-surface px-1.5 tabular-nums">
              {zoom}%
            </span>
            <button
              type="button"
              onClick={onZoomIn}
              aria-label="Zoom in"
              className="w-7 h-7 rounded-sm flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                add
              </span>
            </button>
          </div>

          {/* Toggle Grid/Guides */}
          <button
            type="button"
            aria-pressed={showGuides}
            onClick={onToggleGuides}
            className={`inline-flex items-center gap-1.5 px-gutter-sm py-1 rounded-sm border transition-colors duration-100 whitespace-nowrap cursor-pointer ${
              showGuides
                ? 'bg-primary-container text-on-primary-container border-primary/50'
                : 'bg-surface-container-high text-on-surface-variant border-outline hover:text-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              grid_on
            </span>
            <span className="font-label text-label-md">Grid / Guides</span>
          </button>

          {/* Toggle Camera Safe Frame (16:9) */}
          <button
            type="button"
            aria-pressed={showSafeFrame}
            onClick={onToggleSafeFrame}
            className={`inline-flex items-center gap-1.5 px-gutter-sm py-1 rounded-sm border transition-colors duration-100 whitespace-nowrap cursor-pointer ${
              showSafeFrame
                ? 'bg-primary-container text-on-primary-container border-primary/50'
                : 'bg-surface-container-high text-on-surface-variant border-outline hover:text-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              crop_16_9
            </span>
            <span className="font-label text-label-md">Camera Safe Frame (16:9)</span>
          </button>

          {/* Toggle Print Panel Cuts */}
          <button
            type="button"
            aria-pressed={showPanelCuts}
            onClick={onTogglePanelCuts}
            className={`inline-flex items-center gap-1.5 px-gutter-sm py-1 rounded-sm border transition-colors duration-100 whitespace-nowrap cursor-pointer ${
              showPanelCuts
                ? 'bg-primary-container text-on-primary-container border-primary/50'
                : 'bg-surface-container-high text-on-surface-variant border-outline hover:text-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              content_cut
            </span>
            <span className="font-label text-label-md">
              Print Panel Cuts (900 / 2,100 / 3,300 mm)
            </span>
          </button>
        </div>
      </div>
    </main>
  );
};
