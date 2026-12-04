import React, { useState, useRef, useEffect } from 'react';
import { StudioProject, ViewMode } from '../types/studio';
import { PrintDpi } from '../utils/panelEnhancer';

interface TopBarProps {
  projects: StudioProject[];
  activeProject: StudioProject;
  onSelectProject: (project: StudioProject) => void;
  viewMode: ViewMode;
  onChangeViewMode: (mode: ViewMode) => void;
  onOpenVerifySeam: () => void;
  onOpenExportModal: () => void;
  seamVerified: boolean;
  printDpi: PrintDpi;
  onOpenPanelEnhancer: () => void;
}

const VIEW_MODES: { id: ViewMode; label: string }[] = [
  { id: 'elevation', label: '2D Elevation' },
  { id: 'framing', label: '16:9 Camera Framing' },
  { id: 'floorplan', label: '3D Studio Floor Plan' },
  { id: 'print', label: 'Print Split Schedule' },
];

export const TopBar: React.FC<TopBarProps> = ({
  projects,
  activeProject,
  onSelectProject,
  viewMode,
  onChangeViewMode,
  onOpenVerifySeam,
  onOpenExportModal,
  seamVerified,
  printDpi,
  onOpenPanelEnhancer,
}) => {
  const [projectMenuOpen, setProjectMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setProjectMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const formatMm = (n: number) => n.toLocaleString('en-US');

  return (
    <header className="bg-surface-container border-b border-outline shrink-0">
      <div className="h-12 px-gutter-lg flex items-center justify-between gap-gutter-md">
        {/* Left: DEKA Brand Logo + Project Dropdown */}
        <div className="flex items-center gap-gutter-md min-w-0">
          <div className="flex items-center gap-gutter-sm shrink-0">
            <div className="w-7 h-7 rounded-sm bg-primary-container border border-primary flex items-center justify-center">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path
                  d="M2 3H8.5C11.5376 3 14 5.46243 14 8.5C14 11.5376 11.5376 14 8.5 14H2V3Z"
                  stroke="#C5A065"
                  strokeWidth="1.6"
                />
                <path
                  d="M5 6.5H8.5C9.60457 6.5 10.5 7.39543 10.5 8.5C10.5 9.60457 9.60457 10.5 8.5 10.5H5V6.5Z"
                  fill="#C5A065"
                />
              </svg>
            </div>
            <span className="font-headline text-headline-md text-on-surface tracking-tight whitespace-nowrap shrink-0">
              DEKA
            </span>
          </div>

          <div className="h-4 w-px bg-outline shrink-0" />

          <div className="relative min-w-0" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setProjectMenuOpen((prev) => !prev)}
              aria-expanded={projectMenuOpen}
              aria-haspopup="listbox"
              aria-label="Select studio project"
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-1 rounded-sm bg-surface-container-high border border-outline hover:border-outline-variant transition-colors duration-100 min-w-0 cursor-pointer"
            >
              <span className="font-mono text-mono-md text-on-surface truncate tabular-nums">
                {activeProject.name} — {formatMm(activeProject.widthMm)} × {formatMm(activeProject.heightMm)} mm
                {activeProject.bayCount > 1
                  ? ` (×${activeProject.bayCount} • ${(activeProject.totalArrayWidthMm / 1000).toFixed(3)}m)`
                  : ''}
              </span>
              <span
                className="material-symbols-outlined text-[16px] text-on-surface-variant shrink-0"
                aria-hidden="true"
              >
                expand_more
              </span>
            </button>

            {projectMenuOpen && (
              <div
                role="listbox"
                aria-label="Studio projects"
                className="absolute left-0 mt-1.5 w-80 rounded bg-surface-container-high border border-outline-variant shadow-xl z-40 py-1"
              >
                <div className="px-gutter-sm py-1 border-b border-outline">
                  <span className="font-label text-label-sm uppercase text-on-surface-variant">
                    Studio Wall Projects
                  </span>
                </div>
                {projects.map((proj) => {
                  const isActive = proj.id === activeProject.id;
                  return (
                    <button
                      key={proj.id}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      onClick={() => {
                        onSelectProject(proj);
                        setProjectMenuOpen(false);
                      }}
                      className={`w-full text-left px-gutter-sm py-gutter-sm flex items-center justify-between gap-gutter-sm transition-colors duration-100 cursor-pointer ${
                        isActive
                          ? 'bg-primary-container text-on-primary-container'
                          : 'text-on-surface hover:bg-surface-container-highest'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="font-mono text-mono-md truncate">{proj.name}</p>
                        <p className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                          {formatMm(proj.widthMm)} × {formatMm(proj.heightMm)} mm
                          {proj.bayCount > 1
                            ? ` · ×${proj.bayCount} Bays (${(proj.totalArrayWidthMm / 1000).toFixed(3)}m)`
                            : ` · Grid ${formatMm(proj.gridWidthMm)} mm`}
                        </p>
                      </div>
                      {isActive && (
                        <span className="material-symbols-outlined text-[15px] text-primary shrink-0">
                          check
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Center: View Mode Segmented Control */}
        <nav aria-label="Canvas view modes" className="hidden xl:flex items-center shrink-0">
          <div
            role="tablist"
            className="inline-flex items-center gap-1 p-1 rounded bg-surface-container-lowest border border-outline"
          >
            {VIEW_MODES.map((mode) => {
              const selected = viewMode === mode.id;
              return (
                <button
                  key={mode.id}
                  role="tab"
                  type="button"
                  aria-selected={selected}
                  onClick={() => onChangeViewMode(mode.id)}
                  className={`inline-flex items-center gap-1.5 px-gutter-sm py-1 rounded-sm transition-colors duration-100 whitespace-nowrap shrink-0 cursor-pointer ${
                    selected
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <span className="font-label text-label-md">{mode.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Right: Resolution Action + Verify Seam Delta + Primary Export */}
        <div className="flex items-center gap-gutter-sm shrink-0">
          <button
            type="button"
            onClick={onOpenPanelEnhancer}
            title="Open 300 DPI Pixel-Perfect Panel Detail Enhancer"
            className="hidden sm:inline-flex items-center gap-1.5 px-gutter-sm py-1 rounded-sm bg-surface-container-high border border-outline hover:border-primary transition-colors duration-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-success" aria-hidden="true" />
            <span className="font-mono text-mono-sm text-on-surface tabular-nums">
              {printDpi} DPI Print-Ready
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenVerifySeam}
            className="inline-flex items-center justify-center gap-gutter-xs px-gutter-sm py-1.5 rounded bg-surface-container-high text-on-surface border border-outline hover:border-outline-variant hover:bg-surface-container-highest transition-colors duration-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span
              className={`material-symbols-outlined text-[15px] ${
                seamVerified ? 'text-success' : 'text-primary'
              }`}
              aria-hidden="true"
            >
              verified
            </span>
            <span className="font-label text-label-md">Verify Seam Delta</span>
          </button>

          <button
            type="button"
            onClick={onOpenExportModal}
            className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-1.5 rounded bg-primary text-on-primary hover:bg-on-primary-container transition-colors duration-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              download
            </span>
            <span className="font-label text-label-md hidden md:inline">
              Export Print &amp; CAD Package
            </span>
            <span className="font-label text-label-md md:hidden">Export CAD</span>
          </button>
        </div>
      </div>

      {/* Responsive view switcher row for viewports below xl */}
      <div className="xl:hidden px-gutter-lg py-1.5 border-t border-outline bg-surface-container-low flex items-center gap-1 overflow-x-auto">
        {VIEW_MODES.map((mode) => {
          const selected = viewMode === mode.id;
          return (
            <button
              key={mode.id}
              type="button"
              onClick={() => onChangeViewMode(mode.id)}
              className={`px-gutter-sm py-1 rounded-sm font-label text-label-md whitespace-nowrap shrink-0 transition-colors duration-100 cursor-pointer ${
                selected
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface-variant hover:text-on-surface bg-surface-container-high'
              }`}
            >
              {mode.label}
            </button>
          );
        })}
      </div>
    </header>
  );
};
