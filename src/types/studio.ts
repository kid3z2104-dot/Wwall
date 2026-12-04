export type ViewMode = 'elevation' | 'framing' | 'floorplan' | 'print';

export type LeftTab = 'layers' | 'gear';

export interface StudioProject {
  id: string;
  name: string;
  widthMm: number;
  heightMm: number;
  gridWidthMm: number;
  bayCount: number;
  totalArrayWidthMm: number;
  defaultFocal: 18 | 20 | 24 | 28;
  defaultDistanceM: number;
  defaultHeightM: number;
  defaultPresetId: 1 | 2 | 3;
}

export interface WallLayer {
  id: string;
  name: string;
  subtitle: string;
  swatchColor: string;
  swatchBorderClass: string;
  visible: boolean;
  locked: boolean;
  zoneType: 'upper' | 'hero' | 'wave' | 'wings' | 'flutes' | 'floor';
  elevationSpec: string;
}

export interface RigGearItem {
  id: string;
  name: string;
  subtitle: string;
  imageUrl: string;
  alt: string;
  category: 'camera' | 'light' | 'modifier' | 'furniture';
  defaultFloorX: number; // percentage 0..100
  defaultFloorY: number; // percentage 0..100
  iconName: string;
}

export interface PlacedRigItem {
  instanceId: string;
  gearId: string;
  name: string;
  category: 'camera' | 'light' | 'modifier' | 'furniture';
  xPct: number;
  yPct: number;
  rotationDeg: number;
}

export interface DesignPreset {
  id: 1 | 2 | 3;
  label: string;
  shortDesc: string;
  waveDepthMm: number;
  seamCount: number;
  previewImage: string;
}

export interface MaterialSwatch {
  id: string;
  name: string;
  hex: string;
  finish: string;
  areaSqm: string;
}

export interface SeamCheckResult {
  cutMm: number;
  label: string;
  deltaRgb: number;
  status: 'PASS' | 'WARN';
  gamutRange: string;
}

export const UV_V_BEVEL_WALL_IMAGE =
  '/assets/aistudio/high_detail___mo_e_realistic_aabc4f4b_4K_a89a363f.jpg';

export const STUDIO_PREVIEW_IMAGE =
  'https://lh3.googleusercontent.com/aida/ALJJyrD4Ff9SmwPccZ3Bj_Tbd1GaVOD7TtJZjUXt3OSztRwc1DxyCnZEGdn4Se8guHCwBuO-O55A7IO_29XnWmwo3RHMZmXn1NuhiwypKJp5dJ_oJ3Q3JJjKps_8KBg8rj71ux9UKPp7G3oqrPUNO5ckwUNlyw297ETrbLOH3-2I-BG3Vbjjqp-Smm7IUp37hNeJyKo3Z02EG6WE_CKMCKKt1Cl66n6p8iX4W1101Y-we0kIIdNyco_MTs9Gf6crKpo';

export const STUDIO_PROJECTS: StudioProject[] = [
  {
    id: 'uv-v-bevel-4bays',
    name: 'DEKA_UV_VBevel_4Bays',
    widthMm: 4200,
    heightMm: 2500,
    gridWidthMm: 4200,
    bayCount: 4,
    totalArrayWidthMm: 16802,
    defaultFocal: 24,
    defaultDistanceM: 3.0,
    defaultHeightM: 1.65,
    defaultPresetId: 3,
  },
  {
    id: 'main-v5',
    name: 'DEKA_Main_Studio_v5',
    widthMm: 4000,
    heightMm: 2500,
    gridWidthMm: 4200,
    bayCount: 1,
    totalArrayWidthMm: 4000,
    defaultFocal: 24,
    defaultDistanceM: 3.0,
    defaultHeightM: 1.65,
    defaultPresetId: 2,
  },
  {
    id: 'podcast-b',
    name: 'DEKA_Podcast_Booth_B',
    widthMm: 3200,
    heightMm: 2400,
    gridWidthMm: 3400,
    bayCount: 1,
    totalArrayWidthMm: 3200,
    defaultFocal: 20,
    defaultDistanceM: 2.4,
    defaultHeightM: 1.55,
    defaultPresetId: 1,
  },
  {
    id: 'showroom-wide',
    name: 'DEKA_Showroom_Wide',
    widthMm: 4800,
    heightMm: 2600,
    gridWidthMm: 5000,
    bayCount: 2,
    totalArrayWidthMm: 9600,
    defaultFocal: 18,
    defaultDistanceM: 3.6,
    defaultHeightM: 1.7,
    defaultPresetId: 3,
  },
];

