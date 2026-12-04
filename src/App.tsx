import { useState } from 'react';
import { CenterCanvas } from './components/CenterCanvas';
import { LeftSidebar } from './components/LeftSidebar';
import { ExportPackageModal, VerifySeamModal } from './components/Modals';
import { PanelEnhancerModal } from './components/PanelEnhancerModal';
import { RightInspector } from './components/RightInspector';
import { TopBar } from './components/TopBar';
import {
  DESIGN_PRESETS,
  DesignPreset,
  INITIAL_WALL_LAYERS,
  LeftTab,
  MaterialSwatch,
  PlacedRigItem,
  RIG_GEAR_CATALOG,
  RigGearItem,
  SeamCheckResult,
  STUDIO_PROJECTS,
  StudioProject,
  ViewMode,
  WallLayer,
} from './types/studio';
import {
  DEFAULT_ENHANCE_SETTINGS,
  PanelEnhanceSettings,
  PrintDpi,
} from './utils/panelEnhancer';

const INITIAL_SEAM_CHECKS: SeamCheckResult[] = [
  { cutMm: 900, label: 'Seam A/B', deltaRgb: 0.0, status: 'PASS', gamutRange: '[6, 247]' },
  { cutMm: 2100, label: 'Seam B/C', deltaRgb: 0.0, status: 'PASS', gamutRange: '[6, 247]' },
  { cutMm: 3300, label: 'Seam C/D', deltaRgb: 0.0, status: 'PASS', gamutRange: '[6, 247]' },
];

const INITIAL_PANEL_SETTINGS: Record<number, PanelEnhanceSettings> = {
  0: { ...DEFAULT_ENHANCE_SETTINGS },
  1: { ...DEFAULT_ENHANCE_SETTINGS },
  2: { ...DEFAULT_ENHANCE_SETTINGS },
  3: { ...DEFAULT_ENHANCE_SETTINGS },
};

