import * as THREE from "three";

const COLOR_CACHE = new Map<string, THREE.Color>();

/**
 * Resolves a CSS variable (e.g. "--cyan", "--green", "--red") to a THREE.Color.
 * Reads once from getComputedStyle and caches the result for performance.
 */
export function getThemeColor(cssVarName: string, fallbackHex: string = "#22D3EE"): THREE.Color {
  if (typeof window === "undefined") {
    return new THREE.Color(fallbackHex);
  }

  const cleanName = cssVarName.startsWith("--") ? cssVarName : `--${cssVarName}`;
  if (COLOR_CACHE.has(cleanName)) {
    return COLOR_CACHE.get(cleanName)!.clone();
  }

  try {
    const rawVal = getComputedStyle(document.documentElement).getPropertyValue(cleanName).trim();
    if (!rawVal) {
      const color = new THREE.Color(fallbackHex);
      COLOR_CACHE.set(cleanName, color);
      return color.clone();
    }

    // If it's a hex or rgb value
    const color = new THREE.Color(rawVal);
    COLOR_CACHE.set(cleanName, color);
    return color.clone();
  } catch (err) {
    console.warn(`Failed to parse CSS variable ${cleanName} into THREE.Color, using fallback ${fallbackHex}`);
    const color = new THREE.Color(fallbackHex);
    COLOR_CACHE.set(cleanName, color);
    return color.clone();
  }
}

/**
 * Clears the color cache (e.g. if theme dynamic classes change).
 */
export function clearThemeColorCache(): void {
  COLOR_CACHE.clear();
}

/**
 * Traverses a THREE Object3D / Scene and disposes of all geometries, materials, and textures.
 * Used during component unmount to guarantee zero GPU memory leaks.
 */
export function disposeThreeScene(obj: THREE.Object3D): void {
  obj.traverse((child: any) => {
    if (child.isMesh || child.isPoints || child.isLine) {
      if (child.geometry) {
        child.geometry.dispose();
      }
      if (child.material) {
        if (Array.isArray(child.material)) {
          child.material.forEach((mat: THREE.Material) => disposeMaterial(mat));
        } else {
          disposeMaterial(child.material);
        }
      }
    }
  });
}

function disposeMaterial(mat: THREE.Material): void {
  mat.dispose();
  // Dispose attached textures
  for (const key of Object.keys(mat)) {
    const val = (mat as any)[key];
    if (val && typeof val === "object" && "isTexture" in val && typeof val.dispose === "function") {
      val.dispose();
    }
  }
}
