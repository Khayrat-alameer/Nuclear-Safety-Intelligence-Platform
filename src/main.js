import * as THREE from 'three';
import { initReactorHUD, switchReactorType, setReactorPerfSettings } from './reactor.js';

// ═══════════════════════════════════════════════════════════
// PERFORMANCE OPTIMIZATION UTILITIES
// ═══════════════════════════════════════════════════════════

const PerformanceManager = {
  // Detect mobile/low-end devices
  isMobile: () => {
    return window.matchMedia('(pointer: coarse)').matches || 
           window.innerWidth < 768 ||
           navigator.hardwareConcurrency <= 4;
  },
  
  isLowEndDevice: () => {
    const memory = navigator.deviceMemory || 4;
    const cores = navigator.hardwareConcurrency || 4;
    return memory < 4 || cores < 4;
  },
  
  // Get optimized settings based on device
  getSettings: () => {
    const isMobile = PerformanceManager.isMobile();
    const isLowEnd = PerformanceManager.isLowEndDevice();
    
    return {
      // Particle counts
      globeParticles: isLowEnd ? 500 : (isMobile ? 800 : 1500),
      flowParticles: isLowEnd ? 1 : (isMobile ? 2 : 3),
      reactorCoolantParticles: isLowEnd ? 50 : (isMobile ? 80 : 150),
      
      // Rendering quality
      antialias: !isLowEnd,
      pixelRatio: isLowEnd ? 1 : Math.min(window.devicePixelRatio, 2),
      shadowMap: !isMobile,
      
      // Animation
      enableFlowAnimations: !isLowEnd,
      enableParticleAnimations: true,
      targetFPS: isLowEnd ? 30 : 60,
      
      // Lazy loading
      lazyLoadGlobe: true,
      lazyLoadReactorHUD: true
    };
  },
  
  // Intersection Observer for lazy loading
  createLazyLoader: (callback, options = {}) => {
    const defaultOptions = {
      root: null,
      rootMargin: '100px',
      threshold: 0.1
    };
    
    return new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          callback(entry.target);
          observer.unobserve(entry.target);
        }
      });
    }, { ...defaultOptions, ...options });
  }
};

// Global settings
const PERF_SETTINGS = PerformanceManager.getSettings();
console.log('Performance settings:', PERF_SETTINGS);

// ═══════════════════════════════════════════════════════════
// PROFESSIONAL ERROR HANDLING & BOUNDARIES
// ═══════════════════════════════════════════════════════════

const ErrorHandler = {
  errors: [],
  maxErrors: 10,
  
  log: (error, context = '') => {
    const errorInfo = {
      timestamp: new Date().toISOString(),
      message: error.message || error,
      context: context,
      stack: error.stack || 'No stack trace'
    };
    
    ErrorHandler.errors.unshift(errorInfo);
    if (ErrorHandler.errors.length > ErrorHandler.maxErrors) {
      ErrorHandler.errors.pop();
    }
    
    console.error(`[${context}]`, error);
    
    // Dispatch error event for UI handling
    window.dispatchEvent(new CustomEvent('app-error', {
      detail: errorInfo
    }));
  },
  
  createFallback: (container, message = 'Unable to load 3D visualization') => {
    if (!container) return;
    
    container.innerHTML = `
      <div class="error-state">
        <div class="error-icon">⚠️</div>
        <div class="error-title">SYSTEM ERROR</div>
        <div class="error-message">${message}</div>
        <button class="error-retry-btn" onclick="location.reload()">RETRY CONNECTION</button>
      </div>
    `;
  },
  
  wrap: (fn, context) => {
    return (...args) => {
      try {
        return fn(...args);
      } catch (error) {
        ErrorHandler.log(error, context);
        return null;
      }
    };
  },
  
  // Global error listener
  init: () => {
    window.addEventListener('error', (e) => {
      ErrorHandler.log(e.error || e.message, 'Global');
    });
    
    window.addEventListener('unhandledrejection', (e) => {
      ErrorHandler.log(e.reason, 'Unhandled Promise');
    });
  }
};

ErrorHandler.init();

// ═══════════════════════════════════════════════════════════
// MEMORY MANAGEMENT SYSTEM
// ═══════════════════════════════════════════════════════════

const MemoryManager = {
  trackedObjects: new Map(),
  cleanupCallbacks: [],
  
  track: (id, object, cleanupFn) => {
    MemoryManager.trackedObjects.set(id, { object, cleanupFn });
  },
  
  cleanup: (id) => {
    const tracked = MemoryManager.trackedObjects.get(id);
    if (tracked) {
      try {
        if (tracked.cleanupFn) tracked.cleanupFn(tracked.object);
        MemoryManager.trackedObjects.delete(id);
        console.log(`[MemoryManager] Cleaned up: ${id}`);
      } catch (e) {
        ErrorHandler.log(e, `Memory cleanup: ${id}`);
      }
    }
  },
  
  cleanupAll: () => {
    MemoryManager.trackedObjects.forEach((tracked, id) => {
      MemoryManager.cleanup(id);
    });
  },
  
  // Show cleanup indicator
  showCleanupIndicator: (message) => {
    const indicator = document.querySelector('.cleanup-indicator');
    if (indicator) {
      indicator.textContent = message;
      indicator.classList.add('visible');
      setTimeout(() => indicator.classList.remove('visible'), 2000);
    }
  },
  
  // Force garbage collection hint (not guaranteed)
  hintGC: () => {
    if (window.gc) {
      window.gc();
    }
  }
};

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
  MemoryManager.cleanupAll();
});

// ═══════════════════════════════════════════════════════════
// PROFESSIONAL LOADING SYSTEM
// ═══════════════════════════════════════════════════════════

const LoadingManager = {
  stages: [
    { id: 'init', label: 'Initializing systems...', weight: 10 },
    { id: 'globe', label: 'Loading 3D globe...', weight: 40 },
    { id: 'reactors', label: 'Mapping reactor locations...', weight: 25 },
    { id: 'ui', label: 'Preparing interface...', weight: 15 },
    { id: 'finalize', label: 'Finalizing...', weight: 10 }
  ],
  currentStage: 0,
  totalProgress: 0,
  
  init: () => {
    LoadingManager.loader = document.getElementById('loader');
    LoadingManager.progressBar = document.querySelector('.loader-progress-fill');
    LoadingManager.statusText = document.querySelector('.loader-text');
  },
  
  updateProgress: (stage, percent) => {
    const stageInfo = LoadingManager.stages.find(s => s.id === stage);
    if (!stageInfo) return;
    
    const stageBase = LoadingManager.stages
      .slice(0, LoadingManager.stages.indexOf(stageInfo))
      .reduce((sum, s) => sum + s.weight, 0);
    
    const stageProgress = (percent / 100) * stageInfo.weight;
    const totalProgress = Math.min(100, stageBase + stageProgress);
    
    if (LoadingManager.progressBar) {
      LoadingManager.progressBar.style.width = `${totalProgress}%`;
    }
    
    if (LoadingManager.statusText && percent < 100) {
      LoadingManager.statusText.textContent = stageInfo.label;
    }
    
    LoadingManager.totalProgress = totalProgress;
  },
  
  complete: () => {
    if (LoadingManager.progressBar) {
      LoadingManager.progressBar.style.width = '100%';
    }
    if (LoadingManager.statusText) {
      LoadingManager.statusText.textContent = 'SYSTEM READY';
    }
    
    setTimeout(() => {
      if (LoadingManager.loader) {
        LoadingManager.loader.classList.add('hidden');
        document.body.classList.add('app-loaded');
      }
    }, 500);
  }
};

LoadingManager.init();

// ═══════════════════════════════════════════════════════════
// INITIALIZATION SEQUENCE
// ═══════════════════════════════════════════════════════════

const AppInitializer = {
  initialized: false,
  initQueue: [],
  
  register: (name, fn, priority = 5) => {
    AppInitializer.initQueue.push({ name, fn, priority });
    AppInitializer.initQueue.sort((a, b) => b.priority - a.priority);
  },
  
  run: async () => {
    if (AppInitializer.initialized) return;
    
    console.log('[AppInitializer] Starting initialization sequence...');
    
    for (const item of AppInitializer.initQueue) {
      try {
        console.log(`[AppInitializer] Initializing: ${item.name}`);
        await item.fn();
      } catch (error) {
        ErrorHandler.log(error, `Init: ${item.name}`);
      }
    }
    
    AppInitializer.initialized = true;
    LoadingManager.complete();
    console.log('[AppInitializer] Initialization complete');
  }
};

// Register core initializations
AppInitializer.register('Performance Settings', () => {
  LoadingManager.updateProgress('init', 50);
  return Promise.resolve();
}, 10);

AppInitializer.register('Error Handling', () => {
  LoadingManager.updateProgress('init', 100);
  return Promise.resolve();
}, 9);

// Start initialization
document.addEventListener('DOMContentLoaded', () => {
  AppInitializer.run();
});

// Hide loader after max 5s fallback
setTimeout(() => {
  if (!document.body.classList.contains('app-loaded')) {
    LoadingManager.complete();
  }
}, 5000);  
  
// Custom cursor logic removed for performance.
  
// Ticker time  
function updateTickerTime() {  
  const now = new Date().toUTCString();  
  document.getElementById('tickerTime').textContent = now;  
  document.getElementById('tickerTime2').textContent = now;  
}  
updateTickerTime();  
setInterval(updateTickerTime, 60000);  
  
// Typewriter effect  
const phrases = ['INTELLIGENCE', 'MONITORING', 'ANALYSIS', 'INTELLIGENCE'];  
let phraseIdx = 0, charIdx = 0, deleting = false;  
const tw = document.getElementById('typewriter');  
function typeWriter() {  
  const current = phrases[phraseIdx];  
  if (!deleting) {  
    tw.textContent = current.slice(0, charIdx + 1);  
    charIdx++;  
    if (charIdx === current.length) {  
      deleting = true;  
      setTimeout(typeWriter, 2000);  
      return;  
    }  
  } else {  
    tw.textContent = current.slice(0, charIdx - 1);  
    charIdx--;  
    if (charIdx === 0) {  
      deleting = false;  
      phraseIdx = (phraseIdx + 1) % phrases.length;  
    }  
  }  
  setTimeout(typeWriter, deleting ? 60 : 100);  
}  
setTimeout(typeWriter, 2500);  
  
// Animate stats counter  
function animateCounter(el, target, suffix = '', decimals = 0) {  
  let start = 0;  
  const duration = 2000;  
  const step = (timestamp) => {  
    if (!start) start = timestamp;  
    const progress = Math.min((timestamp - start) / duration, 1);  
    const eased = 1 - Math.pow(1 - progress, 3);  
    const value = eased * target;  
    el.textContent = decimals > 0  
      ? value.toFixed(decimals) + suffix  
      : Math.floor(value) + suffix;  
    if (progress < 1) requestAnimationFrame(step);  
  };  
  requestAnimationFrame(step);  
}  
setTimeout(() => {  
  animateCounter(document.getElementById('stat-reactors'), 413);  
  animateCounter(document.getElementById('stat-years'), 18412);  
}, 2400);  

// ── THREE.JS PROFESSIONAL GLOBE ──
const globeCanvas = document.getElementById('globe-canvas');
const globeRenderer = new THREE.WebGLRenderer({ 
  canvas: globeCanvas, 
  antialias: PERF_SETTINGS.antialias, 
  alpha: true,
  powerPreference: 'high-performance'
});
globeRenderer.setPixelRatio(PERF_SETTINGS.pixelRatio);
globeRenderer.outputColorSpace = THREE.SRGBColorSpace;

const globeContainer = globeCanvas.parentElement;
let containerWidth = globeContainer.clientWidth;
let containerHeight = globeContainer.clientHeight;
globeRenderer.setSize(containerWidth, containerHeight);

const globeScene = new THREE.Scene();
const globeCamera = new THREE.PerspectiveCamera(45, containerWidth / containerHeight, 0.1, 1000);
globeCamera.position.set(2.8, 0.3, 3.2);
globeCamera.lookAt(0, 0, 0);

// Fresnel Atmosphere Shader
const atmosphereVertexShader = `
  varying vec3 vNormal;
  varying vec3 vPosition;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    vPosition = (modelViewMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const atmosphereFragmentShader = `
  varying vec3 vNormal;
  varying vec3 vPosition;
  void main() {
    vec3 viewDir = normalize(-vPosition);
    float fresnel = pow(1.0 - abs(dot(viewDir, vNormal)), 3.0);
    vec3 color = mix(vec3(0.0, 0.05, 0.15), vec3(0.0, 0.83, 1.0), fresnel);
    float alpha = fresnel * 0.6;
    gl_FragColor = vec4(color, alpha);
  }
