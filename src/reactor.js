import * as THREE from 'three';
import { gsap } from 'gsap';

// ═══════════════════════════════════════════════════════════
// REACTOR HUD 3D VISUALIZATION MODULE
// Professional nuclear reactor visualization with multiple types
// ═══════════════════════════════════════════════════════════

// Module state
let reactorScene = null;
let reactorCamera = null;
let reactorRenderer = null;
let reactorGroup = null;
let animationFrameId = null;
let isInitialized = false;
let isInitializing = false;
let coolantParticles = [];
let controlRods = [];
let currentReactorType = 'PWR';
let perfSettings = {
  reactorCoolantParticles: 150,
  enableParticleAnimations: true
};

// Error tracking
const moduleErrors = [];

// ═══════════════════════════════════════════════════════════
// REACTOR CONFIGURATIONS
// ═══════════════════════════════════════════════════════════

// Reactor type configurations
const reactorConfigs = {
  PWR: {
    name: 'Pressurized Water Reactor',
    coreHeight: 4,
    coreRadius: 2.2,
    fuelAssemblies: 157,
    controlRods: 49,
    hasSteamGenerators: true,
    pressureVessel: true,
    color: 0x00D4FF,
    secondaryColor: 0x39FF14
  },
  BWR: {
    name: 'Boiling Water Reactor',
    coreHeight: 3.8,
    coreRadius: 2.0,
    fuelAssemblies: 764,
    controlRods: 137,
    hasSteamGenerators: false,
    pressureVessel: true,
    color: 0xFFD700,
    secondaryColor: 0xFF8800
  },
  VVER: {
    name: 'Water-Water Energetic Reactor',
    coreHeight: 3.5,
    coreRadius: 1.6,
    fuelAssemblies: 163,
    controlRods: 121,
    hasSteamGenerators: true,
    pressureVessel: true,
    color: 0xFF6B6B,
    secondaryColor: 0xFF4757
  },
  RBMK: {
    name: 'High-Power Channel Reactor',
    coreHeight: 7,
    coreRadius: 3.5,
    fuelChannels: 1661,
    controlRods: 211,
    hasSteamGenerators: false,
    pressureVessel: false,
    color: 0x888888,
    secondaryColor: 0x666666
  }
};

// Global performance settings (will be set from main.js)
export function setReactorPerfSettings(settings) {
  perfSettings = { ...perfSettings, ...settings };
}

/**
 * Initialize the Reactor HUD 3D visualization
 * @param {string} reactorType - Type of reactor (PWR, BWR, VVER, RBMK)
 * @param {Object} settings - Performance settings
 * @returns {Promise<boolean>} - Success status
 */
export async function initReactorHUD(reactorType = 'PWR', settings = {}) {
  // Prevent concurrent initialization
  if (isInitializing) {
    console.log('[ReactorHUD] Initialization already in progress...');
    await waitForInitialization();
    return isInitialized;
  }
  
  // If already initialized, just switch type
  if (isInitialized) {
    switchReactorType(reactorType);
    return true;
  }
  
  isInitializing = true;
  
  try {
    // Update performance settings
    if (Object.keys(settings).length > 0) {
      setReactorPerfSettings(settings);
    }
    
    currentReactorType = reactorType;
    const container = document.getElementById('reactor-canvas-container');
    
    if (!container) {
      throw new Error('Reactor canvas container not found in DOM');
    }
    
    // Show loading state
    showLoadingState(container);
    
    // Get container dimensions
    const w = container.clientWidth || 300;
    const h = container.clientHeight || 300;
    
    // Clean up any existing canvas
    const existingCanvas = container.querySelector('canvas');
    if (existingCanvas) {
      existingCanvas.remove();
    }
    
    // Initialize Three.js renderer with error handling
    reactorRenderer = new THREE.WebGLRenderer({ 
      antialias: true, 
      alpha: true,
      powerPreference: 'high-performance',
      failIfMajorPerformanceCaveat: false
    });
    
    if (!reactorRenderer) {
      throw new Error('Failed to create WebGL renderer');
    }
    
    reactorRenderer.setSize(w, h);
    reactorRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(reactorRenderer.domElement);
    
    // Create scene
    reactorScene = new THREE.Scene();
    if (!reactorScene) {
      throw new Error('Failed to create Three.js scene');
    }
    
    // Setup camera
    reactorCamera = new THREE.PerspectiveCamera(45, w / h, 0.1, 100);
    reactorCamera.position.set(0, 8, 14);
    reactorCamera.lookAt(0, 0, 0);
    
    // Create reactor visualization
    createReactorVisualization(reactorType);
    setupLighting();
    
    // Start animation loop
    animate();
    
    isInitialized = true;
    isInitializing = false;
    
    // Hide loading state
    hideLoadingState(container);
    
    console.log('[ReactorHUD] Successfully initialized with type:', reactorType);
    return true;
    
  } catch (error) {
    isInitializing = false;
    moduleErrors.push({
      timestamp: new Date().toISOString(),
      error: error.message,
      type: reactorType
    });
    
    console.error('[ReactorHUD] Initialization failed:', error);
    
    // Show error state
    const container = document.getElementById('reactor-canvas-container');
    if (container) {
      showErrorState(container, error.message);
    }
    
    return false;
  }
}

