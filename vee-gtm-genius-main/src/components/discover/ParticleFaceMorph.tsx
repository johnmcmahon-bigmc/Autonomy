/**
 * ParticleFaceMorph — 3D particle head animation that responds to cursor movement.
 * Loads a head OBJ model, scatters 150k particles across its surface with
 * depth-mapped Vee brand colours, and tracks the mouse for a parallax effect.
 */

import { useRef, useEffect, useState, memo } from 'react';
import * as THREE from 'three';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';

function ParticleFaceMorphInner() {
  const mountRef = useRef<HTMLDivElement>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!mountRef.current) return;

    const container = mountRef.current;
    const w = container.clientWidth;
    const h = container.clientHeight;

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 1000);
    camera.position.set(0, 0, 280);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    // Brand colours mapped to Z-depth
    const colorVoid = new THREE.Color('#323052');
    const colorMid = new THREE.Color('#594CE8');
    const colorHigh = new THREE.Color('#E1DBFF');
    const colorPeak = new THREE.Color('#F8F8FF');

    const loader = new OBJLoader();

    let particlesMesh: THREE.Points | null = null;
    let material: THREE.ShaderMaterial | null = null;
    let animationFrameId: number;
    let onDocumentMouseMove: ((e: MouseEvent) => void) | null = null;

    // Face positioning
    const faceScale = 5.0;
    const yOffset = 65.0;

    loader.load(
      'https://s3-us-west-2.amazonaws.com/s.cdpn.io/40480/head.obj',
      (object) => {
        const baseVertices: THREE.Vector3[] = [];

        object.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            const positions = child.geometry.attributes.position.array;
            for (let i = 0; i < positions.length; i += 3) {
              baseVertices.push(
                new THREE.Vector3(positions[i], positions[i + 1], positions[i + 2])
              );
            }
          }
        });

        if (baseVertices.length === 0) return;

        let minZ = Infinity;
        let maxZ = -Infinity;
        baseVertices.forEach((v) => {
          if (v.z < minZ) minZ = v.z;
          if (v.z > maxZ) maxZ = v.z;
        });

        const particleCount = 150000;
        const geometry = new THREE.BufferGeometry();

        const positions = new Float32Array(particleCount * 3);
        const colors = new Float32Array(particleCount * 3);
        const sizes = new Float32Array(particleCount);

        for (let i = 0; i < particleCount; i++) {
          const i3 = i * 3;
          const randomVertex =
            baseVertices[Math.floor(Math.random() * baseVertices.length)];

          const jitter = 0.02;

          const fx =
            (randomVertex.x + (Math.random() - 0.5) * jitter) * faceScale;
          const fy =
            (randomVertex.y + (Math.random() - 0.5) * jitter) * faceScale +
            yOffset;
          const fz =
            (randomVertex.z + (Math.random() - 0.5) * jitter) * faceScale;

          positions[i3] = fx;
          positions[i3 + 1] = fy;
          positions[i3 + 2] = fz;

          // Colour mapping — Z-depth topological gradient
          const targetColor = new THREE.Color();
          const normalizedZ =
            (randomVertex.z - minZ) / (maxZ - minZ);

          if (normalizedZ < 0.25) {
            targetColor.lerpColors(colorVoid, colorMid, normalizedZ / 0.25);
          } else if (normalizedZ < 0.7) {
            targetColor.lerpColors(
              colorMid,
              colorHigh,
              (normalizedZ - 0.25) / 0.45
            );
          } else {
            targetColor.lerpColors(
              colorHigh,
              colorPeak,
              (normalizedZ - 0.7) / 0.3
            );
          }

          // Sporadic hue variation for vibrancy
          if (Math.random() > 0.85) {
            targetColor.copy(Math.random() > 0.5 ? colorMid : colorHigh);
          }

          sizes[i] = 0.8 * window.devicePixelRatio;

          colors[i3] = targetColor.r;
          colors[i3 + 1] = targetColor.g;
          colors[i3 + 2] = targetColor.b;
        }

        geometry.setAttribute(
          'position',
          new THREE.BufferAttribute(positions, 3)
        );
        geometry.setAttribute(
          'aColor',
          new THREE.BufferAttribute(colors, 3)
        );
        geometry.setAttribute(
          'size',
          new THREE.BufferAttribute(sizes, 1)
        );

        material = new THREE.ShaderMaterial({
          uniforms: {
            uTime: { value: 0 },
          },
          vertexShader: `
            attribute float size;
            attribute vec3 aColor;

            varying vec3 vColor;
            uniform float uTime;

            void main() {
              vColor = aColor;
              vec3 finalPos = position;

              // Neural "breathing" effect
              finalPos.x += sin(uTime * 1.5 + position.y * 0.1) * 0.5;
              finalPos.y += cos(uTime * 1.0 + position.x * 0.1) * 0.5;

              vec4 mvPosition = modelViewMatrix * vec4(finalPos, 1.0);
              gl_PointSize = size * (300.0 / -mvPosition.z);
              gl_Position = projectionMatrix * mvPosition;
            }
          `,
          fragmentShader: `
            varying vec3 vColor;
            void main() {
              float dist = length(gl_PointCoord - vec2(0.5));
              if (dist > 0.5) discard;
              float alpha = 1.0 - smoothstep(0.3, 0.5, dist);
              gl_FragColor = vec4(vColor, alpha * 0.95);
            }
          `,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthTest: false,
        });

        particlesMesh = new THREE.Points(geometry, material);
        scene.add(particlesMesh);
        setIsLoading(false);

        // Mouse tracking
        let mouseX = 0;
        let mouseY = 0;
        let windowHalfX = window.innerWidth / 2;
        let windowHalfY = window.innerHeight / 2;

        onDocumentMouseMove = (event: MouseEvent) => {
          mouseX = event.clientX - windowHalfX;
          mouseY = event.clientY - windowHalfY;
        };
        window.addEventListener('mousemove', onDocumentMouseMove);

        const clock = new THREE.Clock();

        const animate = () => {
          animationFrameId = requestAnimationFrame(animate);
          if (material) {
            material.uniforms.uTime.value = clock.getElapsedTime();
          }

          // Camera follows mouse for parallax tracking effect
          const targetX = -(mouseX * 0.15);
          const targetY = mouseY * 0.15;

          camera.position.x += (targetX - camera.position.x) * 0.05;
          camera.position.y += (targetY - camera.position.y) * 0.05;

          camera.lookAt(0, yOffset - 45.0, 0);

          renderer.render(scene, camera);
        };

        animate();
      },
      undefined,
      (error) => {
        console.error('Error loading 3D model:', error);
        setIsLoading(false);
      }
    );

    const handleResize = () => {
      if (!container || !renderer) return;
      const width = container.clientWidth;
      const height = container.clientHeight;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (onDocumentMouseMove) {
        window.removeEventListener('mousemove', onDocumentMouseMove);
      }
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
      if (container && renderer.domElement && container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      if (material) material.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div className="absolute inset-0 pointer-events-none z-0" style={{ paddingTop: '100px' }}>
      <div ref={mountRef} className="w-full h-full pointer-events-auto" />
      {/* Bottom gradient fade into page background */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#0c0c1d] via-transparent to-transparent pointer-events-none" />

      {isLoading && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#0c0c1d] transition-opacity duration-500">
          <div className="w-8 h-8 border-2 border-[#594CE8] border-t-[#E1DBFF] rounded-full animate-spin mb-4" />
        </div>
      )}
    </div>
  );
}

export const ParticleFaceMorph = memo(ParticleFaceMorphInner);
