/**
 * Browser-Based Visual Node Engine - App Controller
 * Phase 3: Interactive Connections, Routing, & SVG Math
 */

// Camera state holding position (translation) and scale (zoom)
const camera = {
  x: 0,
  y: 0,
  zoom: 1.0
};

// Node Model representing pure data state (Source of Truth)
class NodeModel {
  constructor(id, name, type, x, y, inputs = [], outputs = [], properties = {}) {
    this.id = id;
    this.name = name;
    this.type = type; // 'Generator' | 'Operator'
    this.x = x;
    this.y = y;
    this.inputs = inputs;   // Array of { id, label }
    this.outputs = outputs; // Array of { id, label }
    this.properties = properties; // Custom properties (e.g., { value: 5 })
  }
}

// Edge Model representing a connection between ports
class EdgeModel {
  constructor(id, sourceNodeId, sourcePortId, targetNodeId, targetPortId) {
    this.id = id;
    this.sourceNodeId = sourceNodeId;
    this.sourcePortId = sourcePortId;
    this.targetNodeId = targetNodeId;
    this.targetPortId = targetPortId;
  }
}

// Global In-Memory Node & Edge Registries
const nodes = new Map();
const edges = new Map();

// DOM references
const viewport = document.getElementById('viewport');
const workspace = document.getElementById('workspace');
const zoomVal = document.getElementById('zoom-val');
const panVal = document.getElementById('pan-val');
const btnReset = document.getElementById('btn-reset');
const draftWire = document.getElementById('draft-wire');
const edgesGroup = document.getElementById('edges-group');
const btnRun = document.getElementById('btn-run');
const btnAddNode = document.getElementById('btn-add-node');
const selectNodeType = document.getElementById('select-node-type');

// Zoom bounds and scaling speed config
const MIN_ZOOM = 0.15;
const MAX_ZOOM = 4.0;
const ZOOM_SPEED = 0.1;

// Interaction state variables
let isPanning = false;
let isDraggingNode = false;
let draggedNodeId = null;
let selectedNodeId = null;

// Dragging Connection Wire State
const dragWire = {
  active: false,
  sourceNodeId: null,
  sourcePortId: null,
  sourcePortEl: null
};

let startX = 0;
let startY = 0;
let lastPointerX = 0;
let lastPointerY = 0;

/**
 * Node View Renderer: Generates styled DOM element from a NodeModel.
 */
