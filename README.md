# Graphy - 3D Parametric Curve Visualizer

![Graphy Screenshot](graphy.png)

**Graphy** is a lightweight, interactive 3D visualization tool for parametric curves. Built with Three.js, it allows you to explore mathematical beauty in real-time with a retro sci-fi aesthetic.

Define your own X(t), Y(t), and Z(t) functions or choose from a variety of mesmerizing presets.

[**See it live at susmel.com/graphy/**](https://www.susmel.com/graphy/)

## ✨ Features

- **Real-time Visualization**: Watch curves generate point-by-point in 3D space.
- **Customizable Functions**: Enter any valid JavaScript math expression for X, Y, and Z coordinates.
- **Rich Presets**: Includes Spherical Helix, Lissajous, Torus Knot, Butterfly Curve, and more.
- **Visual Styles**:
  - Multiple trail types: **Tube, Line, Ribbon, Dots**.
  - Adjustable thickness and tapering.
  - Optional **CRT Effect** for that retro terminal feel.
  - **Ghost Path** preview to see the complete cycle ahead of time.
- **Interactive Controls**:
  - Pause, reset, and clear the simulation.
  - Adjust animation speed and trail length.
  - Toggle grid, axes, and helper information.

## 🚀 How to Use

No installation required! Since Graphy is a static web application:

1.  **Clone the repository**:
    ```bash
    git clone https://github.com/Keyframe/graphy.git
    ```
2.  **Open `src/index.html`** in any modern web browser.

That's it!

## 🎮 Controls

### Mouse Navigation (Maya-style)
- **Left Click + Drag**: Tumble / Rotate view
- **Middle Click + Drag**: Track / Pan view
- **Right Click + Drag**: Dolly / Zoom
- **Scroll Wheel**: Zoom in/out

### Keyboard Shortcuts
- **Shift + C**: Toggle CRT Effect

### Camera Presets
Use the on-screen buttons to quickly snap to **3/4**, **Front**, **Top**, or **Side** views.

## 🧮 Math Functions

You can use standard JavaScript Math functions in your parametric equations:
- `Math.sin(t)`, `Math.cos(t)`, `Math.tan(t)`
- `Math.abs(t)`, `Math.pow(a, b)`, `Math.sqrt(t)`
- `Math.PI`, `Math.E`
- ...and more!

**Example (Torus Knot):**
```js
X: (2 + Math.cos(3*t)) * Math.cos(2*t) * 3
Y: Math.sin(3*t) * 3
Z: (2 + Math.cos(3*t)) * Math.sin(2*t) * 3
```

## 📄 License

This project is licensed under the [MIT License](LICENSE) - see the file for details.

---
*Vibe coded with assistance from Claude and Gemini.*
