# Nuclear Safety Intelligence Platform (NSIP)

A professional nuclear safety monitoring dashboard built by **Khayrat Alameer**, Nuclear Safety Specialist.

## Overview

NSIP is a full-stack data visualization platform that demonstrates real-time global nuclear safety monitoring. It integrates 3D graphics, interactive maps, and analytics dashboards to present nuclear safety data in a clear, professional format.

> **Note:** This is a portfolio demonstration project. All telemetry and reactor statistics are simulated for visualization purposes, referencing publicly available data from IAEA PRIS. This project is not affiliated with or endorsed by the IAEA.

## Features

- **3D Interactive Globe** — THREE.js-powered globe with 32+ reactor location markers, hover tooltips, and drag-to-rotate
- **Live Intelligence Dashboard** — 7 data panels including radiation monitoring, INES scale status, global nuclear output, and reactor status matrix (413 reactors)
- **Interactive World Map** — SVG world map with filterable reactor markers (Operational / Monitoring / Construction / Incidents)
- **Safety Performance Index** — National NSPI scoring, incident heatmaps, and safety trend analytics
- **Saudi Nuclear Program Tracker** — Vision 2030 objectives, cooperation agreements, and regional comparison
- **Reactor Core HUD** — 3D PWR/BWR/VVER/RBMK visualization with simulated telemetry (temperature, pressure, control rods, burnup)

## Data Sources Referenced

| Source | Description |
|--------|-------------|
| [IAEA PRIS](https://pris.iaea.org/) | Power Reactor Information System — global reactor database |
| [EPA RadNet](https://www.epa.gov/radnet) | US Environmental Radiation Monitoring Network |
| [EURATOM](https://ec.europa.eu/euratom) | European Atomic Energy Community |
| [WANO](https://www.wano.info/) | World Association of Nuclear Operators |

## Tech Stack

| Technology | Version | Purpose |
|------------|---------|---------|
| [Vite](https://vitejs.dev/) | 8.0.0 | Build tool & dev server |
| [Three.js](https://threejs.org/) | 0.183.2 | 3D globe and reactor visualization |
| [GSAP](https://gsap.com/) | 3.14.2 | Animations |
| [Chart.js](https://www.chartjs.org/) | 4.5.1 | Data charts |

## Getting Started

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

## About the Creator

**Khayrat Alameer** is a Nuclear Safety Specialist with expertise in reactor safety analysis, IAEA safety standards, and nuclear risk assessment. This platform was built to demonstrate the intersection of nuclear domain knowledge and modern web technology.

- LinkedIn: [linkedin.com/in/khayrat-alameer](https://www.linkedin.com/in/khayrat-alameer)