function createNodeDOM(node) {
  const nodeEl = document.createElement('div');
  nodeEl.className = 'node';
  nodeEl.id = node.id;
  nodeEl.style.left = `${node.x}px`;
  nodeEl.style.top = `${node.y}px`;

  // 1. Create Node Header
  const headerClass = node.type === 'Generator' ? 'node-header-blue' : 'node-header-green';
  const headerEl = document.createElement('div');
  headerEl.className = `node-header ${headerClass}`;
  
  const titleEl = document.createElement('span');
  titleEl.className = 'node-title';
  titleEl.textContent = node.name;
  headerEl.appendChild(titleEl);

  // Close/Delete Button
  const deleteBtn = document.createElement('button');
  deleteBtn.className = 'node-delete-btn';
  deleteBtn.innerHTML = '&times;';
  deleteBtn.title = 'Delete Node';
  deleteBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    deleteNode(node.id);
  });
  headerEl.appendChild(deleteBtn);
  nodeEl.appendChild(headerEl);

  // 2. Create Node Body
  const bodyEl = document.createElement('div');
  bodyEl.className = 'node-body';

  // Render Inputs
  node.inputs.forEach(input => {
    const row = document.createElement('div');
    row.className = 'port-row';
    
    const port = document.createElement('div');
    port.className = 'port input';
    port.setAttribute('data-port-id', input.id);
    
    const label = document.createElement('span');
    label.className = 'port-label';
    label.textContent = input.label;
    
    row.appendChild(port);
    row.appendChild(label);
    bodyEl.appendChild(row);
  });

  // Divider
  if (node.inputs.length > 0 && node.outputs.length > 0) {
    const divider = document.createElement('div');
    divider.style.marginTop = '12px';
    divider.style.borderTop = '1px solid rgba(255, 255, 255, 0.05)';
    divider.style.paddingTop = '12px';
    bodyEl.appendChild(divider);
  }

  // Render Outputs
  node.outputs.forEach(output => {
    const row = document.createElement('div');
    row.className = 'port-row output-only';
    
    const label = document.createElement('span');
    label.className = 'port-label';
    label.textContent = output.label;
    
    const port = document.createElement('div');
    port.className = 'port output';
    port.setAttribute('data-port-id', output.id);
    
    row.appendChild(label);
    row.appendChild(port);
    bodyEl.appendChild(row);
  });

  // Render dynamic properties inputs (Generator nodes)
  if (node.properties && node.properties.value !== undefined) {
    const propRow = document.createElement('div');
    propRow.className = 'property-row';
    
    const inputEl = document.createElement('input');
    inputEl.type = 'number';
    inputEl.className = 'property-input';
    inputEl.value = node.properties.value;
    inputEl.addEventListener('input', (e) => {
      node.properties.value = parseFloat(e.target.value) || 0;
      runGraph();
    });
    
    propRow.appendChild(inputEl);
    bodyEl.appendChild(propRow);
  }

  // Render display value (Display Result operator node)
  if (node.properties && node.properties.displayValue !== undefined) {
    const resultRow = document.createElement('div');
    resultRow.className = 'result-row';
    
    const displayEl = document.createElement('div');
    displayEl.className = 'result-display';
    displayEl.id = `${node.id}-display`;
    displayEl.textContent = node.properties.displayValue;
    
    resultRow.appendChild(displayEl);
    bodyEl.appendChild(resultRow);
  }

  nodeEl.appendChild(bodyEl);

  // 3. Create Node Footer
  const footerEl = document.createElement('div');
  footerEl.className = 'node-footer';
  
  const typeEl = document.createElement('span');
  typeEl.className = 'node-type';
  typeEl.textContent = node.type;
  
  footerEl.appendChild(typeEl);
  nodeEl.appendChild(footerEl);

  return nodeEl;
}

/**
 * Initialize Node Models, render them, and set up starting edge connection
 */
function initNodes() {
  const node1 = new NodeModel(
    'node-1',
    'Number Generator',
    'Generator',
    100,
    150,
    [],
    [{ id: 'val-out', label: 'Value' }],
    { value: 10 }
  );

  const node2 = new NodeModel(
    'node-2',
    'Math Add',
    'Operator',
    420,
    200,
    [
      { id: 'a-in', label: 'A' },
      { id: 'b-in', label: 'B' }
    ],
    [{ id: 'result-out', label: 'Result' }]
  );

  const node3 = new NodeModel(
    'node-3',
    'Display Result',
    'Operator',
    720,
    180,
    [{ id: 'display-in', label: 'Input' }],
    [],
    { displayValue: '-' }
  );

  nodes.set(node1.id, node1);
  nodes.set(node2.id, node2);
  nodes.set(node3.id, node3);

  nodes.forEach(node => {
    const element = createNodeDOM(node);
    workspace.appendChild(element);
  });

  // Setup the starting connector wires dynamically
  const initialEdge1 = new EdgeModel(
    'edge-init-1',
    'node-1',
    'val-out',
    'node-2',
    'a-in'
  );
  const initialEdge2 = new EdgeModel(
    'edge-init-2',
    'node-2',
    'result-out',
    'node-3',
    'display-in'
  );
  
  edges.set(initialEdge1.id, initialEdge1);
  edges.set(initialEdge2.id, initialEdge2);
}

/**
 * Update DOM workspace transform matrix
 */
