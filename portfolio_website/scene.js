import * as THREE from 'three';

// Procedurally generate a soft circular texture for the particles
function createParticleTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext('2d');
  
  const gradient = ctx.createRadialGradient(8, 8, 0, 8, 8, 8);
  gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
  gradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.7)');
  gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
  
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 16, 16);
  
  return new THREE.CanvasTexture(canvas);
}

export function createStarfield(scene, count = 800) {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const randomSpeeds = new Float32Array(count);

  // Vibrant, rich pastel colors suitable for a white background
  const colorPalette = [
    new THREE.Color('#3b82f6'), // Blue
    new THREE.Color('#10b981'), // Green
    new THREE.Color('#8b5cf6'), // Purple
    new THREE.Color('#f59e0b'), // Orange/Amber
    new THREE.Color('#ec4899')  // Pink
  ];

  for (let i = 0; i < count; i++) {
    const r = 16 + Math.random() * 20;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);

    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    positions[i * 3 + 2] = r * Math.cos(phi);

    const col = colorPalette[Math.floor(Math.random() * colorPalette.length)];
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;

    randomSpeeds[i] = 0.15 + Math.random() * 0.45;
  }

  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const material = new THREE.PointsMaterial({
    size: 0.15,
    vertexColors: true,
    transparent: true,
    opacity: 0.6,
    blending: THREE.NormalBlending, // Normal blending stands out better on white backgrounds
    depthWrite: false,
    map: createParticleTexture()
  });

  const starfield = new THREE.Points(geometry, material);
  scene.add(starfield);

  return {
    points: starfield,
    geometry,
    positions,
    randomSpeeds,
    update: (time, mouseX, mouseY) => {
      // Swirling rotation
      starfield.rotation.y = time * 0.015;
      starfield.rotation.x = time * 0.004;

      // Parallax mouse follow (amplified slightly for higher interactivity)
      starfield.position.x += (mouseX * 2.0 - starfield.position.x) * 0.02;
      starfield.position.y += (-mouseY * 2.0 - starfield.position.y) * 0.02;

      const positionsArr = geometry.attributes.position.array;
      for (let i = 0; i < count; i++) {
        const index = i * 3;
        positionsArr[index + 1] += Math.sin(time * randomSpeeds[i] + positionsArr[index]) * 0.0012;
      }
      geometry.attributes.position.needsUpdate = true;
    }
  };
}

export function createNodes(scene) {
  const nodes = [];

  const nodeConfig = [
    { id: 'about', name: 'About', position: new THREE.Vector3(-4, 2, 0) },
    { id: 'education', name: 'Education', position: new THREE.Vector3(-2, -2.5, 2.5) },
    { id: 'projects', name: 'Projects', position: new THREE.Vector3(3.5, 2.2, -1.5) },
    { id: 'certifications', name: 'Certifications', position: new THREE.Vector3(4.5, -2, 1.2) },
    { id: 'skills', name: 'Skills', position: new THREE.Vector3(-1.5, -0.5, -3.5) }
  ];

  nodeConfig.forEach((cfg) => {
    const group = new THREE.Group();
    group.position.copy(cfg.position);
    group.userData = { id: cfg.id, name: cfg.name, basePosition: cfg.position.clone() };

    // Standard raycasting collision geometry (Invisible to user, but detectible by raycaster)
    const geom = new THREE.SphereGeometry(0.55, 16, 16);
    const outerGeom = new THREE.SphereGeometry(0.7, 8, 8);

    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.0,
      visible: true // Keeps mesh active in raycasting
    });

    const outerMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.0,
      visible: true
    });

    const coreMesh = new THREE.Mesh(geom, coreMat);
    const outerMesh = new THREE.Mesh(outerGeom, outerMat);

    group.add(coreMesh);
    group.add(outerMesh);

    group.userData.coreMesh = coreMesh;
    group.userData.outerMesh = outerMesh;

    scene.add(group);
    nodes.push(group);
  });

  return nodes;
}

export function createConnectionLines(scene, nodes) {
  // Soft slate-grey/blue line color for white backgrounds
  const material = new THREE.LineBasicMaterial({
    color: '#cbd5e1',
    transparent: true,
    opacity: 0.35,
    blending: THREE.NormalBlending
  });

  const geometry = new THREE.BufferGeometry();
  
  // Neural constellation loop
  const connections = [
    [0, 1], // About -> Education
    [1, 4], // Education -> Skills
    [4, 0], // Skills -> About
    [0, 2], // About -> Projects
    [2, 3], // Projects -> Certifications
    [3, 4]  // Certifications -> Skills
  ];

  const linePositions = new Float32Array(connections.length * 2 * 3);
  geometry.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
  const lineSegment = new THREE.LineSegments(geometry, material);
  scene.add(lineSegment);

  return {
    lineSegment,
    update: (time) => {
      const positions = geometry.attributes.position.array;
      let idx = 0;
      
      connections.forEach(([n1Idx, n2Idx]) => {
        const node1 = nodes[n1Idx];
        const node2 = nodes[n2Idx];
        
        positions[idx++] = node1.position.x;
        positions[idx++] = node1.position.y;
        positions[idx++] = node1.position.z;
        
        positions[idx++] = node2.position.x;
        positions[idx++] = node2.position.y;
        positions[idx++] = node2.position.z;
      });

      geometry.attributes.position.needsUpdate = true;
      material.opacity = 0.3 + Math.sin(time * 1.5) * 0.05;
    }
  };
}

export function updateNodesAnimation(nodes, time, selectedNode) {
  nodes.forEach((node) => {
    if (selectedNode !== node) {
      // Float drift is slightly slower
      const basePos = node.userData.basePosition;
      node.position.y = basePos.y + Math.sin(time * 0.4 + basePos.x) * 0.06;
      node.position.x = basePos.x + Math.cos(time * 0.2 + basePos.y) * 0.02;
      
      const targetScale = node.userData.isHovered ? 1.25 : 1.0;
      node.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.08);
    } else {
      node.scale.lerp(new THREE.Vector3(1.3, 1.3, 1.3), 0.08);
    }
  });
}
