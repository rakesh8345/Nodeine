# 🌌 Nodeine

> A high-performance, completely dependency-free Visual Node Engine built strictly with vanilla HTML, CSS, and JavaScript.

**Nodeine** is an experimental visual programming environment designed to push the limits of the DOM. It eschews heavy frontend frameworks and `<canvas>` libraries in favor of pure coordinate geometry, strict state management, and raw algorithmic graph traversal. 

---

## ✨ Core Features

*   **Infinite Spatial Canvas:** Fluid panning and zooming powered entirely by CSS transformation matrices, calculating precise focal points without layout jitter.
*   **Dynamic SVG Routing:** Real-time computation of cubic Bézier curves for node connections, featuring dynamic tangent vector calculation for organic wire routing.
*   **Strict DAG Architecture:** Under the hood, the visual connections are mapped to a robust Directed Acyclic Graph (DAG) using adjacency lists.
*   **Zero Dependencies:** No React, no Three.js, no LiteGraph. Just raw DOM manipulation and pure JavaScript data structures.

---

## 🧠 Architecture & Foundations

Building Nodeine required implementing core computer science principles directly into the frontend architecture, moving beyond simple UI rendering into complex memory management.

### State & Memory Management
The DOM is treated strictly as a visual output layer. The absolute source of truth remains in memory, utilizing hash maps for $O(1)$ node lookup and structured memory to manage input/output pointer states.

### Graph Theory & Cycle Detection
To prevent infinite execution loops, Nodeine validates connections in real-time. Before an edge is successfully formed, a Depth-First Search (DFS) traverses the adjacency list to guarantee the absence of cycles. Execution order is determined mathematically using Kahn's Algorithm for topological sorting, pushing nodes with an in-degree of 0 into an execution queue.

### Coordinate Geometry
Mapping screen coordinates to world space relies on precise mathematical translations. The engine computes the zoom offset to ensure the workspace scales around the cursor's exact coordinates rather than the screen center:

$x_{world} = \frac{x_{screen} - t_x}{s}$

$y_{world} = \frac{y_{screen} - t_y}{s}$

---

## 🚀 Quick Start

Because Nodeine is built completely in vanilla JavaScript, there are no build steps, bundlers, or `node_modules` required to run the core engine.

```bash
# Clone the repository
git clone [https://github.com/rakesh8345/Nodeine.git](https://github.com/rakesh8345/Nodeine.git)

# Navigate into the project directory
cd Nodeine

# Example using Python's built-in server
python -m http.server 8000