function updateTransform() {
  workspace.style.transform = `matrix(${camera.zoom}, 0, 0, ${camera.zoom}, ${camera.x}, ${camera.y})`;
  zoomVal.textContent = `${(camera.zoom).toFixed(2)}x`;
  panVal.textContent = `${Math.round(camera.x)}px, ${Math.round(camera.y)}px`;
}

/**
 * Compute the horizontal Bezier curve string
 */
function calculateBezierPath(x1, y1, x2, y2) {
  const dx = Math.abs(x2 - x1) * 0.5;
  const cx1 = x1 + Math.max(50, dx);
  const cy1 = y1;
  const cx2 = x2 - Math.max(50, dx);
  const cy2 = y2;
  return `M ${x1} ${y1} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x2} ${y2}`;
}

/**
 * Calculate the midpoint of a cubic Bezier curve (t = 0.5)
 */
function getBezierMidpoint(x1, y1, x2, y2) {
  const dx = Math.abs(x2 - x1) * 0.5;
  const cx1 = x1 + Math.max(50, dx);
  const cy1 = y1;
  const cx2 = x2 - Math.max(50, dx);
  const cy2 = y2;

  const t = 0.5;
  const mt = 1 - t;
  
  const mt3 = mt * mt * mt;      // 0.125
  const mt2t = 3 * mt * mt * t;  // 0.375
  const mtt2 = 3 * mt * t * t;  // 0.375
  const t3 = t * t * t;          // 0.125
  
  const mx = mt3 * x1 + mt2t * cx1 + mtt2 * cx2 + t3 * x2;
  const my = mt3 * y1 + mt2t * cy1 + mtt2 * cy2 + t3 * y2;
  
  return { x: mx, y: my };
}

/**
 * Translate screen space pixels to workspace world space
 */
function getPortWorldCoords(portElement) {
  const rect = portElement.getBoundingClientRect();
  const viewportRect = viewport.getBoundingClientRect();
  
  const screenX = rect.left + rect.width / 2;
  const screenY = rect.top + rect.height / 2;
  
  const worldX = (screenX - viewportRect.left - camera.x) / camera.zoom;
  const worldY = (screenY - viewportRect.top - camera.y) / camera.zoom;
  
  return { x: worldX, y: worldY };
}

/**
 * Render or update a completed edge connection in the SVG layer
 */
function renderEdgeDOM(edge) {
  const sourcePortEl = document.querySelector(`#${edge.sourceNodeId} [data-port-id="${edge.sourcePortId}"]`);
  const targetPortEl = document.querySelector(`#${edge.targetNodeId} [data-port-id="${edge.targetPortId}"]`);
  
  if (sourcePortEl && targetPortEl) {
    const start = getPortWorldCoords(sourcePortEl);
    const end = getPortWorldCoords(targetPortEl);
    
    let pathEl = document.getElementById(edge.id);
    if (!pathEl) {
      pathEl = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      pathEl.setAttribute('id', edge.id);
      pathEl.setAttribute('class', 'wire-path');
      pathEl.setAttribute('stroke', '#3b82f6');
      pathEl.setAttribute('stroke-width', '3');
      pathEl.setAttribute('fill', 'none');
      
      // Double click to delete connection
      pathEl.addEventListener('dblclick', () => {
        deleteEdge(edge.id);
      });
      
      edgesGroup.appendChild(pathEl);
    }
    pathEl.setAttribute('d', calculateBezierPath(start.x, start.y, end.x, end.y));

    // Render/update midpoint text badge
    const badgeGroupId = `badge-${edge.id}`;
    let badgeGroupEl = document.getElementById(badgeGroupId);
    if (!badgeGroupEl) {
      badgeGroupEl = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      badgeGroupEl.setAttribute('id', badgeGroupId);
      
      const rectEl = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      rectEl.setAttribute('class', 'wire-badge-bg');
      
      const textEl = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      textEl.setAttribute('class', 'wire-badge-text');
      textEl.textContent = '-';
      
      badgeGroupEl.appendChild(rectEl);
      badgeGroupEl.appendChild(textEl);
      edgesGroup.appendChild(badgeGroupEl);
    }
    
    const mid = getBezierMidpoint(start.x, start.y, end.x, end.y);
    const rect = badgeGroupEl.querySelector('rect');
    const text = badgeGroupEl.querySelector('text');
    
    const textVal = text.textContent || '-';
    const charCount = textVal.length;
    const badgeWidth = Math.max(36, charCount * 7.5 + 16);
    const badgeHeight = 20;
    
    rect.setAttribute('x', mid.x - badgeWidth / 2);
    rect.setAttribute('y', mid.y - badgeHeight / 2);
    rect.setAttribute('width', badgeWidth);
    rect.setAttribute('height', badgeHeight);
    
    text.setAttribute('x', mid.x);
    text.setAttribute('y', mid.y);
  }
}

