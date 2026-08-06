import { gsap } from 'gsap';
import * as THREE from 'three';

let raycaster = new THREE.Raycaster();
let mouse = new THREE.Vector2();
let hoveredNode = null;
let selectedNode = null;
let isAnimating = false;

// Default camera overview positions
const defaultCameraPos = new THREE.Vector3(0, 2, 10);
const defaultTarget = new THREE.Vector3(0, 0, 0);

// Camera offsets when focusing a node (to keep the node on the left, card on the right on desktop)
const desktopOffset = new THREE.Vector3(2.2, 0.4, 3.2);
const mobileOffset = new THREE.Vector3(0, 0.2, 4.5);

export function initInteractions(camera, scene, nodes, controls, updateFocusState) {
  const canvas = document.getElementById('webgl-canvas');
  const cursorRing = document.getElementById('custom-cursor-ring');

  // 1. Mouse Move: Track Coordinates & Update Custom Cursor Ring
  window.addEventListener('mousemove', (e) => {
    // WebGL normalized device coordinates
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;

    // Update custom cursor position
    gsap.to(cursorRing, { x: e.clientX, y: e.clientY, duration: 0.15 });

    // Handle raycasting hover state if not currently transitioning
    if (!isAnimating) {
      raycaster.setFromCamera(mouse, camera);
      const intersects = raycaster.intersectObjects(nodes, true);

      if (intersects.length > 0) {
        let parentNode = intersects[0].object;
        while (parentNode.parent && !nodes.includes(parentNode)) {
          parentNode = parentNode.parent;
        }

        if (hoveredNode !== parentNode) {
          if (hoveredNode) {
            hoveredNode.userData.isHovered = false;
          }
          hoveredNode = parentNode;
          hoveredNode.userData.isHovered = true;
          
          document.body.classList.add('hovering-interactive');
        }
      } else {
        if (hoveredNode) {
          hoveredNode.userData.isHovered = false;
          hoveredNode = null;
          document.body.classList.remove('hovering-interactive');
        }
      }
    }
  });

  // Track dragging class for cursor scale reduction
  window.addEventListener('mousedown', () => {
    document.body.classList.add('dragging');
  });
  
  window.addEventListener('mouseup', () => {
    document.body.classList.remove('dragging');
  });

  // 2. Click: Raycast to select node
  canvas.addEventListener('click', () => {
    if (isAnimating) return;

    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObjects(nodes, true);

    if (intersects.length > 0) {
      let clicked = intersects[0].object;
      while (clicked.parent && !nodes.includes(clicked)) {
        clicked = clicked.parent;
      }
      
      focusOnNode(clicked, camera, controls, updateFocusState);
    }
  });

  // 3. Navigation Menu click events
  const navItems = document.querySelectorAll('.nav-item');
  navItems.forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const targetId = item.getAttribute('data-target');
      
      const matchedNode = nodes.find(n => n.userData.id === targetId);
      if (matchedNode) {
        focusOnNode(matchedNode, camera, controls, updateFocusState);
      }
      
      // Close mobile menu
      document.getElementById('mobile-toggle').classList.remove('active');
      document.querySelector('.nav-links').classList.remove('mobile-open');
    });
  });

  // 4. Logo Click: Return to Overview
  document.getElementById('logo-nav').addEventListener('click', () => {
    resetToOverview(camera, controls, updateFocusState);
  });

  // 5. Close buttons on cards
  const closeButtons = document.querySelectorAll('.close-card-btn');
  closeButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      resetToOverview(camera, controls, updateFocusState);
    });
  });

  // 6. Dismiss/Start button on landing prompt
  const startBtn = document.getElementById('start-exploration');
  if (startBtn) {
    startBtn.addEventListener('click', () => {
      document.getElementById('interactivity-prompt').classList.add('fade-out');
      // Subtle entry camera rotation/glide
      gsap.from(camera.position, {
        x: 0,
        y: 8,
        z: 16,
        duration: 1.8,
        ease: 'power3.out'
      });
    });
  }

  // 7. Clipboard copying for Email/Phone
  const copyButtons = document.querySelectorAll('.copy-btn');
  copyButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const textToCopy = btn.getAttribute('data-copy');
      navigator.clipboard.writeText(textToCopy).then(() => {
        btn.classList.add('copied');
        const icon = btn.querySelector('i');
        icon.className = 'fa-solid fa-check';
        
        setTimeout(() => {
          btn.classList.remove('copied');
          icon.className = 'fa-regular fa-copy';
        }, 2000);
      });
    });
  });

  // 8. Mobile Menu Toggle
  const mobileToggle = document.getElementById('mobile-toggle');
  const navLinks = document.querySelector('.nav-links');
  mobileToggle.addEventListener('click', () => {
    mobileToggle.classList.toggle('active');
    navLinks.classList.toggle('mobile-open');
  });

  // 9. Card Tab Navigation (Skills vs Achievements)
  const tabButtons = document.querySelectorAll('.tab-btn');
  tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const parentCard = btn.closest('.glass-card');
      const targetTabId = btn.getAttribute('data-tab');
      
      parentCard.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      
      parentCard.querySelectorAll('.tab-panel').forEach(panel => panel.classList.remove('active'));
      parentCard.querySelector(`#${targetTabId}`).classList.add('active');
    });
  });
}

