export type CropKey = "corn" | "wheat" | "tomato" | "sunflower";

export interface CropInfo {
  key: CropKey;
  name: string;
  baseTemp: number;
  upperTemp: number;
  gddTarget: number; // approximate early vegetative target
}

export const CROPS: CropInfo[] = [
  { key: "corn", name: "Mısır", baseTemp: 10, upperTemp: 30, gddTarget: 120 },
  { key: "wheat", name: "Buğday", baseTemp: 4, upperTemp: 24, gddTarget: 90 },
  { key: "tomato", name: "Domates", baseTemp: 10, upperTemp: 30, gddTarget: 140 },
  { key: "sunflower", name: "Ayçiçeği", baseTemp: 8, upperTemp: 30, gddTarget: 110 },
];

export const DEFAULT_CROP: CropInfo = CROPS[0];
