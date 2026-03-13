import * as THREE from 'three';
import { gsap } from 'gsap';

// Here we define the specialized code for Globe and Reactor animations
// As requested in the plan, I will modularize the Three.js globe.

// Marker type configurations
const markerConfigs = {
  PWR: {
    color: 0x39FF14,
    shape: 'sphere',
    pulseSpeed: 0.8,
    size: 0.025
  },
  BWR: {
    color: 0x00D4FF,
    shape: 'box',
    pulseSpeed: 1.0,
    size: 0.03
  },
  VVER: {
    color: 0xFF6B6B,
    shape: 'diamond',
    pulseSpeed: 0.9,
    size: 0.028
  },
  RBMK: {
    color: 0x888888,
    shape: 'cylinder',
    pulseSpeed: 1.2,
    size: 0.032
  },
  PHWR: {
    color: 0xFFD700,
    shape: 'torus',
    pulseSpeed: 1.1,
    size: 0.03
  },
  CANDU: {
    color: 0xFF9500,
    shape: 'torus',
    pulseSpeed: 1.1,
    size: 0.03
  },
  'APR-1400': {
    color: 0x9B59B6,
    shape: 'octahedron',
    pulseSpeed: 0.85,
    size: 0.028
  },
  AP1000: {
    color: 0x1ABC9C,
    shape: 'icosahedron',
    pulseSpeed: 0.9,
    size: 0.025
  },
  EPR: {
    color: 0xE74C3C,
    shape: 'cone',
    pulseSpeed: 0.95,
    size: 0.03
  }
};

const statusConfigs = {
  safe: {
    emissiveIntensity: 0.5,
    glowSize: 1.0,
    ringOpacity: 0.6
  },
  monitor: {
    emissiveIntensity: 0.8,
    glowSize: 1.3,
    ringOpacity: 0.8
  },
  offline: {
    emissiveIntensity: 0.2,
    glowSize: 0.7,
    ringOpacity: 0.3
  },
  incident: {
    emissiveIntensity: 1.0,
    glowSize: 1.5,
    ringOpacity: 1.0,
    pulseIntensity: 2.0
  },
  construction: {
    emissiveIntensity: 0.4,
    glowSize: 0.9,
    ringOpacity: 0.5
  }
};

/**
 * Initialize the 3D Globe visualization
 * @param {HTMLCanvasElement} canvas - The canvas element
 * @param {Object} perfSettings - Performance settings
 * @returns {Object} - Scene control methods
 */