/**
 * Update all persistent edge curves (called when nodes are translated)
 */
function updateConnections() {
  edges.forEach(edge => {
    renderEdgeDOM(edge);
  });
}

/**
 * Event handling system
 */
viewport.addEventListener('pointerdown', (e) => {
  if (e.target.closest('.hud-panel')) return;

  // Node Selection Trigger
  const clickedNode = e.target.closest('.node');
  if (clickedNode) {
    selectNode(clickedNode.id);
  } else {
    selectNode(null);
  }

  // 1. Check if clicked on an Output Port to pull connection wire
  const portOutput = e.target.closest('.port.output');
  if (portOutput && e.button === 0) {
    const nodeEl = portOutput.closest('.node');
    
    dragWire.active = true;
    dragWire.sourceNodeId = nodeEl.id;
    dragWire.sourcePortId = portOutput.getAttribute('data-port-id');
    dragWire.sourcePortEl = portOutput;
    
    viewport.setPointerCapture(e.pointerId);
    
    // Draw initial zero-length wire at port coordinate
    const start = getPortWorldCoords(portOutput);
    draftWire.setAttribute('d', calculateBezierPath(start.x, start.y, start.x, start.y));
    draftWire.style.display = 'block';
    
    e.stopPropagation();
    return;
  }

  // 2. Check if clicked on Node Header to drag node
  const nodeHeader = e.target.closest('.node-header');
  if (nodeHeader && e.button === 0) {
    const nodeEl = nodeHeader.closest('.node');
    draggedNodeId = nodeEl.id;
    isDraggingNode = true;
    
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    
    viewport.setPointerCapture(e.pointerId);
    e.stopPropagation();
    return;
  }

  // 3. Otherwise, pan the canvas background
  if (e.button === 0 || e.button === 1) {
    isPanning = true;
    startX = e.clientX - camera.x;
    startY = e.clientY - camera.y;
    viewport.setPointerCapture(e.pointerId);
    viewport.style.cursor = 'grabbing';
  }
});

