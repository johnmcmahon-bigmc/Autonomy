import { useRef, useEffect } from 'react';
import * as THREE from 'three';

/**
 * DataHelix — 3D Double Helix particle visual
 * 100,000 particles: central bead of light, two strands, RNA rungs, background dust
 * Mouse proximity causes a localized swirl/push effect
 * Fills its parent section absolutely (position: absolute, inset: 0)
 */
export default function DataHelix() {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mountRef.current) return;

    const w = window.innerWidth;
    const h = window.innerHeight;
    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(55, w / h, 0.1, 1000);
    camera.position.set(0, 6, 20);
    camera.lookAt(0, -2, 0);

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mountRef.current.appendChild(renderer.domElement);

    // Soft glowing bead texture
    const createCircleTexture = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 32;
      canvas.height = 32;
      const ctx = canvas.getContext('2d')!;
      const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
      gradient.addColorStop(0, 'rgba(255,255,255,1)');
      gradient.addColorStop(0.3, 'rgba(255,255,255,0.8)');
      gradient.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 32, 32);
      const texture = new THREE.CanvasTexture(canvas);
      texture.needsUpdate = true;
      return texture;
    };

    const totalCount = 100000;
    const length = 55;
    const baseRadius = 3.5;
    const twists = 4;

    const colorCore        = new THREE.Color('#ffffff');
    const colorBrightLilac = new THREE.Color('#E1DBFF');
    const colorViolet      = new THREE.Color('#594CE8');
    const colorDarkPurple  = new THREE.Color('#323052');
    const colorVoid        = new THREE.Color('#0c0c1d');

    const rnaBlue   = new THREE.Color('#0D4BA8');
    const rnaOrange = new THREE.Color('#594CE8');
    const rnaGreen  = new THREE.Color('#52c49d');
    const rnaRed    = new THREE.Color('#c9201d');
    const rnaColors = [rnaBlue, rnaOrange, rnaGreen, rnaRed];

    const positions    = new Float32Array(totalCount * 3);
    const colors       = new Float32Array(totalCount * 3);
    const basePositions: { x: number; y: number; z: number }[] = [];

    let i = 0;

    const applyColor = (x: number, y: number, z: number, idx: number) => {
      const targetColor = new THREE.Color();
      const trueDistToCore = Math.sqrt(x * x + y * y + z * z);
      const coreProximity  = Math.max(0, 1 - trueDistToCore / (length * 0.3));

      if (coreProximity > 0.8) {
        targetColor.lerpColors(colorBrightLilac, colorCore, (coreProximity - 0.8) * 5);
      } else if (coreProximity > 0.3) {
        targetColor.copy(Math.random() > 0.5 ? colorBrightLilac : colorViolet);
      } else {
        targetColor.lerpColors(colorVoid, colorDarkPurple, coreProximity / 0.3);
        if (Math.random() > 0.95) targetColor.copy(colorBrightLilac);
      }

      colors[idx]     = targetColor.r;
      colors[idx + 1] = targetColor.g;
      colors[idx + 2] = targetColor.b;
    };

    // Phase 1: Central bead of light (15,000)
    for (let c = 0; c < 15000; c++) {
      const i3 = i * 3;
      const r     = Math.pow(Math.random(), 3) * 6.0;
      const theta = Math.random() * 2 * Math.PI;
      const phi   = Math.acos(2 * Math.random() - 1);
      const x = r * Math.sin(phi) * Math.cos(theta);
      const y = r * Math.sin(phi) * Math.sin(theta);
      const z = r * Math.cos(phi);

      basePositions.push({ x, y, z });
      positions[i3] = x; positions[i3 + 1] = y; positions[i3 + 2] = z;
      colors[i3] = 1.0; colors[i3 + 1] = 1.0; colors[i3 + 2] = 1.0;
      if (r > 2.0) applyColor(x, y, z, i3);
      i++;
    }

    // Phase 2: Main strands (45,000)
    for (let s = 0; s < 45000; s++) {
      const i3 = i * 3;
      const t     = (Math.pow(Math.random(), 1.2) * (Math.random() < 0.5 ? 1 : -1)) * (length / 2);
      const angle = (t / length) * Math.PI * 2 * twists;
      const distanceRatio = Math.abs(t) / (length / 2);
      const coreBulge     = Math.exp(-Math.pow(distanceRatio * 6, 2)) * 5.0;
      const r             = baseRadius + coreBulge;

      const tubeA  = Math.random() * Math.PI * 2;
      const tubeR  = Math.sqrt(Math.random()) * 1.5;
      const tOffsetX = Math.cos(tubeA) * tubeR * 0.3;
      const tOffsetY = Math.sin(tubeA) * tubeR;
      const tOffsetZ = Math.cos(tubeA) * tubeR;

      const isStrandA  = Math.random() < 0.5;
      const finalAngle = isStrandA ? angle : angle + Math.PI;

      const x = t + tOffsetX;
      const y = Math.cos(finalAngle) * r + tOffsetY;
      const z = Math.sin(finalAngle) * r + tOffsetZ;

      basePositions.push({ x, y, z });
      positions[i3] = x; positions[i3 + 1] = y; positions[i3 + 2] = z;
      applyColor(x, y, z, i3);
      i++;
    }

    // Phase 3: Connecting rungs (20,000)
    const numRungs         = 80;
    const particlesPerRung = Math.floor(20000 / numRungs);

    for (let rIdx = 0; rIdx < numRungs; rIdx++) {
      const t     = (rIdx / numRungs - 0.5) * length;
      const angle = (t / length) * Math.PI * 2 * twists;
      const distanceRatio = Math.abs(t) / (length / 2);
      const coreBulge     = Math.exp(-Math.pow(distanceRatio * 6, 2)) * 5.0;
      const r             = baseRadius + coreBulge;

      const yA = Math.cos(angle) * r;
      const zA = Math.sin(angle) * r;
      const yB = Math.cos(angle + Math.PI) * r;
      const zB = Math.sin(angle + Math.PI) * r;

      const base1 = rnaColors[Math.floor(Math.random() * rnaColors.length)];
      let   base2 = rnaColors[Math.floor(Math.random() * rnaColors.length)];
      while (base1 === base2) base2 = rnaColors[Math.floor(Math.random() * rnaColors.length)];

      for (let p = 0; p < particlesPerRung; p++) {
        const i3   = i * 3;
        const lerp = p / particlesPerRung;
        const scatter = 0.5;

        const x = t + (Math.random() - 0.5) * scatter;
        const y = yA + (yB - yA) * lerp + (Math.random() - 0.5) * scatter;
        const z = zA + (zB - zA) * lerp + (Math.random() - 0.5) * scatter;

        basePositions.push({ x, y, z });
        positions[i3] = x; positions[i3 + 1] = y; positions[i3 + 2] = z;

        const targetColor = new THREE.Color();
        if (lerp < 0.15)       targetColor.lerpColors(colorViolet, base1, lerp / 0.15);
        else if (lerp < 0.5)   targetColor.copy(base1);
        else if (lerp < 0.85)  targetColor.copy(base2);
        else                   targetColor.lerpColors(base2, colorViolet, (lerp - 0.85) / 0.15);

        const trueDistToCore = Math.sqrt(x * x + y * y + z * z);
        const coreProximity  = Math.max(0, 1 - trueDistToCore / (length * 0.3));
        if (coreProximity > 0.6) targetColor.lerp(colorCore, (coreProximity - 0.6) * 2.5);

        colors[i3]     = targetColor.r;
        colors[i3 + 1] = targetColor.g;
        colors[i3 + 2] = targetColor.b;
        i++;
      }
    }

    // Phase 4: Background dust (remainder)
    for (; i < totalCount; i++) {
      const i3 = i * 3;
      const x = (Math.random() - 0.5) * length * 1.5;
      const y = (Math.random() - 0.5) * length * 0.8;
      const z = (Math.random() - 0.5) * length * 0.8;

      basePositions.push({ x, y, z });
      positions[i3] = x; positions[i3 + 1] = y; positions[i3 + 2] = z;
      colors[i3]     = colorDarkPurple.r * 0.5;
      colors[i3 + 1] = colorDarkPurple.g * 0.5;
      colors[i3 + 2] = colorDarkPurple.b * 0.5;
      if (Math.random() > 0.98) {
        colors[i3] = 1.0; colors[i3 + 1] = 1.0; colors[i3 + 2] = 1.0;
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color',    new THREE.BufferAttribute(colors,    3));

    const material = new THREE.PointsMaterial({
      size:         0.12,
      map:          createCircleTexture(),
      vertexColors: true,
      transparent:  true,
      opacity:      0.9,
      blending:     THREE.AdditiveBlending,
      depthWrite:   false,
    });

    const helixMesh = new THREE.Points(geometry, material);
    scene.add(helixMesh);

    // Mouse interaction
    const mouse            = new THREE.Vector2(999, 999);
    const interactionPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const cursorTarget     = new THREE.Vector3(999, 999, 999);
    const raycaster        = new THREE.Raycaster();

    const onMouseMove = (event: MouseEvent) => {
      mouse.x =  (event.clientX / window.innerWidth)  * 2 - 1;
      mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
    };
    window.addEventListener('mousemove', onMouseMove);

    // Animation loop
    let animationFrameId: number;
    let time = 0;

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      time += 0.01;

      helixMesh.rotation.x = time * 0.3;

      raycaster.setFromCamera(mouse, camera);
      raycaster.ray.intersectPlane(interactionPlane, cursorTarget);

      const posArray   = geometry.attributes.position.array as Float32Array;
      const swirlRadius = 6.0;

      for (let j = 0; j < totalCount; j++) {
        const j3 = j * 3;
        const bx = basePositions[j].x;
        const by = basePositions[j].y;
        const bz = basePositions[j].z;

        const breathe = Math.sin(time * 2.0 + bx * 0.5) * 0.05;
        let finalX = bx;
        let finalY = by + breathe;
        let finalZ = bz + breathe;

        const worldY =  by * Math.cos(helixMesh.rotation.x) - bz * Math.sin(helixMesh.rotation.x);
        const dx     = bx - cursorTarget.x;
        const dy     = worldY - cursorTarget.y;
        const dist   = Math.sqrt(dx * dx + dy * dy);

        if (dist < swirlRadius && dist > 0) {
          const intensity = 1.0 - dist / swirlRadius;
          const push  = intensity * 1.5;
          const twist = intensity * Math.PI * 0.5;

          finalX += (dx / dist) * push;
          finalY += (dy / dist) * push * Math.cos(helixMesh.rotation.x);
          finalZ += (dy / dist) * push * Math.sin(helixMesh.rotation.x);

          const twistedY = finalY * Math.cos(twist) - finalZ * Math.sin(twist);
          const twistedZ = finalY * Math.sin(twist) + finalZ * Math.cos(twist);
          finalY = twistedY;
          finalZ = twistedZ;
        }

        posArray[j3]     = finalX;
        posArray[j3 + 1] = finalY;
        posArray[j3 + 2] = finalZ;
      }

      geometry.attributes.position.needsUpdate = true;

      camera.position.x += (mouse.x * 2 - camera.position.x) * 0.05;
      camera.position.y += (8 + mouse.y * 1.5 - camera.position.y) * 0.05;
      camera.lookAt(0, -4, 0);

      renderer.render(scene, camera);
    };

    animate();

    const handleResize = () => {
      if (!mountRef.current) return;
      const width  = window.innerWidth;
      const height = window.innerHeight;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animationFrameId);
      if (mountRef.current && renderer.domElement.parentNode === mountRef.current) {
        mountRef.current.removeChild(renderer.domElement);
      }
      geometry.dispose();
      material.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div className="absolute inset-0 w-full h-full pointer-events-none">
      {/* Three.js canvas mount — transparent so the page's SVG hero background shows through */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />
      {/* Edge fade — bottom (matches hero bg #323052 so the helix vignettes into the page) */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#323052] via-transparent to-transparent opacity-80 pointer-events-none" />
      {/* Edge fade — top */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#323052] via-transparent to-transparent opacity-60 pointer-events-none" />
    </div>
  );
}