/**
 * Wait for initialization to complete
 */
function waitForInitialization() {
  return new Promise((resolve) => {
    const checkInterval = setInterval(() => {
      if (!isInitializing) {
        clearInterval(checkInterval);
        resolve(isInitialized);
      }
    }, 100);
  });
}

/**
 * Show loading state in container
 */
function showLoadingState(container) {
  container.innerHTML = `
    <div class="loading-overlay">
      <div class="loading-spinner"></div>
      <div class="loading-text">Loading Reactor Model</div>
      <div class="loading-progress">
        <div class="loading-progress-bar" style="width: 30%"></div>
      </div>
      <div class="loading-status">Initializing 3D Engine...</div>
    </div>
  `;
  
  // Animate progress
  setTimeout(() => {
    const bar = container.querySelector('.loading-progress-bar');
    if (bar) bar.style.width = '70%';
  }, 300);
}

/**
 * Hide loading state
 */
function hideLoadingState(container) {
  const overlay = container.querySelector('.loading-overlay');
  if (overlay) {
    overlay.classList.add('hidden');
    setTimeout(() => {
      if (overlay.parentNode) {
        overlay.remove();
      }
    }, 500);
  }
}

/**
 * Show error state
 */
function showErrorState(container, message) {
  container.innerHTML = `
    <div class="error-state" style="height: 100%;">
      <div class="error-icon">⚠️</div>
      <div class="error-title">3D Engine Error</div>
      <div class="error-message">${message}</div>
      <button class="error-retry-btn" onclick="window.location.reload()">RETRY</button>
    </div>
  `;
}

function createReactorVisualization(type) {
  const config = reactorConfigs[type];
  if (!config) return;

  // Clear existing reactor group
  if (reactorGroup) {
    reactorScene.remove(reactorGroup);
  }

  reactorGroup = new THREE.Group();
  
  // 1. Pressure Vessel (outer containment)
  if (config.pressureVessel) {
    createPressureVessel(config);
  }
  
  // 2. Core Barrel (inner structure)
  createCoreBarrel(config);
  
  // 3. Fuel Assemblies (the heart of the reactor)
  createFuelAssemblies(config);
  
  // 4. Control Rods
  createControlRods(config);
  
  // 5. Coolant System
  createCoolantSystem(config);
  
  // 6. Steam Generators (for PWR/VVER)
  if (config.hasSteamGenerators) {
    createSteamGenerators(config);
  }
  
  // 7. Support structures
  createSupportStructures(config);

  reactorScene.add(reactorGroup);
}