viewport.addEventListener('pointermove', (e) => {
  // Case A: Dragging a Connection Wire
  if (dragWire.active && dragWire.sourcePortEl) {
    const viewportRect = viewport.getBoundingClientRect();
    
    // Translate cursor position to workspace coordinate system
    const mouseX = (e.clientX - viewportRect.left - camera.x) / camera.zoom;
    const mouseY = (e.clientY - viewportRect.top - camera.y) / camera.zoom;
    
    const start = getPortWorldCoords(dragWire.sourcePortEl);
    draftWire.setAttribute('d', calculateBezierPath(start.x, start.y, mouseX, mouseY));
    
    // Check if cursor is hovering over a valid input port (not on same node)
    document.querySelectorAll('.port.input').forEach(p => p.classList.remove('highlight-hover'));
    
    const elementUnderCursor = document.elementFromPoint(e.clientX, e.clientY);
    const targetPort = elementUnderCursor ? elementUnderCursor.closest('.port.input') : null;
    
    if (targetPort) {
      const targetNode = targetPort.closest('.node');
      if (targetNode && targetNode.id !== dragWire.sourceNodeId) {
        targetPort.classList.add('highlight-hover');
      }
    }
    return;
  }

  // Case B: Dragging a Node
  if (isDraggingNode && draggedNodeId) {
    const node = nodes.get(draggedNodeId);
    if (node) {
      const dx = (e.clientX - lastPointerX) / camera.zoom;
      const dy = (e.clientY - lastPointerY) / camera.zoom;
      
      node.x += dx;
      node.y += dy;
      
      const nodeEl = document.getElementById(draggedNodeId);
      if (nodeEl) {
        nodeEl.style.left = `${node.x}px`;
        nodeEl.style.top = `${node.y}px`;
      }
      updateConnections();
    }
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    return;
  }

  // Case C: Panning the canvas
  if (isPanning) {
    camera.x = e.clientX - startX;
    camera.y = e.clientY - startY;
    updateTransform();
    updateConnections(); // Needed as getPortWorldCoords reads screen bounds which change during pans
  }
});

viewport.addEventListener('pointerup', (e) => {
  // Case A: Releasing Connection Wire
  if (dragWire.active) {
    const elementUnderCursor = document.elementFromPoint(e.clientX, e.clientY);
    const targetPort = elementUnderCursor ? elementUnderCursor.closest('.port.input') : null;
    
    if (targetPort) {
      const targetNode = targetPort.closest('.node');
      
      // Enforce connecting output to different node input
      if (targetNode && targetNode.id !== dragWire.sourceNodeId) {
        // Cycle Detection check
        if (hasPath(targetNode.id, dragWire.sourceNodeId)) {
          showToast('Error: Connection rejected! Circular dependencies are not allowed.', 'error');
        } else {
          const targetPortId = targetPort.getAttribute('data-port-id');
          
          // Verify input port doesn't already have an incoming connection
          let alreadyConnected = false;
          edges.forEach(edge => {
            if (edge.targetNodeId === targetNode.id && edge.targetPortId === targetPortId) {
              alreadyConnected = true;
            }
          });
          
          if (alreadyConnected) {
            showToast('Port already connected! An input can only accept one connection.', 'error');
          } else {
            const edgeId = `edge-${dragWire.sourceNodeId}-${dragWire.sourcePortId}-${targetNode.id}-${targetPortId}`;
            
            // Prevent duplicate wires
            if (!edges.has(edgeId)) {
              const newEdge = new EdgeModel(
                edgeId,
                dragWire.sourceNodeId,
                dragWire.sourcePortId,
                targetNode.id,
                targetPortId
              );
              edges.set(edgeId, newEdge);
              renderEdgeDOM(newEdge);
              showToast('Connection established', 'success');
            }
          }
        }
      }
    }
    
    // Clear draft states
    dragWire.active = false;
    dragWire.sourceNodeId = null;
    dragWire.sourcePortId = null;
    dragWire.sourcePortEl = null;
    
    draftWire.style.display = 'none';
    document.querySelectorAll('.port.input').forEach(p => p.classList.remove('highlight-hover'));
    viewport.releasePointerCapture(e.pointerId);
    return;
  }

  // Case B: Releasing Node drag
  if (isDraggingNode) {
    isDraggingNode = false;
    draggedNodeId = null;
    viewport.releasePointerCapture(e.pointerId);
  }

  // Case C: Releasing Panning drag
  if (isPanning) {
    isPanning = false;
    viewport.releasePointerCapture(e.pointerId);
    viewport.style.cursor = '';
  }
});

viewport.addEventListener('pointercancel', (e) => {
  dragWire.active = false;
  draftWire.style.display = 'none';
  document.querySelectorAll('.port.input').forEach(p => p.classList.remove('highlight-hover'));
  
  isDraggingNode = false;
  draggedNodeId = null;
  isPanning = false;
  viewport.style.cursor = '';
});