export const INITIAL_WALL_LAYERS: WallLayer[] = [
  {
    id: 'upper-matte',
    name: 'Upper Matte Zone',
    subtitle: '>1,600 mm — Plain Charcoal',
    swatchColor: '#0C0D0F',
    swatchBorderClass: 'border-outline-variant',
    visible: true,
    locked: true,
    zoneType: 'upper',
    elevationSpec: '1,600–2,500 mm • Acoustic Charcoal Matte',
  },
  {
    id: 'mc-hero',
    name: 'MC Central Hero Zone',
    subtitle: '1,200 mm — Quiet Matte Backdrop',
    swatchColor: '#16181C',
    swatchBorderClass: 'border-outline-variant',
    visible: true,
    locked: false,
    zoneType: 'hero',
    elevationSpec: '1,400–2,600 mm X • Low-reflectance backdrop',
  },
  {
    id: 'wave-ribbon',
    name: 'Sculpted Travertine Wave Ribbon',
    subtitle: '3D Overhang + 5mm Bronze Nose',
    swatchColor: '#C5A065',
    swatchBorderClass: 'border-primary',
    visible: true,
    locked: false,
    zoneType: 'wave',
    elevationSpec: '1,180–1,600 mm • +85 mm cantilevered relief',
  },
  {
    id: 'arch-wings',
    name: 'Left & Right Architectural Wings',
    subtitle: '1,400 mm each',
    swatchColor: '#2A2D34',
    swatchBorderClass: 'border-outline-variant',
    visible: true,
    locked: true,
    zoneType: 'wings',
    elevationSpec: '0–1,400 mm & 2,600–4,000 mm • Symmetrical',
  },
  {
    id: 'walnut-flutes',
    name: 'Espresso Walnut Fluted Slats',
    subtitle: '16 Half-Round Flutes',
    swatchColor: '#E8C082',
    swatchBorderClass: 'border-outline-variant',
    visible: true,
    locked: false,
    zoneType: 'flutes',
    elevationSpec: '85 mm pitch × 16 flutes per wing',
  },
  {
    id: 'floor-strip',
    name: 'Faux-Floor Transition Strip',
    subtitle: '200 mm Black Fabric',
    swatchColor: '#0C0D0F',
    swatchBorderClass: 'border-outline-variant',
    visible: true,
    locked: true,
    zoneType: 'floor',
    elevationSpec: '0–200 mm • Light-absorbing velvet matte',
  },
];