function createPressureVessel(config) {
  // Main pressure vessel - transparent to see inside
  const vesselGeo = new THREE.CylinderGeometry(
    config.coreRadius * 1.4, 
    config.coreRadius * 1.3, 
    config.coreHeight * 1.8, 
    32, 
    1, 
    true
  );
  
  const vesselMat = new THREE.MeshPhysicalMaterial({
    color: 0x2a2a2a,
    metalness: 0.9,
    roughness: 0.2,
    transparent: true,
    opacity: 0.15,
    side: THREE.DoubleSide,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1
  });
  
  const vessel = new THREE.Mesh(vesselGeo, vesselMat);
  vessel.position.y = config.coreHeight * 0.1;
  reactorGroup.add(vessel);
  
  // Vessel lid
  const lidGeo = new THREE.CylinderGeometry(
    config.coreRadius * 1.4,
    config.coreRadius * 1.4,
    0.3,
    32
  );
  const lidMat = new THREE.MeshStandardMaterial({
    color: 0x3a3a3a,
    metalness: 0.8,
    roughness: 0.3
  });
  const lid = new THREE.Mesh(lidGeo, lidMat);
  lid.position.y = config.coreHeight * 0.9 + 0.15;
  reactorGroup.add(lid);
  
  // Bolts on the lid
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2;
    const boltGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.4, 8);
    const boltMat = new THREE.MeshStandardMaterial({ color: 0x555555 });
    const bolt = new THREE.Mesh(boltGeo, boltMat);
    bolt.position.set(
      Math.cos(angle) * config.coreRadius * 1.25,
      config.coreHeight * 0.9 + 0.2,
      Math.sin(angle) * config.coreRadius * 1.25
    );
    reactorGroup.add(bolt);
  }
}

function createCoreBarrel(config) {
  // Core barrel - inner cylindrical structure
  const barrelGeo = new THREE.CylinderGeometry(
    config.coreRadius * 1.05,
    config.coreRadius * 1.05,
    config.coreHeight,
    32,
    1,
    true
  );
  
  const barrelMat = new THREE.MeshStandardMaterial({
    color: 0x1a1a1a,
    metalness: 0.7,
    roughness: 0.4,
    transparent: true,
    opacity: 0.3,
    side: THREE.DoubleSide
  });
  
  const barrel = new THREE.Mesh(barrelGeo, barrelMat);
  reactorGroup.add(barrel);
  
  // Lower support plate
  const supportPlateGeo = new THREE.CylinderGeometry(
    config.coreRadius * 1.05,
    config.coreRadius * 1.05,
    0.2,
    32
  );
  const supportPlate = new THREE.Mesh(supportPlateGeo, barrelMat);
  supportPlate.position.y = -config.coreHeight / 2 + 0.1;
  reactorGroup.add(supportPlate);
  
  // Upper support plate
  const upperPlate = new THREE.Mesh(supportPlateGeo, barrelMat);
  upperPlate.position.y = config.coreHeight / 2 - 0.1;
  reactorGroup.add(upperPlate);
}

function createFuelAssemblies(config) {
  const assemblyCount = config.fuelAssemblies || 100;
  const assembliesPerRow = Math.ceil(Math.sqrt(assemblyCount));
  const spacing = (config.coreRadius * 1.8) / assembliesPerRow;
  
  const fuelGroup = new THREE.Group();
  
  let assemblyIndex = 0;
  for (let row = 0; row < assembliesPerRow && assemblyIndex < assemblyCount; row++) {
    for (let col = 0; col < assembliesPerRow && assemblyIndex < assemblyCount; col++) {
      const x = (col - assembliesPerRow / 2) * spacing;
      const z = (row - assembliesPerRow / 2) * spacing;
      
      // Skip if outside circular core
      if (Math.sqrt(x * x + z * z) > config.coreRadius * 0.9) continue;
      
      // Fuel assembly
      const assemblyGeo = new THREE.BoxGeometry(0.12, config.coreHeight * 0.9, 0.12);
      const assemblyMat = new THREE.MeshPhysicalMaterial({
        color: config.color,
        metalness: 0.3,
        roughness: 0.4,
        emissive: config.color,
        emissiveIntensity: 0.2,
        transparent: true,
        opacity: 0.85
      });
      
      const assembly = new THREE.Mesh(assemblyGeo, assemblyMat);
      assembly.position.set(x, 0, z);
      
      // Add fuel rods inside assembly (visual detail)
      for (let rod = 0; rod < 4; rod++) {
        const rodGeo = new THREE.CylinderGeometry(0.015, 0.015, config.coreHeight * 0.85, 6);
        const rodMat = new THREE.MeshBasicMaterial({
          color: 0xff6600,
          transparent: true,
          opacity: 0.6
        });
        const rodMesh = new THREE.Mesh(rodGeo, rodMat);
        rodMesh.position.set(
          (rod % 2 - 0.5) * 0.06,
          0,
          (Math.floor(rod / 2) - 0.5) * 0.06
        );
        assembly.add(rodMesh);
      }
      
      fuelGroup.add(assembly);
      assemblyIndex++;
    }
  }
  
  reactorGroup.add(fuelGroup);
}