export function initGlobe(canvas, perfSettings = {}) {
  const container = canvas.parentElement;
  
  // Default performance settings
  const settings = {
    globeParticles: 1500,
    flowParticles: 3,
    antialias: true,
    pixelRatio: Math.min(window.devicePixelRatio, 2),
    enableFlowAnimations: true,
    targetFPS: 60,
    ...perfSettings
  };
  
  // Track animation state
  let isRunning = true;
  let animationId = null;
  
  try {
    // Initialize renderer with error handling
    const renderer = new THREE.WebGLRenderer({ 
      canvas, 
      antialias: settings.antialias, 
      alpha: true,
      powerPreference: 'high-performance',
      failIfMajorPerformanceCaveat: false
    });
    
    if (!renderer) {
      throw new Error('Failed to create WebGL renderer for globe');
    }
    
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(settings.pixelRatio);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 1000);
    camera.position.set(2.5, 0.5, 3.5);
  camera.lookAt(0, 0, 0);

  // Globe wireframe material - outer shell
  const globeGeometry = new THREE.SphereGeometry(1.5, 64, 64);
  const wireframeMat = new THREE.MeshBasicMaterial({
    color: 0x00D4FF, wireframe: true, opacity: 0.05, transparent: true
  });
  const wireframeGlobe = new THREE.Mesh(globeGeometry, wireframeMat);
  scene.add(wireframeGlobe);

  // Solid globe core (with glassmorphic dark look)
  const coreMat = new THREE.MeshPhongMaterial({
    color: 0x000d1a, emissive: 0x001428, transparent: true, opacity: 0.95, shininess: 100
  });
  const coreGlobe = new THREE.Mesh(new THREE.SphereGeometry(1.49, 64, 64), coreMat);
  scene.add(coreGlobe);

  // Atmosphere glow that dynamically breathes
  const atmosGeometry = new THREE.SphereGeometry(1.65, 32, 32);
  const atmosMat = new THREE.MeshBasicMaterial({
    color: 0x00D4FF, transparent: true, opacity: 0.08, side: THREE.BackSide
  });
  const atmosphere = new THREE.Mesh(atmosGeometry, atmosMat);
  scene.add(atmosphere);

  // Data for reactors (Nodes on Globe) - Extended with types
  const mapReactors = [
    { name:'Palo Verde NPP', lat: 33.39, lon: -112.86, status:'safe', type: 'PWR', capacity: '3937 MW', country: 'USA' },
    { name:'Flamanville NPP', lat: 49.53, lon: -1.88, status:'safe', type: 'PWR', capacity: '2652 MW', country: 'FRANCE' },
    { name:'Zaporizhzhia NPP', lat: 47.51, lon: 34.58, status:'monitor', type: 'VVER', capacity: '5700 MW', country: 'UKRAINE' },
    { name:'Yanbu (Planned)', lat: 24.08, lon: 38.06, status:'construction', type: 'VVER', capacity: '2400 MW', country: 'SAUDI ARABIA' },
    { name:'Fukushima Daiichi', lat: 37.42, lon: 141.03, status:'incident', type: 'BWR', capacity: '4696 MW', country: 'JAPAN' },
    { name:'Chernobyl NPP', lat: 51.28, lon: 30.22, status:'incident', type: 'RBMK', capacity: '4000 MW', country: 'UKRAINE' },
    { name:'Browns Ferry NPP', lat: 34.81, lon: -87.31, status:'safe', type: 'BWR', capacity: '3294 MW', country: 'USA' },
    { name:'Barakah NPP', lat: 23.97, lon: 52.23, status:'safe', type: 'APR-1400', capacity: '5600 MW', country: 'UAE' },
    { name:'Darlington NPP', lat: 43.87, lon: -78.72, status:'safe', type: 'CANDU', capacity: '3512 MW', country: 'CANADA' },
    { name:'Hinkley Point C', lat: 51.21, lon: -3.14, status:'construction', type: 'EPR', capacity: '3260 MW', country: 'UK' },
    { name:'Taishan NPP', lat: 21.92, lon: 112.98, status:'monitor', type: 'EPR', capacity: '3320 MW', country: 'CHINA' },
    { name:'Vogtle NPP', lat: 33.14, lon: -81.76, status:'safe', type: 'AP1000', capacity: '2234 MW', country: 'USA' },
    { name:'Kaiga NPP', lat: 14.86, lon: 74.42, status:'safe', type: 'PHWR', capacity: '880 MW', country: 'INDIA' },
    { name:'Kudankulam NPP', lat: 8.17, lon: 77.71, status:'safe', type: 'VVER', capacity: '2000 MW', country: 'INDIA' },
    { name:'Cattenom NPP', lat: 49.42, lon: 6.22, status:'safe', type: 'PWR', capacity: '5200 MW', country: 'FRANCE' },
    { name:'Oskarshamn NPP', lat: 57.41, lon: 16.67, status:'offline', type: 'BWR', capacity: '1450 MW', country: 'SWEDEN' },
    { name:'Kashiwazaki-Kariwa', lat: 37.43, lon: 138.60, status:'monitor', type: 'BWR', capacity: '8212 MW', country: 'JAPAN' },
    { name:'Hanul NPP', lat: 37.09, lon: 129.38, status:'safe', type: 'PWR', capacity: '5900 MW', country: 'SOUTH KOREA' },
    { name:'Balakovo NPP', lat: 51.96, lon: 47.82, status:'safe', type: 'VVER', capacity: '4000 MW', country: 'RUSSIA' },
    { name:'Angra NPP', lat: -23.01, lon: -44.47, status:'safe', type: 'PWR', capacity: '1998 MW', country: 'BRAZIL' }
  ];

  // Define data/energy flow connections between reactors
  const flowConnections = [
    // IAEA monitoring connections (blue - data flow)
    { from: 0, to: 6, type: 'data', color: 0x00D4FF, label: 'IAEA Data Link' }, // Palo Verde -> Browns Ferry
    { from: 1, to: 14, type: 'data', color: 0x00D4FF, label: 'Regional Monitor' }, // Flamanville -> Cattenom
    { from: 17, to: 16, type: 'data', color: 0x00D4FF, label: 'Safety Data' }, // Hanul -> Kashiwazaki
    
    // Energy grid connections (green - power transmission)
    { from: 7, to: 2, type: 'energy', color: 0x39FF14, label: 'Power Grid' }, // Barakah -> Zaporizhzhia (regional)
    { from: 12, to: 13, type: 'energy', color: 0x39FF14, label: 'National Grid' }, // Vogtle -> Darlington
    { from: 19, to: 0, type: 'energy', color: 0x39FF14, label: 'Export Line' }, // Angra -> Palo Verde
    
    // Safety monitoring (gold - alert systems)
    { from: 4, to: 16, type: 'alert', color: 0xFFD700, label: 'Incident Alert' }, // Fukushima -> Kashiwazaki
    { from: 5, to: 2, type: 'alert', color: 0xFFD700, label: 'Legacy Monitor' }, // Chernobyl -> Zaporizhzhia
    { from: 15, to: 17, type: 'alert', color: 0xFFD700, label: 'Status Update' }, // Oskarshamn -> Hanul
    
    // Construction/R&D links (purple - knowledge transfer)
    { from: 9, to: 10, type: 'knowledge', color: 0x9B59B6, label: 'EPR Sharing' }, // Hinkley Point -> Taishan
    { from: 3, to: 7, type: 'knowledge', color: 0x9B59B6, label: 'GCC Network' }, // Yanbu -> Barakah
    { from: 11, to: 0, type: 'knowledge', color: 0x9B59B6, label: 'AP1000 Data' }, // Vogtle -> Palo Verde
    
    // International cooperation (cyan - diplomatic)
    { from: 1, to: 9, type: 'cooperation', color: 0x1ABC9C, label: 'Franco-British' }, // Flamanville -> Hinkley
    { from: 18, to: 13, type: 'cooperation', color: 0x1ABC9C, label: 'Russo-Indian' }, // Balakovo -> Kudankulam
    { from: 17, to: 10, type: 'cooperation', color: 0x1ABC9C, label: 'Asian Grid' } // Hanul -> Taishan
  ];

  function latLonToVec3(lat, lon, r) {
    const phi = (90 - lat) * (Math.PI / 180);
    const theta = (lon + 180) * (Math.PI / 180);
    return new THREE.Vector3(
      -r * Math.sin(phi) * Math.cos(theta),
      r * Math.cos(phi),
      r * Math.sin(phi) * Math.sin(theta)
    );
  }

  const reactorGroup = new THREE.Group();
  const flowGroup = new THREE.Group();
  let nodes = [];
  let markerRings = [];
  let flowParticles = [];
  let flowLines = [];

  // Create glow texture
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

  const glowTexture = createGlowTexture();

  // Create different marker shapes
  function createMarkerGeometry(shape, size) {
    switch(shape) {
      case 'box':
        return new THREE.BoxGeometry(size * 1.5, size * 1.5, size * 1.5);
      case 'diamond':
        return new THREE.OctahedronGeometry(size);
      case 'cylinder':
        return new THREE.CylinderGeometry(size * 0.8, size * 0.8, size * 2, 12);
      case 'torus':
        return new THREE.TorusGeometry(size, size * 0.3, 8, 16);
      case 'octahedron':
        return new THREE.OctahedronGeometry(size);
      case 'icosahedron':
        return new THREE.IcosahedronGeometry(size);
      case 'cone':
        return new THREE.ConeGeometry(size, size * 2, 12);
      case 'sphere':
      default:
        return new THREE.SphereGeometry(size, 16, 16);
    }
  }

  // Store positions for flow connections
  const reactorPositions = [];
  
  mapReactors.forEach((r, index) => {
    const pos = latLonToVec3(r.lat, r.lon, 1.53);
    reactorPositions.push(pos);
    
    // Get configuration for this reactor type
    const typeConfig = markerConfigs[r.type] || markerConfigs.PWR;
    const statusConfig = statusConfigs[r.status] || statusConfigs.safe;
    
    const color = new THREE.Color(typeConfig.color);
    
    // Create different marker based on reactor type
    const markerGeo = createMarkerGeometry(typeConfig.shape, typeConfig.size);
    const markerMat = new THREE.MeshBasicMaterial({ 
      color: color,
      emissive: color,
      emissiveIntensity: statusConfig.emissiveIntensity
    });
    
    const marker = new THREE.Mesh(markerGeo, markerMat);
    marker.position.copy(pos);
    marker.lookAt(new THREE.Vector3(0, 0, 0));
    marker.userData = { ...r, index };
    reactorGroup.add(marker);
    nodes.push(marker);
    
    // Enhanced glow sprite based on status
    const spriteMat = new THREE.SpriteMaterial({
      map: glowTexture,
      color: color,
      transparent: true,
      opacity: statusConfig.ringOpacity,
      blending: THREE.AdditiveBlending
    });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.position.copy(pos);
    const glowScale = 0.15 * statusConfig.glowSize;
    sprite.scale.set(glowScale, glowScale, 1);
    reactorGroup.add(sprite);
    
    // Pulse ring with type-specific speed
    const ringGeo = new THREE.RingGeometry(typeConfig.size * 0.8, typeConfig.size * 1.5, 24);
    const ringMat = new THREE.MeshBasicMaterial({ 
      color: color, 
      transparent: true, 
      opacity: statusConfig.ringOpacity, 
      side: THREE.DoubleSide 
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.copy(pos);
    ring.lookAt(new THREE.Vector3(0, 0, 0));
    ring.userData = { 
      phase: Math.random() * Math.PI * 2,
      pulseSpeed: typeConfig.pulseSpeed * (r.status === 'incident' ? 2.5 : 1),
      originalScale: 1,
      status: r.status
    };
    reactorGroup.add(ring);
    markerRings.push(ring);
    
    // Special effects for incident status
    if (r.status === 'incident') {
      // Red warning ring
      const warningRingGeo = new THREE.RingGeometry(typeConfig.size * 2, typeConfig.size * 2.3, 24);
      const warningRingMat = new THREE.MeshBasicMaterial({
        color: 0xFF0000,
        transparent: true,
        opacity: 0.4,
        side: THREE.DoubleSide
      });
      const warningRing = new THREE.Mesh(warningRingGeo, warningRingMat);
      warningRing.position.copy(pos);
      warningRing.lookAt(new THREE.Vector3(0, 0, 0));
      warningRing.userData = {
        phase: Math.random() * Math.PI * 2,
        pulseSpeed: 3,
        isWarning: true
      };
      reactorGroup.add(warningRing);
      markerRings.push(warningRing);
      
      // Vertical beacon beam
      const beamGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.8, 8);
      const beamMat = new THREE.MeshBasicMaterial({
        color: 0xFF0000,
        transparent: true,
        opacity: 0.3
      });
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.copy(pos);
      beam.position.multiplyScalar(1.3);
      beam.lookAt(0, 0, 0);
      beam.rotateX(Math.PI / 2);
      reactorGroup.add(beam);
    }
    
    // Construction status - pulsing "under construction" indicator
    if (r.status === 'construction') {
      const constructionRingGeo = new THREE.RingGeometry(typeConfig.size * 1.8, typeConfig.size * 2, 24);
      const constructionRingMat = new THREE.MeshBasicMaterial({
        color: 0x00D4FF,
        transparent: true,
        opacity: 0.5,
        side: THREE.DoubleSide
      });
      const constructionRing = new THREE.Mesh(constructionRingGeo, constructionRingMat);
      constructionRing.position.copy(pos);
      constructionRing.lookAt(new THREE.Vector3(0, 0, 0));
      constructionRing.userData = {
        phase: Math.random() * Math.PI * 2,
        pulseSpeed: 1.5,
        isConstruction: true
      };
      reactorGroup.add(constructionRing);
      markerRings.push(constructionRing);
    }
  });
  
  // Create flow connections between reactors
  function createFlowLine(start, end, connection) {
    // Calculate curve points for arc over the globe
    const midPoint = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
    const distance = start.distanceTo(end);
    const arcHeight = 1.5 + (distance * 0.3); // Higher arc for longer distances
    midPoint.normalize().multiplyScalar(arcHeight);
    
    // Create quadratic bezier curve
    const curve = new THREE.QuadraticBezierCurve3(start, midPoint, end);
    const points = curve.getPoints(100);
    
    // Create the flow line
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    const material = new THREE.LineBasicMaterial({
      color: connection.color,
      transparent: true,
      opacity: 0.15
    });
    const line = new THREE.Line(geometry, material);
    flowGroup.add(line);
    flowLines.push({ line, curve, connection });
    
    // Create animated particles along the curve (respect performance settings)
    const particleCount = settings.enableFlowAnimations ? settings.flowParticles : 0;
    for (let i = 0; i < particleCount; i++) {
      const particleGeo = new THREE.SphereGeometry(0.015, 8, 8);
      const particleMat = new THREE.MeshBasicMaterial({
        color: connection.color,
        transparent: true,
        opacity: 0.8
      });
      const particle = new THREE.Mesh(particleGeo, particleMat);
      
      // Add glow sprite
      const glowMat = new THREE.SpriteMaterial({
        map: glowTexture,
        color: connection.color,
        transparent: true,
        opacity: 0.6,
        blending: THREE.AdditiveBlending
      });
      const glow = new THREE.Sprite(glowMat);
      glow.scale.set(0.08, 0.08, 1);
      particle.add(glow);
      
      flowGroup.add(particle);
      flowParticles.push({
        mesh: particle,
        curve: curve,
        progress: i / particleCount,
        speed: 0.002 + Math.random() * 0.001,
        type: connection.type
      });
    }
  }
  
  // Create all flow connections
  flowConnections.forEach(conn => {
    if (reactorPositions[conn.from] && reactorPositions[conn.to]) {
      createFlowLine(reactorPositions[conn.from], reactorPositions[conn.to], conn);
    }
  });
  
  scene.add(reactorGroup);
  scene.add(flowGroup);

  // Lighting
  scene.add(new THREE.AmbientLight(0x001428, 2));
  const blueLight = new THREE.PointLight(0x00D4FF, 3, 10);
  blueLight.position.set(3, 2, 3);
  scene.add(blueLight);
  
  // Additional status-based lights
  const incidentLight = new THREE.PointLight(0xFF0000, 1, 8);
  incidentLight.position.set(-2, 0, 2);
  scene.add(incidentLight);

  // Mouse Interaction (Raycaster)
  const raycaster = new THREE.Raycaster();
  const mouse = new THREE.Vector2();
  
  window.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  });

  document.addEventListener('click', () => {
    // Zoom logic for the reactor HUD!
    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObjects(nodes);
    if(intersects.length > 0) {
      const target = intersects[0].object;
      
      // Cinematic Zoom using GSAP
      gsap.to(camera.position, {
        x: target.position.x * 1.5,
        y: target.position.y * 1.5,
        z: target.position.z * 1.5,
        duration: 1.5,
        ease: "power3.inOut",
        onComplete: () => {
          showReactorHUD(target.userData);
        }
      });
    }
  });

  window.addEventListener('hide-reactor-hud', () => {
    gsap.to(camera.position, {
        x: 2.5, y: 0.5, z: 3.5,
        duration: 1.5,
        ease: "power3.inOut"
    });
  });

  let time = 0;
  function animate() {
    requestAnimationFrame(animate);
    time += 0.02;

    wireframeGlobe.rotation.y += 0.001;
    coreGlobe.rotation.y += 0.001;
    reactorGroup.rotation.y += 0.001;
    flowGroup.rotation.y += 0.001; // Flow lines rotate with globe

    // Enhanced pulse effects on marker rings
    markerRings.forEach(child => {
      if (child.userData.phase !== undefined) {
        const speed = child.userData.pulseSpeed || 1;
        const pulse = Math.sin(time * speed + child.userData.phase);
        
        if (child.userData.isWarning) {
          // Rapid flashing for incidents
          child.scale.set(1 + pulse * 0.3, 1 + pulse * 0.3, 1);
          child.material.opacity = 0.2 + Math.abs(pulse) * 0.4;
        } else if (child.userData.isConstruction) {
          // Slow build-up for construction
          child.scale.set(1 + pulse * 0.2, 1 + pulse * 0.2, 1);
          child.material.opacity = 0.3 + pulse * 0.2;
        } else {
          // Normal pulse
          child.scale.set(1 + pulse * 0.4, 1 + pulse * 0.4, 1);
          if (child.material.opacity !== undefined) {
            child.material.opacity = 0.4 + pulse * 0.3;
          }
        }
      }
    });
    
    // Animate flow particles along curves
    flowParticles.forEach(particle => {
      particle.progress += particle.speed;
      if (particle.progress > 1) particle.progress = 0;
      
      const point = particle.curve.getPoint(particle.progress);
      particle.mesh.position.copy(point);
      
      // Pulse opacity based on flow type
      let pulseSpeed = 3;
      if (particle.type === 'alert') pulseSpeed = 5;
      if (particle.type === 'data') pulseSpeed = 4;
      if (particle.type === 'energy') pulseSpeed = 2;
      
      const pulse = Math.sin(time * pulseSpeed) * 0.3 + 0.7;
      particle.mesh.material.opacity = pulse;
      particle.mesh.children[0].material.opacity = pulse * 0.6;
    });
    
    // Subtle pulse on flow lines
    flowLines.forEach((flow, idx) => {
      const pulse = Math.sin(time * 2 + idx) * 0.1 + 0.15;
      flow.line.material.opacity = pulse;
    });

    // Breathing atmosphere
    const breathe = 1 + Math.sin(time * 0.5) * 0.005;
    atmosphere.scale.set(breathe, breathe, breathe);

    renderer.render(scene, camera);
  }
  
  // Start animation loop
  animate();

  window.addEventListener('resize', () => {
    const container = canvas.parentElement;
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
  });
  
  // Return control interface
  return {
    cleanup: () => {
      isRunning = false;
      if (animationId) {
        cancelAnimationFrame(animationId);
      }
      
      // Dispose all objects
      scene.traverse((object) => {
        if (object.geometry) object.geometry.dispose();
        if (object.material) {
          if (Array.isArray(object.material)) {
            object.material.forEach(m => m.dispose());
          } else {
            object.material.dispose();
          }
        }
      });
      
      renderer.dispose();
      console.log('[Globe] Cleanup complete');
    },
    pause: () => { isRunning = false; },
    resume: () => { isRunning = true; }
  };
  
  } catch (error) {
    console.error('[Globe] Initialization failed:', error);
    
    // Show error in container
    container.innerHTML = `
      <div class="error-state" style="height: 300px;">
        <div class="error-icon">🌍</div>
        <div class="error-title">GLOBE ERROR</div>
        <div class="error-message">${error.message}</div>
        <button class="error-retry-btn" onclick="window.location.reload()">RELOAD</button>
      </div>
    `;
    
    return null;
  }
}

function showReactorHUD(data) {
  // Firing an event to show the UI layer popup (Reactor Core 3D Model logic)
  const evt = new CustomEvent('show-reactor-hud', { detail: data });
  window.dispatchEvent(evt);
}
