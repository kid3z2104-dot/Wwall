import React, { useState } from 'react';
import { LeftTab, RigGearItem, StudioProject, WallLayer } from '../types/studio';

interface LeftSidebarProps {
  activeTab: LeftTab;
  onChangeTab: (tab: LeftTab) => void;
  layers: WallLayer[];
  selectedLayerId: string;
  onSelectLayer: (id: string) => void;
  onToggleVisibility: (id: string) => void;
  onToggleLock: (id: string) => void;
  gearCatalog: RigGearItem[];
  onPlaceGear: (gear: RigGearItem) => void;
  activeProject: StudioProject;
}

const GearThumbnail: React.FC<{ gear: RigGearItem }> = ({ gear }) => {
  const [imgError, setImgError] = useState(false);

  if (imgError) {
    return (
      <div className="w-12 h-12 rounded-sm shrink-0 border border-outline bg-surface-container-lowest flex items-center justify-center text-primary">
        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
          {gear.iconName}
        </span>
      </div>
    );
  }

  return (
    <img
      src={gear.imageUrl}
      alt={gear.alt}
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      className="w-12 h-12 rounded-sm object-cover shrink-0 border border-outline bg-surface-container-lowest"
    />
  );
};

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  activeTab,
  onChangeTab,
  layers,
  selectedLayerId,
  onSelectLayer,
  onToggleVisibility,
  onToggleLock,
  gearCatalog,
  onPlaceGear,
  activeProject,
}) => {
  const formatMm = (n: number) => n.toLocaleString('en-US');

  return (
    <aside
      aria-label="Layers and Studio Assets"
      className="w-full lg:w-[280px] shrink-0 bg-surface-container border-b lg:border-b-0 lg:border-r border-outline flex flex-col"
    >
      <div className="flex flex-col flex-1">
        {/* Sidebar Tabs */}
        <div role="tablist" aria-label="Left panel tabs" className="grid grid-cols-2 border-b border-outline bg-surface-container">
          <button
            role="tab"
            type="button"
            id="tab-wall-layers"
            aria-selected={activeTab === 'layers'}
            aria-controls="panel-wall-layers"
            onClick={() => onChangeTab('layers')}
            className={`py-gutter-sm px-gutter-sm border-b-2 transition-colors duration-100 whitespace-nowrap cursor-pointer ${
              activeTab === 'layers'
                ? 'border-primary text-primary'
                : 'border-transparent text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <span className="font-label text-label-md">Wall Layers</span>
          </button>
          <button
            role="tab"
            type="button"
            id="tab-studio-gear"
            aria-selected={activeTab === 'gear'}
            aria-controls="panel-studio-gear"
            onClick={() => onChangeTab('gear')}
            className={`py-gutter-sm px-gutter-sm border-b-2 transition-colors duration-100 whitespace-nowrap cursor-pointer ${
              activeTab === 'gear'
                ? 'border-primary text-primary'
                : 'border-transparent text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <span className="font-label text-label-md">Equipment &amp; 3D Gear</span>
          </button>
        </div>

        {/* Tab 1: Wall Layers */}
        {activeTab === 'layers' && (
          <div
            role="tabpanel"
            id="panel-wall-layers"
            aria-labelledby="tab-wall-layers"
            className="p-gutter-md flex flex-col gap-gutter-sm flex-1"
          >
            <div className="flex items-center justify-between pb-gutter-xs border-b border-outline">
              <span className="font-label text-label-sm uppercase text-on-surface-variant">
                Architectural Elevation Tree
              </span>
              <span className="font-mono text-mono-sm text-primary tabular-nums">
                {layers.length} Zones
              </span>
            </div>

            <ul className="flex flex-col gap-gutter-xs" aria-label="Wall layer hierarchy">
              {layers.map((layer) => {
                const isSelected = layer.id === selectedLayerId;
                return (
                  <li
                    key={layer.id}
                    onClick={() => onSelectLayer(layer.id)}
                    className={`group flex items-center justify-between gap-1.5 px-gutter-sm py-1.5 rounded border transition-colors duration-100 cursor-pointer ${
                      isSelected
                        ? 'bg-primary-container border-primary'
                        : 'bg-surface-container-high border-outline hover:border-outline-variant'
                    } ${!layer.visible ? 'opacity-50' : ''}`}
                  >
                    <div className="flex items-center gap-gutter-sm min-w-0">
                      <span
                        className={`w-2 h-2 rounded-sm border shrink-0 ${layer.swatchBorderClass}`}
                        style={{ backgroundColor: layer.swatchColor }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p
                          className={`font-label text-label-md leading-tight ${
                            isSelected ? 'text-on-primary-container' : 'text-on-surface'
                          }`}
                        >
                          {layer.name}
                        </p>
                        <p className="font-body text-body-sm text-on-surface-variant">
                          {layer.subtitle}
                        </p>
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-0.5 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => onToggleVisibility(layer.id)}
                        aria-label={`Toggle visibility ${layer.name}`}
                        aria-pressed={layer.visible}
                        className={`w-5 h-5 rounded-sm flex items-center justify-center hover:bg-surface-container-highest cursor-pointer ${
                          isSelected && layer.visible
                            ? 'text-primary'
                            : 'text-on-surface-variant hover:text-on-surface'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                          {layer.visible ? 'visibility' : 'visibility_off'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleLock(layer.id)}
                        aria-label={`Toggle lock ${layer.name}`}
                        aria-pressed={layer.locked}
                        className="w-5 h-5 rounded-sm flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-highest cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                          {layer.locked ? 'lock' : 'lock_open'}
                        </span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Layer Summary Footer */}
            <div className="mt-auto pt-gutter-md border-t border-outline flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-sm text-on-surface-variant">Single Bay Span</span>
                <span className="font-mono text-mono-md text-on-surface tabular-nums">
                  {formatMm(activeProject.widthMm)} × {formatMm(activeProject.heightMm)} mm
                </span>
              </div>
              {activeProject.bayCount > 1 && (
                <div className="flex items-center justify-between">
                  <span className="font-label text-label-sm text-on-surface-variant">
                    UV Array (×{activeProject.bayCount} Bays)
                  </span>
                  <span className="font-mono text-mono-md text-primary tabular-nums">
                    {(activeProject.totalArrayWidthMm / 1000).toFixed(3)} m
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Equipment & 3D Gear */}
        {activeTab === 'gear' && (
          <div
            role="tabpanel"
            id="panel-studio-gear"
            aria-labelledby="tab-studio-gear"
            className="p-gutter-md flex flex-col gap-gutter-sm flex-1"
          >
            <div className="flex items-center justify-between pb-gutter-xs border-b border-outline">
              <span className="font-label text-label-sm uppercase text-on-surface-variant">
                Draggable Rig Assets
              </span>
              <span className="font-mono text-mono-sm text-primary tabular-nums">
                {gearCatalog.length} Items
              </span>
            </div>

            <div className="flex flex-col gap-gutter-sm">
              {gearCatalog.map((gear) => (
                <article
                  key={gear.id}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('application/deka-gear-id', gear.id);
                    e.dataTransfer.effectAllowed = 'copy';
                  }}
                  onClick={() => onPlaceGear(gear)}
                  title="Drag onto canvas or click to place on stage"
                  className="flex items-center gap-gutter-sm p-gutter-sm rounded bg-surface-container-high border border-outline hover:border-primary cursor-grab active:cursor-grabbing transition-colors duration-100"
                >
                  <GearThumbnail gear={gear} />
                  <div className="min-w-0 flex-1">
                    <h3 className="font-title text-title-sm text-on-surface truncate">{gear.name}</h3>
                    <p className="font-body text-body-sm text-on-surface-variant truncate">
                      {gear.subtitle}
                    </p>
                  </div>
                  <span
                    className="material-symbols-outlined text-[16px] text-on-surface-variant shrink-0"
                    aria-hidden="true"
                  >
                    drag_indicator
                  </span>
                </article>
              ))}
            </div>

            <div className="mt-auto pt-gutter-md border-t border-outline">
              <p className="font-body text-body-sm text-on-surface-variant">
                Drag any rig asset onto the center viewport or click to place on the studio floor plan.
              </p>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