export const RIG_GEAR_CATALOG: RigGearItem[] = [
  {
    id: 'blackmagic-6k',
    name: 'Blackmagic Studio 6K Pro',
    subtitle: 'EF Mount • Primary Cam A',
    imageUrl:
      'https://lh3.googleusercontent.com/aida/ALJJyrAbQetakLqlRxRhzTrl-spK92D6LdDvk4VnbRqHNlpnRcXdjkHzFJJw-bk4P_PWXYHQuUjYaISvhuFgzGk1kUnQIKu8rxYdYvNsfRTBMDYa6Llmw5iRIP0jvSaEpsq5s4Fcblsv-oJGVOM4WO5aDNSVOo6L7pMRyBRvIhia-jd-6S5hczm38SyZX3CPSIYPOQl1IIUu0Aj2vz-UO6cB9mCBlPmbpUUHNqoRl4vMliYesjLVbzsTnaZ5RPd7',
    alt: 'Blackmagic Studio 6K Pro camera',
    category: 'camera',
    defaultFloorX: 50,
    defaultFloorY: 78,
    iconName: 'videocam',
  },
  {
    id: 'amaran-200xs',
    name: 'Amaran 200xS',
    subtitle: '200W Bi-Color Key Light',
    imageUrl:
      'https://lh3.googleusercontent.com/aida/ALJJyrB8rUEh64NUXXTrw3hAPRfZlWDOExZ0aD24chN4_QBW366sM_6q7HVPVKs0RwUmBUyNvTvRWFvVDHZyKBr1kHxI9-1dYjqq6RMPLWlefFDf6zMxcqik4NIDyN7k2sXsFTSSeqCKVQuh7gUbjUjwDOal8qB_b6iirSh9J1WWSTkTaC-tBTi8HgMicQB2s2qdPnBtgdlEScK21n-gjQ5I8mxWQV7JWaETX53qsXx4oLRf_qrL2MK7bYa17IEm',
    alt: 'Amaran 200xS studio COB light',
    category: 'light',
    defaultFloorX: 28,
    defaultFloorY: 64,
    iconName: 'wb_sunny',
  },
  {
    id: 'godox-lp600bi',
    name: 'Godox LP600Bi',
    subtitle: 'Rim / Hair Fill Panel',
    imageUrl:
      'https://lh3.googleusercontent.com/aida/ALJJyrBY1BJblew1Pb9nNc5Lp7XOaFi78v23bIeIrU_033Y-NBUVh4zuZSatLLayuLSZoelBj-NZp-lx7KRzLTqK1mcRmz7kYNmn09_SUCXL3Dq8j31VjmK6oLPE0tli32QVE9U7CAxvIyCIJNe9tE3LHDTX6kKoDzB0z2OLmisCava_VXfuHzZgSPBKdOIzFzAOkWjkvtAvTtWJ71bMXi7B0EstKpuBm2o2EfSZgcpClKhvyl3Sjj-05wbwkLtqBQ',
    alt: 'Godox LP600Bi LED panel',
    category: 'light',
    defaultFloorX: 74,
    defaultFloorY: 36,
    iconName: 'light_mode',
  },
  {
    id: 'lantern-26',
    name: 'Lantern 26',
    subtitle: '65cm Omnidirectional Softbox',
    imageUrl:
      'https://lh3.googleusercontent.com/aida/ALJJyrBWzDnQlR4QFMCa3XtABudf_-AmdrOVH5DQEdRdsALesC9WZ9r3j1RFRJ0Qp0EmuZuDH-egGDdOXr6dT-i1g368ejliWti6Ji7kdsWk0MZ0jouAsvK-7n0mQYWGoY5IjnrDyejV9jC6XjtMASzmNVU3hsDjkP3XvtdP-XPIYGi0Js02I7rgDiQvylWh7y4vkmg2oGb42ZlS8rTQ1-YW6ISu2lBGv08mie5dkCt7S4nSHZOwc-pTyaTOug',
    alt: 'Lantern 26 softbox modifier',
    category: 'modifier',
    defaultFloorX: 34,
    defaultFloorY: 56,
    iconName: 'flare',
  },
  {
    id: 'glass-mc-desk',
    name: 'Glass MC Desk',
    subtitle: '1,600 mm Smoked Tempered',
    imageUrl:
      'https://lh3.googleusercontent.com/aida/ALJJyrA-mdXnwYU_tcRR69rsW8hpR7Rv7UOcB2cYA_FE1SoqvL15AZIlskMXqWzrsouU5Kgt9VLCc5G8HAujNwsTit3sASmfaKFY6enUjPaU6Bi0dNxqKWCRWDqL5pKbeeOrHQPQzao5nFxkhWGyUyQNwX-37cD8y1RIhJUJ9ysF8qqpaFhb8WfBk-d4gvITE-kuVIRznw1ixgwyj3s8qoMpEzipAW4fwf2nTo4hTUirIMuwQquEiKgvNFEaDg',
    alt: 'Glass MC Desk',
    category: 'furniture',
    defaultFloorX: 50,
    defaultFloorY: 42,
    iconName: 'table_restaurant',
  },
];

export const DESIGN_PRESETS: DesignPreset[] = [
  {
    id: 1,
    label: 'Opt 1: Recessed Frame',
    shortDesc: 'Shadow-gap perimeter trim with recessed travertine niche',
    waveDepthMm: 45,
    seamCount: 3,
    previewImage: STUDIO_PREVIEW_IMAGE,
  },
  {
    id: 2,
    label: 'Opt 2: Sweeping Wave',
    shortDesc: '3D cantilevered travertine ribbon + 5mm bronze nose',
    waveDepthMm: 85,
    seamCount: 3,
    previewImage: STUDIO_PREVIEW_IMAGE,
  },
  {
    id: 3,
    label: 'Opt 3: Split V-Wings',
    shortDesc: 'V-beveled Roman travertine + warm LED channels & walnut slats (150 DPI UV)',
    waveDepthMm: 65,
    seamCount: 3,
    previewImage: UV_V_BEVEL_WALL_IMAGE,
  },
];

export const MATERIAL_SWATCHES: MaterialSwatch[] = [
  {
    id: 'travertine',
    name: 'Honed Roman Travertine',
    hex: '#C7B9A5',
    finish: 'Matte Unfilled Veined Relief',
    areaSqm: '3.24 m²',
  },
  {
    id: 'walnut',
    name: 'Smoked Espresso Walnut',
    hex: '#3D281D',
    finish: '16-Flute Half-Round Timber',
    areaSqm: '3.80 m²',
  },
  {
    id: 'bronze',
    name: 'Champagne Bronze Accent',
    hex: '#C5A065',
    finish: 'Brushed 5mm Bullnose Trim',
    areaSqm: '0.42 m²',
  },
  {
    id: 'fabric-floor',
    name: 'Black Fabric Floor',
    hex: '#0C0D0F',
    finish: '200mm Acoustic Light Trap',
    areaSqm: '0.80 m²',
  },
];