`;
const atmosphereMaterial = new THREE.ShaderMaterial({
  vertexShader: atmosphereVertexShader,
  fragmentShader: atmosphereFragmentShader,
  side: THREE.BackSide,
  transparent: true,
  depthWrite: false
});
const atmosphereGeo = new THREE.SphereGeometry(1.85, 64, 64);
const atmosphereMesh = new THREE.Mesh(atmosphereGeo, atmosphereMaterial);
globeScene.add(atmosphereMesh);

// Inner glow sphere
const innerGlowGeo = new THREE.SphereGeometry(1.52, 64, 64);
const innerGlowMat = new THREE.ShaderMaterial({
  vertexShader: atmosphereVertexShader,
  fragmentShader: `
    varying vec3 vNormal;
    varying vec3 vPosition;
    void main() {
      vec3 viewDir = normalize(-vPosition);
      float fresnel = pow(1.0 - abs(dot(viewDir, vNormal)), 2.5);
      vec3 color = vec3(0.0, 0.83, 1.0);
      gl_FragColor = vec4(color, fresnel * 0.3);
    }
  `,
  side: THREE.FrontSide,
  transparent: true,
  depthWrite: false
});
const innerGlowMesh = new THREE.Mesh(innerGlowGeo, innerGlowMat);
globeScene.add(innerGlowMesh);

// Solid globe core with enhanced material
const coreGeometry = new THREE.SphereGeometry(1.5, 128, 128);
const coreMaterial = new THREE.MeshStandardMaterial({
  color: 0x000a14,
  emissive: 0x001830,
  emissiveIntensity: 0.5,
  metalness: 0.8,
  roughness: 0.4,
  transparent: true,
  opacity: 0.95
});
const coreGlobe = new THREE.Mesh(coreGeometry, coreMaterial);
globeScene.add(coreGlobe);

// Wireframe overlay with better visibility
const wireframeGeo = new THREE.SphereGeometry(1.502, 48, 48);
const wireframeMat = new THREE.MeshBasicMaterial({
  color: 0x00D4FF,
  wireframe: true,
  transparent: true,
  opacity: 0.04
});
const wireframeGlobe = new THREE.Mesh(wireframeGeo, wireframeMat);
globeScene.add(wireframeGlobe);

// Procedural continent outlines
const continentGroup = new THREE.Group();
function createContinentPoints(lat, lon, radius, intensity) {
  const points = [];
  const phi = (90 - lat) * Math.PI / 180;
  const theta = (lon + 180) * Math.PI / 180;
  points.push(new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  ));
  return points;
}

const continentData = [
  // North America
  { points: [[50,-130],[45,-125],[40,-105],[30,-100],[25,-105],[30,-85],[35,-75],[40,-70],[45,-75],[50,-95]], name: 'North America' },
  // South America
  { points: [[5,-80],[-5,-80],[-15,-75],[-25,-65],[-35,-70],[-45,-75],[-55,-70],[-10,-80]], name: 'South America' },
  // Europe
  { points: [[60,-10],[55,10],[50,30],[45,40],[40,30],[35,25],[43,10],[50,0]], name: 'Europe' },
  // Africa
  { points: [[35,-5],[30,30],[10,40],[-5,40],[-25,30],[-35,20],[-30,15],[0,5]], name: 'Africa' },
  // Asia
  { points: [[70,60],[60,100],[50,130],[35,140],[25,130],[10,105],[5,100],[15,80],[30,70],[40,60]], name: 'Asia' },
  // Australia
  { points: [[-15,130],[-25,115],[-35,140],[-30,150],[-20,150]], name: 'Australia' },
];

continentData.forEach(continent => {
  const contourPoints = [];
  continent.points.forEach(([lat, lon]) => {
    const pts = createContinentPoints(lat, lon, 1.505, 1);
    contourPoints.push(pts[0]);
  });
  if (contourPoints.length > 2) {
    const curve = new THREE.CatmullRomCurve3(contourPoints, true);
    const points = curve.getPoints(100);
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    const material = new THREE.LineBasicMaterial({ 
      color: 0x00D4FF, 
      transparent: true, 
      opacity: 0.15 
    });
    const contour = new THREE.Line(geometry, material);
    continentGroup.add(contour);
  }
});
globeScene.add(continentGroup);

// Enhanced latitude/longitude grid
function createGridLine(type, value) {
  const points = [];
  const segments = 128;
  
  if (type === 'lat') {
    const latRad = value * Math.PI / 180;
    for (let i = 0; i <= segments; i++) {
      const lon = (i / segments) * Math.PI * 2;
      points.push(new THREE.Vector3(
        1.503 * Math.cos(latRad) * Math.cos(lon),
        1.503 * Math.sin(latRad),
        1.503 * Math.cos(latRad) * Math.sin(lon)
      ));
    }
  } else {
    const lonRad = value * Math.PI / 180;
    for (let i = 0; i <= segments; i++) {
      const lat = ((i / segments) * 180 - 90) * Math.PI / 180;
      points.push(new THREE.Vector3(
        1.503 * Math.cos(lat) * Math.cos(lonRad),
        1.503 * Math.sin(lat),
        1.503 * Math.cos(lat) * Math.sin(lonRad)
      ));
    }
  }
  
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const isEquator = type === 'lat' && value === 0;
  const isPrimeMeridian = type === 'lon' && value === 0;
  const material = new THREE.LineBasicMaterial({ 
    color: 0x00D4FF, 
    transparent: true, 
    opacity: isEquator || isPrimeMeridian ? 0.12 : 0.04
  });
  return new THREE.Line(geometry, material);
}

const gridGroup = new THREE.Group();
[-60, -30, 0, 30, 60].forEach(lat => gridGroup.add(createGridLine('lat', lat)));
for (let lon = -150; lon <= 180; lon += 30) gridGroup.add(createGridLine('lon', lon));
globeScene.add(gridGroup);

// Expanded reactor data with full details
const reactorLocations = [
  { lat: 33.39, lon: -112.86, name: 'Palo Verde NPP', country: 'USA', type: 'PWR', capacity: '3,937 MW', status: 'safe', safety: 96 },
  { lat: 34.81, lon: -87.31, name: 'Browns Ferry NPP', country: 'USA', type: 'BWR', capacity: '3,294 MW', status: 'safe', safety: 89 },
  { lat: 34.79, lon: -82.89, name: 'Oconee NPP', country: 'USA', type: 'PWR', capacity: '2,538 MW', status: 'safe', safety: 94 },
  { lat: 28.81, lon: -96.53, name: 'South Texas NPP', country: 'USA', type: 'PWR', capacity: '2,700 MW', status: 'safe', safety: 91 },
  { lat: 32.53, lon: -112.19, name: 'Palo Verde NPP', country: 'USA', type: 'PWR', capacity: '3,942 MW', status: 'safe', safety: 97 },
  { lat: 35.08, lon: -106.43, name: 'Braidwood NPP', country: 'USA', type: 'PWR', capacity: '2,327 MW', status: 'safe', safety: 93 },
  { lat: 41.23, lon: -88.16, name: 'LaSalle NPP', country: 'USA', type: 'BWR', capacity: '2,265 MW', status: 'safe', safety: 88 },
  { lat: 39.47, lon: -76.56, name: 'Calvert Cliffs NPP', country: 'USA', type: 'PWR', capacity: '1,730 MW', status: 'safe', safety: 92 },
  { lat: 49.53, lon: -1.88, name: 'Flamanville NPP', country: 'FRANCE', type: 'PWR', capacity: '2,652 MW', status: 'safe', safety: 91 },
  { lat: 49.08, lon: 6.23, name: 'Cattenom NPP', country: 'FRANCE', type: 'PWR', capacity: '5,200 MW', status: 'safe', safety: 90 },
  { lat: 50.64, lon: 2.90, name: 'Gravelines NPP', country: 'FRANCE', type: 'PWR', capacity: '5,706 MW', status: 'safe', safety: 93 },
  { lat: 47.23, lon: 0.16, name: 'Chinon NPP', country: 'FRANCE', type: 'PWR', capacity: '3,804 MW', status: 'safe', safety: 89 },
  { lat: 47.95, lon: 7.49, name: 'Fessenheim NPP', country: 'FRANCE', type: 'PWR', capacity: '1,840 MW', status: 'offline', safety: 78 },
  { lat: 48.50, lon: 10.01, name: 'Isar NPP', country: 'GERMANY', type: 'PWR', capacity: '1,485 MW', status: 'monitor', safety: 85 },
  { lat: 53.43, lon: 9.34, name: 'Brokdorf NPP', country: 'GERMANY', type: 'PWR', capacity: '1,480 MW', status: 'monitor', safety: 87 },
  { lat: 37.42, lon: 141.03, name: 'Fukushima Daiichi', country: 'JAPAN', type: 'BWR', capacity: '4,696 MW', status: 'incident', safety: 0 },
  { lat: 37.32, lon: 141.01, name: 'Fukushima Daini', country: 'JAPAN', type: 'BWR', capacity: '4,400 MW', status: 'monitor', safety: 75 },
  { lat: 37.28, lon: 138.25, name: 'Kashiwazaki-Kariwa', country: 'JAPAN', type: 'BWR', capacity: '8,212 MW', status: 'monitor', safety: 77 },
  { lat: 34.76, lon: 137.37, name: 'Hamaoka NPP', country: 'JAPAN', type: 'BWR', capacity: '5,400 MW', status: 'safe', safety: 82 },
  { lat: 34.02, lon: 129.33, name: 'Hanbit NPP', country: 'S. KOREA', type: 'PWR', capacity: '5,875 MW', status: 'safe', safety: 96 },
  { lat: 35.71, lon: 129.31, name: 'Hanul NPP', country: 'S. KOREA', type: 'PWR', capacity: '5,900 MW', status: 'safe', safety: 97 },
  { lat: 37.10, lon: 126.26, name: 'Kori NPP', country: 'S. KOREA', type: 'PWR', capacity: '3,520 MW', status: 'safe', safety: 95 },
  { lat: 51.51, lon: 35.08, name: 'Zaporizhzhia NPP', country: 'UKRAINE', type: 'VVER', capacity: '5,700 MW', status: 'monitor', safety: 58 },
  { lat: 51.28, lon: 30.22, name: 'Chernobyl NPP', country: 'UKRAINE', type: 'RBMK', capacity: '4,000 MW', status: 'incident', safety: 0 },
  { lat: 60.06, lon: 30.24, name: 'Leningrad NPP', country: 'RUSSIA', type: 'RBMK', capacity: '4,000 MW', status: 'safe', safety: 82 },
  { lat: 51.39, lon: 46.62, name: 'Balakovo NPP', country: 'RUSSIA', type: 'VVER', capacity: '4,000 MW', status: 'safe', safety: 88 },
  { lat: 31.12, lon: 29.87, name: 'El Dabaa NPP', country: 'EGYPT', type: 'VVER', capacity: '4,800 MW', status: 'construction', safety: 99 },
  { lat: 36.15, lon: 33.34, name: 'Akkuyu NPP', country: 'TURKEY', type: 'VVER', capacity: '4,800 MW', status: 'construction', safety: 99 },
  { lat: 30.20, lon: 35.30, name: 'Barakah NPP', country: 'UAE', type: 'APR-1400', capacity: '5,600 MW', status: 'safe', safety: 99 },
  { lat: 22.57, lon: 88.36, name: 'Kudankulam NPP', country: 'INDIA', type: 'VVER', capacity: '2,000 MW', status: 'safe', safety: 92 },
  { lat: 28.61, lon: 77.21, name: 'Delhi NPP', country: 'INDIA', type: 'PHWR', capacity: '440 MW', status: 'safe', safety: 90 },
  { lat: 30.38, lon: 116.05, name: 'Qinshan NPP', country: 'CHINA', type: 'PWR', capacity: '4,320 MW', status: 'safe', safety: 93 },
  { lat: 31.40, lon: 121.45, name: 'Daya Bay NPP', country: 'CHINA', type: 'PWR', capacity: '1,884 MW', status: 'safe', safety: 94 },
  { lat: 39.30, lon: 117.43, name: 'Tianjin NPP', country: 'CHINA', type: 'PWR', capacity: '1,000 MW', status: 'safe', safety: 91 },
  { lat: 22.14, lon: 113.48, name: 'Yangjiang NPP', country: 'CHINA', type: 'CPR-1000', capacity: '6,090 MW', status: 'safe', safety: 95 },
  { lat: 51.41, lon: -1.01, name: 'Sizewell B NPP', country: 'UK', type: 'PWR', capacity: '1,198 MW', status: 'safe', safety: 93 },
  { lat: 51.29, lon: -2.99, name: 'Hinkley Point C NPP', country: 'UK', type: 'EPR', capacity: '3,260 MW', status: 'construction', safety: 99 },
  { lat: 56.46, lon: -3.06, name: 'Torness NPP', country: 'UK', type: 'AGR', capacity: '1,264 MW', status: 'safe', safety: 88 },
  { lat: 56.09, lon: -106.23, name: 'Darlington NPP', country: 'CANADA', type: 'CANDU', capacity: '3,512 MW', status: 'safe', safety: 94 },
  { lat: 46.20, lon: 6.11, name: 'Gösgen NPP', country: 'SWITZERLAND', type: 'PWR', capacity: '1,065 MW', status: 'safe', safety: 96 },
  { lat: -33.85, lon: 151.21, name: 'Lucas Heights', country: 'AUSTRALIA', type: 'Research', capacity: '20 MW', status: 'safe', safety: 98 },
  { lat: -25.58, lon: -53.93, name: 'Angra NPP', country: 'BRAZIL', type: 'PWR', capacity: '1,998 MW', status: 'safe', safety: 89 },
  { lat: 44.03, lon: 28.32, name: 'Cernavodă NPP', country: 'ROMANIA', type: 'CANDU', capacity: '1,410 MW', status: 'safe', safety: 91 },
  { lat: 47.23, lon: 8.54, name: 'Beznau NPP', country: 'SWITZERLAND', type: 'PWR', capacity: '730 MW', status: 'safe', safety: 95 },
];

const statusColors = {
  safe: 0x39FF14,
  monitor: 0xFFD700,
  offline: 0x888888,
  incident: 0xFF2D2D,
  construction: 0x00D4FF
};

function latLonToWorld(lat, lon, radius) {
  const phi = (90 - lat) * Math.PI / 180;
  const theta = (lon + 180) * Math.PI / 180;
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  );
}

// Create glow texture for markers (must be defined before use)
function createGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.3, 'rgba(255,255,255,0.5)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

// Create professional reactor markers
const markerGroup = new THREE.Group();
const markerMeshes = [];
const tooltipData = [];

const glowTexture = createGlowTexture(); // Create texture once

reactorLocations.forEach((reactor, idx) => {
  const pos = latLonToWorld(reactor.lat, reactor.lon, 1.52);
  const color = statusColors[reactor.status] || statusColors.safe;
  
  // Main dot
  const dotGeo = new THREE.SphereGeometry(0.025, 16, 16);
  const dotMat = new THREE.MeshBasicMaterial({ color });
  const dot = new THREE.Mesh(dotGeo, dotMat);
  dot.position.copy(pos);
  dot.userData = { ...reactor, index: idx };
  markerGroup.add(dot);
  markerMeshes.push(dot);
  
  // Glow sprite
  const spriteMat = new THREE.SpriteMaterial({
    map: glowTexture,
    color: color,
    transparent: true,
    opacity: 0.7,
    blending: THREE.AdditiveBlending
  });
  const sprite = new THREE.Sprite(spriteMat);
  sprite.position.copy(pos);
  sprite.scale.set(0.15, 0.15, 1);
  markerGroup.add(sprite);
  
  // Pulse ring
  const ringGeo = new THREE.RingGeometry(0.025, 0.04, 32);
  const ringMat = new THREE.MeshBasicMaterial({ 
    color, 
    transparent: true, 
    opacity: 0.6, 
    side: THREE.DoubleSide 
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.copy(pos);
  ring.lookAt(0, 0, 0);
  ring.userData = { 
    phase: Math.random() * Math.PI * 2,
    pulseSpeed: 0.8 + Math.random() * 0.4
  };
  markerGroup.add(ring);
  
  // Vertical beam for important reactors
  if (reactor.status === 'incident' || reactor.status === 'monitor') {
    const beamGeo = new THREE.CylinderGeometry(0.004, 0.004, 0.35, 8);
    const beamMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.4
    });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.copy(pos);
    beam.position.multiplyScalar(1.15);
    beam.lookAt(0, 0, 0);
    beam.rotateX(Math.PI / 2);
    markerGroup.add(beam);
  }
  
  tooltipData.push({ reactor, position: pos });
});

globeScene.add(markerGroup);

// Connecting arcs between correlated reactors
function createArc(start, end, color) {
  const midHeight = 0.3;
  const curve = new THREE.QuadraticBezierCurve3(
    start,
    new THREE.Vector3(
      (start.x + end.x) / 2,
      (start.y + end.y) / 2 + midHeight,
      (start.z + end.z) / 2
    ),
    end
  );
  const points = curve.getPoints(50);
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const material = new THREE.LineBasicMaterial({ 
    color, 
    transparent: true, 
    opacity: 0.15 
  });
  return new THREE.Line(geometry, material);
}

// Add some connecting arcs
const connections = [
  [0, 30], [5, 8], [20, 23], [28, 29]
];
connections.forEach(([i, j]) => {
  if (reactorLocations[i] && reactorLocations[j]) {
    const start = latLonToWorld(reactorLocations[i].lat, reactorLocations[i].lon, 1.52);
    const end = latLonToWorld(reactorLocations[j].lat, reactorLocations[j].lon, 1.52);
    const arc = createArc(start, end, 0x00D4FF);
    globeScene.add(arc);
  }
});

// Orbital rings
const orbital1Geo = new THREE.TorusGeometry(2.2, 0.002, 8, 128);
const orbital1Mat = new THREE.MeshBasicMaterial({
  color: 0x00D4FF,
  transparent: true,
  opacity: 0.12
});
const orbital1 = new THREE.Mesh(orbital1Geo, orbital1Mat);
orbital1.rotation.x = Math.PI / 4;
globeScene.add(orbital1);

const orbital2Geo = new THREE.TorusGeometry(2.0, 0.0015, 8, 128);
const orbital2Mat = new THREE.MeshBasicMaterial({
  color: 0x39FF14,
  transparent: true,
  opacity: 0.08
});
const orbital2 = new THREE.Mesh(orbital2Geo, orbital2Mat);
orbital2.rotation.x = -Math.PI / 3;
orbital2.rotation.y = Math.PI / 6;
globeScene.add(orbital2);

// Background particle field (optimized for device performance)
const particleCount = PERF_SETTINGS.globeParticles;
const particlePositions = new Float32Array(particleCount * 3);
const particleSizes = new Float32Array(particleCount);
for (let i = 0; i < particleCount; i++) {
  const radius = 3 + Math.random() * 5;
  const theta = Math.random() * Math.PI * 2;
  const phi = Math.acos(2 * Math.random() - 1);
  particlePositions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
  particlePositions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
  particlePositions[i * 3 + 2] = radius * Math.cos(phi);
  particleSizes[i] = 0.5 + Math.random() * 1.5;
}
const particleGeo = new THREE.BufferGeometry();
particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
particleGeo.setAttribute('size', new THREE.BufferAttribute(particleSizes, 1));
const particleMat = new THREE.PointsMaterial({
  color: 0x00D4FF,
  size: 0.012,
  transparent: true,
  opacity: 0.3,
  sizeAttenuation: true
});
const particleSystem = new THREE.Points(particleGeo, particleMat);
globeScene.add(particleSystem);

// Enhanced lighting
const ambientLight = new THREE.AmbientLight(0x001428, 1.5);
globeScene.add(ambientLight);

const mainLight = new THREE.DirectionalLight(0x00D4FF, 0.8);
mainLight.position.set(5, 3, 5);
globeScene.add(mainLight);

const rimLight = new THREE.DirectionalLight(0x39FF14, 0.4);
rimLight.position.set(-5, -2, -5);
globeScene.add(rimLight);

const pointLight1 = new THREE.PointLight(0x00D4FF, 1, 10);
pointLight1.position.set(3, 2, 3);
globeScene.add(pointLight1);

const pointLight2 = new THREE.PointLight(0x39FF14, 0.5, 10);
pointLight2.position.set(-3, -2, -3);
globeScene.add(pointLight2);

// Raycaster for interaction
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
let hoveredMarker = null;
let selectedMarker = null;

// Globe tooltip
const globeTooltip = document.createElement('div');
globeTooltip.className = 'globe-tooltip';
globeTooltip.style.cssText = `
  position: absolute;
  background: rgba(0,8,20,0.95);
  border: 1px solid rgba(0,212,255,0.4);
  padding: 12px 16px;
  border-radius: 4px;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.2s;
  z-index: 1000;
  min-width: 200px;
  box-shadow: 0 0 25px rgba(0,212,255,0.3);
