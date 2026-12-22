"use client";

import * as React from "react";
import {
  Sun,
  CloudSun,
  Cloud,
  CloudFog,
  CloudRain,
  CloudSnow,
  CloudLightning,
  type LucideIcon,
} from "lucide-react";

// Fixed GB cities (hardcoded coords — no user input, no injection surface).
const CITIES = [
  { name: "Skardu", lat: 35.3, lon: 75.63 },
  { name: "Hunza", lat: 36.32, lon: 74.65 },
  { name: "Gilgit", lat: 35.92, lon: 74.31 },
  { name: "Ghizer", lat: 36.17, lon: 73.77 },
  { name: "Astore", lat: 35.37, lon: 74.86 },
  { name: "Diamer", lat: 35.2, lon: 73.6 },
  { name: "Chilas", lat: 35.42, lon: 74.1 },
];

function wmo(code: number): { label: string; Icon: LucideIcon } {
  if (code === 0) return { label: "Clear", Icon: Sun };
  if (code <= 2) return { label: "Partly cloudy", Icon: CloudSun };
  if (code === 3) return { label: "Cloudy", Icon: Cloud };
  if (code === 45 || code === 48) return { label: "Fog", Icon: CloudFog };
  if (code >= 71 && code <= 77) return { label: "Snow", Icon: CloudSnow };
  if (code === 85 || code === 86) return { label: "Snow", Icon: CloudSnow };
  if (code >= 95) return { label: "Thunder", Icon: CloudLightning };
  if (code >= 51) return { label: "Rain", Icon: CloudRain };
  return { label: "Cloudy", Icon: Cloud };
}

interface CityWeather {
  name: string;
  temp: number;
  code: number;
}

export function HeroWeather() {
  const [data, setData] = React.useState<CityWeather[]>([]);

  React.useEffect(() => {
    const ctrl = new AbortController();
    const lat = CITIES.map((c) => c.lat).join(",");
    const lon = CITIES.map((c) => c.lon).join(",");
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code&timezone=auto`;

    fetch(url, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((json) => {
        const arr = Array.isArray(json) ? json : [json];
        const out: CityWeather[] = CITIES.map((c, i) => {
          const cur = arr[i]?.current;
          return cur
            ? { name: c.name, temp: Math.round(cur.temperature_2m), code: Number(cur.weather_code) }
            : null;
        }).filter(Boolean) as CityWeather[];
        setData(out);
      })
      .catch(() => {
        /* fail silently — never break the hero */
      });

    return () => ctrl.abort();
  }, []);

  /* One quiet line, not a row of glass boxes. The height is reserved while the
     request is out, so nothing below it moves when the numbers arrive. */
  return (
    <div className="no-scrollbar flex h-6 items-center gap-x-4 overflow-x-auto whitespace-nowrap text-[13px] text-white/80 [mask-image:linear-gradient(to_right,#000_92%,transparent)] sm:[mask-image:none]">
      {data.length > 0 && <span className="shrink-0 text-white/65">Right now</span>}
      {data.map((c) => {
        const { Icon, label } = wmo(c.code);
        return (
          <span key={c.name} title={label} className="flex shrink-0 items-center gap-1.5">
            <Icon className="h-4 w-4" strokeWidth={1.75} aria-label={label} />
            {c.name}
            <span className="font-semibold tabular-nums text-white">{c.temp}°</span>
          </span>
        );
      })}
    </div>
  );
}