function createControlRods(config) {
  controlRods = [];
  const rodCount = config.controlRods || 20;
  const rodGeo = new THREE.CylinderGeometry(0.04, 0.04, config.coreHeight * 0.95, 12);
  
  for (let i = 0; i < rodCount; i++) {
    const angle = (i / rodCount) * Math.PI * 2;
    const radius = config.coreRadius * 0.6;
    
    const rodMat = new THREE.MeshStandardMaterial({
      color: config.secondaryColor,
      metalness: 0.9,
      roughness: 0.2,
      emissive: config.secondaryColor,
      emissiveIntensity: 0.3
    });
    
    const rod = new THREE.Mesh(rodGeo, rodMat);
    rod.position.set(
      Math.cos(angle) * radius,
      0,
      Math.sin(angle) * radius
    );
    
    // Store for animation
    rod.userData = {
      initialY: 0,
      targetY: (Math.random() * config.coreHeight * 0.6) - (config.coreHeight * 0.3),
      speed: 0.5 + Math.random() * 1.5
    };
    
    controlRods.push(rod);
    reactorGroup.add(rod);
  }
}

function createCoolantSystem(config) {
  // Coolant inlet pipes (bottom)
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const pipeGeo = new THREE.CylinderGeometry(0.15, 0.15, 2, 16);
    const pipeMat = new THREE.MeshStandardMaterial({
      color: 0x4444ff,
      metalness: 0.6,
      roughness: 0.3,
      transparent: true,
      opacity: 0.6
    });
    
    const pipe = new THREE.Mesh(pipeGeo, pipeMat);
    pipe.position.set(
      Math.cos(angle) * config.coreRadius * 1.1,
      -config.coreHeight / 2 - 1,
      Math.sin(angle) * config.coreRadius * 1.1
    );
    reactorGroup.add(pipe);
  }
  
  // Coolant outlet pipes (top)
  for (let i = 0; i < 2; i++) {
    const angle = i * Math.PI;
    const pipeGeo = new THREE.CylinderGeometry(0.2, 0.2, 3, 16);
    const pipeMat = new THREE.MeshStandardMaterial({
      color: 0xff4444,
      metalness: 0.6,
      roughness: 0.3,
      transparent: true,
      opacity: 0.6
    });
    
    const pipe = new THREE.Mesh(pipeGeo, pipeMat);
    pipe.position.set(
      Math.cos(angle) * config.coreRadius * 0.8,
      config.coreHeight / 2 + 1.5,
      Math.sin(angle) * config.coreRadius * 0.8
    );
    reactorGroup.add(pipe);
  }
  
  // Animated coolant particles
  createCoolantParticles(config);
}

function createCoolantParticles(config) {
  coolantParticles = [];
  const particleCount = perfSettings.reactorCoolantParticles;
  
  for (let i = 0; i < particleCount; i++) {
    const particleGeo = new THREE.SphereGeometry(0.02, 6, 6);
    const particleMat = new THREE.MeshBasicMaterial({
      color: 0x00ffff,
      transparent: true,
      opacity: 0.6
    });
    
    const particle = new THREE.Mesh(particleGeo, particleMat);
    
    // Random position within core
    const angle = Math.random() * Math.PI * 2;
    const radius = Math.random() * config.coreRadius * 0.9;
    
    particle.position.set(
      Math.cos(angle) * radius,
      (Math.random() - 0.5) * config.coreHeight * 0.8,
      Math.sin(angle) * radius
    );
    
    particle.userData = {
      speed: 0.02 + Math.random() * 0.03,
      wobble: Math.random() * Math.PI * 2,
      radius: radius
    };
    
    coolantParticles.push(particle);
    reactorGroup.add(particle);
  }
}