`;
globeTooltip.innerHTML = `
  <div style="font-family:'Orbitron',monospace;font-size:10px;font-weight:700;color:#fff;margin-bottom:8px;letter-spacing:0.5px" id="gt-name">—</div>
  <div style="display:flex;gap:8px;margin-bottom:6px">
    <span style="font-size:7px;color:rgba(255,255,255,0.4);letter-spacing:1px">COUNTRY:</span>
    <span style="font-size:8px;color:var(--nuclear-blue);font-family:'Orbitron',monospace" id="gt-country">—</span>
  </div>
  <div style="display:flex;gap:8px;margin-bottom:6px">
    <span style="font-size:7px;color:rgba(255,255,255,0.4);letter-spacing:1px">TYPE:</span>
    <span style="font-size:8px;color:#fff" id="gt-type">—</span>
  </div>
  <div style="display:flex;gap:8px;margin-bottom:6px">
    <span style="font-size:7px;color:rgba(255,255,255,0.4);letter-spacing:1px">CAPACITY:</span>
    <span style="font-size:8px;color:#fff" id="gt-capacity">—</span>
  </div>
  <div style="display:flex;gap:8px;align-items:center">
    <span style="font-size:7px;color:rgba(255,255,255,0.4);letter-spacing:1px">STATUS:</span>
    <span style="font-size:8px;font-family:'Orbitron',monospace;padding:2px 6px;border:1px solid" id="gt-status">—</span>
  </div>
  <div style="margin-top:8px;padding-top:8px;border-top:1px solid rgba(0,212,255,0.1)">
    <div style="display:flex;justify-content:space-between;align-items:center">
      <span style="font-size:7px;color:rgba(255,255,255,0.4);letter-spacing:1px">SAFETY INDEX</span>
      <span style="font-size:12px;font-family:'Orbitron',monospace;font-weight:700" id="gt-safety">—</span>
    </div>
    <div style="height:3px;background:rgba(255,255,255,0.1);margin-top:4px;border-radius:1px;overflow:hidden">
      <div style="height:100%;transition:width 0.3s" id="gt-safety-bar"></div>
    </div>
  </div>
  <div style="margin-top:10px;font-size:7px;color:rgba(0,212,255,0.5);letter-spacing:1px;text-align:center">CLICK TO VIEW DETAILS</div>