/**
 * Zoom to Pointer mechanism
 */
viewport.addEventListener('wheel', (e) => {
  e.preventDefault();
  
  const rect = viewport.getBoundingClientRect();
  const mouseX = e.clientX - rect.left;
  const mouseY = e.clientY - rect.top;
  
  const oldZoom = camera.zoom;
  let newZoom;
  if (e.deltaY < 0) {
    newZoom = oldZoom * (1 + ZOOM_SPEED);
  } else {
    newZoom = oldZoom / (1 + ZOOM_SPEED);
  }
  
  newZoom = Math.max(MIN_ZOOM, Math.min(newZoom, MAX_ZOOM));
  
  camera.x = mouseX - (newZoom / oldZoom) * (mouseX - camera.x);
  camera.y = mouseY - (newZoom / oldZoom) * (mouseY - camera.y);
  camera.zoom = newZoom;
  
  updateTransform();
  updateConnections();
}, { passive: false });

/**
 * Reset view trigger
 */
btnReset.addEventListener('click', () => {
  camera.zoom = 1.0;
  camera.x = 0;
  camera.y = 0;
  
  updateTransform();
  updateConnections();
});

/**
 * UI Event Listeners for Run and Add Node
 */
btnRun.addEventListener('click', () => {
  runGraph();
});

btnAddNode.addEventListener('click', () => {
  const selectedType = selectNodeType.value;
  addNode(selectedType);
});

/**
 * Add a new node at the center of the viewport
 */
function addNode(type) {
  const id = `node-${Date.now()}`;
  const viewportRect = viewport.getBoundingClientRect();
  
  // Project viewport center to world coordinates
  const worldX = (viewportRect.width / 2 - camera.x - 110) / camera.zoom;
  const worldY = (viewportRect.height / 2 - camera.y - 75) / camera.zoom;
  
  let node = null;
  if (type === 'Number Generator') {
    node = new NodeModel(id, 'Number Generator', 'Generator', worldX, worldY, [], [{ id: 'val-out', label: 'Value' }], { value: 5 });
  } else if (type === 'Math Add') {
    node = new NodeModel(id, 'Math Add', 'Operator', worldX, worldY, [{ id: 'a-in', label: 'A' }, { id: 'b-in', label: 'B' }], [{ id: 'result-out', label: 'Result' }]);
  } else if (type === 'Math Multiply') {
    node = new NodeModel(id, 'Math Multiply', 'Operator', worldX, worldY, [{ id: 'a-in', label: 'A' }, { id: 'b-in', label: 'B' }], [{ id: 'result-out', label: 'Result' }]);
  } else if (type === 'Math Subtraction') {
    node = new NodeModel(id, 'Math Subtraction', 'Operator', worldX, worldY, [{ id: 'a-in', label: 'A' }, { id: 'b-in', label: 'B' }], [{ id: 'result-out', label: 'Result' }]);
  } else if (type === 'Math Division') {
    node = new NodeModel(id, 'Math Division', 'Operator', worldX, worldY, [{ id: 'a-in', label: 'A (Num)' }, { id: 'b-in', label: 'B (Den)' }], [{ id: 'result-out', label: 'Result' }]);
  } else if (type === 'Display Result') {
    node = new NodeModel(id, 'Display Result', 'Operator', worldX, worldY, [{ id: 'display-in', label: 'Input' }], [], { displayValue: '-' });
  }
  
  if (node) {
    nodes.set(node.id, node);
    const element = createNodeDOM(node);
    workspace.appendChild(element);
    updateConnections();
    showToast(`Added ${type}`, 'info');
  }
}

/**
 * Delete a node and all of its associated connection wires
 */
