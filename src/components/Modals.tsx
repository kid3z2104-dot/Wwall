import React, { useState } from 'react';
import {
  DESIGN_PRESETS,
  MATERIAL_SWATCHES,
  PlacedRigItem,
  SeamCheckResult,
  StudioProject,
  WallLayer,
} from '../types/studio';
import {
  DEFAULT_ENHANCE_SETTINGS,
  PanelEnhanceSettings,
  PrintDpi,
  exportEnhancedPanelFile,
  exportFullWallTiff,
  getPrintPanels,
  mmToPixels,
} from '../utils/panelEnhancer';

interface VerifySeamModalProps {
  isOpen: boolean;
  onClose: () => void;
  seamChecks: SeamCheckResult[];
  onRunVerification: () => void;
  activePresetId: 1 | 2 | 3;
  printDpi: PrintDpi;
}

export const VerifySeamModal: React.FC<VerifySeamModalProps> = ({
  isOpen,
  onClose,
  seamChecks,
  onRunVerification,
  activePresetId,
  printDpi,
}) => {
  if (!isOpen) return null;

  const preset = DESIGN_PRESETS.find((p) => p.id === activePresetId);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-gutter-lg"
      role="dialog"
      aria-modal="true"
      aria-labelledby="verify-seam-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-md bg-surface-container border border-outline-variant shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-gutter-lg py-gutter-md border-b border-outline flex items-center justify-between">
          <div className="flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
              verified
            </span>
            <h3 id="verify-seam-title" className="font-title text-title-md text-on-surface">
              Seam Continuity &amp; Gamut Verification
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close seam verification dialog"
            className="w-7 h-7 rounded-sm flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        <div className="p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between px-gutter-sm py-gutter-xs rounded bg-surface-container-low border border-outline">
            <span className="font-body text-body-sm text-on-surface-variant">Active Geometry</span>
            <span className="font-mono text-mono-md text-on-surface">{preset?.label}</span>
          </div>

          <div className="border border-outline rounded overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-container-low border-b border-outline">
                  <th className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-on-surface-variant">
                    Panel Seam
                  </th>
                  <th className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-on-surface-variant">
                    Gamut
                  </th>
                  <th className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-on-surface-variant text-right">
                    Delta RGB
                  </th>
                  <th className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-on-surface-variant text-right">
                    Result
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {seamChecks.map((row) => (
                  <tr key={row.cutMm} className="bg-surface-container-high">
                    <td className="px-gutter-sm py-gutter-sm font-mono text-mono-md text-on-surface tabular-nums">
                      {row.label} ({row.cutMm.toLocaleString('en-US')} mm)
                    </td>
                    <td className="px-gutter-sm py-gutter-sm font-mono text-mono-sm text-on-surface-variant tabular-nums">
                      {row.gamutRange}
                    </td>
                    <td className="px-gutter-sm py-gutter-sm font-mono text-mono-md text-on-surface text-right tabular-nums">
                      {row.deltaRgb.toFixed(3)}
                    </td>
                    <td className="px-gutter-sm py-gutter-sm text-right">
                      <span className="font-label text-label-sm px-gutter-sm py-0.5 rounded-sm bg-success-container text-on-success-container font-semibold">
                        {row.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-end gap-gutter-sm pt-gutter-xs">
            <button
              type="button"
              onClick={onRunVerification}
              className="px-gutter-md py-1.5 rounded bg-surface-container-high border border-outline hover:border-outline-variant font-label text-label-md text-on-surface cursor-pointer"
            >
              Re-sample {printDpi} DPI Edges
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-gutter-md py-1.5 rounded bg-primary text-on-primary hover:bg-on-primary-container font-label text-label-md cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeProject: StudioProject;
  activePresetId: 1 | 2 | 3;
  focalLength: 18 | 20 | 24 | 28;
  distanceM: number;
  cameraHeightM: number;
  layers: WallLayer[];
  placedGear: PlacedRigItem[];
  printDpi: PrintDpi;
  panelSettingsMap: Record<number, PanelEnhanceSettings>;
}

export const ExportPackageModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  activeProject,
  activePresetId,
  focalLength,
  distanceM,
  cameraHeightM,
  layers,
  placedGear,
  printDpi,
  panelSettingsMap,
}) => {
  const [downloadedFile, setDownloadedFile] = useState<string | null>(null);
  const [isBatchExporting, setIsBatchExporting] = useState<boolean>(false);

  if (!isOpen) return null;

  const preset = DESIGN_PRESETS.find((p) => p.id === activePresetId)!;

  function triggerDownload(filename: string, content: string, mimeType: string) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setDownloadedFile(filename);
  }

  function handleDownloadSvgCad() {
    const isVBevel = activePresetId === 3;
    const centerGeometry = isVBevel
      ? `<polygon points="440,340 ${activeProject.widthMm - 440},340 ${activeProject.widthMm - 1040},${activeProject.heightMm - 200} 1040,${activeProject.heightMm - 200}" fill="#8E857B" stroke="#C5A065" stroke-width="8"/>
  <line x1="1080" y1="340" x2="1780" y2="${activeProject.heightMm - 200}" stroke="#F8D89C" stroke-width="14"/>
  <line x1="${activeProject.widthMm - 1080}" y1="340" x2="${activeProject.widthMm - 1780}" y2="${activeProject.heightMm - 200}" stroke="#F8D89C" stroke-width="14"/>`
      : `<path d="M 0 1100 Q ${activeProject.widthMm / 2} 820 ${activeProject.widthMm} 1100 L ${activeProject.widthMm} 1240 Q ${activeProject.widthMm / 2} 960 0 1240 Z" fill="#C7B9A5" stroke="#C5A065" stroke-width="8"/>`;

    const svgContent = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${activeProject.widthMm} ${activeProject.heightMm}" width="${activeProject.widthMm}" height="${activeProject.heightMm}">
  <rect width="100%" height="100%" fill="#121316"/>
  <rect x="0" y="0" width="${activeProject.widthMm}" height="340" fill="#0C0D0F" stroke="#2A2D34" stroke-width="4"/>
  <rect x="0" y="340" width="1400" height="${activeProject.heightMm - 540}" fill="#3D281D" stroke="#C5A065" stroke-width="4"/>
  <rect x="${activeProject.widthMm - 1400}" y="340" width="1400" height="${activeProject.heightMm - 540}" fill="#3D281D" stroke="#C5A065" stroke-width="4"/>
  ${centerGeometry}
  <rect x="0" y="${activeProject.heightMm - 200}" width="${activeProject.widthMm}" height="200" fill="#0C0D0F"/>
  <line x1="900" y1="0" x2="900" y2="${activeProject.heightMm}" stroke="#EF4444" stroke-dasharray="24 16" stroke-width="4"/>
  <line x1="2100" y1="0" x2="2100" y2="${activeProject.heightMm}" stroke="#EF4444" stroke-dasharray="24 16" stroke-width="4"/>
  <line x1="3300" y1="0" x2="3300" y2="${activeProject.heightMm}" stroke="#EF4444" stroke-dasharray="24 16" stroke-width="4"/>
</svg>`;
    triggerDownload(`${activeProject.name}_2D_Elevation.svg`, svgContent, 'image/svg+xml');
  }

  async function handleDownloadMasterWallTiff() {
    setIsBatchExporting(true);
    try {
      setDownloadedFile(`Building Full-Wall Uncompressed 24-bit TIFF @ ${printDpi} DPI...`);
      const settings = panelSettingsMap[1] ?? DEFAULT_ENHANCE_SETTINGS;
      const res = await exportFullWallTiff({
        imageUrl: preset.previewImage,
        projectName: activeProject.name,
        dpi: printDpi,
        settings,
      });
      setDownloadedFile(
        `Exported ${res.filename} (${res.widthPx.toLocaleString('en-US')} × ${res.heightPx.toLocaleString('en-US')} px · ${res.sizeMb} MB)`
      );
    } catch {
      setDownloadedFile('Failed to build Master TIFF file.');
    } finally {
      setIsBatchExporting(false);
    }
  }

  async function handleDownloadEnhancedPanelsSet() {
    setIsBatchExporting(true);
    try {
      const panels = getPrintPanels(activeProject.widthMm);
      for (const panel of panels) {
        setDownloadedFile(`Encoding ${panel.code} (${panel.index + 1}/4) .TIF @ ${printDpi} DPI...`);
        const settings = panelSettingsMap[panel.index] ?? DEFAULT_ENHANCE_SETTINGS;
        await exportEnhancedPanelFile({
          imageUrl: preset.previewImage,
          panel,
          projectName: activeProject.name,
          dpi: printDpi,
          settings,
          format: 'tiff',
        });
        await new Promise((r) => setTimeout(r, 250));
      }
      setDownloadedFile(
        `Exported all 4 enhanced uncompressed .TIF panels (${printDpi} DPI IFD tags embedded)`
      );
    } catch {
      setDownloadedFile('Failed to render TIFF tiles.');
    } finally {
      setIsBatchExporting(false);
    }
  }

  function handleDownloadJsonSpec() {
    const spec = {
      project: activeProject,
      preset,
      uvPrintRun: {
        dpi: printDpi,
        pixelsPerMeter: Math.round(printDpi / 0.0254),
        singleBayMm: `${activeProject.widthMm}x${activeProject.heightMm}`,
        singleBayTargetPx: `${mmToPixels(activeProject.widthMm, printDpi)}x${mmToPixels(activeProject.heightMm, printDpi)}`,
        bayCount: activeProject.bayCount,
        totalArrayWidthMm: activeProject.totalArrayWidthMm,
        totalArrayTargetPx: `${mmToPixels(activeProject.totalArrayWidthMm, printDpi)}x${mmToPixels(activeProject.heightMm, printDpi)}`,
        totalSheets: activeProject.bayCount * 4,
      },
      panelEnhancementProfiles: panelSettingsMap,
      cameraSimulation: {
        sensor: 'Full Frame (36x24mm)',
        focalLengthMm: focalLength,
        distanceToWallM: distanceM,
        cameraHeightM,
        capturedFrameM: {
          width: Number(((36 / focalLength) * distanceM).toFixed(2)),
          height: Number((((36 / focalLength) * distanceM) * (9 / 16)).toFixed(2)),
        },
      },
      layers: layers.map((l) => ({
        name: l.name,
        spec: l.elevationSpec,
        visible: l.visible,
        locked: l.locked,
      })),
      materialBom: MATERIAL_SWATCHES,
      placedRigItems: placedGear,
      printSplitScheduleDpi: printDpi,
    };
    triggerDownload(
      `${activeProject.name}_BOM_${printDpi}DPI_Spec.json`,
      JSON.stringify(spec, null, 2),
      'application/json'
    );
  }

  function handleDownloadCsvSchedule() {
    const pxH = mmToPixels(activeProject.heightMm, printDpi);
    const panelDefs = getPrintPanels(activeProject.widthMm);
    const header =
      'Bay,Panel,Global_Start_mm,Global_End_mm,Width_mm,Height_mm,DPI,Pixel_Width,Pixel_Height,Substrate';
    const lines: string[] = [header];
    for (let bay = 0; bay < activeProject.bayCount; bay++) {
      const bayOffset = bay * activeProject.widthMm + (bay > 0 ? Math.min(2, bay) : 0);
      for (const p of panelDefs) {
        const pxW = mmToPixels(p.widthMm, printDpi);
        lines.push(
          `Bay_${bay + 1},${p.code.replace(/\s+/g, '_')},${bayOffset + p.startMm},${bayOffset + p.endMm},${p.widthMm},${activeProject.heightMm},${printDpi},${pxW},${pxH},${p.substrate}`
        );
      }
    }
    triggerDownload(`${activeProject.name}_UV_Print_Split_${printDpi}DPI.csv`, lines.join('\n'), 'text/csv');
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-gutter-lg"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-package-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-md bg-surface-container border border-outline-variant shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-gutter-lg py-gutter-md border-b border-outline flex items-center justify-between">
          <div className="flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
              download
            </span>
            <h3 id="export-package-title" className="font-title text-title-md text-on-surface">
              Export Print &amp; CAD Package
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
            className="w-7 h-7 rounded-sm flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        <div className="p-gutter-lg flex flex-col gap-gutter-md">
          <div className="px-gutter-sm py-gutter-xs rounded bg-surface-container-low border border-outline flex items-center justify-between gap-2">
            <span className="font-mono text-mono-sm text-on-surface-variant truncate">
              {activeProject.name} · {preset.label}
              {activeProject.bayCount > 1
                ? ` · ${(activeProject.totalArrayWidthMm / 1000).toFixed(3)}m`
                : ''}
            </span>
            <span className="font-mono text-mono-sm text-success shrink-0">
              {printDpi} DPI UV Ready
            </span>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <button
              type="button"
              disabled={isBatchExporting}
              onClick={handleDownloadMasterWallTiff}
              className="flex items-center justify-between p-gutter-sm rounded bg-primary-container/70 border border-primary hover:bg-primary-container disabled:opacity-60 transition-colors duration-100 cursor-pointer"
            >
              <div className="text-left">
                <p className="font-label text-label-md text-on-primary-container">
                  Full Master Wall Print File (.TIF — {printDpi} DPI Uncompressed)
                </p>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Smooth honed stone + pixel-perfect vertical walnut slat lines (24-bit RGB TIFF)
                </p>
              </div>
              <span className="material-symbols-outlined text-[18px] text-primary">
                high_quality
              </span>
            </button>

            <button
              type="button"
              disabled={isBatchExporting}
              onClick={handleDownloadEnhancedPanelsSet}
              className="flex items-center justify-between p-gutter-sm rounded bg-surface-container-high border border-outline hover:border-primary disabled:opacity-60 transition-colors duration-100 cursor-pointer"
            >
              <div className="text-left">
                <p className="font-label text-label-md text-on-surface">
                  Export All 4 Split Panels (.TIF Set @ {printDpi} DPI)
                </p>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Seam-locked 0.000 RGB · Panel A/B/C/D uncompressed TIFF ready for UV RIP
                </p>
              </div>
              <span className="material-symbols-outlined text-[18px] text-primary">
                auto_fix_high
              </span>
            </button>

            <button
              type="button"
              onClick={handleDownloadCsvSchedule}
              className="flex items-center justify-between p-gutter-sm rounded bg-surface-container-high border border-outline hover:border-primary transition-colors duration-100 cursor-pointer"
            >
              <div className="text-left">
                <p className="font-label text-label-md text-on-surface">
                  {printDpi} DPI UV Print Split Schedule (.CSV)
                </p>
                <p className="font-body text-body-sm text-on-surface-variant">
                  {activeProject.bayCount * 4}-sheet matrix across {activeProject.bayCount}{' '}
                  {activeProject.bayCount > 1 ? 'bays' : 'bay'} ({mmToPixels(activeProject.totalArrayWidthMm, printDpi).toLocaleString('en-US')} × {mmToPixels(activeProject.heightMm, printDpi).toLocaleString('en-US')} px)
                </p>
              </div>
              <span className="material-symbols-outlined text-[18px] text-primary">
                table_view
              </span>
            </button>

            <button
              type="button"
              onClick={handleDownloadSvgCad}
              className="flex items-center justify-between p-gutter-sm rounded bg-surface-container-high border border-outline hover:border-primary transition-colors duration-100 cursor-pointer"
            >
              <div className="text-left">
                <p className="font-label text-label-md text-on-surface">
                  2D Architectural Elevation Vector (.SVG)
                </p>
                <p className="font-body text-body-sm text-on-surface-variant">
                  1:1 millimeter-scaled wall zones + panel cut marks
                </p>
              </div>
              <span className="material-symbols-outlined text-[18px] text-primary">
                architecture
              </span>
            </button>

            <button
              type="button"
              onClick={handleDownloadJsonSpec}
              className="flex items-center justify-between p-gutter-sm rounded bg-surface-container-high border border-outline hover:border-primary transition-colors duration-100 cursor-pointer"
            >
              <div className="text-left">
                <p className="font-label text-label-md text-on-surface">
                  Complete Studio BOM &amp; Camera Spec (.JSON)
                </p>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Materials, layer states, focal framing &amp; {placedGear.length} placed rig assets
                </p>
              </div>
              <span className="material-symbols-outlined text-[18px] text-primary">
                data_object
              </span>
            </button>
          </div>

          {downloadedFile && (
            <div className="px-gutter-sm py-gutter-xs rounded bg-success-container border border-success/40 flex items-center gap-gutter-xs">
              <span className="material-symbols-outlined text-[15px] text-on-success-container">
                check_circle
              </span>
              <span className="font-mono text-mono-sm text-on-success-container truncate">
                Exported {downloadedFile}
              </span>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-gutter-md py-1.5 rounded bg-surface-container-high border border-outline hover:border-outline-variant font-label text-label-md text-on-surface cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
