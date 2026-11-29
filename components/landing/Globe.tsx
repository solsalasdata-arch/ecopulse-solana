"use client";

import { geoDistance, geoEquirectangular, geoGraticule10, geoOrthographic, geoPath } from "d3-geo";
import type { FeatureCollection } from "geojson";
import { useEffect, useRef } from "react";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import land110 from "world-atlas/land-110m.json";

export interface GlobeMarker {
  lat: number;
  lng: number;
  size: number;
  color: string;
}

const CENTER_LNG = -64;
const TILT = 18;

function buildLandDots(): [number, number][] {
  const topo = land110 as unknown as Topology<{ land: GeometryCollection }>;
  const land = feature(topo, topo.objects.land) as unknown as FeatureCollection;
  const mask = document.createElement("canvas");
  mask.width = 720;
  mask.height = 360;
  const ctx = mask.getContext("2d");
  if (!ctx) return [];
  const path = geoPath(geoEquirectangular().scale(360 / Math.PI).translate([360, 180]), ctx);
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  path(land);
  ctx.fill();
  const px = ctx.getImageData(0, 0, 720, 360).data;
  const dots: [number, number][] = [];
  const step = 1.5;
  for (let lat = -80; lat <= 82; lat += step) {
    const lngStep = step / Math.max(0.2, Math.cos((lat * Math.PI) / 180));
    for (let lng = -180; lng < 180; lng += lngStep) {
      const x = Math.floor((lng + 180) * 2);
      const y = Math.floor((90 - lat) * 2);
      if (px[(y * 720 + x) * 4 + 3] > 0) dots.push([lng, lat]);
    }
  }
  return dots;
}

export function Globe({ markers, className = "" }: { markers: GlobeMarker[]; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const markersRef = useRef(markers);
  const pointer = useRef<number | null>(null);
  const offset = useRef(0);
  markersRef.current = markers;

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    const dots = buildLandDots();
    const graticule = geoGraticule10();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let visible = true;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(el);

    let size = 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => {
      size = el.clientWidth;
      el.width = size * dpr;
      el.height = size * dpr;
    };
    resize();
    window.addEventListener("resize", resize);

    let raf = 0;
    let t = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      if (!visible || !size) return;
      if (!reduce) t += 1 / 60;
      const r = (size / 2) * 0.9;
      const rotLng = CENTER_LNG + Math.sin(t * 0.15) * 35 - offset.current;
      const center: [number, number] = [rotLng, -TILT];
      const proj = geoOrthographic().scale(r).translate([size / 2, size / 2]).rotate([-rotLng, TILT]).clipAngle(90);
      const path = geoPath(proj, ctx);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      const atmo = ctx.createRadialGradient(size / 2, size / 2, r * 0.9, size / 2, size / 2, r * 1.1);
      atmo.addColorStop(0, "rgba(52,211,153,0.35)");
      atmo.addColorStop(1, "rgba(52,211,153,0)");
      ctx.fillStyle = atmo;
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, r * 1.1, 0, Math.PI * 2);
      ctx.fill();

      const sphere = ctx.createRadialGradient(size * 0.38, size * 0.32, r * 0.1, size / 2, size / 2, r);
      sphere.addColorStop(0, "#0f2a2a");
      sphere.addColorStop(1, "#030b12");
      ctx.fillStyle = sphere;
      ctx.beginPath();
      path({ type: "Sphere" });
      ctx.fill();

      ctx.strokeStyle = "rgba(52,211,153,0.08)";
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      path(graticule);
      ctx.stroke();

      for (const d of dots) {
        const dist = geoDistance(d, center);
        if (dist > Math.PI / 2) continue;
        const p = proj(d);
        if (!p) continue;
        const a = 0.25 + 0.65 * Math.cos(dist);
        ctx.fillStyle = `rgba(110,231,183,${a.toFixed(3)})`;
        ctx.fillRect(p[0] - 0.8, p[1] - 0.8, 1.6, 1.6);
      }

      const ms = markersRef.current;
      if (ms.length > 1) {
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 6]);
        ctx.lineDashOffset = -t * 20;
        ctx.strokeStyle = "rgba(167,139,250,0.55)";
        const hub: [number, number] = [ms[0].lng, ms[0].lat];
        for (const m of ms.slice(1)) {
          ctx.beginPath();
          path({ type: "LineString", coordinates: [hub, [m.lng, m.lat]] });
          ctx.stroke();
        }
        ctx.setLineDash([]);
      }

      ms.forEach((m, i) => {
        const ll: [number, number] = [m.lng, m.lat];
        if (geoDistance(ll, center) > Math.PI / 2 - 0.05) return;
        const p = proj(ll);
        if (!p) return;
        const base = 3 + m.size * 60;
        const phase = (t * 0.7 + i * 0.17) % 1;
        ctx.strokeStyle = m.color;
        ctx.globalAlpha = 1 - phase;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(p[0], p[1], base + phase * base * 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.shadowColor = m.color;
        ctx.shadowBlur = 12;
        ctx.fillStyle = m.color;
        ctx.beginPath();
        ctx.arc(p[0], p[1], base, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      });
    };
    draw();
    el.style.opacity = "1";

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvas}
      aria-label="Globo 3D con los eventos ambientales reportados"
      role="img"
      className={`aspect-square w-full cursor-grab opacity-0 transition-opacity duration-1000 active:cursor-grabbing ${className}`}
      style={{ touchAction: "pan-y" }}
      onPointerDown={(e) => (pointer.current = e.clientX)}
      onPointerUp={() => (pointer.current = null)}
      onPointerLeave={() => (pointer.current = null)}
      onPointerMove={(e) => {
        if (pointer.current === null) return;
        offset.current += (e.clientX - pointer.current) / 3;
        pointer.current = e.clientX;
      }}
    />
  );
}
