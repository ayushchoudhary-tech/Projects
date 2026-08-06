import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createStarfield, createNodes, createConnectionLines, updateNodesAnimation } from './scene.js';
import { initInteractions } from './interaction.js';

let scene, camera, renderer, controls;
let starfield, nodes, connectionLines;
let clock;
let selectedNode = null;

// Mapped branding colors for each node
const iconColors = {
  about: '#2563eb',          // Blue
  education: '#059669',      // Green
  projects: '#7c3aed',       // Purple
  certifications: '#ea580c',  // Orange
  skills: '#db2777'          // Pink
};

// Simulated Boot Loading Sequence
function runBootLoader() {
  const loader = document.getElementById('loader');
  const bar = document.getElementById('loader-bar');
  const status = document.getElementById('loader-status');

  const bootLogs = [
    { progress: 20, text: 'SYSTEM INITIALIZING...' },
    { progress: 50, text: 'LOADING 3D NODE CLUSTER...' },
    { progress: 80, text: 'CALIBRATING FRUSTUM...' },
    { progress: 100, text: 'READY' }
  ];

  let currentStep = 0;

  const interval = setInterval(() => {
    if (currentStep < bootLogs.length) {
      const log = bootLogs[currentStep];
      bar.style.width = `${log.progress}%`;
      status.innerText = log.text;
      currentStep++;
    } else {
      clearInterval(interval);
      setTimeout(() => {
        loader.style.opacity = '0';
        loader.style.visibility = 'hidden';
      }, 350);
    }
  }, 250);
}

// Initialize Three.js WebGL Engine
function init() {
  const canvas = document.getElementById('webgl-canvas');

  // 1. Scene & Fog (match CSS --color-bg #ffffff)
  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2('#ffffff', 0.025);

  // 2. Camera
  camera = new THREE.PerspectiveCamera(
    60,
    window.innerWidth / window.innerHeight,
    0.1,
    1000
  );
  camera.position.set(0, 2, 10);

  // 3. Renderer
  renderer = new THREE.WebGLRenderer({
    canvas: canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance"
  });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(scene.fog.color);

  // 4. Ambient lighting (helps blend space fog)
  const ambientLight = new THREE.AmbientLight('#ffffff', 2.5);
  scene.add(ambientLight);

  // 5. Orbit Controls
  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.minDistance = 2.5;
  controls.maxDistance = 25;
  controls.enablePan = true;
  
  // 6. Build Constellation Elements
  starfield = createStarfield(scene);
  nodes = createNodes(scene);
  connectionLines = createConnectionLines(scene, nodes);

  clock = new THREE.Clock();

  // 7. Initialize User Interactions
  initInteractions(camera, scene, nodes, controls, (node) => {
    selectedNode = node;
  });

  // 8. Window Resize Event
  window.addEventListener('resize', onWindowResize);

  // Start simulated boot loader
  runBootLoader();

  // Start Animation Rendering
  animate();
}

// Resize adjustment
function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
}

const tempV = new THREE.Vector3();

// Dynamic HTML projection of Font Awesome icons into WebGL node coordinates
function update3DIcons() {
  if (!nodes || !camera) return;

  nodes.forEach((node) => {
    const iconEl = document.getElementById(`3d-icon-${node.userData.id}`);
    if (iconEl) {
      if (selectedNode) {
        iconEl.style.opacity = '0';
        iconEl.style.visibility = 'hidden';
        return;
      }

      // Project 3D vector to screen-space coordinates
      tempV.copy(node.position);
      tempV.project(camera);

      // Hide if behind camera frustum clipping plane
      if (tempV.z > 1) {
        iconEl.style.display = 'none';
        return;
      } else {
        iconEl.style.display = 'block';
      }

      // Map to screen pixel coordinates
      const x = (tempV.x * 0.5 + 0.5) * window.innerWidth;
      const y = (-(tempV.y * 0.5) + 0.5) * window.innerHeight;

      iconEl.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px)`;
      
      // Update interactive styling matching node hover states
      iconEl.style.opacity = node.userData.isHovered ? '1' : '0.6';
      iconEl.style.fontSize = node.userData.isHovered ? '1.35rem' : '0.9rem';
      iconEl.style.color = node.userData.isHovered ? iconColors[node.userData.id] : '#52525b';
      iconEl.style.visibility = 'visible';
    }
  });
}

// Main Frame Rendering Loop
function animate() {
  requestAnimationFrame(animate);

  const time = clock.getElapsedTime();

  const mouseX = window.mouseX || 0;
  const mouseY = window.mouseY || 0;
  starfield.update(time, mouseX, mouseY);

  updateNodesAnimation(nodes, time, selectedNode);
  connectionLines.update(time);
  controls.update();

  // Coordinate floating 3D icons
  update3DIcons();

  renderer.render(scene, camera);
}

// Global mouse tracking
window.mouseX = 0;
window.mouseY = 0;
window.addEventListener('mousemove', (e) => {
  window.mouseX = (e.clientX / window.innerWidth) - 0.5;
  window.mouseY = (e.clientY / window.innerHeight) - 0.5;
});

// Run Setup when DOM is ready
window.addEventListener('DOMContentLoaded', init);