// Focus Camera and UI on Selected Node
export function focusOnNode(node, camera, controls, updateFocusState) {
  if (selectedNode === node || isAnimating) return;

  selectedNode = node;
  isAnimating = true;
  controls.enabled = false;

  const nodePos = node.position;
  const isMobile = window.innerWidth <= 768;
  const offset = isMobile ? mobileOffset : desktopOffset;

  const targetCamPos = new THREE.Vector3().copy(nodePos).add(offset);
  
  const tl = gsap.timeline({
    onComplete: () => {
      isAnimating = false;
      controls.enabled = true;
      controls.target.copy(nodePos);
    }
  });

  tl.to(controls.target, {
    x: nodePos.x,
    y: nodePos.y,
    z: nodePos.z,
    duration: 1.2,
    ease: 'power2.inOut'
  }, 0);

  tl.to(camera.position, {
    x: targetCamPos.x,
    y: targetCamPos.y,
    z: targetCamPos.z,
    duration: 1.2,
    ease: 'power2.inOut'
  }, 0);

  updateUIForNode(node.userData.id);
  updateFocusState(node);
}

// Reset camera to standard Overview
export function resetToOverview(camera, controls, updateFocusState) {
  if (selectedNode === null || isAnimating) return;

  selectedNode = null;
  isAnimating = true;
  controls.enabled = false;

  const tl = gsap.timeline({
    onComplete: () => {
      isAnimating = false;
      controls.enabled = true;
      controls.target.copy(defaultTarget);
    }
  });

  tl.to(controls.target, {
    x: defaultTarget.x,
    y: defaultTarget.y,
    z: defaultTarget.z,
    duration: 1.2,
    ease: 'power2.inOut'
  }, 0);

  tl.to(camera.position, {
    x: defaultCameraPos.x,
    y: defaultCameraPos.y,
    z: defaultCameraPos.z,
    duration: 1.2,
    ease: 'power2.inOut'
  }, 0);

  updateUIForNode(null);
  updateFocusState(null);
}

// Slide-in Cards & Set Nav Link Actives
function updateUIForNode(nodeId) {
  const navItems = document.querySelectorAll('.nav-item');
  navItems.forEach(item => {
    if (item.getAttribute('data-target') === nodeId) {
      item.classList.add('active');
    } else {
      item.classList.remove('active');
    }
  });

  const cards = document.querySelectorAll('.glass-card');
  cards.forEach(card => {
    const cardId = card.getAttribute('id');
    if (nodeId && cardId === `card-${nodeId}`) {
      card.classList.add('active');
      
      if (nodeId === 'skills') {
        setTimeout(() => {
          card.querySelectorAll('.bar-fill').forEach(bar => {
            const width = bar.style.width;
            bar.style.width = '0%';
            setTimeout(() => {
              bar.style.width = width;
            }, 50);
          });
        }, 100);
      }
    } else {
      card.classList.remove('active');
    }
  });
}
