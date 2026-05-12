class MindMap {
    constructor() {
        this.nodes = [];
        this.links = [];
        
        // State
        this.selectedNodeId = null;
        this.isDraggingNode = false;
        this.draggedNodeId = null;
        this.pan = { x: 0, y: 0 };
        this.zoom = 1;
        this.isPanning = false;
        this.lastMousePos = { x: 0, y: 0 };

        // DOM Elements
        this.canvasContainer = document.getElementById('canvas-container');
        this.nodesLayer = document.getElementById('nodes-layer');
        this.svgLayer = document.getElementById('svg-layer');
        this.colorPicker = document.getElementById('color-picker');
        this.zoomLabel = document.getElementById('zoom-level');

        this.init();
    }

    init() {
        this.setupEventListeners();
        
        // Create root node
        this.addNode(window.innerWidth / 2, window.innerHeight / 2, "Principal", "var(--node-color-1)", true);
        this.render();
    }

    resetMap() {
        this.nodes = [];
        this.links = [];
        this.pan = { x: 0, y: 0 };
        this.zoom = 1;
        if (this.zoomLabel) this.zoomLabel.textContent = "100%";
        this.clearSelection();
        this.hideColorPicker();
        this.addNode(window.innerWidth / 2, window.innerHeight / 2, "Principal", "var(--node-color-1)", true);
        this.render();
    }

    generateId() {
        return '_' + Math.random().toString(36).substr(2, 9);
    }

    addNode(x, y, text = "Nodo", color = "var(--node-color-1)", isMain = false) {
        const id = this.generateId();
        this.nodes.push({ id, x, y, text, color, isMain });
        return id;
    }

    addLink(sourceId, targetId) {
        this.links.push({ source: sourceId, target: targetId });
    }

    getNode(id) {
        return this.nodes.find(n => n.id === id);
    }

    setupEventListeners() {
        // Panning Canvas
        this.canvasContainer.addEventListener('mousedown', (e) => {
            if (e.target === this.canvasContainer || e.target === this.svgLayer) {
                this.isPanning = true;
                this.lastMousePos = { x: e.clientX, y: e.clientY };
                this.hideColorPicker();
                this.clearSelection();
            }
        });

        window.addEventListener('mousemove', (e) => {
            if (this.isPanning) {
                const dx = e.clientX - this.lastMousePos.x;
                const dy = e.clientY - this.lastMousePos.y;
                this.pan.x += dx;
                this.pan.y += dy;
                this.lastMousePos = { x: e.clientX, y: e.clientY };
                this.render();
            }

            if (this.isDraggingNode && this.draggedNodeId) {
                const node = this.getNode(this.draggedNodeId);
                if (node) {
                    node.x += e.movementX / this.zoom;
                    node.y += e.movementY / this.zoom;
                    this.renderNodes();
                    this.renderLinks();
                }
            }
        });

        window.addEventListener('mouseup', () => {
            this.isPanning = false;
            this.isDraggingNode = false;
            this.draggedNodeId = null;
        });

        // Prevent context menu
        this.canvasContainer.addEventListener('contextmenu', e => e.preventDefault());

        // Buttons
        document.getElementById('btn-new').addEventListener('click', () => {
            if (confirm("¿Estás seguro de que deseas borrar todo el mapa mental actual? No podrás recuperar la información si no la has exportado.")) {
                this.resetMap();
            }
        });
        document.getElementById('btn-add-main').addEventListener('click', () => {
            const centerX = (window.innerWidth / 2 - this.pan.x) / this.zoom;
            const centerY = (window.innerHeight / 2 - this.pan.y) / this.zoom;
            this.addNode(centerX, centerY, "Principal", "var(--node-color-2)", true);
            this.render();
        });
        document.getElementById('btn-export').addEventListener('click', () => this.exportJSON());
        document.getElementById('input-import').addEventListener('change', (e) => this.importJSON(e));

        // Theme toggle
        document.getElementById('theme-toggle').addEventListener('click', () => {
            document.body.classList.toggle('light-mode');
        });

        // Color Picker Setup
        document.querySelectorAll('.color-option').forEach(opt => {
            opt.addEventListener('click', (e) => {
                if (this.selectedNodeId) {
                    const node = this.getNode(this.selectedNodeId);
                    if (node) {
                        node.color = e.target.dataset.color;
                        this.renderNodes();
                        this.hideColorPicker();
                    }
                }
            });
        });

        // Zoom functionality
        this.canvasContainer.addEventListener('wheel', (e) => {
            e.preventDefault();
            const zoomDelta = e.deltaY > 0 ? -0.1 : 0.1;
            const newZoom = Math.min(Math.max(0.2, this.zoom + zoomDelta), 3);
            
            const mouseX = e.clientX;
            const mouseY = e.clientY;
            
            const x = (mouseX - this.pan.x) / this.zoom;
            const y = (mouseY - this.pan.y) / this.zoom;
            
            this.pan.x = mouseX - x * newZoom;
            this.pan.y = mouseY - y * newZoom;
            
            this.setZoom(newZoom);
        });

        document.getElementById('btn-zoom-in').addEventListener('click', () => this.zoomByCenter(0.1));
        document.getElementById('btn-zoom-out').addEventListener('click', () => this.zoomByCenter(-0.1));
    }

    setZoom(newZoom) {
        this.zoom = newZoom;
        if (this.zoomLabel) {
            this.zoomLabel.textContent = `${Math.round(this.zoom * 100)}%`;
        }
        this.render();
    }

    zoomByCenter(zoomDelta) {
        const newZoom = Math.min(Math.max(0.2, this.zoom + zoomDelta), 3);
        const centerX = window.innerWidth / 2;
        const centerY = window.innerHeight / 2;
        const x = (centerX - this.pan.x) / this.zoom;
        const y = (centerY - this.pan.y) / this.zoom;
        this.pan.x = centerX - x * newZoom;
        this.pan.y = centerY - y * newZoom;
        this.setZoom(newZoom);
    }

    clearSelection() {
        this.selectedNodeId = null;
        document.querySelectorAll('.mind-node').forEach(n => n.classList.remove('selected'));
    }

    selectNode(id, element) {
        this.clearSelection();
        this.selectedNodeId = id;
        element.classList.add('selected');
        
        // Show color picker above node
        const node = this.getNode(id);
        const cp = this.colorPicker;
        cp.classList.remove('hidden');
        cp.style.left = `${this.pan.x + node.x * this.zoom}px`;
        cp.style.top = `${this.pan.y + node.y * this.zoom - 50}px`;
    }

    hideColorPicker() {
        this.colorPicker.classList.add('hidden');
    }

    handleNodeContextMenu(e, id) {
        e.preventDefault();
        e.stopPropagation();
        
        const parentNode = this.getNode(id);
        if (!parentNode) return;

        // Offset new node slightly
        const newX = parentNode.x + 200;
        const newY = parentNode.y + (Math.random() * 100 - 50); // Slight random vertical offset
        
        const newColor = this.getRandomColor();
        const newId = this.addNode(newX, newY, "Nodo", newColor, false);
        this.addLink(id, newId);
        
        this.render();
    }

    getRandomColor() {
        const colors = [
            "var(--node-color-1)", "var(--node-color-2)", 
            "var(--node-color-3)", "var(--node-color-4)", "var(--node-color-5)"
        ];
        return colors[Math.floor(Math.random() * colors.length)];
    }

    render() {
        // Apply pan and zoom transform
        this.nodesLayer.style.transform = `translate(${this.pan.x}px, ${this.pan.y}px) scale(${this.zoom})`;
        this.renderNodes();
        this.renderLinks();
    }

    renderNodes() {
        this.nodesLayer.innerHTML = '';
        
        this.nodes.forEach(node => {
            const el = document.createElement('div');
            el.className = `mind-node ${node.isMain ? 'main-node' : ''} ${this.selectedNodeId === node.id ? 'selected' : ''}`;
            el.style.left = `${node.x}px`;
            el.style.top = `${node.y}px`;
            el.style.backgroundColor = node.color;
            el.style.transform = 'translate(-50%, -50%)'; // Center origin

            // Input for editing
            const input = document.createElement('input');
            input.value = node.text;
            input.addEventListener('input', (e) => {
                node.text = e.target.value;
            });
            el.appendChild(input);

            // Drag handling
            el.addEventListener('mousedown', (e) => {
                e.stopPropagation(); // Prevent panning
                this.isDraggingNode = true;
                this.draggedNodeId = node.id;
                this.selectNode(node.id, el);
            });

            // Right click to add child
            el.addEventListener('contextmenu', (e) => this.handleNodeContextMenu(e, node.id));

            this.nodesLayer.appendChild(el);
        });
    }

    renderLinks() {
        let svgContent = `<g transform="translate(${this.pan.x}, ${this.pan.y}) scale(${this.zoom})">`;
        
        this.links.forEach(link => {
            const sourceNode = this.getNode(link.source);
            const targetNode = this.getNode(link.target);
            
            if (sourceNode && targetNode) {
                // Bezier curve path
                const x1 = sourceNode.x;
                const y1 = sourceNode.y;
                const x2 = targetNode.x;
                const y2 = targetNode.y;
                
                // Curve logic: horizontal bezier
                const dx = Math.abs(x2 - x1) * 0.5;
                const path = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
                
                svgContent += `<path class="link-line" d="${path}" />`;
            }
        });
        
        svgContent += '</g>';
        this.svgLayer.innerHTML = svgContent;
    }

    exportJSON() {
        const data = {
            nodes: this.nodes,
            links: this.links,
            pan: this.pan,
            zoom: this.zoom
        };
        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(data));
        const anchor = document.createElement('a');
        anchor.setAttribute("href", dataStr);
        anchor.setAttribute("download", "mindmap.json");
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
    }

    importJSON(e) {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const data = JSON.parse(event.target.result);
                this.nodes = data.nodes || [];
                this.links = data.links || [];
                this.pan = data.pan || { x: 0, y: 0 };
                this.zoom = data.zoom || 1;
                if (this.zoomLabel) this.zoomLabel.textContent = `${Math.round(this.zoom * 100)}%`;
                this.clearSelection();
                this.hideColorPicker();
                this.render();
            } catch (err) {
                alert("Error cargando el archivo JSON");
            }
        };
        reader.readAsText(file);
    }
}

// Initialize on load
document.addEventListener('DOMContentLoaded', () => {
    new MindMap();
});