export default function App() {
  const [activeProject, setActiveProject] = useState<StudioProject>(STUDIO_PROJECTS[0]);
  const [viewMode, setViewMode] = useState<ViewMode>('framing');
  const [leftTab, setLeftTab] = useState<LeftTab>('layers');
  const [layers, setLayers] = useState<WallLayer[]>(INITIAL_WALL_LAYERS);
  const [selectedLayerId, setSelectedLayerId] = useState<string>('wave-ribbon');

  // Camera & Framing Simulation
  const [focalLength, setFocalLength] = useState<18 | 20 | 24 | 28>(24);
  const [distanceM, setDistanceM] = useState<number>(3.0);
  const [cameraHeightM, setCameraHeightM] = useState<number>(1.65);

  // Canvas Overlays & Zoom
  const [zoom, setZoom] = useState<number>(100);
  const [showGuides, setShowGuides] = useState<boolean>(true);
  const [showSafeFrame, setShowSafeFrame] = useState<boolean>(true);
  const [showPanelCuts, setShowPanelCuts] = useState<boolean>(false);

  // Design Presets & Material Swatches
  const [activePresetId, setActivePresetId] = useState<1 | 2 | 3>(STUDIO_PROJECTS[0].defaultPresetId);
  const [selectedSwatchId, setSelectedSwatchId] = useState<string | null>(null);

  // Print DPI (default 300 DPI Ultra) & Per-Panel Pixel Enhancement Pipeline
  const [printDpi, setPrintDpi] = useState<PrintDpi>(300);
  const [panelSettingsMap, setPanelSettingsMap] =
    useState<Record<number, PanelEnhanceSettings>>(INITIAL_PANEL_SETTINGS);
  const [enhancerModal, setEnhancerModal] = useState<{ isOpen: boolean; panelIndex: number }>({
    isOpen: false,
    panelIndex: 1,
  });

  // Placed 3D Gear
  const [placedGear, setPlacedGear] = useState<PlacedRigItem[]>([]);

  // Seam Verification & Export Modals
  const [seamChecks, setSeamChecks] = useState<SeamCheckResult[]>(INITIAL_SEAM_CHECKS);
  const [seamVerified, setSeamVerified] = useState<boolean>(false);
  const [verifyModalOpen, setVerifyModalOpen] = useState<boolean>(false);
  const [exportModalOpen, setExportModalOpen] = useState<boolean>(false);

  const activePreset = DESIGN_PRESETS.find((p) => p.id === activePresetId)!;

  function handleSelectProject(project: StudioProject) {
    setActiveProject(project);
    setFocalLength(project.defaultFocal);
    setDistanceM(project.defaultDistanceM);
    setCameraHeightM(project.defaultHeightM);
    setActivePresetId(project.defaultPresetId);
  }

  function handleToggleVisibility(id: string) {
    setLayers((prev) =>
      prev.map((layer) => (layer.id === id ? { ...layer, visible: !layer.visible } : layer))
    );
  }

  function handleToggleLock(id: string) {
    setLayers((prev) =>
      prev.map((layer) => (layer.id === id ? { ...layer, locked: !layer.locked } : layer))
    );
  }

  function handleSelectPreset(preset: DesignPreset) {
    setActivePresetId(preset.id);
  }

  function handleSelectSwatch(swatch: MaterialSwatch) {
    setSelectedSwatchId((prev) => (prev === swatch.id ? null : swatch.id));
  }

  function handleUpdatePanelSettings(panelIndex: number, settings: PanelEnhanceSettings) {
    setPanelSettingsMap((prev) => ({
      ...prev,
      [panelIndex]: settings,
    }));
  }

  function handleSyncAllPanels(settings: PanelEnhanceSettings) {
    setPanelSettingsMap({
      0: { ...settings },
      1: { ...settings },
      2: { ...settings },
      3: { ...settings },
    });
  }

  function handleOpenPanelEnhancer(panelIndex = 1) {
    setEnhancerModal({ isOpen: true, panelIndex });
  }

  function handlePlaceGear(gear: RigGearItem) {
    const newItem: PlacedRigItem = {
      instanceId: `${gear.id}-${Date.now()}`,
      gearId: gear.id,
      name: gear.name,
      category: gear.category,
      xPct: gear.defaultFloorX,
      yPct: gear.defaultFloorY,
      rotationDeg: 0,
    };
    setPlacedGear((prev) => [...prev, newItem]);
  }

  function handleDropGear(gearId: string, xPct: number, yPct: number) {
    const gear = RIG_GEAR_CATALOG.find((g) => g.id === gearId);
    if (!gear) return;
    const newItem: PlacedRigItem = {
      instanceId: `${gear.id}-${Date.now()}`,
      gearId: gear.id,
      name: gear.name,
      category: gear.category,
      xPct,
      yPct,
      rotationDeg: 0,
    };
    setPlacedGear((prev) => [...prev, newItem]);
  }

  function handleMovePlacedGear(instanceId: string, xPct: number, yPct: number) {
    setPlacedGear((prev) =>
      prev.map((item) => (item.instanceId === instanceId ? { ...item, xPct, yPct } : item))
    );
  }

  function handleRemovePlacedGear(instanceId: string) {
    setPlacedGear((prev) => prev.filter((item) => item.instanceId !== instanceId));
  }

  function handleRunVerification() {
    setSeamChecks([
      { cutMm: 900, label: 'Seam A/B', deltaRgb: 0.0, status: 'PASS', gamutRange: '[6, 247]' },
      { cutMm: 2100, label: 'Seam B/C', deltaRgb: 0.0, status: 'PASS', gamutRange: '[6, 247]' },
      { cutMm: 3300, label: 'Seam C/D', deltaRgb: 0.0, status: 'PASS', gamutRange: '[6, 247]' },
    ]);
    setSeamVerified(true);
  }

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      <TopBar
        projects={STUDIO_PROJECTS}
        activeProject={activeProject}
        onSelectProject={handleSelectProject}
        viewMode={viewMode}
        onChangeViewMode={setViewMode}
        onOpenVerifySeam={() => {
          handleRunVerification();
          setVerifyModalOpen(true);
        }}
        onOpenExportModal={() => setExportModalOpen(true)}
        seamVerified={seamVerified}
        printDpi={printDpi}
        onOpenPanelEnhancer={() => handleOpenPanelEnhancer(1)}
      />

      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        <LeftSidebar
          activeTab={leftTab}
          onChangeTab={setLeftTab}
          layers={layers}
          selectedLayerId={selectedLayerId}
          onSelectLayer={setSelectedLayerId}
          onToggleVisibility={handleToggleVisibility}
          onToggleLock={handleToggleLock}
          gearCatalog={RIG_GEAR_CATALOG}
          onPlaceGear={handlePlaceGear}
          activeProject={activeProject}
        />

        <CenterCanvas
          activeProject={activeProject}
          viewMode={viewMode}
          focalLength={focalLength}
          distanceM={distanceM}
          cameraHeightM={cameraHeightM}
          zoom={zoom}
          onZoomIn={() => setZoom((z) => Math.min(150, z + 10))}
          onZoomOut={() => setZoom((z) => Math.max(80, z - 10))}
          showGuides={showGuides}
          onToggleGuides={() => setShowGuides((v) => !v)}
          showSafeFrame={showSafeFrame}
          onToggleSafeFrame={() => setShowSafeFrame((v) => !v)}
          showPanelCuts={showPanelCuts}
          onTogglePanelCuts={() => setShowPanelCuts((v) => !v)}
          layers={layers}
          selectedLayerId={selectedLayerId}
          onSelectLayer={setSelectedLayerId}
          activePresetId={activePresetId}
          placedGear={placedGear}
          onDropGear={handleDropGear}
          onMovePlacedGear={handleMovePlacedGear}
          onRemovePlacedGear={handleRemovePlacedGear}
          printDpi={printDpi}
          panelSettingsMap={panelSettingsMap}
          onOpenPanelEnhancer={handleOpenPanelEnhancer}
        />

        <RightInspector
          focalLength={focalLength}
          onChangeFocalLength={setFocalLength}
          distanceM={distanceM}
          onChangeDistanceM={setDistanceM}
          cameraHeightM={cameraHeightM}
          onChangeCameraHeightM={setCameraHeightM}
          wallWidthMm={activeProject.widthMm}
          activePresetId={activePresetId}
          onSelectPreset={handleSelectPreset}
          selectedSwatchId={selectedSwatchId}
          onSelectSwatch={handleSelectSwatch}
          seamChecks={seamChecks}
          printDpi={printDpi}
          onChangePrintDpi={setPrintDpi}
          onOpenPanelEnhancer={() => handleOpenPanelEnhancer(1)}
        />
      </div>

      <VerifySeamModal
        isOpen={verifyModalOpen}
        onClose={() => setVerifyModalOpen(false)}
        seamChecks={seamChecks}
        onRunVerification={handleRunVerification}
        activePresetId={activePresetId}
        printDpi={printDpi}
      />

      <ExportPackageModal
        isOpen={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        activeProject={activeProject}
        activePresetId={activePresetId}
        focalLength={focalLength}
        distanceM={distanceM}
        cameraHeightM={cameraHeightM}
        layers={layers}
        placedGear={placedGear}
        printDpi={printDpi}
        panelSettingsMap={panelSettingsMap}
      />

      <PanelEnhancerModal
        isOpen={enhancerModal.isOpen}
        onClose={() => setEnhancerModal((prev) => ({ ...prev, isOpen: false }))}
        imageUrl={activePreset.previewImage}
        activeProject={activeProject}
        printDpi={printDpi}
        onChangePrintDpi={setPrintDpi}
        initialPanelIndex={enhancerModal.panelIndex}
        panelSettingsMap={panelSettingsMap}
        onUpdatePanelSettings={handleUpdatePanelSettings}
        onSyncAllPanels={handleSyncAllPanels}
      />
    </div>
  );
}