function deleteNode(nodeId) {
  if (selectedNodeId === nodeId) {
    selectedNodeId = null;
  }
  const nodeEl = document.getElementById(nodeId);
  if (nodeEl) nodeEl.remove();
  
  edges.forEach((edge, edgeId) => {
    if (edge.sourceNodeId === nodeId || edge.targetNodeId === nodeId) {
      const edgeEl = document.getElementById(edgeId);
      if (edgeEl) edgeEl.remove();
      
      const badgeEl = document.getElementById(`badge-${edgeId}`);
      if (badgeEl) badgeEl.remove();
      
      edges.delete(edgeId);
    }
  });
  
  nodes.delete(nodeId);
  showToast('Node deleted', 'info');
}

/**
 * Delete an individual connection edge
 */
function deleteEdge(edgeId) {
  const edgeEl = document.getElementById(edgeId);
  if (edgeEl) edgeEl.remove();
  
  const badgeEl = document.getElementById(`badge-${edgeId}`);
  if (badgeEl) badgeEl.remove();
  
  edges.delete(edgeId);
  showToast('Connection removed', 'info');
}

/**
 * Handle Node Selection Highlight
 */
function selectNode(nodeId) {
  if (selectedNodeId) {
    const prevEl = document.getElementById(selectedNodeId);
    if (prevEl) prevEl.classList.remove('node-selected');
  }
  
  selectedNodeId = nodeId;
  
  if (selectedNodeId) {
    const nextEl = document.getElementById(selectedNodeId);
    if (nextEl) nextEl.classList.add('node-selected');
  }
}

/**
 * Keyboard listener for node deletion
 */
window.addEventListener('keydown', (e) => {
  if ((e.key === 'Delete' || e.key === 'Backspace') && selectedNodeId) {
    const activeEl = document.activeElement;
    if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.isContentEditable)) {
      return;
    }
    deleteNode(selectedNodeId);
  }
});

/**
 * Display premium visual toast notifications
 */
function showToast(message, type = 'info') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    document.body.appendChild(container);
  }
  
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  
  container.appendChild(toast);
  
  // Animate toast entry
  setTimeout(() => toast.classList.add('show'), 10);
  
  // Animate exit
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

/**
 * Recursive Depth-First Search for cycle checking
 */
