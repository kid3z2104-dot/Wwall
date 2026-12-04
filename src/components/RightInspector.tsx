import React from 'react';
import {
  DESIGN_PRESETS,
  MATERIAL_SWATCHES,
  DesignPreset,
  MaterialSwatch,
  SeamCheckResult,
} from '../types/studio';
import { PrintDpi } from '../utils/panelEnhancer';

interface RightInspectorProps {
  focalLength: 18 | 20 | 24 | 28;
  onChangeFocalLength: (focal: 18 | 20 | 24 | 28) => void;
  distanceM: number;
  onChangeDistanceM: (val: number) => void;
  cameraHeightM: number;
  onChangeCameraHeightM: (val: number) => void;
  wallWidthMm: number;
  activePresetId: 1 | 2 | 3;
  onSelectPreset: (preset: DesignPreset) => void;
  selectedSwatchId: string | null;
  onSelectSwatch: (swatch: MaterialSwatch) => void;
  seamChecks: SeamCheckResult[];
  printDpi: PrintDpi;
  onChangePrintDpi: (dpi: PrintDpi) => void;
  onOpenPanelEnhancer: () => void;
}

const FOCAL_OPTIONS: (18 | 20 | 24 | 28)[] = [18, 20, 24, 28];

export const RightInspector: React.FC<RightInspectorProps> = ({
  focalLength,
  onChangeFocalLength,
  distanceM,
  onChangeDistanceM,
  cameraHeightM,
  onChangeCameraHeightM,
  wallWidthMm,
  activePresetId,
  onSelectPreset,
  selectedSwatchId,
  onSelectSwatch,
  seamChecks,
  printDpi,
  onChangePrintDpi,
  onOpenPanelEnhancer,
}) => {
  // Full Frame 36mm x 20.25mm (16:9 crop)
  const capturedWidthM = (36 / focalLength) * distanceM;
  const capturedHeightM = capturedWidthM * (9 / 16);
  const wallWidthM = wallWidthMm / 1000;
  const framingNote = capturedWidthM > wallWidthM ? 'Crop recommended' : `Within ${wallWidthM.toFixed(1)}m wall`;

  const maxDelta = seamChecks.reduce((acc, item) => Math.max(acc, item.deltaRgb), 0);
  const selectedSwatch = MATERIAL_SWATCHES.find((s) => s.id === selectedSwatchId);

  return (
    <aside
      aria-label="Architectural and Camera Specs"
      className="w-full lg:w-80 shrink-0 bg-surface-container border-t lg:border-t-0 lg:border-l border-outline flex flex-col divide-y divide-outline"
    >
      {/* Section 1: Camera & Framing Simulation */}
      <section className="p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between">
          <h2 className="font-title text-title-sm uppercase text-on-surface">
            Camera &amp; Framing Simulation
          </h2>
          <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">
            photo_camera
          </span>
        </div>

        <div className="flex items-center justify-between px-gutter-sm py-gutter-xs rounded bg-surface-container-high border border-outline">
          <span className="font-body text-body-sm text-on-surface-variant">Sensor</span>
          <span className="font-mono text-mono-md text-on-surface">Full Frame (36×24mm)</span>
        </div>

        {/* Focal Length Segmented Buttons */}
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-on-surface-variant">Focal Length</span>
          <div
            className="grid grid-cols-4 gap-1 p-1 rounded bg-surface-container-lowest border border-outline"
            role="group"
            aria-label="Focal length presets"
          >
            {FOCAL_OPTIONS.map((focal) => {
              const isSelected = focalLength === focal;
              return (
                <button
                  key={focal}
                  type="button"
                  onClick={() => onChangeFocalLength(focal)}
                  className={`py-1 rounded-sm font-mono text-mono-md transition-colors duration-100 cursor-pointer tabular-nums ${
                    isSelected
                      ? 'bg-primary text-on-primary font-semibold'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {focal}mm
                </button>
              );
            })}
          </div>
        </div>

        {/* Distance to Wall & Camera Height Sliders */}
        <div className="flex flex-col gap-gutter-sm">
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <label htmlFor="slider-distance" className="font-body text-body-sm text-on-surface-variant">
                Distance to Wall
              </label>
              <span className="font-mono text-mono-md text-on-surface tabular-nums">
                {distanceM.toFixed(1)} m
              </span>
            </div>
            <input
              id="slider-distance"
              type="range"
              min="1.8"
              max="5.0"
              step="0.1"
              value={distanceM}
              onChange={(e) => onChangeDistanceM(parseFloat(e.target.value))}
              className="deka-slider w-full"
            />
          </div>

          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <label htmlFor="slider-height" className="font-body text-body-sm text-on-surface-variant">
                Camera Height
              </label>
              <span className="font-mono text-mono-md text-on-surface tabular-nums">
                {cameraHeightM.toFixed(2)} m
              </span>
            </div>
            <input
              id="slider-height"
              type="range"
              min="1.10"
              max="2.10"
              step="0.05"
              value={cameraHeightM}
              onChange={(e) => onChangeCameraHeightM(parseFloat(e.target.value))}
              className="deka-slider w-full"
            />
          </div>
        </div>

        {/* Live Readout Box */}
        <div className="px-gutter-sm py-gutter-xs rounded bg-primary-container border border-primary/50 flex items-center gap-gutter-xs">
          <span className="material-symbols-outlined text-[15px] text-primary shrink-0" aria-hidden="true">
            aspect_ratio
          </span>
          <span className="font-mono text-mono-sm text-on-primary-container tabular-nums">
            Captured Frame: {capturedWidthM.toFixed(2)}m × {capturedHeightM.toFixed(2)}m ({framingNote})
          </span>
        </div>
      </section>

      {/* Section 2: Design Preset & Material BOM */}
      <section className="p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between">
          <h2 className="font-title text-title-sm uppercase text-on-surface">
            Design Preset &amp; Material BOM
          </h2>
          <span className="material-symbols-outlined text-[16px] text-on-surface-variant" aria-hidden="true">
            layers
          </span>
        </div>

        {/* Preset Selector Cards */}
        <div className="flex flex-col gap-gutter-xs">
          {DESIGN_PRESETS.map((preset) => {
            const isActive = preset.id === activePresetId;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset)}
                className={`text-left px-gutter-sm py-gutter-sm rounded border flex items-center justify-between transition-colors duration-100 cursor-pointer ${
                  isActive
                    ? 'bg-primary-container border-primary'
                    : 'bg-surface-container-high border-outline hover:border-outline-variant'
                }`}
              >
                <span
                  className={`font-label text-label-md ${
                    isActive ? 'text-on-primary-container font-semibold' : 'text-on-surface'
                  }`}
                >
                  {preset.label}
                </span>
                <span
                  className={`font-label text-label-sm ${
                    isActive ? 'text-primary font-semibold' : 'text-on-surface-variant'
                  }`}
                >
                  {isActive ? 'Active' : 'Select'}
                </span>
              </button>
            );
          })}
        </div>

        {/* Material Swatches */}
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-on-surface-variant">Material Swatches</span>
          <div className="grid grid-cols-2 gap-gutter-xs">
            {MATERIAL_SWATCHES.map((swatch) => {
              const isSelected = selectedSwatchId === swatch.id;
              return (
                <button
                  key={swatch.id}
                  type="button"
                  onClick={() => onSelectSwatch(swatch)}
                  className={`flex items-center gap-gutter-xs p-gutter-xs rounded border text-left transition-colors duration-100 cursor-pointer ${
                    isSelected
                      ? 'bg-primary-container border-primary'
                      : 'bg-surface-container-high border-outline hover:border-outline-variant'
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded-sm shrink-0 border border-outline-variant"
                    style={{ backgroundColor: swatch.hex }}
                    aria-hidden="true"
                  />
                  <span className="font-body text-body-sm text-on-surface leading-tight">
                    {swatch.name}
                  </span>
                </button>
              );
            })}
          </div>
          {selectedSwatch && (
            <div className="px-gutter-sm py-1.5 rounded bg-surface-container-lowest border border-outline flex items-center justify-between gap-2">
              <span className="font-body text-body-sm text-on-surface-variant truncate">
                {selectedSwatch.finish}
              </span>
              <span className="font-mono text-mono-sm text-primary shrink-0 tabular-nums">
                {selectedSwatch.hex} · {selectedSwatch.areaSqm}
              </span>
            </div>
          )}
        </div>
      </section>

      {/* Section 3: Print & Seam Telemetry */}
      <section className="p-gutter-lg flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between">
          <h2 className="font-title text-title-sm uppercase text-on-surface">
            Print &amp; Seam Telemetry
          </h2>
          <span className="material-symbols-outlined text-[16px] text-success" aria-hidden="true">
            check_circle
          </span>
        </div>

        {/* Print Resolution Selector (150 DPI / 300 DPI) */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded bg-surface-container-lowest border border-outline">
          {([150, 300] as PrintDpi[]).map((dpiVal) => (
            <button
              key={dpiVal}
              type="button"
              onClick={() => onChangePrintDpi(dpiVal)}
              className={`py-1 rounded-sm font-mono text-mono-sm transition-colors duration-100 cursor-pointer tabular-nums ${
                printDpi === dpiVal
                  ? 'bg-primary text-on-primary font-semibold'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {dpiVal === 300 ? '300 DPI Ultra' : '150 DPI UV'}
            </button>
          ))}
        </div>

        <article className="rounded bg-surface-container-high border border-outline p-gutter-sm flex items-center justify-between gap-gutter-sm">
          <div>
            <p className="font-body text-body-sm text-on-surface-variant">Clip-free Gamut</p>
            <p className="font-mono text-mono-md text-on-surface tabular-nums">[6, 247]</p>
          </div>
          <span className="font-label text-label-sm px-gutter-sm py-0.5 rounded-sm bg-success-container text-on-success-container font-semibold">
            PASS
          </span>
        </article>

        <article className="rounded bg-surface-container-high border border-outline p-gutter-sm flex items-center justify-between gap-gutter-sm">
          <div>
            <p className="font-body text-body-sm text-on-surface-variant">Seam Continuity Delta</p>
            <p className="font-mono text-mono-md text-on-surface tabular-nums">
              {maxDelta.toFixed(3)} RGB
            </p>
          </div>
          <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
            Target &lt; 0.80
          </span>
        </article>

        {/* Launch Per-Panel 300 DPI Pixel-Perfect Detail Enhancer */}
        <button
          type="button"
          onClick={onOpenPanelEnhancer}
          className="w-full py-2 px-gutter-sm rounded bg-primary-container border border-primary text-on-primary-container hover:bg-primary hover:text-on-primary transition-colors duration-100 flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
            auto_fix_high
          </span>
          <span className="font-label text-label-md">
            Enhance Panels ({printDpi} DPI Lab)
          </span>
        </button>
      </section>
    </aside>
  );
};
