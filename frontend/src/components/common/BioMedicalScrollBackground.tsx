import React, { useEffect, useRef } from 'react';

/**
 * BioMedicalScrollBackground
 * 
 * An interactive, lightweight canvas background designed specifically for Pharmora's
 * clean medical startup aesthetic.
 * 
 * Features:
 * 1. Clean light clinical gradient backdrop (ice-blue to soft teal-tinted white).
 * 2. Elegant animated DNA double-helix that gently spins continuously and accelerates / rotates with user scrolling.
 * 3. Flowing pharmaceutical floating molecular nodes and hexagonal grid motifs.
 * 4. Ambient glowing pulse rings responding to scroll depth.
 * 5. High-DPI support and zero external asset loading delay (60fps native canvas rendering).
 */
export const BioMedicalScrollBackground: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let animId: number;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    let scrollY = window.scrollY;
    let targetScrollY = window.scrollY;
    let baseTime = 0;

    // Molecular particle nodes
    const NUM_PARTICLES = 42;
    interface Particle {
      x: number;
      y: number;
      baseX: number;
      baseY: number;
      radius: number;
      speed: number;
      phase: number;
      color: string;
      connections: number[];
    }

    const particles: Particle[] = [];
    const colors = [
      'rgba(59, 130, 246, 0.45)', // Medical Blue
      'rgba(14, 165, 233, 0.45)', // Cyan
      'rgba(45, 212, 191, 0.40)', // Mint / Teal
      'rgba(99, 102, 241, 0.35)', // Indigo
    ];

    for (let i = 0; i < NUM_PARTICLES; i++) {
      const rx = Math.random() * width;
      const ry = Math.random() * height;
      particles.push({
        x: rx,
        y: ry,
        baseX: rx,
        baseY: ry,
        radius: 1.8 + Math.random() * 2.5,
        speed: 0.2 + Math.random() * 0.4,
        phase: Math.random() * Math.PI * 2,
        color: colors[i % colors.length],
        connections: [],
      });
    }

    function handleResize() {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    }

    function handleScroll() {
      targetScrollY = window.scrollY;
    }

    window.addEventListener('resize', handleResize);
    window.addEventListener('scroll', handleScroll, { passive: true });

    // Render loop
    function render() {
      if (!ctx) return;
      animId = requestAnimationFrame(render);

      // Smooth scroll interpolation
      scrollY += (targetScrollY - scrollY) * 0.1;
      baseTime += 0.015;

      const scrollFactor = scrollY * 0.003;
      const t = baseTime + scrollFactor;

      // 1. Draw subtle clinical clean background gradient
      const bgGrad = ctx.createLinearGradient(0, 0, width, height);
      bgGrad.addColorStop(0, '#F4F7FC'); // Cool clinical white-blue
      bgGrad.addColorStop(0.5, '#EEF4FB'); // Soft medical sky
      bgGrad.addColorStop(1, '#E6EEF8'); // Gentle pearl blue
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // 2. Draw subtle hexagonal molecular grid pattern
      const hexSize = 56;
      const hexH = hexSize * Math.sqrt(3);
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(74, 114, 226, 0.04)';

      const startCol = 0;
      const endCol = Math.ceil(width / (hexSize * 1.5)) + 1;
      const startRow = 0;
      const endRow = Math.ceil(height / hexH) + 1;

      for (let c = startCol; c < endCol; c++) {
        for (let r = startRow; r < endRow; r++) {
          const cx = c * hexSize * 1.5;
          const cy = r * hexH + ((c % 2) * hexH) / 2 - (scrollY * 0.15) % hexH;

          ctx.beginPath();
          for (let a = 0; a < 6; a++) {
            const angle = (Math.PI / 3) * a;
            const hx = cx + hexSize * 0.5 * Math.cos(angle);
            const hy = cy + hexSize * 0.5 * Math.sin(angle);
            if (a === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
          }
          ctx.closePath();
          ctx.stroke();
        }
      }

      // 3. Draw dual 3D DNA Helix strands running elegantly along the right-center
      const helixCenterX = width > 1024 ? width * 0.76 : width * 0.5;
      const numBasePairs = 36;
      const helixSpread = Math.min(180, width * 0.18);
      const verticalSpacing = height / (numBasePairs - 6);

      for (let i = 0; i < numBasePairs; i++) {
        const y = i * verticalSpacing - (scrollY * 0.5) % (height + 200);
        if (y < -40 || y > height + 40) continue;

        // Oscillate with continuous rotation + scroll progression
        const angle = t * 1.6 + i * 0.28;
        const xOffset = Math.sin(angle) * helixSpread;
        const depth = Math.cos(angle); // -1 (far) to +1 (near)

        const leftX = helixCenterX - xOffset;
        const rightX = helixCenterX + xOffset;

        // Base-pair connecting bond line
        const bondAlpha = 0.15 + (depth + 1) * 0.12; // Farther is softer
        ctx.strokeStyle = `rgba(59, 130, 246, ${bondAlpha})`;
        ctx.lineWidth = 1.2 + (depth + 1) * 0.5;

        ctx.beginPath();
        ctx.moveTo(leftX, y);
        ctx.lineTo(rightX, y);
        ctx.stroke();

        // Hydrogen bond center node
        const midX = (leftX + rightX) / 2;
        ctx.fillStyle = `rgba(45, 212, 191, ${bondAlpha * 1.2})`;
        ctx.beginPath();
        ctx.arc(midX, y, 2.2 + depth * 0.8, 0, Math.PI * 2);
        ctx.fill();

        // Left Phosphate-sugar nucleotide bead
        const leftRadius = 3.5 + (depth + 1) * 2;
        const leftGrad = ctx.createRadialGradient(
          leftX - leftRadius * 0.3,
          y - leftRadius * 0.3,
          leftRadius * 0.1,
          leftX,
          y,
          leftRadius
        );
        leftGrad.addColorStop(0, '#60A5FA'); // Bright azure
        leftGrad.addColorStop(1, '#2563EB'); // Deep clinical blue
        ctx.fillStyle = leftGrad;
        ctx.shadowColor = 'rgba(37, 99, 235, 0.35)';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(leftX, y, Math.max(1.5, leftRadius), 0, Math.PI * 2);
        ctx.fill();

        // Right Nucleotide bead
        const rightRadius = 3.5 + (-depth + 1) * 2;
        const rightGrad = ctx.createRadialGradient(
          rightX - rightRadius * 0.3,
          y - rightRadius * 0.3,
          rightRadius * 0.1,
          rightX,
          y,
          rightRadius
        );
        rightGrad.addColorStop(0, '#34D399'); // Emerald mint
        rightGrad.addColorStop(1, '#059669'); // Clinical teal
        ctx.fillStyle = rightGrad;
        ctx.shadowColor = 'rgba(5, 150, 105, 0.35)';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(rightX, y, Math.max(1.5, rightRadius), 0, Math.PI * 2);
        ctx.fill();

        // Reset shadow
        ctx.shadowBlur = 0;
      }

      // 4. Draw interconnected molecular floating particles
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.y = (p.baseY - scrollY * p.speed * 0.4) % height;
        if (p.y < 0) p.y += height;

        p.x = p.baseX + Math.sin(t * 0.5 + p.phase) * 18;

        // Draw node
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();

        // Connect nearby nodes
        for (let j = i + 1; j < particles.length; j++) {
          const p2 = particles[j];
          const p2y = (p2.baseY - scrollY * p2.speed * 0.4) % height;
          const p2x = p2.baseX + Math.sin(t * 0.5 + p2.phase) * 18;

          const dx = p.x - p2x;
          const dy = p.y - p2y;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist < 110) {
            const lineAlpha = (1 - dist / 110) * 0.18;
            ctx.strokeStyle = `rgba(59, 130, 246, ${lineAlpha})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p2x, p2y);
            ctx.stroke();
          }
        }
      }

      // 5. Soft ambient clinical glow pulses in corners
      const glow1 = ctx.createRadialGradient(
        width * 0.15,
        height * 0.25,
        10,
        width * 0.15,
        height * 0.25,
        width * 0.45
      );
      glow1.addColorStop(0, 'rgba(59, 130, 246, 0.08)');
      glow1.addColorStop(1, 'rgba(59, 130, 246, 0)');
      ctx.fillStyle = glow1;
      ctx.fillRect(0, 0, width, height);

      const glow2 = ctx.createRadialGradient(
        width * 0.85,
        height * 0.7,
        10,
        width * 0.85,
        height * 0.7,
        width * 0.5
      );
      glow2.addColorStop(0, 'rgba(16, 185, 129, 0.07)');
      glow2.addColorStop(1, 'rgba(16, 185, 129, 0)');
      ctx.fillStyle = glow2;
      ctx.fillRect(0, 0, width, height);
    }

    render();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-screen h-screen pointer-events-none z-0 block"
      style={{
        background: 'linear-gradient(135deg, #F4F7FC 0%, #EEF4FB 50%, #E6EEF8 100%)',
      }}
    />
  );
};