function hasPath(startNodeId, targetNodeId, visited = new Set()) {
  if (startNodeId === targetNodeId) return true;
  if (visited.has(startNodeId)) return false;
  visited.add(startNodeId);
  
  for (const edge of edges.values()) {
    if (edge.sourceNodeId === startNodeId) {
      if (hasPath(edge.targetNodeId, targetNodeId, visited)) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Kahn's Algorithm for Topological Sorting of the Directed Acyclic Graph
 */
function topologicalSort() {
  const inDegree = new Map();
  nodes.forEach((node, id) => {
    inDegree.set(id, 0);
  });
  
  edges.forEach(edge => {
    if (inDegree.has(edge.targetNodeId)) {
      inDegree.set(edge.targetNodeId, inDegree.get(edge.targetNodeId) + 1);
    }
  });
  
  const queue = [];
  inDegree.forEach((degree, id) => {
    if (degree === 0) queue.push(id);
  });
  
  const sorted = [];
  while (queue.length > 0) {
    const u = queue.shift();
    sorted.push(u);
    
    edges.forEach(edge => {
      if (edge.sourceNodeId === u) {
        const v = edge.targetNodeId;
        if (inDegree.has(v)) {
          const newDegree = inDegree.get(v) - 1;
          inDegree.set(v, newDegree);
          if (newDegree === 0) queue.push(v);
        }
      }
    });
  }
  return sorted;
}

/**
 * Execution Engine: Topologically sorts graph and runs evaluation
 */
function runGraph() {
  const sortedIds = topologicalSort();
  const portValues = new Map(); // key: 'nodeId:portId', value: numeric value
  
  try {
    sortedIds.forEach(nodeId => {
      const node = nodes.get(nodeId);
      if (!node) return;
      
      // Resolve incoming connections
      const inputVals = {};
      node.inputs.forEach(input => {
        let incomingEdge = null;
        edges.forEach(edge => {
          if (edge.targetNodeId === nodeId && edge.targetPortId === input.id) {
            incomingEdge = edge;
          }
        });
        
        if (incomingEdge) {
          const sourceKey = `${incomingEdge.sourceNodeId}:${incomingEdge.sourcePortId}`;
          inputVals[input.id] = portValues.get(sourceKey) || 0;
        } else {
          inputVals[input.id] = 0; // Default to 0 if not connected
        }
      });
      
      // Evaluate based on operation type
      if (node.name === 'Number Generator') {
        const val = node.properties.value !== undefined ? node.properties.value : 0;
        portValues.set(`${nodeId}:val-out`, val);
      } else if (node.name === 'Math Add') {
        const a = inputVals['a-in'] || 0;
        const b = inputVals['b-in'] || 0;
        portValues.set(`${nodeId}:result-out`, a + b);
      } else if (node.name === 'Math Multiply') {
        const a = inputVals['a-in'] || 0;
        const b = inputVals['b-in'] || 0;
        portValues.set(`${nodeId}:result-out`, a * b);
      } else if (node.name === 'Math Subtraction') {
        const a = inputVals['a-in'] || 0;
        const b = inputVals['b-in'] || 0;
        portValues.set(`${nodeId}:result-out`, a - b);
      } else if (node.name === 'Math Division') {
        const a = inputVals['a-in'] || 0;
        const b = inputVals['b-in'] || 0;
        if (b === 0) {
          showToast('Warning: Division by zero encountered! Setting output to 0.', 'error');
          portValues.set(`${nodeId}:result-out`, 0);
        } else {
          portValues.set(`${nodeId}:result-out`, a / b);
        }
      } else if (node.name === 'Display Result') {
        const val = inputVals['display-in'] || 0;
        node.properties.displayValue = val.toFixed ? val.toFixed(2).replace(/\.00$/, '') : val;
        
        const displayEl = document.getElementById(`${nodeId}-display`);
        if (displayEl) {
          displayEl.textContent = node.properties.displayValue;
          // Apply feedback glow animation
          displayEl.style.transform = 'scale(1.05)';
          displayEl.style.borderColor = 'var(--accent-green)';
          displayEl.style.boxShadow = '0 0 15px rgba(16, 185, 129, 0.3)';
          setTimeout(() => {
            displayEl.style.transform = 'scale(1)';
            displayEl.style.borderColor = 'rgba(255, 255, 255, 0.05)';
            displayEl.style.boxShadow = 'none';
          }, 300);
        }
      }
    });

    // Update connection badges with values flowing through them
    edges.forEach((edge, edgeId) => {
      const sourceKey = `${edge.sourceNodeId}:${edge.sourcePortId}`;
      if (portValues.has(sourceKey)) {
        const val = portValues.get(sourceKey);
        const textVal = val.toFixed ? val.toFixed(2).replace(/\.00$/, '') : String(val);
        
        const badgeEl = document.getElementById(`badge-${edgeId}`);
        if (badgeEl) {
          const text = badgeEl.querySelector('text');
          const rect = badgeEl.querySelector('rect');
          if (text && rect) {
            text.textContent = textVal;
            
            const charCount = textVal.length;
            const badgeWidth = Math.max(36, charCount * 7.5 + 16);
            
            const textX = parseFloat(text.getAttribute('x'));
            rect.setAttribute('x', textX - badgeWidth / 2);
            rect.setAttribute('width', badgeWidth);
          }
        }
      }
    });
    
    showToast('Graph executed successfully!', 'success');
  } catch (err) {
    showToast(`Execution error: ${err.message}`, 'error');
  }
}

// Run Setup
initNodes();
updateTransform();

// Render starting links once DOM sizing layout is drawn
window.addEventListener('load', () => {
  updateConnections();
});
setTimeout(updateConnections, 100);