`;
document.body.appendChild(globeTooltip);

// Mouse interaction
let mouseX = 0, mouseY = 0;
let targetRotationX = 0, targetRotationY = 0;
let autoRotate = true;
let isMouseDown = false;
let lastMouseX = 0, lastMouseY = 0;

globeCanvas.addEventListener('mousemove', (e) => {
  const rect = globeCanvas.getBoundingClientRect();
  mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  
  if (isMouseDown) {
    const deltaX = e.clientX - lastMouseX;
    const deltaY = e.clientY - lastMouseY;
    targetRotationY += deltaX * 0.005;
    targetRotationX += deltaY * 0.005;
    targetRotationX = Math.max(-Math.PI / 3, Math.min(Math.PI / 3, targetRotationX));
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
  }
  
  // Update tooltip position
  globeTooltip.style.left = (e.clientX + 15) + 'px';
  globeTooltip.style.top = (e.clientY - 60) + 'px';
  
  // Check for hover
  raycaster.setFromCamera(mouse, globeCamera);
  const intersects = raycaster.intersectObjects(markerMeshes);
  
  if (intersects.length > 0) {
    const marker = intersects[0].object;
    if (hoveredMarker !== marker) {
      hoveredMarker = marker;
      const data = marker.userData;
      document.getElementById('gt-name').textContent = data.name;
      document.getElementById('gt-country').textContent = data.country;
      document.getElementById('gt-type').textContent = data.type;
      document.getElementById('gt-capacity').textContent = data.capacity;
      
      const statusEl = document.getElementById('gt-status');
      const statusColors = {
        safe: { color: '#39FF14', text: 'OPERATIONAL' },
        monitor: { color: '#FFD700', text: 'MONITORING' },
        offline: { color: '#888888', text: 'OFFLINE' },
        incident: { color: '#FF2D2D', text: 'INCIDENT' },
        construction: { color: '#00D4FF', text: 'CONSTRUCTION' }
      };
      const statusInfo = statusColors[data.status] || statusColors.safe;
      statusEl.textContent = statusInfo.text;
      statusEl.style.color = statusInfo.color;
      statusEl.style.borderColor = statusInfo.color;
      
      document.getElementById('gt-safety').textContent = data.safety;
      document.getElementById('gt-safety').style.color = statusInfo.color;
      document.getElementById('gt-safety-bar').style.width = data.safety + '%';
      document.getElementById('gt-safety-bar').style.background = statusInfo.color;
      
      globeTooltip.style.opacity = '1';
      globeCanvas.style.cursor = 'pointer';
    }
  } else {
    if (hoveredMarker) {
      hoveredMarker = null;
      globeTooltip.style.opacity = '0';
      globeCanvas.style.cursor = 'grab';
    }
  }
});

globeCanvas.addEventListener('mousedown', (e) => {
  isMouseDown = true;
  autoRotate = false;
  lastMouseX = e.clientX;
  lastMouseY = e.clientY;
  globeCanvas.style.cursor = 'grabbing';
});

globeCanvas.addEventListener('mouseup', () => {
  isMouseDown = false;
  setTimeout(() => { autoRotate = true; }, 3000);
  globeCanvas.style.cursor = 'grab';
});

globeCanvas.addEventListener('mouseleave', () => {
  isMouseDown = false;
  if (hoveredMarker) {
    hoveredMarker = null;
    globeTooltip.style.opacity = '0';
  }
});

globeCanvas.addEventListener('click', () => {
  if (hoveredMarker && hoveredMarker.userData) {
    selectedMarker = hoveredMarker;
    const reactorData = hoveredMarker.userData;
    
    // Dispatch event to show Reactor HUD with reactor data
    window.dispatchEvent(new CustomEvent('show-reactor-hud', {
      detail: reactorData
    }));
  }
});

// Animation loop
let globeTime = 0;
function animateGlobe() {
  requestAnimationFrame(animateGlobe);
  globeTime += 0.008;
  
  // Auto rotation
  if (autoRotate && !isMouseDown) {
    targetRotationY += 0.001;
  }
  
  // Rotate all globe components together
  wireframeGlobe.rotation.y = targetRotationY;
  wireframeGlobe.rotation.x = targetRotationX;
  coreGlobe.rotation.y = targetRotationY;
  coreGlobe.rotation.x = targetRotationX;
  gridGroup.rotation.y = targetRotationY;
  gridGroup.rotation.x = targetRotationX;
  continentGroup.rotation.y = targetRotationY;
  continentGroup.rotation.x = targetRotationX;
  innerGlowMesh.rotation.y = targetRotationY;
  innerGlowMesh.rotation.x = targetRotationX;
  
  // Reactor markers rotation
  markerGroup.rotation.y = targetRotationY;
  markerGroup.rotation.x = targetRotationX;
  
  // Pulse effects on marker rings
  markerGroup.children.forEach((child) => {
    if (child.userData && child.userData.phase !== undefined) {
      const pulse = Math.sin(globeTime * child.userData.pulseSpeed + child.userData.phase);
      child.scale.set(1 + pulse * 0.4, 1 + pulse * 0.4, 1);
      if (child.material) {
        child.material.opacity = 0.4 + pulse * 0.3;
      }
    }
  });
  
  // Orbital animations
  if (typeof orbital1 !== 'undefined') orbital1.rotation.z += 0.002;
  if (typeof orbital2 !== 'undefined') orbital2.rotation.z -= 0.0015;
  
  // Breathing atmosphere
  const breathe = 1 + Math.sin(globeTime * 0.3) * 0.02;
  atmosphereMesh.scale.set(breathe, breathe, breathe);
  
  // Particle drift
  particleSystem.rotation.y += 0.0002;
  particleSystem.rotation.x += 0.0001;
  
  globeRenderer.render(globeScene, globeCamera);
}
animateGlobe();

// Resize handler
window.addEventListener('resize', () => {
  containerWidth = globeContainer.clientWidth;
  containerHeight = globeContainer.clientHeight;
  globeCamera.aspect = containerWidth / containerHeight;
  globeCamera.updateProjectionMatrix();
  globeRenderer.setSize(containerWidth, containerHeight);
});

// Smooth scroll for Enter the Hub button
document.querySelector('.btn-primary').addEventListener('click', () => {
  document.getElementById('dashboard').scrollIntoView({ behavior: 'smooth' });
});

// ── REACTOR HUD MODAL ──
const reactorHUDModal = document.getElementById('reactor-hud-modal');
const hudReactorName = document.getElementById('hud-reactor-name');
const hudReactorStatus = document.getElementById('hud-reactor-status');
const hudCloseBtn = document.getElementById('hud-close-btn');
let reactorHUDInitialized = false;

// Set reactor performance settings early
setReactorPerfSettings({
  reactorCoolantParticles: PERF_SETTINGS.reactorCoolantParticles,
  enableParticleAnimations: PERF_SETTINGS.enableParticleAnimations
});

// Initialize Reactor HUD (3D reactor model) - deferred until needed
function initializeReactorHUDOnce(reactorType = 'PWR') {
  if (!reactorHUDInitialized) {
    try {
      initReactorHUD(reactorType, {
        reactorCoolantParticles: PERF_SETTINGS.reactorCoolantParticles,
        enableParticleAnimations: PERF_SETTINGS.enableParticleAnimations
      });
      reactorHUDInitialized = true;
    } catch (e) {
      console.warn('Reactor HUD initialization:', e);
    }
  } else {
    // Already initialized, just switch type
    switchReactorType(reactorType);
  }
}

// Show Reactor HUD when event is dispatched
window.addEventListener('show-reactor-hud', (e) => {
  const data = e.detail;
  
  // Determine reactor type from data
  const reactorTypeMap = {
    'PWR': 'PWR',
    'BWR': 'BWR',
    'VVER': 'VVER',
    'RBMK': 'RBMK',
    'PHWR': 'PWR', // Map to similar
    'CANDU': 'PWR',
    'AP1000': 'PWR',
    'APR-1400': 'PWR',
    'EPR': 'PWR'
  };
  
  const reactorType = reactorTypeMap[data.type] || 'PWR';
  
  // Initialize the 3D reactor on first show
  initializeReactorHUDOnce(reactorType);
  
  if (reactorHUDModal) {
    reactorHUDModal.classList.remove('hidden');
    reactorHUDModal.style.opacity = '1';
    reactorHUDModal.style.pointerEvents = 'auto';
    reactorHUDModal.style.position = 'fixed';
    reactorHUDModal.style.top = '0';
    reactorHUDModal.style.left = '0';
    reactorHUDModal.style.right = '0';
    reactorHUDModal.style.bottom = '0';
    reactorHUDModal.style.zIndex = '9999';
    reactorHUDModal.style.display = 'flex';
    reactorHUDModal.style.alignItems = 'center';
    reactorHUDModal.style.justifyContent = 'center';
    reactorHUDModal.style.background = 'rgba(0,4,8,0.95)';
    
    if (hudReactorName) {
      hudReactorName.textContent = data.name || 'REACTOR';
    }
    
    if (hudReactorStatus && data) {
      const statusColors = {
        safe: { color: '#39FF14', text: 'OPERATIONAL' },
        monitor: { color: '#FFD700', text: 'MONITORING' },
        offline: { color: '#888888', text: 'OFFLINE' },
        incident: { color: '#FF2D2D', text: 'INCIDENT' },
        construction: { color: '#00D4FF', text: 'CONSTRUCTION' }
      };
      const statusInfo = statusColors[data.status] || statusColors.safe;
      hudReactorStatus.textContent = statusInfo.text;
      hudReactorStatus.style.color = statusInfo.color;
    }
  }
});

// Hide Reactor HUD
window.addEventListener('hide-reactor-hud', () => {
  if (reactorHUDModal) {
    reactorHUDModal.style.opacity = '0';
    reactorHUDModal.style.pointerEvents = 'none';
    setTimeout(() => {
      reactorHUDModal.classList.add('hidden');
    }, 500);
  }
});

// Close button handler
if (hudCloseBtn) {
  hudCloseBtn.addEventListener('click', () => {
    window.dispatchEvent(new CustomEvent('hide-reactor-hud'));
  });
}

// Close on escape key
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && reactorHUDModal && !reactorHUDModal.classList.contains('hidden')) {
    window.dispatchEvent(new CustomEvent('hide-reactor-hud'));
  }
});

// Close on background click
if (reactorHUDModal) {
  reactorHUDModal.addEventListener('click', (e) => {
    if (e.target === reactorHUDModal) {
      window.dispatchEvent(new CustomEvent('hide-reactor-hud'));
    }
  });
}  

// ═══════════════════════════════════════════════════════════
// REACTOR HUD CHARTS & TELEMETRY
// ═══════════════════════════════════════════════════════════

// Power chart data
let reactorPowerData = Array(50).fill(0);
let reactorChartCtx = null;
let reactorChartCanvas = null;
let telemetryInterval = null;

// Initialize reactor chart
function initReactorChart() {
  reactorChartCanvas = document.getElementById('reactor-pow-chart');
  if (!reactorChartCanvas) return;
  
  reactorChartCanvas.width = reactorChartCanvas.offsetWidth || 400;
  reactorChartCanvas.height = reactorChartCanvas.offsetHeight || 100;
  reactorChartCtx = reactorChartCanvas.getContext('2d');
}

// Draw reactor power chart
function drawReactorChart(basePower = 85) {
  if (!reactorChartCtx || !reactorChartCanvas) return;
  
  const w = reactorChartCanvas.width;
  const h = reactorChartCanvas.height;
  
  // Update data with variation
  const variation = (Math.random() - 0.5) * 5;
  const newValue = Math.max(60, Math.min(100, basePower + variation));
  reactorPowerData.push(newValue);
  reactorPowerData.shift();
  
  // Clear
  reactorChartCtx.clearRect(0, 0, w, h);
  
  // Grid
  reactorChartCtx.strokeStyle = 'rgba(0,212,255,0.1)';
  reactorChartCtx.lineWidth = 0.5;
  for (let i = 0; i < 5; i++) {
    const y = (h / 4) * i;
    reactorChartCtx.beginPath();
    reactorChartCtx.moveTo(0, y);
    reactorChartCtx.lineTo(w, y);
    reactorChartCtx.stroke();
  }
  
  // Draw line
  reactorChartCtx.beginPath();
  reactorChartCtx.strokeStyle = '#00D4FF';
  reactorChartCtx.lineWidth = 2;
  reactorChartCtx.shadowColor = '#00D4FF';
  reactorChartCtx.shadowBlur = 10;
  
  reactorPowerData.forEach((val, i) => {
    const x = (i / (reactorPowerData.length - 1)) * w;
    const y = h - (val / 100) * h * 0.8 - h * 0.1;
    if (i === 0) {
      reactorChartCtx.moveTo(x, y);
    } else {
      reactorChartCtx.lineTo(x, y);
    }
  });
  reactorChartCtx.stroke();
  reactorChartCtx.shadowBlur = 0;
  
  // Draw fill
  reactorChartCtx.lineTo(w, h);
  reactorChartCtx.lineTo(0, h);
  reactorChartCtx.closePath();
  const gradient = reactorChartCtx.createLinearGradient(0, 0, 0, h);
  gradient.addColorStop(0, 'rgba(0,212,255,0.3)');
  gradient.addColorStop(1, 'rgba(0,212,255,0)');
  reactorChartCtx.fillStyle = gradient;
  reactorChartCtx.fill();
}

// Generate reactor-specific telemetry
function generateTelemetry(reactorData) {
  // Base values depending on reactor type
  const typeMultipliers = {
    'PWR': { temp: 320, pressure: 155, power: 95 },
    'BWR': { temp: 285, pressure: 70, power: 90 },
    'VVER': { temp: 315, pressure: 160, power: 92 },
    'RBMK': { temp: 280, pressure: 80, power: 85 },
    'PHWR': { temp: 300, pressure: 110, power: 88 },
    'CANDU': { temp: 295, pressure: 105, power: 87 },
    'APR-1400': { temp: 325, pressure: 158, power: 96 },
    'AP1000': { temp: 322, pressure: 155, power: 94 },
    'EPR': { temp: 328, pressure: 162, power: 97 }
  };
  
  const multipliers = typeMultipliers[reactorData.type] || typeMultipliers.PWR;
  
  // Add random variation
  const vary = (base, variance) => base + (Math.random() - 0.5) * variance;
  
  return {
    temperature: vary(multipliers.temp, 10).toFixed(1),
    pressure: vary(multipliers.pressure, 5).toFixed(1),
    power: vary(multipliers.power, 8).toFixed(1),
    rods: (Math.random() * 40 + 30).toFixed(1),
    flow: vary(15, 3).toFixed(1),
    burnup: (Math.random() * 20 + 15).toFixed(1),
    radiation: (Math.random() * 0.1 + 0.02).toFixed(3)
  };
}

// Update telemetry display
function updateTelemetryDisplay(data) {
  const telemetry = generateTelemetry(data);
  
  // Update text elements
  const elements = {
    'telemetry-temp': `${telemetry.temperature}°C`,
    'telemetry-pressure': `${telemetry.pressure} bar`,
    'telemetry-power': `${telemetry.power}%`,
    'telemetry-rods': `${telemetry.rods}%`,
    'telemetry-flow': `${telemetry.flow} m³/s`,
    'telemetry-burnup': `${telemetry.burnup} GWd/t`,
    'telemetry-radiation': `${telemetry.radiation} μSv/h`
  };
  
  Object.entries(elements).forEach(([id, value]) => {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  });
  
  // Update reactor details
  const typeEl = document.getElementById('hud-reactor-type');
  const capacityEl = document.getElementById('hud-reactor-capacity');
  const countryEl = document.getElementById('hud-reactor-country');
  const safetyEl = document.getElementById('hud-safety-value');
  
  if (typeEl) typeEl.textContent = data.type || 'PWR';
  if (capacityEl) capacityEl.textContent = data.capacity || 'Unknown';
  if (countryEl) countryEl.textContent = data.country || '--';
  if (safetyEl) safetyEl.textContent = data.safety || '--';
  
  // Draw chart
  drawReactorChart(parseFloat(telemetry.power));
}

// Start telemetry updates when HUD opens
window.addEventListener('show-reactor-hud', (e) => {
  const data = e.detail;
  
  // Initialize chart on first open
  if (!reactorChartCtx) {
    initReactorChart();
  }
  
  // Initial update
  updateTelemetryDisplay(data);
  
  // Start interval for updates
  if (telemetryInterval) clearInterval(telemetryInterval);
  telemetryInterval = setInterval(() => {
    updateTelemetryDisplay(data);
  }, 3000);
});

// Stop telemetry when HUD closes
window.addEventListener('hide-reactor-hud', () => {
  if (telemetryInterval) {
    clearInterval(telemetryInterval);
    telemetryInterval = null;
  }
});

// Handle chart resize
window.addEventListener('resize', () => {
  if (reactorChartCanvas) {
    reactorChartCanvas.width = reactorChartCanvas.offsetWidth || 400;
    reactorChartCanvas.height = reactorChartCanvas.offsetHeight || 100;
  }
});

// ═══════════════════════════════════════════════════════════
// UTC Clock  
function updateClock() {  
  const now = new Date();  
  const h = String(now.getUTCHours()).padStart(2,'0');  
  const m = String(now.getUTCMinutes()).padStart(2,'0');  
  const s = String(now.getUTCSeconds()).padStart(2,'0');  
  document.getElementById('utcClock').textContent = `${h}:${m}:${s}`;  
  const months = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];  
  document.getElementById('utcDate').textContent =  
    `${months[now.getUTCMonth()]} ${String(now.getUTCDate()).padStart(2,'0')}, ${now.getUTCFullYear()}`;  
  const start = new Date(now.getUTCFullYear(), 0, 0);  
  const diff = now - start;  
  document.getElementById('dayOfYear').textContent = Math.floor(diff / 86400000);  
  const oneJan = new Date(now.getUTCFullYear(), 0, 1);  
  document.getElementById('weekNum').textContent = Math.ceil((((now - oneJan) / 86400000) + oneJan.getDay() + 1) / 7);  
}  
setInterval(updateClock, 1000);  
updateClock();  
  
// ── Heartbeat Canvas ──  
const hbCanvas = document.getElementById('heartbeatCanvas');  
const hbCtx = hbCanvas.getContext('2d');  
let hbData = Array(200).fill(0.12);  
let hbTime = 0;  
  
function resizeHB() {  
  hbCanvas.width = hbCanvas.offsetWidth;  
  hbCanvas.height = 100;  
}  
resizeHB();  
window.addEventListener('resize', resizeHB);  
  
function drawHeartbeat() {  
  hbTime += 0.05;  
  const w = hbCanvas.width, h = hbCanvas.height;  
  hbCtx.clearRect(0, 0, w, h);  
  
  // New value — simulated radiation reading  
  const base = 0.12;  
  const noise = (Math.sin(hbTime * 3.7) * 0.01 + Math.sin(hbTime * 7.3) * 0.005 + (Math.random() - 0.5) * 0.004);  
  // Occasional spike (safe)  
  const spike = Math.sin(hbTime) > 0.98 ? 0.04 : 0;  
  const newVal = base + noise + spike;  
  hbData.push(newVal);  
  if (hbData.length > w) hbData.shift();  
  
  // Update display value  
  document.getElementById('radValue').textContent = newVal.toFixed(3);  
  
  // Grid lines  
  hbCtx.strokeStyle = 'rgba(0,212,255,0.05)';  
  hbCtx.lineWidth = 1;  
  for (let y = 0; y <= h; y += h/4) {  
    hbCtx.beginPath(); hbCtx.moveTo(0, y); hbCtx.lineTo(w, y); hbCtx.stroke();  
  }  
  
  // Gradient fill  
  const gradient = hbCtx.createLinearGradient(0, 0, 0, h);  
  gradient.addColorStop(0, 'rgba(57,255,20,0.25)');  
  gradient.addColorStop(1, 'rgba(57,255,20,0)');  
  
  const minV = 0.08, maxV = 0.20;  
  function toY(v) { return h - ((v - minV) / (maxV - minV)) * h * 0.85 - h * 0.075; }  
  
  hbCtx.beginPath();  
  hbData.forEach((v, i) => {  
    const x = (i / (hbData.length - 1)) * w;  
    i === 0 ? hbCtx.moveTo(x, toY(v)) : hbCtx.lineTo(x, toY(v));  
  });  
  hbCtx.lineTo(w, h); hbCtx.lineTo(0, h); hbCtx.closePath();  
  hbCtx.fillStyle = gradient;  
  hbCtx.fill();  
  
  // Line  
  hbCtx.beginPath();  
  hbData.forEach((v, i) => {  
    const x = (i / (hbData.length - 1)) * w;  
    i === 0 ? hbCtx.moveTo(x, toY(v)) : hbCtx.lineTo(x, toY(v));  
  });  
  hbCtx.strokeStyle = '#39FF14';  
  hbCtx.lineWidth = 1.5;  
  hbCtx.shadowColor = '#39FF14';  
  hbCtx.shadowBlur = 6;  
  hbCtx.stroke();  
  hbCtx.shadowBlur = 0;  
  
  // Moving scan line  
  const scanX = ((hbTime * 20) % w);  
  hbCtx.beginPath();  
  hbCtx.moveTo(scanX, 0); hbCtx.lineTo(scanX, h);  
  hbCtx.strokeStyle = 'rgba(0,212,255,0.15)';  
  hbCtx.lineWidth = 1;  
  hbCtx.stroke();  
  
  requestAnimationFrame(drawHeartbeat);  
}  
drawHeartbeat();  
  
// ── INES Scale ──  
const inesData = [  
  { level: 7, name: 'MAJOR ACCIDENT', color: '#FF0000', count: 2, width: '100%' },  
  { level: 6, name: 'SERIOUS ACCIDENT', color: '#FF4400', count: 1, width: '80%' },  
  { level: 5, name: 'ACCIDENT W/ WIDER CONSEQUENCES', color: '#FF8800', count: 3, width: '70%' },  
  { level: 4, name: 'ACCIDENT W/ LOCAL CONSEQUENCES', color: '#FFAA00', count: 12, width: '55%' },  
  { level: 3, name: 'SERIOUS INCIDENT', color: '#FFD700', count: 28, width: '40%' },  
  { level: 2, name: 'INCIDENT', color: '#AAFFAA', count: 84, width: '25%' },  
  { level: 1, name: 'ANOMALY', color: '#00FF88', count: 210, width: '15%' },  
  { level: 0, name: 'BELOW SCALE / NO SAFETY SIGNIFICANCE', color: '#39FF14', count: 0, width: '5%', active: true },  
];  
const inesContainer = document.getElementById('inesScale');  
inesData.forEach(d => {  
  const row = document.createElement('div');  
  row.className = 'ines-row' + (d.active ? ' active' : '');  
  row.innerHTML = `  
    <div class="ines-level" style="color:${d.color}">${d.level}</div>  
    <div style="flex:1">  
      <div class="ines-name">${d.name}</div>  
      <div class="ines-bar-wrap" style="margin-top:4px">  
        <div class="ines-bar-fill" style="width:0%;background:${d.color};transition:width 1.5s ease;box-shadow:0 0 8px ${d.color}40" data-w="${d.width}"></div>  
      </div>  
    </div>  
    <div class="ines-count">${d.count > 0 ? d.count : '–'}</div>  
  `;  
  inesContainer.appendChild(row);  
});  
  
// ── Donut Chart ──  
const donutCanvas = document.getElementById('donutCanvas');  
const dCtx = donutCanvas.getContext('2d');  
function drawDonut() {  
  const cx = 60, cy = 60, r = 48, inner = 32;  
  const segments = [  
    { val: 0.10, color: '#00D4FF' },  
    { val: 0.39, color: '#FFD700' },  
    { val: 0.51, color: 'rgba(255,255,255,0.1)' },  
  ];  
  let start = -Math.PI / 2;  
  segments.forEach(s => {  
    const end = start + s.val * Math.PI * 2;  
    dCtx.beginPath();  
    dCtx.arc(cx, cy, r, start, end);  
    dCtx.arc(cx, cy, inner, end, start, true);  
    dCtx.closePath();  
    dCtx.fillStyle = s.color;  
    if (s.color !== 'rgba(255,255,255,0.1)') {  
      dCtx.shadowColor = s.color;  
      dCtx.shadowBlur = 10;  
    }  
    dCtx.fill();  
    dCtx.shadowBlur = 0;  
    start = end;  
  });  
}  
drawDonut();  
  
// ── Country Bars ──  
const countries = [  
  { flag: '🇺🇸', name: 'USA', gw: 97.4, max: 97.4 },  
  { flag: '🇫🇷', name: 'FRANCE', gw: 61.4, max: 97.4 },  
  { flag: '🇨🇳', name: 'CHINA', gw: 55.6, max: 97.4 },  
  { flag: '🇷🇺', name: 'RUSSIA', gw: 29.4, max: 97.4 },  
  { flag: '🇰🇷', name: 'S. KOREA', gw: 24.5, max: 97.4 },  
  { flag: '🇯🇵', name: 'JAPAN', gw: 15.7, max: 97.4 },  
  { flag: '🇦🇪', name: 'UAE', gw: 5.6, max: 97.4 },  
];  
const cbContainer = document.getElementById('countryBars');  
countries.forEach((c, i) => {  
  const row = document.createElement('div');  
  row.className = 'country-row';  
  const pct = (c.gw / c.max * 100).toFixed(0);  
  row.innerHTML = `  
    <div class="country-flag">${c.flag}</div>  
    <div class="country-name">${c.name}</div>  
    <div class="country-bar-wrap">  
      <div class="country-bar-fill" style="width:0%" data-w="${pct}%"></div>  
    </div>  
    <div class="country-val">${c.gw}</div>  
  `;  
  cbContainer.appendChild(row);  
});  

// ── Reactor Matrix ──  
const matrix = document.getElementById('reactorMatrix');
const matrixTooltip = document.getElementById('matrixTooltip');
const expandBtn = document.getElementById('matrixExpandBtn');
const filterBtns = document.querySelectorAll('.matrix-filter-btn');

const reactorTypes = ['PWR', 'BWR', 'PHWR', 'VVER', 'AP1000', 'EPR', 'APR-1400', 'RBMK'];
const reactorCountries = [
  { name: 'USA', code: 'US', count: 93 },
  { name: 'FRANCE', code: 'FR', count: 56 },
  { name: 'CHINA', code: 'CN', count: 55 },
  { name: 'RUSSIA', code: 'RU', count: 37 },
  { name: 'S. KOREA', code: 'KR', count: 26 },
  { name: 'CANADA', code: 'CA', count: 19 },
  { name: 'UKRAINE', code: 'UA', count: 15 },
  { name: 'GERMANY', code: 'DE', count: 3 },
  { name: 'JAPAN', code: 'JP', count: 12 },
  { name: 'SPAIN', code: 'ES', count: 7 },
  { name: 'BELGIUM', code: 'BE', count: 7 },
  { name: 'INDIA', code: 'IN', count: 23 },
  { name: 'UAE', code: 'AE', count: 4 },
  { name: 'UK', code: 'GB', count: 9 },
  { name: 'SWEDEN', code: 'SE', count: 6 },
  { name: 'SWITZERLAND', code: 'CH', count: 4 },
  { name: 'CZECH REP.', code: 'CZ', count: 6 },
  { name: 'FINLAND', code: 'FI', count: 4 },
  { name: 'HUNGARY', code: 'HU', count: 4 },
  { name: 'SLOVAKIA', code: 'SK', count: 5 },
  { name: 'ARGENTINA', code: 'AR', count: 3 },
  { name: 'BRAZIL', code: 'BR', count: 2 },
  { name: 'MEXICO', code: 'MX', count: 2 },
  { name: 'S. AFRICA', code: 'ZA', count: 2 },
  { name: 'PAKISTAN', code: 'PK', count: 6 },
  { name: 'IRAN', code: 'IR', count: 1 },
  { name: 'ROMANIA', code: 'RO', count: 2 },
  { name: 'SLOVENIA', code: 'SI', count: 1 },
  { name: 'NETHERLANDS', code: 'NL', count: 1 },
  { name: 'BULGARIA', code: 'BG', count: 2 },
  { name: 'ARMENIA', code: 'AM', count: 1 },
  { name: 'BELARUS', code: 'BY', count: 2 },
];

const reactorNames = [
  'Palo Verde', 'Browns Ferry', 'Oconee', 'South Texas', 'Grand Gulf',
  'Sequoyah', 'Vogtle', 'McGuire', 'Catawba', 'Shearon Harris',
  'Comanche Peak', 'Davis-Besse', 'Perry', 'Beaver Valley', 'Susquehanna',
  'Limerick', 'Peach Bottom', 'Salem', 'Hope Creek', 'Calvert Cliffs',
  'North Anna', 'Surry', 'Millstone', 'Indian Point', 'Fitzpatrick',
  'Nine Mile Point', 'Ginna', 'Monticello', 'Prairie Island', 'Point Beach',
  'Kewaunee', 'Byron', 'Braidwood', 'LaSalle', 'Quad Cities',
  'Clinton', 'Dresden', 'Cooper', 'Callaway', 'Wolf Creek',
  'Arkansas One', 'River Bend', 'Waterford', 'St. Lucie', 'Turkey Point',
  'Crystal River', 'H.B. Robinson', 'Virgil Summer', 'Joseph M. Farley',
  'Edwin I. Hatch', 'Vogtle', 'Watts Bar', 'Seabrook', 'Millstone',
  'Flamanville', 'Paluel', 'Penly', 'Gravelines', 'Cattenom',
  'Chooz', 'Civaux', 'Belleville', 'Saint-Laurent', 'Chinon',
  'Golfech', 'Blayais', 'Tricastin', 'Marcoule', 'Cadarache',
  'Qinshan', 'Daya Bay', 'Ling Ao', 'Tianwan', 'Hongyanhe',
  'Ningde', 'Yangjiang', 'Fangjiashan', 'Fuqing', 'Haiyang',
  'Sanmen', 'Taishan', 'Changjiang', 'Fangchenggang', 'Beilong',
  'Balakovo', 'Kalinin', 'Kursk', 'Smolensk', 'Leningrad',
  'Novovoronezh', 'Rostov', 'Kola', 'Bilibino', 'Beloyarsk',
  'Hanul', 'Hanbit', 'Kori', 'Wolsong', 'Shin-Kori',
  'Shin-Wolsong', 'Saeul', 'Darlington', 'Bruce', 'Pickering',
  'Zaporizhzhia', 'Rivne', 'South Ukraine', 'Khmelnytskyi', 'Chernobyl',
  'Isar', 'Emsland', 'Brokdorf', 'Grohnde', 'Philippsburg',
  'Fukushima Daiichi', 'Fukushima Daini', 'Kashiwazaki-Kariwa', 'Hamaoka',
  'Sendai', 'Genkai', 'Ikata', 'Takahama', 'Oi', 'Tomari',
  'Higashidori', 'Onagawa', 'Shika', 'Tsuruga', 'Shimane',
  'Almaraz', 'Ascó', 'Cofrentes', 'Trillo', 'Vandellòs',
  'Santa María de Garoña', 'Trillo', 'Cernavodă', 'Doel', 'Tihange',
  'Tarapur', 'Kaiga', 'Kakrapar', 'Kudankulam', 'Madras',
  'Narora', 'Rajasthan', 'Barakah', 'Sizewell', 'Hinkley Point',
  'Hartlepool', 'Heysham', 'Hunterston', 'Torness', 'Dungeness',
  'Oskarshamn', 'Ringhals', 'Forsmark', 'Barsebäck', 'Mühleberg',
  'Beznau', 'Gösgen', 'Leibstadt', 'Dukovany', 'Temelín',
  'Loviisa', 'Olkiluoto', 'Paks', 'Bohunice', 'Mochovce',
  'Atucha', 'Embalse', 'Angra', 'Laguna Verde', 'Koeberg',
  'Kanupp', 'Chashma', 'Bushire', 'Cernavodă', 'Krško',
  'Borssele', 'Kozloduy', 'Metsamor', 'Ostrovets'
];

const allReactors = [];
let reactorIndex = 0;

reactorCountries.forEach(country => {
  for (let i = 0; i < country.count && reactorIndex < 413; i++) {
    const rand = Math.random();
    let status = 'safe';
    if (rand > 0.95) status = 'offline';
    else if (rand > 0.90) status = 'monitor';
    
    allReactors.push({
      id: reactorIndex,
      name: reactorNames[reactorIndex % reactorNames.length] + (country.count > 1 ? ` Unit ${i + 1}` : ''),
      country: country.name,
      code: country.code,
      type: reactorTypes[Math.floor(Math.random() * reactorTypes.length)],
      status: status
    });
    reactorIndex++;
  }
});

for (let i = allReactors.length; i < 413; i++) {
  const rand = Math.random();
  let status = 'safe';
  if (rand > 0.95) status = 'offline';
  else if (rand > 0.90) status = 'monitor';
  
  allReactors.push({
    id: i,
    name: `Reactor ${i + 1}`,
    country: reactorCountries[Math.floor(Math.random() * reactorCountries.length)].name,
    code: reactorCountries[Math.floor(Math.random() * reactorCountries.length)].code,
    type: reactorTypes[Math.floor(Math.random() * reactorTypes.length)],
    status: status
  });
}

for (let i = allReactors.length - 1; i > 0; i--) {
  const j = Math.floor(Math.random() * (i + 1));
  [allReactors[i], allReactors[j]] = [allReactors[j], allReactors[i]];
}

function updateStats(filter = 'all') {
  const filtered = filter === 'all' ? allReactors : allReactors.filter(r => r.status === filter);
  const safe = filtered.filter(r => r.status === 'safe').length;
  const monitor = filtered.filter(r => r.status === 'monitor').length;
  const offline = filtered.filter(r => r.status === 'offline').length;
  
  document.getElementById('matrixTotal').textContent = filtered.length;
  document.getElementById('matrixOp').textContent = safe;
  document.getElementById('matrixMon').textContent = monitor;
  document.getElementById('matrixOff').textContent = offline;
  document.getElementById('matrixBadge').textContent = `${filtered.length} ${filter === 'all' ? 'ACTIVE' : filter.toUpperCase()}`;
}

function renderMatrix(filter = 'all', showAll = false) {
  matrix.innerHTML = '';
  const displayCount = showAll ? 413 : 60;
  
  allReactors.slice(0, displayCount).forEach((reactor, idx) => {
    const cell = document.createElement('div');
    cell.className = `reactor-cell ${reactor.status}`;
    if (filter !== 'all' && reactor.status !== filter) {
      cell.classList.add('filtered');
    }
    cell.dataset.id = reactor.id;
    
    cell.addEventListener('mouseenter', (e) => showTooltip(e, reactor));
    cell.addEventListener('mousemove', moveTooltip);
    cell.addEventListener('mouseleave', hideTooltip);
    cell.addEventListener('click', () => {
      document.getElementById('map-section').scrollIntoView({ behavior: 'smooth' });
    });
    
    setTimeout(() => {
      cell.style.opacity = '0';
      cell.style.transform = 'scale(0.5)';
      matrix.appendChild(cell);
      setTimeout(() => {
        cell.style.transition = 'all 0.2s';
        cell.style.opacity = '1';
        cell.style.transform = 'scale(1)';
      }, idx * 3);
    }, idx * 2);
  });
}

function showTooltip(e, reactor) {
  document.getElementById('mt-name').textContent = reactor.name;
  document.getElementById('mt-country').textContent = reactor.country;
  document.getElementById('mt-type').textContent = reactor.type;
  document.getElementById('mt-status').textContent = reactor.status.toUpperCase();
  matrixTooltip.classList.add('visible');
  moveTooltip(e);
}

function moveTooltip(e) {
  const rect = matrix.getBoundingClientRect();
  let x = e.clientX - rect.left + 10;
  let y = e.clientY - rect.top - 60;
  
  if (x + 170 > rect.width) x = e.clientX - rect.left - 170;
  if (y < 0) y = 10;
  
  matrixTooltip.style.left = x + 'px';
  matrixTooltip.style.top = y + 'px';
}

function hideTooltip() {
  matrixTooltip.classList.remove('visible');
}

let isExpanded = false;
expandBtn.addEventListener('click', () => {
  isExpanded = !isExpanded;
  matrix.classList.toggle('expanded', isExpanded);
  expandBtn.classList.toggle('expanded', isExpanded);
  expandBtn.querySelector('.expand-text').textContent = isExpanded ? 'COLLAPSE' : 'SHOW ALL 413';
  
  if (isExpanded) {
    const currentFilter = document.querySelector('.matrix-filter-btn.active').dataset.filter;
    renderMatrix(currentFilter, true);
  } else {
    const currentFilter = document.querySelector('.matrix-filter-btn.active').dataset.filter;
    renderMatrix(currentFilter, false);
  }
});

filterBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    filterBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const filter = btn.dataset.filter;
    updateStats(filter);
    renderMatrix(filter, isExpanded);
  });
});

renderMatrix();
updateStats();
    
  
// ── Incidents Feed ──  
const incidents = [  
  { level: 7, color: '#FF0000', title: 'Chernobyl Nuclear Power Plant', meta: 'UKRAINE — APR 26, 1986 — REACTOR 4 EXPLOSION', },  
  { level: 7, color: '#FF0000', title: 'Fukushima Daiichi', meta: 'JAPAN — MAR 11, 2011 — TSUNAMI-INDUCED MELTDOWN', },  
  { level: 6, color: '#FF4400', title: 'Kyshtym Disaster', meta: 'USSR — SEP 29, 1957 — CHEMICAL EXPLOSION IN WASTE', },  
  { level: 5, color: '#FF8800', title: 'Three Mile Island', meta: 'USA — MAR 28, 1979 — PARTIAL CORE MELTDOWN', },  
  { level: 5, color: '#FF8800', title: 'Windscale Fire', meta: 'UK — OCT 10, 1957 — GRAPHITE CORE FIRE', },  
  { level: 4, color: '#FFAA00', title: 'Saint-Laurent Nuclear Plant', meta: 'FRANCE — MAR 1980 — FUEL MELT IN REACTOR A2', },  
  { level: 3, color: '#FFD700', title: 'Vandellos NPP Incident', meta: 'SPAIN — OCT 19, 1989 — TURBINE HALL FIRE', },  
  { level: 2, color: '#AAFFAA', title: 'Paks NPP Fuel Damage', meta: 'HUNGARY — APR 10, 2003 — FUEL ASSEMBLY DAMAGE', },  
  { level: 0, color: '#39FF14', title: 'Global Status — Current', meta: 'WORLDWIDE — ' + new Date().toUTCString().slice(0,16).toUpperCase() + ' — NO SIGNIFICANT EVENTS', },  
];  
const feed = document.getElementById('incidentsFeed');  
incidents.forEach((inc, i) => {  
  const row = document.createElement('div');  
  row.className = 'incident-row';  
  row.style.animationDelay = (i * 0.08) + 's';  
  row.innerHTML = `  
    <div class="incident-level" style="color:${inc.color}">${inc.level}</div>  
    <div class="incident-info">  
      <span class="incident-title">${inc.title}</span>  
      <span class="incident-meta">${inc.meta}</span>  
    </div>  
    <div class="incident-dot" style="background:${inc.color};box-shadow:0 0 8px ${inc.color}"></div>  
  `;  
  feed.appendChild(row);  
});  
  
// ── Scroll Reveal ──  
const reveals = document.querySelectorAll('.reveal');  
const revealObserver = new IntersectionObserver((entries) => {  
  entries.forEach(entry => {  
    if (entry.isIntersecting) {  
      entry.target.classList.add('visible');  
      // Animate bars when visible  
      entry.target.querySelectorAll('[data-w]').forEach(el => {  
        setTimeout(() => { el.style.width = el.dataset.w; }, 200);  
      });  
    }  
  });  
}, { threshold: 0.1 });  
reveals.forEach(r => revealObserver.observe(r));  

  
const mapReactors = [
  {lng:-112.87, lat:33.39, name:'Palo Verde NPP',            country:'USA',      type:'PWR',       cap:'3,937 MW', year:1985, inspect:'2024',     safety:96, status:'safe'},
  {lng:-97.79,  lat:32.30, name:'Comanche Peak NPP',          country:'USA',      type:'PWR',       cap:'2,430 MW', year:1990, inspect:'2024',     safety:94, status:'safe'},
  {lng:-87.12,  lat:34.70, name:'Browns Ferry NPP',           country:'USA',      type:'BWR',       cap:'3,294 MW', year:1974, inspect:'2023',     safety:89, status:'safe'},
  {lng:-81.76,  lat:33.14, name:'Vogtle NPP (AP1000)',        country:'USA',      type:'AP1000',    cap:'4,556 MW', year:2023, inspect:'2024',     safety:99, status:'safe'},
  {lng:-1.88,   lat:49.53, name:'Flamanville NPP',            country:'FRANCE',   type:'PWR',       cap:'2,652 MW', year:1986, inspect:'2024',     safety:91, status:'safe'},
  {lng:6.22,    lat:49.40, name:'Cattenom NPP',               country:'FRANCE',   type:'PWR',       cap:'5,200 MW', year:1987, inspect:'2024',     safety:90, status:'safe'},
  {lng:12.30,   lat:48.61, name:'Isar NPP',                   country:'GERMANY',  type:'PWR',       cap:'1,485 MW', year:1988, inspect:'2023',     safety:85, status:'monitor'},
  {lng:34.58,   lat:47.51, name:'Zaporizhzhia NPP',           country:'UKRAINE',  type:'VVER',      cap:'5,700 MW', year:1985, inspect:'2022',     safety:58, status:'monitor'},
  {lng:29.08,   lat:59.88, name:'Leningrad NPP',              country:'RUSSIA',   type:'RBMK',      cap:'4,000 MW', year:1973, inspect:'2023',     safety:82, status:'safe'},
  {lng:47.62,   lat:52.08, name:'Balakovo NPP',               country:'RUSSIA',   type:'VVER',      cap:'4,000 MW', year:1985, inspect:'2024',     safety:88, status:'safe'},
  {lng:129.38,  lat:37.09, name:'Hanul NPP',                  country:'S. KOREA', type:'PWR',       cap:'5,900 MW', year:1988, inspect:'2024',     safety:97, status:'safe'},
  {lng:126.42,  lat:35.41, name:'Hanbit NPP',                 country:'S. KOREA', type:'PWR',       cap:'5,875 MW', year:1986, inspect:'2024',     safety:96, status:'safe'},
  {lng:138.60,  lat:37.43, name:'Kashiwazaki-Kariwa',         country:'JAPAN',    type:'BWR',       cap:'8,212 MW', year:1985, inspect:'2024',     safety:77, status:'monitor'},
  {lng:119.46,  lat:34.70, name:'Tianwan NPP',                country:'CHINA',    type:'VVER',      cap:'6,100 MW', year:2007, inspect:'2024',     safety:93, status:'safe'},
  {lng:111.98,  lat:21.84, name:'Yangjiang NPP',              country:'CHINA',    type:'CPR-1000',  cap:'6,090 MW', year:2014, inspect:'2024',     safety:95, status:'safe'},
  {lng:77.72,   lat:8.17,  name:'Kudankulam NPP',             country:'INDIA',    type:'VVER',      cap:'2,000 MW', year:2013, inspect:'2024',     safety:92, status:'safe'},
  {lng:52.19,   lat:23.94, name:'Barakah Unit 1',             country:'UAE 🇦🇪', type:'APR-1400',  cap:'1,450 MW', year:2020, inspect:'2024',     safety:99, status:'safe'},
  {lng:52.19,   lat:23.93, name:'Barakah Unit 2',             country:'UAE 🇦🇪', type:'APR-1400',  cap:'1,450 MW', year:2021, inspect:'2024',     safety:99, status:'safe'},
  {lng:52.20,   lat:23.92, name:'Barakah Unit 3',             country:'UAE 🇦🇪', type:'APR-1400',  cap:'1,450 MW', year:2024, inspect:'2024',     safety:99, status:'construction'},
  {lng:52.20,   lat:23.91, name:'Barakah Unit 4',             country:'UAE 🇦🇪', type:'APR-1400',  cap:'1,450 MW', year:2025, inspect:'N/A',      safety:99, status:'construction'},
  {lng:-78.72,  lat:43.87, name:'Darlington NPP',             country:'CANADA',   type:'CANDU',     cap:'3,512 MW', year:1990, inspect:'2024',     safety:94, status:'safe'},
  {lng:1.62,    lat:52.21, name:'Sizewell B NPP',             country:'UK',       type:'PWR',       cap:'1,198 MW', year:1995, inspect:'2024',     safety:93, status:'safe'},
  {lng:-3.13,   lat:51.21, name:'Hinkley Point C',            country:'UK',       type:'EPR',       cap:'3,260 MW', year:2027, inspect:'N/A',      safety:99, status:'construction'},
  {lng:28.43,   lat:30.96, name:'El Dabaa NPP',               country:'EGYPT',    type:'VVER-1200', cap:'4,800 MW', year:2028, inspect:'N/A',      safety:99, status:'construction'},
  {lng:33.54,   lat:36.14, name:'Akkuyu NPP',                 country:'TURKEY',   type:'VVER-1200', cap:'4,800 MW', year:2025, inspect:'2024',     safety:97, status:'construction'},
  // Incidents
  {lng:30.10,   lat:51.39, name:'Chernobyl — INES 7',         country:'UKRAINE',  type:'RBMK-1000', cap:'3,200 MW', year:1977, inspect:'SHUTDOWN', safety:0,  status:'incident', label:'CHERNOBYL 1986'},
  {lng:141.03,  lat:37.42, name:'Fukushima Daiichi — INES 7', country:'JAPAN',    type:'BWR',       cap:'4,696 MW', year:1971, inspect:'SHUTDOWN', safety:0,  status:'incident', label:'FUKUSHIMA 2011'},
  {lng:-76.73,  lat:40.15, name:'Three Mile Island — INES 5', country:'USA',      type:'PWR',       cap:'906 MW',   year:1974, inspect:'SHUTDOWN', safety:0,  status:'incident', label:'TMI 1979'},
];  
  
const clrMap = {safe:'#39FF14', monitor:'#FFD700', construction:'#00D4FF', incident:'#FF2D2D'};
const tip = document.getElementById('mapTooltip');
const mbxMarkers = [];

// Mapbox initialization
mapboxgl.accessToken = import.meta.env.VITE_MAPBOX_TOKEN;

const mbxMap = new mapboxgl.Map({
  container: 'mapbox-map',
  style: 'mapbox://styles/mapbox/dark-v11',
  center: [20, 25],
  zoom: 1.5,
  attributionControl: false,
});

mbxMap.addControl(new mapboxgl.AttributionControl({ compact: true }), 'bottom-right');

mbxMap.on('load', () => {
  mapReactors.forEach(r => {
    const col = clrMap[r.status] || '#fff';
    const isIncident = r.status === 'incident';

    const el = document.createElement('div');
    el.className = 'mbx-marker';
    el.dataset.status = r.status;

    const ring = document.createElement('div');
    ring.className = 'mbx-ring';
    ring.style.background = col;
    ring.style.animationDelay = (Math.random() * 2).toFixed(2) + 's';

    const dot = document.createElement('div');
    dot.className = 'mbx-dot';
    dot.style.cssText = `width:${isIncident ? 11 : 8}px;height:${isIncident ? 11 : 8}px;background:${col};box-shadow:0 0 8px ${col};`;

    el.appendChild(ring);
    el.appendChild(dot);

    if (isIncident && r.label) {
      const lbl = document.createElement('div');
      lbl.className = 'mbx-label';
      lbl.style.color = col;
      lbl.textContent = r.label;
      el.appendChild(lbl);
    }

    el.addEventListener('mouseenter', e => showTip(e, r, col));
    el.addEventListener('mousemove', moveTip);
    el.addEventListener('mouseleave', () => tip.classList.remove('visible'));

    const marker = new mapboxgl.Marker({ element: el, anchor: 'center' })
      .setLngLat([r.lng, r.lat])
      .addTo(mbxMap);

    mbxMarkers.push({ marker, el, status: r.status });
  });
});

function showTip(e, r, col) {
  document.getElementById('tt-name').textContent = r.name;
  const s = document.getElementById('tt-status');
  s.textContent = r.status.toUpperCase(); s.style.color = col; s.style.borderColor = col;
  document.getElementById('tt-country').textContent = r.country;
  document.getElementById('tt-type').textContent = r.type;
  document.getElementById('tt-capacity').textContent = r.cap;
  document.getElementById('tt-year').textContent = r.year;
  document.getElementById('tt-inspect').textContent = r.inspect;
  const b = document.getElementById('tt-bar');
  b.style.width = '0%'; b.style.background = col; b.style.boxShadow = `0 0 8px ${col}`;
  setTimeout(() => { b.style.width = r.safety + '%'; }, 50);
  moveTip(e);
  tip.classList.add('visible');
}

function moveTip(e) {
  const wr = document.getElementById('mapWrapper').getBoundingClientRect();
  let x = e.clientX - wr.left + 16, y = e.clientY - wr.top - 60;
  if (x + 270 > wr.width) x = e.clientX - wr.left - 278;
  if (y < 0) y = 10;
  tip.style.left = x + 'px'; tip.style.top = y + 'px';
}

function filterMap(type, btn) {
  document.querySelectorAll('.map-filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  mbxMarkers.forEach(({ el, status }) => {
    el.style.display = (type === 'all' || status === type) ? '' : 'none';
  });
}
window.filterMap = filterMap;

window.zoomMap = function(f) {
  if (f < 1) mbxMap.zoomIn({ duration: 300 });
  else mbxMap.zoomOut({ duration: 300 });
};

window.resetMap = function() {
  mbxMap.flyTo({ center: [20, 25], zoom: 1.5, duration: 800 });
};  

  
// ── Country Data ──  
const spiData = {  
  usa: {  
    name:'USA', flag:'🇺🇸',  
    kpi:{ uclf:'2.1%', ssa:'0.8', reg:'92', fuel:'99.4%', epz:'94', culture:'88' },  
    trends:{ uclf:'▼ -0.3%', ssa:'▼ -0.2', reg:'▲ +2', fuel:'▲ +0.1%', epz:'▲ +1', culture:'▲ +3' },  
    radar:[92,88,94,99,94,88],  
    score:92,  
    indicators:[  
      {name:'UNPLANNED OUTAGES (UCLF)',val:92,col:'#00D4FF',src:'NRC ANNUAL REPORT 2024'},  
      {name:'SAFETY SYSTEM RELIABILITY',val:88,col:'#39FF14',src:'WANO PERFORMANCE IND. 2024'},  
      {name:'COOLANT ACTIVITY LEVELS',val:99,col:'#39FF14',src:'IAEA FUEL PERF. DATABASE'},  
      {name:'REGULATORY FRAMEWORK',val:94,col:'#FFD700',src:'IAEA IRRS MISSION 2023'},  
      {name:'EMERGENCY RESPONSE ZONES',val:94,col:'#00D4FF',src:'FEMA / NRC EPZ ASSESSMENT'},  
      {name:'SAFETY CULTURE (OSART)',val:88,col:'#FFD700',src:'IAEA OSART MISSION 2023'},  
      {name:'RADIATION PROTECTION',val:96,col:'#39FF14',src:'EPA RADNET + NRC'},  
      {name:'WASTE MANAGEMENT',val:82,col:'#00D4FF',src:'NRC WASTE CONFIDENCE RULE'},  
    ],  
    heatmap:[1,2,1,0,3,1,0, 1,0,2,1,0,1,2, 0,1,0,1,0,0,1, 1,0,0,2,0,1,0],  
  },  
  france: {  
    name:'FRANCE', flag:'🇫🇷',  
    kpi:{ uclf:'3.4%', ssa:'1.1', reg:'89', fuel:'99.2%', epz:'91', culture:'86' },  
    trends:{ uclf:'▲ +0.8%', ssa:'▲ +0.3', reg:'▼ -1', fuel:'▼ -0.1%', epz:'—', culture:'▲ +1' },  
    radar:[86,86,89,99,91,86],  
    score:88,  
    indicators:[  
      {name:'UNPLANNED OUTAGES (UCLF)',val:86,col:'#00D4FF',src:'ASN ANNUAL REPORT 2024'},  
      {name:'SAFETY SYSTEM RELIABILITY',val:84,col:'#39FF14',src:'WANO PERFORMANCE IND. 2024'},  
      {name:'COOLANT ACTIVITY LEVELS',val:99,col:'#39FF14',src:'IAEA FUEL PERF. DATABASE'},  
      {name:'REGULATORY FRAMEWORK (ASN)',val:89,col:'#FFD700',src:'IAEA IRRS MISSION 2023'},  
      {name:'EMERGENCY RESPONSE ZONES',val:91,col:'#00D4FF',src:'ASN / IRSN EPZ REPORT'},  
      {name:'SAFETY CULTURE (OSART)',val:86,col:'#FFD700',src:'IAEA OSART MISSION 2022'},  
      {name:'RADIATION PROTECTION',val:93,col:'#39FF14',src:'IRSN MONITORING NETWORK'},  
      {name:'AGEING MANAGEMENT',val:79,col:'#FFD700',src:'ASN AGEING PROGRAM 2024'},  
    ],  
    heatmap:[2,1,3,1,2,1,0, 2,1,1,2,1,0,1, 1,2,0,1,1,2,0, 0,1,1,0,2,1,1],  
  },  
  korea: {  
    name:'S. KOREA', flag:'🇰🇷',  
    kpi:{ uclf:'1.4%', ssa:'0.5', reg:'94', fuel:'99.7%', epz:'93', culture:'94' },  
    trends:{ uclf:'▼ -0.2%', ssa:'▼ -0.1', reg:'▲ +3', fuel:'▲ +0.2%', epz:'▲ +2', culture:'▲ +4' },  
    radar:[96,94,94,99,93,94],  
    score:95,  
    indicators:[  
      {name:'UNPLANNED OUTAGES (UCLF)',val:96,col:'#00D4FF',src:'KHNP ANNUAL REPORT 2024'},  
      {name:'SAFETY SYSTEM RELIABILITY',val:94,col:'#39FF14',src:'WANO PERFORMANCE IND. 2024'},  
      {name:'COOLANT ACTIVITY LEVELS',val:99,col:'#39FF14',src:'IAEA FUEL PERF. DATABASE'},  
      {name:'REGULATORY FRAMEWORK (NSSC)',val:94,col:'#FFD700',src:'IAEA IRRS MISSION 2024'},  
      {name:'EMERGENCY RESPONSE ZONES',val:93,col:'#00D4FF',src:'NSSC EPZ ASSESSMENT 2023'},  
      {name:'SAFETY CULTURE (OSART)',val:94,col:'#FFD700',src:'IAEA OSART MISSION 2024'},  
      {name:'RADIATION PROTECTION',val:97,col:'#39FF14',src:'KINS MONITORING 2024'},  
      {name:'DIGITAL I&C SAFETY SYSTEMS',val:96,col:'#00D4FF',src:'KHNP DIGITAL I&C REPORT'},  
    ],  
    heatmap:[0,1,0,0,1,0,0, 1,0,0,1,0,0,1, 0,0,1,0,0,0,1, 0,1,0,0,0,1,0],  
  },  
  japan: {  
    name:'JAPAN', flag:'🇯🇵',  
    kpi:{ uclf:'5.2%', ssa:'1.4', reg:'88', fuel:'98.9%', epz:'87', culture:'82' },  
    trends:{ uclf:'▼ -0.5%', ssa:'▼ -0.2', reg:'▲ +5', fuel:'▲ +0.3%', epz:'▲ +4', culture:'▲ +6' },  
    radar:[78,82,88,99,87,82],  
    score:83,  
    indicators:[  
      {name:'UNPLANNED OUTAGES (UCLF)',val:78,col:'#FFD700',src:'NRA ANNUAL REPORT 2024'},  
      {name:'SAFETY SYSTEM RELIABILITY',val:82,col:'#39FF14',src:'WANO PERFORMANCE IND. 2024'},  
      {name:'COOLANT ACTIVITY LEVELS',val:99,col:'#39FF14',src:'IAEA FUEL PERF. DATABASE'},  
      {name:'REGULATORY FRAMEWORK (NRA)',val:88,col:'#FFD700',src:'IAEA IRRS MISSION 2023'},  
      {name:'EMERGENCY RESPONSE (POST-FKS)',val:87,col:'#00D4FF',src:'NRA EPZ REVIEW 2024'},  
      {name:'SAFETY CULTURE (POST-FKS)',val:82,col:'#FFD700',src:'IAEA OSART MISSION 2023'},  
      {name:'TSUNAMI / SEISMIC PROTECTION',val:91,col:'#39FF14',src:'NRA SEISMIC REVIEW 2024'},  
      {name:'DECOMMISSIONING PROGRESS',val:68,col:'#FF2D2D',src:'TEPCO DECOMMISSION REPORT'},  
    ],  
    heatmap:[3,2,4,2,3,1,2, 2,3,1,4,2,2,1, 1,2,3,1,2,3,1, 2,1,2,1,3,1,2],  
  },  
  china: {  
    name:'CHINA', flag:'🇨🇳',  
    kpi:{ uclf:'1.8%', ssa:'0.6', reg:'85', fuel:'99.5%', epz:'88', culture:'86' },  
    trends:{ uclf:'▼ -0.4%', ssa:'▼ -0.1', reg:'▲ +2', fuel:'▲ +0.3%', epz:'▲ +3', culture:'▲ +2' },  
    radar:[90,86,85,99,88,86],  
    score:89,  
    indicators:[  
      {name:'UNPLANNED OUTAGES (UCLF)',val:90,col:'#00D4FF',src:'CNNC ANNUAL REPORT 2024'},  
      {name:'SAFETY SYSTEM RELIABILITY',val:88,col:'#39FF14',src:'WANO PERFORMANCE IND. 2024'},  
      {name:'COOLANT ACTIVITY LEVELS',val:99,col:'#39FF14',src:'IAEA FUEL PERF. DATABASE'},  
      {name:'REGULATORY FRAMEWORK (NNSA)',val:85,col:'#FFD700',src:'IAEA IRRS MISSION 2022'},  
      {name:'EMERGENCY RESPONSE ZONES',val:88,col:'#00D4FF',src:'NNSA EPZ REGULATION 2023'},  
      {name:'SAFETY CULTURE (OSART)',val:86,col:'#FFD700',src:'IAEA OSART MISSION 2023'},  
      {name:'RAPID EXPANSION MANAGEMENT',val:82,col:'#FFD700',src:'WNA CHINA EXPANSION REPORT'},  
      {name:'RADIATION PROTECTION',val:91,col:'#39FF14',src:'CAEA MONITORING 2024'},  
    ],  
    heatmap:[1,0,2,1,0,2,1, 0,1,1,0,2,0,1, 2,0,1,0,1,1,0, 1,2,0,1,0,1,2],  
  },  
  russia: {  
    name:'RUSSIA', flag:'🇷🇺',  
    kpi:{ uclf:'3.8%', ssa:'1.2', reg:'80', fuel:'98.8%', epz:'81', culture:'79' },  
    trends:{ uclf:'▲ +0.5%', ssa:'▲ +0.2', reg:'—', fuel:'▼ -0.1%', epz:'—', culture:'▼ -1' },  
    radar:[80,79,80,99,81,79],  
    score:80,  
    indicators:[  
      {name:'UNPLANNED OUTAGES (UCLF)',val:80,col:'#FFD700',src:'ROSATOM ANNUAL REPORT 2024'},  
      {name:'SAFETY SYSTEM RELIABILITY',val:79,col:'#FFD700',src:'WANO PERFORMANCE IND. 2023'},  
      {name:'COOLANT ACTIVITY LEVELS',val:99,col:'#39FF14',src:'IAEA FUEL PERF. DATABASE'},  
      {name:'REGULATORY FRAMEWORK (ROSTEKH)',val:80,col:'#FFD700',src:'IAEA IRRS MISSION 2021'},  
      {name:'EMERGENCY RESPONSE ZONES',val:81,col:'#00D4FF',src:'ROSATOM EPZ REPORT 2023'},  
      {name:'SAFETY CULTURE (OSART)',val:79,col:'#FFD700',src:'IAEA OSART MISSION 2022'},  
      {name:'ZAPORIZHZHIA RISK FACTOR',val:45,col:'#FF2D2D',src:'IAEA ZNPP MONITORING 2024'},  
      {name:'WASTE / DECOMMISSION',val:74,col:'#FFD700',src:'ROSATOM DECOM REPORT 2024'},  
    ],  
    heatmap:[3,2,3,1,2,3,2, 1,3,2,2,3,1,2, 2,1,3,2,1,2,3, 1,2,1,3,2,1,2],  
  },  
  uae: {  
    name:'UAE', flag:'🇦🇪',  
    kpi:{ uclf:'0.8%', ssa:'0.3', reg:'96', fuel:'99.9%', epz:'95', culture:'97' },  
    trends:{ uclf:'▼ -0.2%', ssa:'▼ -0.1', reg:'▲ +4', fuel:'—', epz:'▲ +2', culture:'▲ +5' },  
    radar:[98,97,96,99,95,97],  
    score:97,  
    indicators:[  
      {name:'UNPLANNED OUTAGES (UCLF)',val:98,col:'#00D4FF',src:'ENEC ANNUAL REPORT 2024'},  
      {name:'SAFETY SYSTEM RELIABILITY',val:97,col:'#39FF14',src:'WANO PERFORMANCE IND. 2024'},  
      {name:'COOLANT ACTIVITY LEVELS',val:99,col:'#39FF14',src:'IAEA FUEL PERF. DATABASE'},  
      {name:'REGULATORY FRAMEWORK (FANR)',val:96,col:'#FFD700',src:'IAEA IRRS MISSION 2024'},  
      {name:'EMERGENCY RESPONSE ZONES',val:95,col:'#00D4FF',src:'FANR EPZ ASSESSMENT 2024'},  
      {name:'SAFETY CULTURE (OSART)',val:97,col:'#FFD700',src:'IAEA OSART MISSION 2024'},  
      {name:'RADIATION PROTECTION',val:99,col:'#39FF14',src:'FANR MONITORING NETWORK'},  
      {name:'NEW BUILD BEST PRACTICES',val:99,col:'#39FF14',src:'IAEA BARAKAH REVIEW 2024'},  
    ],  
    heatmap:[0,0,0,0,0,0,0, 0,0,1,0,0,0,0, 0,0,0,0,0,1,0, 0,0,0,0,0,0,0],  
  },  
  uk: {  
    name:'UK', flag:'🇬🇧',  
    kpi:{ uclf:'4.1%', ssa:'1.0', reg:'91', fuel:'99.1%', epz:'90', culture:'87' },  
    trends:{ uclf:'▲ +0.6%', ssa:'▲ +0.1', reg:'▲ +2', fuel:'▼ -0.2%', epz:'▲ +1', culture:'▲ +2' },  
    radar:[84,87,91,99,90,87],  
    score:88,  
    indicators:[  
      {name:'UNPLANNED OUTAGES (UCLF)',val:84,col:'#00D4FF',src:'ONR ANNUAL REPORT 2024'},  
      {name:'SAFETY SYSTEM RELIABILITY',val:87,col:'#39FF14',src:'WANO PERFORMANCE IND. 2024'},  
      {name:'COOLANT ACTIVITY LEVELS',val:99,col:'#39FF14',src:'IAEA FUEL PERF. DATABASE'},  
      {name:'REGULATORY FRAMEWORK (ONR)',val:91,col:'#FFD700',src:'IAEA IRRS MISSION 2023'},  
      {name:'EMERGENCY RESPONSE ZONES',val:90,col:'#00D4FF',src:'ONR / NEPLG EPZ REPORT'},  
      {name:'SAFETY CULTURE (OSART)',val:87,col:'#FFD700',src:'IAEA OSART MISSION 2023'},  
      {name:'AGEING PLANT MANAGEMENT',val:78,col:'#FFD700',src:'ONR PERIODIC SAFETY REVIEW'},  
      {name:'NEW HINKLEY C PROGRESS',val:82,col:'#00D4FF',src:'EDF HINKLEY PROGRESS 2024'},  
    ],  
    heatmap:[1,2,1,2,1,0,1, 2,1,0,1,2,1,0, 1,0,2,1,0,1,2, 0,1,2,0,1,2,0],  
  },  
};  
  
// Global ranking  
const globalRanking = [  
  {name:'UAE',flag:'🇦🇪',score:97,col:'#39FF14'},  
  {name:'S. KOREA',flag:'🇰🇷',score:95,col:'#39FF14'},  
  {name:'USA',flag:'🇺🇸',score:92,col:'#39FF14'},  
  {name:'CHINA',flag:'🇨🇳',score:89,col:'#00D4FF'},  
  {name:'FRANCE',flag:'🇫🇷',score:88,col:'#00D4FF'},  
  {name:'UK',flag:'🇬🇧',score:88,col:'#00D4FF'},  
  {name:'JAPAN',flag:'🇯🇵',score:83,col:'#FFD700'},  
  {name:'RUSSIA',flag:'🇷🇺',score:80,col:'#FFD700'},  
];  
  
// Build comparison chart  
const cc = document.getElementById('compareChart');  
globalRanking.forEach((c,i) => {  
  const row = document.createElement('div');  
  row.className = 'compare-row';  
  row.innerHTML = `  
    <div class="compare-country">${c.flag} ${c.name}</div>  
    <div class="compare-bar-wrap">  
      <div class="compare-bar-fill" data-w="${c.score}%" style="background:linear-gradient(90deg,${c.col}22,${c.col}55);border-right:2px solid ${c.col};width:0%">  
        <div class="compare-bar-shine"></div>  
      </div>  
    </div>  
    <div class="compare-score" style="color:${c.col}">${c.score}</div>  
  `;  
  cc.appendChild(row);  
});  
  
// Radar chart draw  
function drawRadar(data, label) {  
  const canvas = document.getElementById('radarCanvas');  
  const ctx = canvas.getContext('2d');  
  const W = canvas.width, H = canvas.height;  
  const cx = W/2, cy = H/2, R = Math.min(W,H)/2 - 40;  
  const axes = ['UCLF','SSA','REGULATORY','FUEL','EMERGENCY','CULTURE'];  
  const n = axes.length;  
  ctx.clearRect(0,0,W,H);  
  
  // Grid rings  
  [0.2,0.4,0.6,0.8,1.0].forEach(r => {  
    ctx.beginPath();  
    for(let i=0;i<n;i++){  
      const a = (i/n)*Math.PI*2 - Math.PI/2;  
      const x=cx+Math.cos(a)*R*r, y=cy+Math.sin(a)*R*r;  
      i===0?ctx.moveTo(x,y):ctx.lineTo(x,y);  
    }  
    ctx.closePath();  
    ctx.strokeStyle=`rgba(0,212,255,${r===1?0.15:0.07})`;  
    ctx.lineWidth=1; ctx.stroke();  
    if(r<1){  
      ctx.fillStyle='rgba(0,212,255,0.15)';  
      ctx.font='8px Orbitron,monospace';  
      ctx.fillText((r*100).toFixed(0), cx+4, cy-R*r+4);  
    }  
  });  
  
  // Axis lines & labels  
  axes.forEach((ax,i)=>{  
    const a=(i/n)*Math.PI*2 - Math.PI/2;  
    ctx.beginPath();  
    ctx.moveTo(cx,cy);  
    ctx.lineTo(cx+Math.cos(a)*R, cy+Math.sin(a)*R);  
    ctx.strokeStyle='rgba(0,212,255,0.12)'; ctx.lineWidth=1; ctx.stroke();  
    const lx=cx+Math.cos(a)*(R+22), ly=cy+Math.sin(a)*(R+22);  
    ctx.fillStyle='rgba(0,212,255,0.6)';  
    ctx.font='7px Orbitron,monospace';  
    ctx.textAlign='center'; ctx.textBaseline='middle';  
    ctx.fillText(ax,lx,ly);  
  });  
  
  // Data polygon  
  const color = '#00D4FF';  
  ctx.beginPath();  
  data.forEach((v,i)=>{  
    const a=(i/n)*Math.PI*2 - Math.PI/2;  
    const r2=(v/100)*R;  
    const x=cx+Math.cos(a)*r2, y=cy+Math.sin(a)*r2;  
    i===0?ctx.moveTo(x,y):ctx.lineTo(x,y);  
  });  
  ctx.closePath();  
  ctx.fillStyle='rgba(0,212,255,0.1)'; ctx.fill();  
  ctx.strokeStyle='#00D4FF'; ctx.lineWidth=1.5;  
  ctx.shadowColor='#00D4FF'; ctx.shadowBlur=8; ctx.stroke(); ctx.shadowBlur=0;  
  
  // Dots  
  data.forEach((v,i)=>{  
    const a=(i/n)*Math.PI*2-Math.PI/2;  
    const r2=(v/100)*R;  
    ctx.beginPath();  
    ctx.arc(cx+Math.cos(a)*r2, cy+Math.sin(a)*r2, 3, 0, Math.PI*2);  
    ctx.fillStyle='#00D4FF';  
    ctx.shadowColor='#00D4FF'; ctx.shadowBlur=10; ctx.fill(); ctx.shadowBlur=0;  
  });  
  
  document.getElementById('radarCountryLabel').textContent = label;  
}  
  
// Score ring  
function drawScoreRing(score, col) {  
  const canvas = document.getElementById('scoreRing');  
  const ctx = canvas.getContext('2d');  
  const W=canvas.width, H=canvas.height, cx=W/2, cy=H/2, R=65;  
  ctx.clearRect(0,0,W,H);  
  
  // BG ring  
  ctx.beginPath(); ctx.arc(cx,cy,R,0,Math.PI*2);  
  ctx.strokeStyle='rgba(255,255,255,0.05)'; ctx.lineWidth=10; ctx.stroke();  
  
  // Score arc  
  const start=-Math.PI/2, end=start+(score/100)*Math.PI*2;  
  ctx.beginPath(); ctx.arc(cx,cy,R,start,end);  
  ctx.strokeStyle=col; ctx.lineWidth=10;  
  ctx.shadowColor=col; ctx.shadowBlur=15; ctx.stroke(); ctx.shadowBlur=0;  
  
  // Center text  
  ctx.fillStyle='#fff'; ctx.font='bold 28px Orbitron,monospace';  
  ctx.textAlign='center'; ctx.textBaseline='middle';  
  ctx.fillText(score, cx, cy-8);  
  ctx.fillStyle='rgba(255,255,255,0.3)'; ctx.font='7px Orbitron,monospace';  
  ctx.fillText('NSPI SCORE', cx, cy+14);  
}  
  
// Update indicators  
function updateIndicators(data) {  
  const list = document.getElementById('indicatorList');  
  list.innerHTML='';  
  data.indicators.forEach(ind=>{  
    const item=document.createElement('div');  
    item.className='indicator-item';  
    item.innerHTML=`  
      <div class="indicator-top">  
        <span class="indicator-name">${ind.name}</span>  
        <span class="indicator-val" style="color:${ind.col}">${ind.val}</span>  
      </div>  
      <div class="indicator-bar">  
        <div class="indicator-fill" data-w="${ind.val}%" style="width:0%;background:${ind.col};box-shadow:0 0 8px ${ind.col}60"></div>  
      </div>  
      <div class="indicator-source">▸ ${ind.src}</div>  
    `;  
    list.appendChild(item);  
    setTimeout(()=>{  
      item.querySelector('.indicator-fill').style.width=ind.val+'%';  
    },100);  
  });  
}  
  
// Update KPIs  
function updateKPIs(data) {  
  document.getElementById('kpi-uclf').textContent=data.kpi.uclf;  
  document.getElementById('kpi-ssa').textContent=data.kpi.ssa;  
  document.getElementById('kpi-reg').textContent=data.kpi.reg;  
  document.getElementById('kpi-fuel').textContent=data.kpi.fuel;  
  document.getElementById('kpi-epz').textContent=data.kpi.epz;  
  document.getElementById('kpi-culture').textContent=data.kpi.culture;  
  document.getElementById('kpi-uclf-trend').textContent=data.trends.uclf;  
  document.getElementById('kpi-ssa-trend').textContent=data.trends.ssa;  
  document.getElementById('kpi-reg-trend').textContent=data.trends.reg;  
  document.getElementById('kpi-fuel-trend').textContent=data.trends.fuel;  
  document.getElementById('kpi-epz-trend').textContent=data.trends.epz;  
  document.getElementById('kpi-culture-trend').textContent=data.trends.culture;  
}  
  
// Heatmap  
function updateHeatmap(data) {  
  const grid=document.getElementById('heatmapGrid');  
  grid.innerHTML='';  
  const heatColors=['#0d1f0d','#1a4d1a','#FFD700','#FF8800','#FF2D2D'];  
  const labels=['NONE','LOW','MOD','HIGH','CRIT'];  
  data.heatmap.forEach(v=>{  
    const cell=document.createElement('div');  
    cell.className='heatmap-cell';  
    cell.style.background=heatColors[v];  
    cell.style.border=`1px solid ${heatColors[v]}`;  
    cell.textContent=labels[v];  
    if(v>0) cell.style.color='rgba(255,255,255,0.7)';  
    grid.appendChild(cell);  
  });  
}  
  
// Score color  
function scoreColor(s) {  
  if(s>=90) return '#39FF14';  
  if(s>=80) return '#00D4FF';  
  if(s>=70) return '#FFD700';  
  return '#FF2D2D';  
}  
  
// Select country  
function selectCountry(key, btn) {  
  document.querySelectorAll('.country-btn').forEach(b=>b.classList.remove('active'));  
  btn.classList.add('active');  
  const d=spiData[key];  
  updateKPIs(d);  
  drawRadar(d.radar, d.flag+' '+d.name);  
  drawScoreRing(d.score, scoreColor(d.score));  
  document.getElementById('scoreLabel').textContent=d.flag+' '+d.name+' — NSPI '+d.score+'/100';  
  updateIndicators(d);  
  
  // Highlight in comparison chart  
  document.querySelectorAll('.compare-row').forEach((row,i)=>{  
    row.style.background = globalRanking[i].name===d.name ? 'rgba(0,212,255,0.05)':'transparent';  
  });  
  
  // Animate bars  
  setTimeout(()=>{  
    document.querySelectorAll('.compare-bar-fill[data-w]').forEach(el=>{  
      el.style.transition='width 1.5s ease';  
      el.style.width=el.dataset.w;  
    });  
  },100);  
  
  updateHeatmap(d);  
}  
  
// Init with USA  
setTimeout(()=>{  
  selectCountry('usa', document.querySelector('.country-btn.active'));  
  // animate compare bars on reveal  
  document.querySelectorAll('.compare-bar-fill[data-w]').forEach(el=>{  
    el.style.width=el.dataset.w;  
  });  
},400);  
  
// Add SPI reveals to observer  
document.querySelectorAll('.spi-section .reveal').forEach(r=>{  
  revealObserver.observe(r);  
});  


    // ── Timeline Data ──
    const tlData = [
        {
            year: '2010', side: 'left', color: '#00D4FF', status: 'MILESTONE',
            title: 'KACARE ESTABLISHED',
            body: 'King Abdullah City for Atomic and Renewable Energy founded by Royal Decree No. M/35. Official launch of the Saudi nuclear program.',
            src: 'Royal Decree M/35 — KACARE Official'
        },
        {
            year: '2011', side: 'right', color: '#00D4FF', status: 'AGREEMENT',
            title: 'FIRST INT\'L AGREEMENTS',
            body: 'Nuclear cooperation agreements signed with South Korea, France, and China. IAEA Comprehensive Safeguards Agreement activated.',
            src: 'IAEA Country Report / WNA Saudi Profile 2011'
        },
        {
            year: '2013', side: 'left', color: '#FFD700', status: 'RESEARCH',
            title: 'RESEARCH REACTOR PLAN',
            body: 'KACARE announces plans for a 30 MW research reactor in Riyadh. KACST leads the scientific program.',
            src: 'KACST Official Statement / WNA 2013'
        },
        {
            year: '2015', side: 'right', color: '#39FF14', status: 'AGREEMENT',
            title: 'RUSSIA COOPERATION MOU',
            body: 'Comprehensive nuclear cooperation MOU signed with Rosatom. VVER-1200 technology discussions begin.',
            src: 'Rosatom Press Release / Saudi Embassy Moscow 2015'
        },
        {
            year: '2017', side: 'left', color: '#FFD700', status: 'PLANNING',
            title: '16 REACTORS TARGET',
            body: 'KACARE formally announces target of 16 nuclear reactors / 17.6 GW by 2040 — central pillar of Vision 2030 energy strategy.',
            src: 'KACARE Strategic Plan / Vision 2030'
        },
        {
            year: '2018', side: 'right', color: '#FF8800', status: 'TENDER',
            title: 'INTERNATIONAL TENDER',
            body: 'KACARE issues formal RFP. USA, Russia, South Korea, China, France submit preliminary bids for first 2 units.',
            src: 'Reuters / WNA Saudi Profile 2018'
        },
        {
            year: '2019', side: 'left', color: '#00D4FF', status: 'REGULATORY',
            title: 'NRRC ESTABLISHED',
            body: 'Nuclear & Radiological Regulatory Commission (NRRC) established as independent regulatory authority. Modeled on IAEA GSR Part 1.',
            src: 'Saudi Council of Ministers Decree / IAEA 2019'
        },
        {
            year: '2022', side: 'right', color: '#39FF14', status: 'IAEA MISSION',
            title: 'IAEA INIR MISSION',
            body: 'IAEA launches Integrated Nuclear Infrastructure Review (INIR) for Saudi Arabia — assessing readiness across 19 milestones.',
            src: 'IAEA INIR Mission Report / KACARE 2022'
        },
        {
            year: '2024', side: 'left', color: '#00D4FF', status: 'CURRENT',
            title: 'SITE & TECH EVALUATION',
            body: 'Final site evaluation ongoing. Technology selection between APR-1400, VVER-1200, and AP1000. First construction target: 2026–2027.',
            src: 'WNA Saudi Profile 2024 / Reuters Energy 2024'
        },
        {
            year: '2030', side: 'right', color: '#006C35', status: 'TARGET',
            title: 'VISION 2030 MILESTONE',
            body: 'Target: First reactor operational. 50% renewable + nuclear energy mix. Oil freed from domestic electricity for export revenues.',
            src: 'Vision 2030 Energy Strategy / KACARE'
        },
        {
            year: '2040', side: 'left', color: '#006C35', status: 'VISION',
            title: '17.6 GW — FULL PROGRAM',
            body: 'Full nuclear program operational. Saudi Arabia becomes largest nuclear nation in Arab world and potential technology exporter.',
            src: 'KACARE Vision 2040 / WNA Projections'
        },
    ];

    // Build Timeline
    const tlWrap = document.getElementById('timelineWrap');
    tlData.forEach((ev, i) => {
        const isL = ev.side === 'left';
        const item = document.createElement('div');
        item.className = 'timeline-item';
        const card = `
    <div class="tl-card">
      <span class="tl-badge" style="color:${ev.color};border-color:${ev.color}40">${ev.status}</span>
      <div class="tl-card-title">${ev.title}</div>
      <div class="tl-card-body">${ev.body}</div>
      <div class="tl-card-src">▸ ${ev.src}</div>
    </div>`;
        const empty = `<div></div>`;
        const center = `
    <div class="timeline-center">
      <div class="timeline-dot" style="border-color:${ev.color};background:${ev.color}30"></div>
      <div class="timeline-year" style="color:${ev.color}">${ev.year}</div>
    </div>`;
        item.innerHTML = isL ? card + center + empty : empty + center + card;
        item.style.transitionDelay = (i * 0.06) + 's';
        tlWrap.appendChild(item);
    });

    // Saudi Map Sites
    const saudiSiteData = [
        { x: 75, y: 110, col: '#FFD700', name: 'TABUK REGION' },
        { x: 65, y: 150, col: '#00D4FF', name: 'YANBU (SELECTED)' },
        { x: 140, y: 125, col: '#FFD700', name: 'HAIL REGION' },
        { x: 195, y: 132, col: '#39FF14', name: 'RIYADH (RESEARCH)' },
        { x: 268, y: 118, col: '#FFD700', name: 'JUBAIL' },
        { x: 225, y: 192, col: '#FFD700', name: 'JIZAN' },
    ];
    const sLayer = document.getElementById('saudiSitesLayer');
    saudiSiteData.forEach(s => {
        const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        const pulse = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        pulse.setAttribute('cx', s.x); pulse.setAttribute('cy', s.y); pulse.setAttribute('r', 5);
        pulse.setAttribute('fill', s.col); pulse.setAttribute('opacity', '0.15');
        pulse.style.transformOrigin = `${s.x}px ${s.y}px`;
        pulse.style.animation = `mPulse 2.5s ${Math.random() * 2}s ease-out infinite`;
        const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        dot.setAttribute('cx', s.x); dot.setAttribute('cy', s.y); dot.setAttribute('r', 4);
        dot.setAttribute('fill', s.col); dot.setAttribute('filter', 'url(#sglow)');
        const lbl = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        lbl.setAttribute('x', s.x + 7); lbl.setAttribute('y', s.y + 3);
        lbl.setAttribute('fill', s.col); lbl.setAttribute('font-family', 'Orbitron,monospace');
        lbl.setAttribute('font-size', '5.5'); lbl.setAttribute('opacity', '0.65');
        lbl.textContent = s.name;
        g.appendChild(pulse); g.appendChild(dot); g.appendChild(lbl);
        sLayer.appendChild(g);
    });

    // Timeline Scroll Observer
    const tlObs = new IntersectionObserver((entries) => {
        entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('tl-visible'); });
    }, { threshold: 0.15 });
    document.querySelectorAll('.timeline-item').forEach(item => tlObs.observe(item));

    // V2030 Bars Observer
    const v2030Obs = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.querySelectorAll('.v2030-fill[data-w]').forEach(el => {
                    setTimeout(() => { el.style.width = el.dataset.w; }, 200);
                });
            }
        });
    }, { threshold: 0.2 });
    document.querySelectorAll('.v2030-grid').forEach(g => v2030Obs.observe(g));

    // Section Reveals (يعمل مع revealObserver الموجود في الملف الرئيسي)
    document.querySelectorAll('.saudi-section .reveal').forEach(r => revealObserver.observe(r));

// Expose functions to window for onclick handlers (module scope)
window.filterMap = filterMap;
window.zoomMap = zoomMap;
window.resetMap = resetMap;
window.selectCountry = selectCountry;
