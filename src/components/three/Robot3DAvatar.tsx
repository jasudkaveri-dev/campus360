import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

export type RobotState = 'idle' | 'listening' | 'thinking' | 'speaking';

interface Robot3DAvatarProps {
  state: RobotState;
  size?: number;
}

function isSoftwareRenderer(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const Robot3DAvatar: React.FC<Robot3DAvatarProps> = ({ state, size = 88 }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef<RobotState>(state);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSw = isSoftwareRenderer();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: !isSw, alpha: true });
    } catch {
      return;
    }

    renderer.setSize(size, size);
    renderer.setPixelRatio(isSw ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 30);
    camera.position.set(0, 0.25, 4.2);

    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x0f172a, 1.2);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffffff, 2.0);
    key.position.set(3, 4, 4);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x22d3ee, 1.6);
    rim.position.set(-3, 2, -2);
    scene.add(rim);

    // Multi-part articulated 3D Robot Character (9 parts)
    const robot = new THREE.Group();

    const ceramicMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.22, metalness: 0.25 });
    const navyTrimMat = new THREE.MeshStandardMaterial({ color: 0x0f2547, roughness: 0.35, metalness: 0.7 });
    const visorMat = new THREE.MeshStandardMaterial({ color: 0x050b16, roughness: 0.12, metalness: 0.85 });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: new THREE.Color(0x06b6d4),
      emissiveIntensity: 1.8,
      roughness: 0.15,
    });
    const mouthMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: new THREE.Color(0x38bdf8),
      emissiveIntensity: 1.5,
    });

    // Head Group
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.42, 0);

    const headShell = new THREE.Mesh(new THREE.SphereGeometry(0.78, 24, 20), ceramicMat);
    headShell.scale.set(1.12, 0.92, 0.96);
    headGroup.add(headShell);

    const visor = new THREE.Mesh(new THREE.SphereGeometry(0.68, 22, 16), visorMat);
    visor.scale.set(1.08, 0.72, 0.55);
    visor.position.set(0, 0.02, 0.46);
    headGroup.add(visor);

    // Expressive Glowing Eyes
    const leftEye = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.11, 6, 12), eyeMat);
    leftEye.position.set(-0.26, 0.08, 0.8);
    headGroup.add(leftEye);

    const rightEye = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.11, 6, 12), eyeMat);
    rightEye.position.set(0.26, 0.08, 0.8);
    headGroup.add(rightEye);

    // Talking Voice Bar
    const mouthBar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.045, 0.05), mouthMat);
    mouthBar.position.set(0, -0.14, 0.79);
    headGroup.add(mouthBar);

    // Side Ear Audio Pods & Antenna
    [-0.88, 0.88].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.16, 16), navyTrimMat);
      ear.rotation.z = Math.PI / 2;
      ear.position.set(ex, 0.02, 0);
      headGroup.add(ear);
    });

    const antStem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.35, 10), navyTrimMat);
    antStem.position.set(0, 0.86, 0);
    headGroup.add(antStem);

    const antTip = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 12), eyeMat);
    antTip.position.set(0, 1.05, 0);
    headGroup.add(antTip);

    robot.add(headGroup);

    // Torso & Core Emblem
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.36, 0.78, 20), ceramicMat);
    torso.position.set(0, -0.64, 0);
    robot.add(torso);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.07, 10, 24), navyTrimMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, -0.26, 0);
    robot.add(collar);

    const chestCore = new THREE.Mesh(new THREE.CircleGeometry(0.16, 18), eyeMat);
    chestCore.position.set(0, -0.6, 0.47);
    robot.add(chestCore);

    scene.add(robot);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (gl.flush) gl.flush();
      const poll = () => {
        if (disposed) return;
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (sync && st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 85);
        }
      };
      frameId = window.setTimeout(poll, 6);
    }

    function tick() {
      if (disposed) return;
      const t = clock.getElapsedTime();
      const curState = stateRef.current;

      // Gentle hover bobbing
      robot.position.y = Math.sin(t * 2.4) * 0.08;

      // Blinking eyes every ~4 seconds
      const blinkCycle = t % 4.2;
      const blinkScaleY = blinkCycle > 4.05 ? 0.12 : 1.0;

      if (curState === 'thinking') {
        headGroup.rotation.y = Math.sin(t * 4.5) * 0.25;
        headGroup.rotation.z = Math.sin(t * 3.0) * 0.08;
        eyeMat.color.setHex(0xa855f7);
        eyeMat.emissive.setHex(0x9333ea);
        mouthBar.scale.set(0.5 + Math.abs(Math.sin(t * 6)) * 0.6, 1, 1);
      } else if (curState === 'speaking') {
        headGroup.rotation.y = Math.sin(t * 2.2) * 0.14;
        headGroup.rotation.x = Math.sin(t * 7) * 0.05;
        eyeMat.color.setHex(0x22d3ee);
        eyeMat.emissive.setHex(0x06b6d4);
        mouthBar.scale.set(0.7 + Math.abs(Math.sin(t * 14)) * 0.9, 1 + Math.abs(Math.cos(t * 16)) * 2.4, 1);
      } else if (curState === 'listening') {
        headGroup.rotation.y = 0;
        headGroup.rotation.z = 0.08;
        eyeMat.color.setHex(0x34d399);
        eyeMat.emissive.setHex(0x10b981);
        mouthBar.scale.set(1.2, 1.3, 1);
      } else {
        headGroup.rotation.y = Math.sin(t * 1.1) * 0.16;
        headGroup.rotation.z = Math.cos(t * 0.9) * 0.04;
        headGroup.rotation.x = 0;
        eyeMat.color.setHex(0x22d3ee);
        eyeMat.emissive.setHex(0x06b6d4);
        mouthBar.scale.set(0.85, 0.7, 1);
      }

      leftEye.scale.y = blinkScaleY;
      rightEye.scale.y = blinkScaleY;

      renderer.render(scene, camera);

      if (isSw) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      renderer.dispose();
    };
  }, [size]);

  return <div ref={mountRef} className="shrink-0 select-none" style={{ width: size, height: size }} />;
};