function createSteamGenerators(config) {
  if (config.hasSteamGenerators) {
    // Create 2-4 steam generators around the vessel
    const sgCount = config.name.includes('VVER') ? 4 : 2;
    
    for (let i = 0; i < sgCount; i++) {
      const angle = (i / sgCount) * Math.PI * 2;
      const distance = config.coreRadius * 2.5;
      
      // Steam generator body
      const sgGeo = new THREE.CylinderGeometry(0.8, 0.8, config.coreHeight * 0.7, 24);
      const sgMat = new THREE.MeshStandardMaterial({
        color: 0x666666,
        metalness: 0.8,
        roughness: 0.3,
        transparent: true,
        opacity: 0.4
      });
      
      const sg = new THREE.Mesh(sgGeo, sgMat);
      sg.position.set(
        Math.cos(angle) * distance,
        config.coreHeight * 0.1,
        Math.sin(angle) * distance
      );
      
      reactorGroup.add(sg);
      
      // Connection pipes to vessel
      const pipeGeo = new THREE.CylinderGeometry(0.1, 0.1, distance * 0.7, 12);
      const pipeMat = new THREE.MeshStandardMaterial({
        color: 0x444444,
        metalness: 0.7,
        roughness: 0.4
      });
      
      const pipe = new THREE.Mesh(pipeGeo, pipeMat);
      pipe.position.set(
        Math.cos(angle) * distance * 0.65,
        config.coreHeight * 0.3,
        Math.sin(angle) * distance * 0.65
      );
      pipe.rotation.z = Math.PI / 2;
      pipe.rotation.y = angle;
      
      reactorGroup.add(pipe);
    }
  }
}

function createSupportStructures(config) {
  // Concrete biological shield
  const shieldGeo = new THREE.CylinderGeometry(
    config.coreRadius * 1.8,
    config.coreRadius * 1.8,
    config.coreHeight * 1.5,
    48,
    1,
    true
  );
  
  const shieldMat = new THREE.MeshStandardMaterial({
    color: 0x888888,
    metalness: 0.1,
    roughness: 0.9,
    transparent: true,
    opacity: 0.1,
    side: THREE.BackSide
  });
  
  const shield = new THREE.Mesh(shieldGeo, shieldMat);
  shield.position.y = config.coreHeight * 0.1;
  reactorGroup.add(shield);
  
  // Reactor pedestal
  const pedestalGeo = new THREE.CylinderGeometry(
    config.coreRadius * 1.6,
    config.coreRadius * 2.0,
    1.5,
    32
  );
  
  const pedestalMat = new THREE.MeshStandardMaterial({
    color: 0x555555,
    metalness: 0.2,
    roughness: 0.8
  });
  
  const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
  pedestal.position.y = -config.coreHeight / 2 - 0.75;
  reactorGroup.add(pedestal);
}

function setupLighting() {
  // Clear existing lights
  reactorScene.children = reactorScene.children.filter(child => !(child instanceof THREE.Light));
  
  // Ambient light
  const ambientLight = new THREE.AmbientLight(0x111111, 0.5);
  reactorScene.add(ambientLight);
  
  // Main reactor glow from core
  const coreLight = new THREE.PointLight(0x00D4FF, 5, 20);
  coreLight.position.set(0, 0, 0);
  reactorScene.add(coreLight);
  
  // Rim lighting
  const rimLight1 = new THREE.PointLight(0x39FF14, 2, 15);
  rimLight1.position.set(5, 5, 5);
  reactorScene.add(rimLight1);
  
  const rimLight2 = new THREE.PointLight(0xFF6B6B, 1.5, 15);
  rimLight2.position.set(-5, -3, -5);
  reactorScene.add(rimLight2);
  
  // Top down light
  const topLight = new THREE.DirectionalLight(0xffffff, 0.5);
  topLight.position.set(0, 10, 0);
  reactorScene.add(topLight);
}

