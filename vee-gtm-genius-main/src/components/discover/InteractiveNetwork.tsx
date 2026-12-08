import { useRef, useEffect } from 'react';
import * as THREE from 'three';

/**
 * InteractiveNetwork — 900-node Three.js constellation network
 * Renders into an absolute-positioned canvas that fills its parent.
 * Mouse proximity causes nodes (and their connecting lines) to flare
 * from deep indigo to white / electric-blue / purple / neon-orange.
 */
const InteractiveNetwork = () => {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mountRef.current) return;

    const w = mountRef.current.clientWidth;
    const h = mountRef.current.clientHeight;

    // ── Scene / Camera / Renderer ──────────────────────────────────────────
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(55, w / h, 0.1, 1000);
    camera.position.set(0, 0, 12);

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mountRef.current.appendChild(renderer.domElement);

    // ── Config ─────────────────────────────────────────────────────────────
    const nodeCount            = 900;
    const maxConnectionDistance = 1.8;
    const radius               = 9;

    const baseNodeColor = new THREE.Color('#323052');
    const baseLineColor = new THREE.Color('#323052');

    const flareColors = [
      new THREE.Color('#ffffff'),
      new THREE.Color('#0D4BA8'),
      new THREE.Color('#594CE8'),
      new THREE.Color('#594CE8'),
    ];

    // ── Node buffers ───────────────────────────────────────────────────────
    const nodePositions    = new Float32Array(nodeCount * 3);
    const nodeColors       = new Float32Array(nodeCount * 3);
    const nodeVelocities: THREE.Vector3[] = [];
    const nodeFlarePotential: THREE.Color[] = [];

    for (let i = 0; i < nodeCount; i++) {
      const i3 = i * 3;
      const r     = radius * Math.cbrt(Math.random());
      const theta = Math.random() * 2 * Math.PI;
      const phi   = Math.acos(2 * Math.random() - 1);

      nodePositions[i3]     = r * Math.sin(phi) * Math.cos(theta);
      nodePositions[i3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.6;
      nodePositions[i3 + 2] = r * Math.cos(phi);

      nodeColors[i3]     = baseNodeColor.r;
      nodeColors[i3 + 1] = baseNodeColor.g;
      nodeColors[i3 + 2] = baseNodeColor.b;

      nodeFlarePotential.push(flareColors[Math.floor(Math.random() * flareColors.length)]);

      nodeVelocities.push(new THREE.Vector3(
        (Math.random() - 0.5) * 0.01,
        (Math.random() - 0.5) * 0.01,
        (Math.random() - 0.5) * 0.01,
      ));
    }

    // ── Connection buffers ─────────────────────────────────────────────────
    const linePositions: number[] = [];
    const lineColors: number[]    = [];
    const connections: { source: number; target: number }[] = [];

    for (let i = 0; i < nodeCount; i++) {
      for (let j = i + 1; j < nodeCount; j++) {
        const dx   = nodePositions[i * 3]     - nodePositions[j * 3];
        const dy   = nodePositions[i * 3 + 1] - nodePositions[j * 3 + 1];
        const dz   = nodePositions[i * 3 + 2] - nodePositions[j * 3 + 2];
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

        if (dist < maxConnectionDistance) {
          connections.push({ source: i, target: j });
          linePositions.push(nodePositions[i * 3], nodePositions[i * 3 + 1], nodePositions[i * 3 + 2]);
          lineColors.push(baseLineColor.r, baseLineColor.g, baseLineColor.b);
          linePositions.push(nodePositions[j * 3], nodePositions[j * 3 + 1], nodePositions[j * 3 + 2]);
          lineColors.push(baseLineColor.r, baseLineColor.g, baseLineColor.b);
        }
      }
    }

    // ── Geometries + Materials ─────────────────────────────────────────────
    const nodesGeometry = new THREE.BufferGeometry();
    nodesGeometry.setAttribute('position', new THREE.BufferAttribute(nodePositions, 3));
    nodesGeometry.setAttribute('color',    new THREE.BufferAttribute(nodeColors,    3));

    const linesGeometry = new THREE.BufferGeometry();
    linesGeometry.setAttribute('position', new THREE.Float32BufferAttribute(linePositions, 3));
    linesGeometry.setAttribute('color',    new THREE.Float32BufferAttribute(lineColors,    3));

    const nodesMaterial = new THREE.PointsMaterial({
      size:         0.08,
      vertexColors: true,
      transparent:  true,
      opacity:      0.9,
      blending:     THREE.AdditiveBlending,
      depthWrite:   false,
    });

    const linesMaterial = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent:  true,
      opacity:      0.4,
      blending:     THREE.AdditiveBlending,
      depthWrite:   false,
    });

    const pointCloud   = new THREE.Points(nodesGeometry, nodesMaterial);
    const lineMesh     = new THREE.LineSegments(linesGeometry, linesMaterial);
    const networkGroup = new THREE.Group();
    networkGroup.add(pointCloud);
    networkGroup.add(lineMesh);
    scene.add(networkGroup);

    // ── Interaction ────────────────────────────────────────────────────────
    const raycaster        = new THREE.Raycaster();
    const mouse            = new THREE.Vector2(999, 999);
    const interactionPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const targetIntersect  = new THREE.Vector3();

    const onMouseMove = (e: MouseEvent) => {
      mouse.x =  (e.clientX / window.innerWidth)  * 2 - 1;
      mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
    };
    window.addEventListener('mousemove', onMouseMove);

    // ── Animation ──────────────────────────────────────────────────────────
    let animationFrameId: number;
    let cameraTargetX = 0;
    let cameraTargetY = 0;

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);

      networkGroup.rotation.y += 0.0005;
      networkGroup.rotation.x += 0.0002;

      raycaster.setFromCamera(mouse, camera);
      raycaster.ray.intersectPlane(interactionPlane, targetIntersect);

      const positions = nodesGeometry.attributes.position.array as Float32Array;
      const colors    = nodesGeometry.attributes.color.array    as Float32Array;

      for (let i = 0; i < nodeCount; i++) {
        const i3 = i * 3;

        // Drift
        positions[i3]     += nodeVelocities[i].x;
        positions[i3 + 1] += nodeVelocities[i].y;
        positions[i3 + 2] += nodeVelocities[i].z;

        // Bounce at bounding sphere
        const r2 = Math.pow(positions[i3], 2) + Math.pow(positions[i3 + 1], 2) + Math.pow(positions[i3 + 2], 2);
        if (Math.sqrt(r2) > radius) nodeVelocities[i].multiplyScalar(-1);

        // Mouse flare
        const dx = positions[i3]     - targetIntersect.x;
        const dy = positions[i3 + 1] - targetIntersect.y;
        const dz = positions[i3 + 2] - targetIntersect.z;
        const distToMouse = Math.sqrt(dx * dx + dy * dy + dz * dz);

        let targetC = baseNodeColor;
        if (distToMouse < 3.5) {
          const intensity = 1.0 - distToMouse / 3.5;
          targetC = baseNodeColor.clone().lerp(nodeFlarePotential[i], intensity);
        }

        colors[i3]     += (targetC.r - colors[i3])     * 0.1;
        colors[i3 + 1] += (targetC.g - colors[i3 + 1]) * 0.1;
        colors[i3 + 2] += (targetC.b - colors[i3 + 2]) * 0.1;
      }

      nodesGeometry.attributes.position.needsUpdate = true;
      nodesGeometry.attributes.color.needsUpdate    = true;

      // Sync line positions + colours to their connected nodes
      const lPositions = linesGeometry.attributes.position.array as Float32Array;
      const lColors    = linesGeometry.attributes.color.array    as Float32Array;

      for (let i = 0; i < connections.length; i++) {
        const si = connections[i].source * 3;
        const ti = connections[i].target * 3;
        const li = i * 6;

        lPositions[li]     = positions[si];
        lPositions[li + 1] = positions[si + 1];
        lPositions[li + 2] = positions[si + 2];
        lPositions[li + 3] = positions[ti];
        lPositions[li + 4] = positions[ti + 1];
        lPositions[li + 5] = positions[ti + 2];

        lColors[li]     = colors[si];
        lColors[li + 1] = colors[si + 1];
        lColors[li + 2] = colors[si + 2];
        lColors[li + 3] = colors[ti];
        lColors[li + 4] = colors[ti + 1];
        lColors[li + 5] = colors[ti + 2];
      }

      linesGeometry.attributes.position.needsUpdate = true;
      linesGeometry.attributes.color.needsUpdate    = true;

      // Camera parallax
      cameraTargetX = mouse.x * 2;
      cameraTargetY = mouse.y * 2;
      camera.position.x += (cameraTargetX - camera.position.x) * 0.02;
      camera.position.y += (cameraTargetY - camera.position.y) * 0.02;
      camera.lookAt(0, 0, 0);

      renderer.render(scene, camera);
    };
    animate();

    // ── Resize ─────────────────────────────────────────────────────────────
    const handleResize = () => {
      if (!mountRef.current) return;
      const width  = mountRef.current.clientWidth;
      const height = mountRef.current.clientHeight;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    window.addEventListener('resize', handleResize);
    handleResize();

    // ── Cleanup ────────────────────────────────────────────────────────────
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animationFrameId);
      if (mountRef.current && renderer.domElement.parentNode === mountRef.current) {
        mountRef.current.removeChild(renderer.domElement);
      }
      nodesGeometry.dispose();
      linesGeometry.dispose();
      nodesMaterial.dispose();
      linesMaterial.dispose();
      renderer.dispose();
    };
  }, []);

  return <div ref={mountRef} className="absolute inset-0 w-full h-full" />;
};

export default InteractiveNetwork;
