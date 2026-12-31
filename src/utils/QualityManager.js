/**
 * Mobile-primary + Intel Iris Xe GPU-aware adaptive quality profiles.
 */

export const QUALITY_PROFILES = {
  mobile: {
    id: 'mobile',
    label: 'MOBILE',
    maxDpr: 1.25,
    shadowSize: 512,
    particleCount: 240,
    ribbonCount: 4
  },
  balanced: {
    id: 'balanced',
    label: 'BALANCED',
    maxDpr: 1.4,
    shadowSize: 1024,
    particleCount: 480,
    ribbonCount: 6
  },
  high: {
    id: 'high',
    label: 'ULTRA',
    maxDpr: 1.85,
    shadowSize: 2048,
    particleCount: 920,
    ribbonCount: 8
  }
};

export function isTouchPrimaryDevice() {
  return (
    window.matchMedia?.('(pointer: coarse)').matches ||
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
  );
}

export function detectInitialQuality(renderer) {
  const isMobile = isTouchPrimaryDevice() || window.innerWidth < 820;
  if (isMobile) {
    return { mode: 'auto', profile: QUALITY_PROFILES.mobile, gpuName: 'Mobile GPU', isMobile: true };
  }

  let gpuName = 'Standard WebGL GPU';
  try {
    const gl = renderer.getContext();
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    if (debugInfo) {
      gpuName = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || gpuName;
    }
  } catch {
    // Ignore restricted WebGL debug extension
  }

  const isIntegrated = /Intel|Iris|UHD|HD Graphics|SwiftShader|Apple M1|Mesa/i.test(gpuName);
  return {
    mode: 'auto',
    profile: isIntegrated ? QUALITY_PROFILES.balanced : QUALITY_PROFILES.high,
    gpuName,
    isMobile: false
  };
}