function animate() {
  animationFrameId = requestAnimationFrame(animate);
  
  const time = Date.now() * 0.001;
  
  if (reactorGroup) {
    // Gentle rotation
    reactorGroup.rotation.y += 0.002;
    
    // Animate control rods
    controlRods.forEach((rod, index) => {
      const offset = index * 0.5;
      rod.position.y = rod.userData.targetY + 
        Math.sin(time * rod.userData.speed + offset) * 0.3;
    });
    
    // Animate coolant particles
    coolantParticles.forEach((particle, index) => {
      particle.position.y += particle.userData.speed;
      particle.position.x += Math.sin(time * 2 + particle.userData.wobble) * 0.002;
      
      // Reset particle when it reaches top
      const config = reactorConfigs[currentReactorType];
      if (particle.position.y > config.coreHeight / 2) {
        particle.position.y = -config.coreHeight / 2;
      }
      
      // Pulse opacity
      particle.material.opacity = 0.4 + Math.sin(time * 3 + index * 0.1) * 0.2;
    });
  }
  
  if (reactorRenderer && reactorScene && reactorCamera) {
    reactorRenderer.render(reactorScene, reactorCamera);
  }
}

export function switchReactorType(type) {
  if (!reactorConfigs[type]) {
    console.warn('Unknown reactor type:', type);
    return;
  }
  
  currentReactorType = type;
  
  // Animate transition
  if (reactorGroup) {
    gsap.to(reactorGroup.scale, {
      x: 0.1,
      y: 0.1,
      z: 0.1,
      duration: 0.3,
      ease: 'power2.in',
      onComplete: () => {
        createReactorVisualization(type);
        gsap.to(reactorGroup.scale, {
          x: 1,
          y: 1,
          z: 1,
          duration: 0.5,
          ease: 'back.out(1.7)'
        });
      }
    });
  } else {
    createReactorVisualization(type);
  }
}

/**
 * Comprehensive cleanup of Reactor HUD resources
 * Properly disposes all Three.js objects to prevent memory leaks
 */
export function cleanupReactorHUD() {
  console.log('[ReactorHUD] Starting cleanup...');
  
  // Stop animation loop
  if (animationFrameId) {
    cancelAnimationFrame(animationFrameId);
    animationFrameId = null;
  }
  
  // Dispose geometries and materials
  if (reactorScene) {
    reactorScene.traverse((object) => {
      if (object.geometry) {
        object.geometry.dispose();
      }
      
      if (object.material) {
        if (Array.isArray(object.material)) {
          object.material.forEach(material => material.dispose());
        } else {
          object.material.dispose();
        }
      }
      
      // Dispose textures
      if (object.material && object.material.map) {
        object.material.map.dispose();
      }
    });
    
    // Clear scene
    while(reactorScene.children.length > 0) {
      reactorScene.remove(reactorScene.children[0]);
    }
  }
  
  // Dispose renderer
  if (reactorRenderer) {
    reactorRenderer.dispose();
    
    // Remove canvas from DOM
    const canvas = reactorRenderer.domElement;
    if (canvas && canvas.parentNode) {
      canvas.parentNode.removeChild(canvas);
    }
    
    reactorRenderer = null;
  }
  
  // Clear references
  reactorScene = null;
  reactorCamera = null;
  reactorGroup = null;
  coolantParticles = [];
  controlRods = [];
  isInitialized = false;
  isInitializing = false;
  
  console.log('[ReactorHUD] Cleanup complete');
  
  // Dispatch cleanup event
  window.dispatchEvent(new CustomEvent('reactor-hud-cleanup'));
}

/**
 * Get module status and errors
 */
export function getModuleStatus() {
  return {
    isInitialized,
    isInitializing,
    currentReactorType,
    errorCount: moduleErrors.length,
    errors: moduleErrors
  };
}

// Handle resize
window.addEventListener('resize', () => {
  const container = document.getElementById('reactor-canvas-container');
  if (container && reactorCamera && reactorRenderer) {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (w > 0 && h > 0) {
      reactorCamera.aspect = w / h;
      reactorCamera.updateProjectionMatrix();
      reactorRenderer.setSize(w, h);
    }
  }
});
