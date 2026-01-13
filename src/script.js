// Scene setup
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0a0a);
scene.fog = new THREE.Fog(0x0a0a0a, 20, 100);

// Camera setup
const camera = new THREE.PerspectiveCamera(
    45, // Changed from 75 to 45 degrees (closer to 50mm lens on full frame)
    window.innerWidth / window.innerHeight, 
    0.1, 
    1000
);
camera.position.set(15, 10, 15);
camera.lookAt(0, 0, 0);

// Renderer setup
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
document.getElementById('canvas-container').appendChild(renderer.domElement);

// Lighting
const ambientLight = new THREE.AmbientLight(0x404040);
scene.add(ambientLight);

const directionalLight = new THREE.DirectionalLight(0xffffff, 0.5);
directionalLight.position.set(10, 10, 10);
scene.add(directionalLight);

const pointLight = new THREE.PointLight(0x00ffff, 1, 100);
pointLight.position.set(0, 10, 0);
scene.add(pointLight);

// Grid
const gridHelper = new THREE.GridHelper(30, 30, 0x00ff00, 0x003300);
gridHelper.position.y = -0.01; // Slightly lower to prevent z-fighting
scene.add(gridHelper);

// Axes
const axesHelper = new THREE.AxesHelper(15);
axesHelper.position.y = 0.01; // Slightly raise to prevent z-fighting
scene.add(axesHelper);

// Axis labels
const axisLabels = new THREE.Group();

// Create label sprites
function createTextSprite(text, color) {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    canvas.width = 64;
    canvas.height = 64;
    
    // No background - fully transparent
    context.clearRect(0, 0, canvas.width, canvas.height);
    
    // Add text shadow for visibility
    context.font = 'Bold 32px Arial';
    context.shadowColor = '#000000';
    context.shadowBlur = 4;
    context.fillStyle = color;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(text, canvas.width / 2, canvas.height / 2);
    
    const texture = new THREE.CanvasTexture(canvas);
    const material = new THREE.SpriteMaterial({ 
        map: texture,
        transparent: true,
        depthTest: true,
        depthWrite: false,
        sizeAttenuation: true
    });
    const sprite = new THREE.Sprite(material);
    sprite.scale.set(1, 1, 1);
    return sprite;
}

// X-axis label (red) - horizontal right
const xLabel = createTextSprite('X', '#ff0000');
xLabel.position.set(16, 0, 0);
axisLabels.add(xLabel);

// Y-axis label (green) - vertical up
const yLabel = createTextSprite('Y', '#00ff00');
yLabel.position.set(0, 16, 0);
axisLabels.add(yLabel);

// Z-axis label (blue) - horizontal forward/back
const zLabel = createTextSprite('Z', '#0000ff');
zLabel.position.set(0, 0, 16);
axisLabels.add(zLabel);

scene.add(axisLabels);

// Leading sphere
const sphereGeometry = new THREE.SphereGeometry(0.3, 32, 16);
const sphereMaterial = new THREE.MeshPhongMaterial({
    color: 0x00ff00,
    emissive: 0x00ff00,
    emissiveIntensity: 0.5,
    shininess: 100
});
const sphere = new THREE.Mesh(sphereGeometry, sphereMaterial);
scene.add(sphere);

// Ghost path
let ghostPath = null;

// Trail setup
let trail = [];
let trailObject = null;
let maxTrailLength = 2000;
let updateTrailNextFrame = false;

// Animation variables
let t = 0;
let animationSpeed = 1.0;
let isPaused = false;
let autoRotate = false;
let autoRotateSpeed = 0;
let autoRotateStartTime = 0;

// Preset curves
const curvePresets = {
    sphericalHelix: {
        x: "5 * Math.cos(Math.PI*t/2) * Math.sin(0.02 * Math.PI*t)",
        y: "5 * Math.sin(Math.PI*t/2) * Math.sin(0.02 * Math.PI*t)",
        z: "5 * Math.cos(0.02 * Math.PI*t)"
    },
    lissajous: {
        x: "8 * Math.sin(t)",
        y: "6 * Math.sin(1.5 * t + Math.PI/4)",
        z: "4 * Math.cos(0.5 * t)"
    },
    figure8: {
        x: "8 * Math.sin(t)",
        y: "4 * Math.sin(2 * t)",
        z: "0"
    },
    torusKnot: {
        x: "(2 + Math.cos(3*t)) * Math.cos(2*t) * 3",
        y: "Math.sin(3*t) * 3",
        z: "(2 + Math.cos(3*t)) * Math.sin(2*t) * 3"
    },
    spiral: {
        x: "5 * Math.cos(t)",
        y: "t * 0.5",
        z: "5 * Math.sin(t)"
    },
    trefoil: {
        x: "Math.sin(t) + 2 * Math.sin(2*t)",
        y: "Math.cos(t) - 2 * Math.cos(2*t)",
        z: "-Math.sin(3*t)"
    },
    viviani: {
        x: "4 * (1 + Math.cos(t))",
        y: "4 * Math.sin(t)",
        z: "8 * Math.sin(t/2)"
    },
    butterfly: {
        x: "Math.sin(t) * (Math.exp(Math.cos(t)) - 2*Math.cos(4*t) - Math.pow(Math.sin(t/12), 5)) * 3",
        y: "Math.cos(t) * (Math.exp(Math.cos(t)) - 2*Math.cos(4*t) - Math.pow(Math.sin(t/12), 5)) * 3",
        z: "Math.sin(t) * 2"
    }
};

// Coordinate functions
let xFunction = (t) => 5 * Math.cos(Math.PI*t/2) * Math.sin(0.02 * Math.PI*t);
let yFunction = (t) => 5 * Math.sin(Math.PI*t/2) * Math.sin(0.02 * Math.PI*t);
let zFunction = (t) => 5 * Math.cos(0.02 * Math.PI*t);

// Parse function from string - treat empty as 0
function parseFunction(funcStr) {
    try {
        if (!funcStr || funcStr.trim() === '') {
            return (t) => 0;
        }
        // Create a safe function evaluator
        return new Function('t', 'Math', `return ${funcStr}`);
    } catch (e) {
        console.error('Invalid function:', e);
        return (t) => 0;
    }
}

// Update coordinate functions
function updateFunctions() {
    const xStr = document.getElementById('xFunc').value;
    const yStr = document.getElementById('yFunc').value;
    const zStr = document.getElementById('zFunc').value;
    
    xFunction = (t) => {
        try {
            return parseFunction(xStr)(t, Math);
        } catch (e) {
            return 0;
        }
    };
    
    yFunction = (t) => {
        try {
            return parseFunction(yStr)(t, Math);
        } catch (e) {
            return 0;
        }
    };
    
    zFunction = (t) => {
        try {
            return parseFunction(zStr)(t, Math);
        } catch (e) {
            return 0;
        }
    };
    
    clearTrail();
    updateGhostPath();
}

// Create ghost path
function updateGhostPath() {
    // Remove existing ghost path
    if (ghostPath) {
        scene.remove(ghostPath);
        if (ghostPath.geometry) ghostPath.geometry.dispose();
        if (ghostPath.material) ghostPath.material.dispose();
        ghostPath = null;
    }
    
    if (!document.getElementById('showGhost').checked) return;
    
    // Simple approach: show the path from current t to t+30
    // This gives a better "look ahead" preview showing more of the pattern
    const ghostPoints = [];
    const steps = 300;
    const lookAhead = 30; // Show 30 time units ahead for better pattern preview
    
    for (let i = 0; i <= steps; i++) {
        // Start from current time and look ahead
        const gt = t + (i / steps) * lookAhead;
        try {
            const x = xFunction(gt);
            const y = yFunction(gt);
            const z = zFunction(gt);
            if (isFinite(x) && isFinite(y) && isFinite(z)) {
                ghostPoints.push(new THREE.Vector3(x, y, z));
            }
        } catch (e) {
            // Skip invalid points
        }
    }
    
    if (ghostPoints.length > 1) {
        const geometry = new THREE.BufferGeometry().setFromPoints(ghostPoints);
        const material = new THREE.LineDashedMaterial({
            color: 0x6699ff, // Brighter blue
            linewidth: 1,
            scale: 1,
            dashSize: 0.2,
            gapSize: 0.1,
            transparent: true,
            opacity: 0.35 // More visible
        });
        
        ghostPath = new THREE.Line(geometry, material);
        ghostPath.computeLineDistances();
        scene.add(ghostPath);
    }
}

// Create trail geometry
function createTrail() {
    if (trailObject) {
        scene.remove(trailObject);
        
        // Clean up groups first
        if (trailObject.type === 'Group') {
            trailObject.traverse((child) => {
                if (child !== trailObject) {
                    if (child.geometry) child.geometry.dispose();
                    if (child.material) {
                        if (Array.isArray(child.material)) {
                            child.material.forEach(mat => mat.dispose());
                        } else {
                            child.material.dispose();
                        }
                    }
                }
            });
        } else {
            // Clean up single mesh
            if (trailObject.geometry) trailObject.geometry.dispose();
            if (trailObject.material) {
                if (Array.isArray(trailObject.material)) {
                    trailObject.material.forEach(mat => mat.dispose());
                } else {
                    trailObject.material.dispose();
                }
            }
        }
        trailObject = null;
    }
    
    const style = document.getElementById('trailStyle').value;
    const thickness = parseFloat(document.getElementById('trailThickness').value);
    const taper = parseFloat(document.getElementById('trailTaper').value);
    
    if (trail.length < 2) return;
    
    switch(style) {
        case 'tube':
            createTubeTrail(thickness, taper);
            break;
        case 'line':
            createLineTrail();
            break;
        case 'ribbon':
            createRibbonTrail(thickness);
            break;
        case 'dots':
            createDotsTrail(thickness, taper);
            break;
    }
}

function createTubeTrail(thickness, taper) {
    try {
        // Reduce segment count for better performance
        const curve = new THREE.CatmullRomCurve3(trail.map(p => p.clone()));
        const segments = Math.min(trail.length, 200); // Reduced from trail.length * 2
        const points = curve.getPoints(segments);
        
        const geometry = new THREE.BufferGeometry();
        const vertices = [];
        const colors = [];
        const indices = [];
        const radialSegments = 16;
        
        // Create vertices for each ring along the curve
        for (let i = 0; i < points.length; i++) {
            const t = i / (points.length - 1);
            // Apply taper: thick at end (newest), thin at start (oldest)
            const currentRadius = thickness * (1 - taper * (1 - t) * 0.95);
            const point = points[i];
            
            // Calculate tangent
            let tangent;
            if (i === 0) {
                tangent = new THREE.Vector3().subVectors(points[1], point).normalize();
            } else if (i === points.length - 1) {
                tangent = new THREE.Vector3().subVectors(point, points[i - 1]).normalize();
            } else {
                tangent = new THREE.Vector3().subVectors(points[i + 1], points[i - 1]).normalize();
            }
            
            // Use a consistent reference frame to prevent twisting
            const up = new THREE.Vector3(0, 1, 0);
            const binormal = new THREE.Vector3().crossVectors(tangent, up).normalize();
            
            // If tangent is parallel to up, use a different reference
            if (binormal.length() < 0.001) {
                const right = new THREE.Vector3(1, 0, 0);
                binormal.crossVectors(tangent, right).normalize();
            }
            
            const normal = new THREE.Vector3().crossVectors(binormal, tangent).normalize();
            
            // Create ring vertices
            for (let j = 0; j < radialSegments; j++) {
                const angle = (j / radialSegments) * Math.PI * 2;
                const cos = Math.cos(angle);
                const sin = Math.sin(angle);
                
                const x = point.x + currentRadius * (cos * normal.x + sin * binormal.x);
                const y = point.y + currentRadius * (cos * normal.y + sin * binormal.y);
                const z = point.z + currentRadius * (cos * normal.z + sin * binormal.z);
                
                vertices.push(x, y, z);
                
                // Color gradient
                const color = new THREE.Color().setHSL(t * 0.3, 1, 0.5);
                colors.push(color.r, color.g, color.b);
            }
        }
        
        // Create faces between rings
        for (let i = 0; i < points.length - 1; i++) {
            for (let j = 0; j < radialSegments; j++) {
                const a = i * radialSegments + j;
                const b = i * radialSegments + ((j + 1) % radialSegments);
                const c = (i + 1) * radialSegments + j;
                const d = (i + 1) * radialSegments + ((j + 1) % radialSegments);
                
                indices.push(a, c, b);
                indices.push(b, c, d);
            }
        }
        
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        geometry.setIndex(indices);
        geometry.computeVertexNormals();
        
        const material = new THREE.MeshPhongMaterial({
            vertexColors: true,
            emissive: 0x00ffff,
            emissiveIntensity: 0.1,
            shininess: 100,
            transparent: true,
            opacity: 0.8,
            side: THREE.FrontSide
        });
        
        trailObject = new THREE.Mesh(geometry, material);
        scene.add(trailObject);
    } catch (error) {
        console.error('Error creating tube trail:', error);
        // Fallback to line trail
        createLineTrail();
    }
}

function createLineTrail() {
    const geometry = new THREE.BufferGeometry().setFromPoints(trail);
    
    // Add vertex colors for gradient
    const colors = [];
    for (let i = 0; i < trail.length; i++) {
        const t = i / (trail.length - 1);
        const color = new THREE.Color().setHSL(t * 0.3, 1, 0.5);
        colors.push(color.r, color.g, color.b);
    }
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    
    const material = new THREE.LineBasicMaterial({
        vertexColors: true,
        linewidth: 2,
        transparent: true,
        opacity: 0.8
    });
    
    trailObject = new THREE.Line(geometry, material);
    scene.add(trailObject);
}

function createRibbonTrail(thickness) {
    if (trail.length < 3) return;
    
    const geometry = new THREE.BufferGeometry();
    const vertices = [];
    const colors = [];
    const indices = [];
    
    // Get taper value
    const taper = parseFloat(document.getElementById('trailTaper').value);
    
    for (let i = 0; i < trail.length; i++) {
        const current = trail[i];
        const prev = i > 0 ? trail[i - 1] : current;
        const next = i < trail.length - 1 ? trail[i + 1] : current;
        
        const t = i / (trail.length - 1);
        // Apply taper: thick at end (newest), thin at start (oldest)
        const currentThickness = thickness * (1 - taper * (1 - t) * 0.95);
        
        const direction = new THREE.Vector3().subVectors(next, prev).normalize();
        const perpendicular = new THREE.Vector3(-direction.y, direction.x, 0).normalize().multiplyScalar(currentThickness);
        
        vertices.push(
            current.x - perpendicular.x, current.y - perpendicular.y, current.z - perpendicular.z,
            current.x + perpendicular.x, current.y + perpendicular.y, current.z + perpendicular.z
        );
        
        const color = new THREE.Color().setHSL(t * 0.3, 1, 0.5);
        colors.push(color.r, color.g, color.b, color.r, color.g, color.b);
        
        if (i < trail.length - 1) {
            const base = i * 2;
            indices.push(base, base + 1, base + 2);
            indices.push(base + 1, base + 3, base + 2);
        }
    }
    
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    
    const material = new THREE.MeshBasicMaterial({
        vertexColors: true,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.7
    });
    
    trailObject = new THREE.Mesh(geometry, material);
    scene.add(trailObject);
}

function createDotsTrail(thickness, taper) {
    const group = new THREE.Group();
    // Adjust skip interval based on trail length to avoid clumping
    const maxDots = 100;
    const skipInterval = Math.max(1, Math.ceil(trail.length / maxDots));
    
    // Start from the beginning to ensure even distribution
    for (let i = 0; i < trail.length; i += skipInterval) {
        const t = i / Math.max(1, trail.length - 1); // Avoid division by zero
        // Apply taper - thick at end (newest), thin at start (oldest)
        const radius = thickness * (1 - taper * (1 - t) * 0.95);
        
        const dotGeometry = new THREE.SphereGeometry(radius, 8, 6);
        const color = new THREE.Color().setHSL(t * 0.3, 1, 0.5);
        const dotMaterial = new THREE.MeshPhongMaterial({
            color: color,
            emissive: color,
            emissiveIntensity: 0.3
        });
        
        const dot = new THREE.Mesh(dotGeometry, dotMaterial);
        dot.position.copy(trail[i]);
        group.add(dot);
    }
    
    trailObject = group;
    scene.add(trailObject);
}

function clearTrail() {
    trail = [];
    if (trailObject) {
        scene.remove(trailObject);
        
        // Clean up groups first
        if (trailObject.type === 'Group') {
            trailObject.traverse((child) => {
                if (child !== trailObject) {
                    if (child.geometry) child.geometry.dispose();
                    if (child.material) {
                        if (Array.isArray(child.material)) {
                            child.material.forEach(mat => mat.dispose());
                        } else {
                            child.material.dispose();
                        }
                    }
                }
            });
        } else {
            // Clean up single mesh
            if (trailObject.geometry) trailObject.geometry.dispose();
            if (trailObject.material) {
                if (Array.isArray(trailObject.material)) {
                    trailObject.material.forEach(mat => mat.dispose());
                } else {
                    trailObject.material.dispose();
                }
            }
        }
        trailObject = null;
    }
}

// Maya-style camera controls
let mouseButton = -1; // 0: left, 1: middle, 2: right
let mouseX = 0, mouseY = 0;
let cameraTarget = new THREE.Vector3(0, 0, 0);
let cameraSpherical = new THREE.Spherical(25, Math.PI / 2.5, Math.PI / 4);

function updateCameraPosition() {
    camera.position.setFromSpherical(cameraSpherical);
    camera.position.add(cameraTarget);
    camera.lookAt(cameraTarget);
}

// Prevent context menu on right click
renderer.domElement.addEventListener('contextmenu', (e) => {
    e.preventDefault();
});

renderer.domElement.addEventListener('mousedown', (e) => {
    mouseButton = e.button;
    mouseX = e.clientX;
    mouseY = e.clientY;
    
    // Update cursor
    if (mouseButton === 0) { // Rotate
        renderer.domElement.style.cursor = 'grabbing';
    } else if (mouseButton === 1) { // Pan
        renderer.domElement.style.cursor = 'move';
    } else if (mouseButton === 2) { // Zoom
        renderer.domElement.style.cursor = 'ns-resize';
    }
});

renderer.domElement.addEventListener('mouseup', () => {
    mouseButton = -1;
    renderer.domElement.style.cursor = 'grab';
});

renderer.domElement.addEventListener('mouseleave', () => {
    mouseButton = -1;
    renderer.domElement.style.cursor = 'grab';
});

renderer.domElement.addEventListener('mousemove', (e) => {
    if (mouseButton === -1) return;
    
    const deltaX = e.clientX - mouseX;
    const deltaY = e.clientY - mouseY;
    
    if (mouseButton === 0) { // Left button - Rotate (tumble)
        // Maya-style rotation: FIXED horizontal direction
        cameraSpherical.theta -= deltaX * 0.01; // Changed back to minus for correct direction
        cameraSpherical.phi = Math.max(0.1, Math.min(Math.PI - 0.1, cameraSpherical.phi - deltaY * 0.01));
        updateCameraPosition();
    } else if (mouseButton === 1) { // Middle button - Pan (track)
        const distance = cameraSpherical.radius;
        const panSpeed = distance * 0.002;
        
        // Calculate pan vectors based on camera orientation
        const forward = new THREE.Vector3();
        const right = new THREE.Vector3();
        const up = new THREE.Vector3();
        
        camera.getWorldDirection(forward);
        right.setFromMatrixColumn(camera.matrix, 0);
        up.setFromMatrixColumn(camera.matrix, 1);
        
        // Maya-style pan: move in screen space
        cameraTarget.add(right.multiplyScalar(-deltaX * panSpeed));
        cameraTarget.add(up.multiplyScalar(deltaY * panSpeed));
        
        updateCameraPosition();
    } else if (mouseButton === 2) { // Right button - Zoom (dolly)
        // Maya-style zoom: drag up = zoom in, drag down = zoom out
        cameraSpherical.radius = Math.max(5, Math.min(100, cameraSpherical.radius * (1 - deltaY * 0.01)));
        updateCameraPosition();
    }
    
    mouseX = e.clientX;
    mouseY = e.clientY;
});

// Scroll wheel zoom
renderer.domElement.addEventListener('wheel', (e) => {
    e.preventDefault();
    cameraSpherical.radius = Math.max(5, Math.min(100, cameraSpherical.radius * (1 + e.deltaY * 0.001)));
    updateCameraPosition();
});

// Control panel events
document.getElementById('curvePresets').addEventListener('change', (e) => {
    const preset = e.target.value;
    if (preset !== 'custom' && curvePresets[preset]) {
        document.getElementById('xFunc').value = curvePresets[preset].x;
        document.getElementById('yFunc').value = curvePresets[preset].y;
        document.getElementById('zFunc').value = curvePresets[preset].z;
        t = 0;
        updateFunctions();
    }
});

document.getElementById('xFunc').addEventListener('input', () => {
    document.getElementById('curvePresets').value = 'custom';
    updateFunctions();
});
document.getElementById('yFunc').addEventListener('input', () => {
    document.getElementById('curvePresets').value = 'custom';
    updateFunctions();
});
document.getElementById('zFunc').addEventListener('input', () => {
    document.getElementById('curvePresets').value = 'custom';
    updateFunctions();
});

document.getElementById('animSpeed').addEventListener('input', (e) => {
    animationSpeed = parseFloat(e.target.value);
    document.getElementById('speedValue').textContent = animationSpeed.toFixed(1);
});

document.getElementById('trailLength').addEventListener('input', (e) => {
    maxTrailLength = parseInt(e.target.value);
    document.getElementById('trailValue').textContent = maxTrailLength;
    // Trim trail if it's too long
    if (trail.length > maxTrailLength) {
        trail = trail.slice(-maxTrailLength);
        updateTrailNextFrame = true;
    }
});

document.getElementById('trailStyle').addEventListener('change', () => {
    updateTrailNextFrame = true;
});

document.getElementById('trailThickness').addEventListener('input', (e) => {
    document.getElementById('thicknessValue').textContent = parseFloat(e.target.value).toFixed(2);
    updateTrailNextFrame = true;
});

document.getElementById('trailTaper').addEventListener('input', (e) => {
    document.getElementById('taperValue').textContent = parseFloat(e.target.value).toFixed(2);
    updateTrailNextFrame = true;
});

document.getElementById('showGrid').addEventListener('change', (e) => {
    gridHelper.visible = e.target.checked;
});

document.getElementById('showAxes').addEventListener('change', (e) => {
    axesHelper.visible = e.target.checked;
    axisLabels.visible = e.target.checked;
});

document.getElementById('showSphere').addEventListener('change', (e) => {
    sphere.visible = e.target.checked;
});

document.getElementById('showInfo').addEventListener('change', (e) => {
    const showInfo = e.target.checked;
    document.getElementById('info').classList.toggle('hidden', !showInfo);
    document.getElementById('cameraInfo').classList.toggle('hidden', !showInfo);
});

document.getElementById('showGhost').addEventListener('change', (e) => {
    updateGhostPath();
});

document.getElementById('autoRotate').addEventListener('change', (e) => {
    autoRotate = e.target.checked;
    if (autoRotate) {
        autoRotateStartTime = performance.now();
        autoRotateSpeed = 0;
    }
});

document.getElementById('crtEffect').addEventListener('change', (e) => {
    crtEnabled = e.target.checked;
    if (!crtOverlay) {
        crtOverlay = document.getElementById('crt-overlay');
    }
    if (crtOverlay) {
        if (crtEnabled) {
            crtOverlay.classList.add('active');
        } else {
            crtOverlay.classList.remove('active');
        }
    }
});

document.getElementById('resetBtn').addEventListener('click', () => {
    t = 0;
    clearTrail();
});

document.getElementById('pauseBtn').addEventListener('click', () => {
    isPaused = !isPaused;
    document.getElementById('pauseBtn').textContent = isPaused ? 'Play' : 'Pause';
});

document.getElementById('clearBtn').addEventListener('click', clearTrail);

// Camera view presets
document.getElementById('view3d').addEventListener('click', () => {
    cameraSpherical.set(25, Math.PI / 2.5, Math.PI / 4);
    cameraTarget.set(0, 0, 0);
    updateCameraPosition();
});

document.getElementById('viewFront').addEventListener('click', () => {
    cameraSpherical.set(25, Math.PI / 2, 0);
    cameraTarget.set(0, 0, 0);
    updateCameraPosition();
});

document.getElementById('viewTop').addEventListener('click', () => {
    cameraSpherical.set(25, 0.1, 0);
    cameraTarget.set(0, 0, 0);
    updateCameraPosition();
});

document.getElementById('viewSide').addEventListener('click', () => {
    cameraSpherical.set(25, Math.PI / 2, Math.PI / 2);
    cameraTarget.set(0, 0, 0);
    updateCameraPosition();
});

// Help modal
document.getElementById('helpBtn').addEventListener('click', () => {
    document.getElementById('helpModal').style.display = 'flex';
});

document.getElementById('closeHelp').addEventListener('click', () => {
    document.getElementById('helpModal').style.display = 'none';
});

document.getElementById('helpModal').addEventListener('click', (e) => {
    if (e.target === document.getElementById('helpModal')) {
        document.getElementById('helpModal').style.display = 'none';
    }
});

// CRT Effect Toggle
let crtEnabled = false;
let crtOverlay = null;

function toggleCRT() {
    crtEnabled = !crtEnabled;
    if (!crtOverlay) {
        crtOverlay = document.getElementById('crt-overlay');
    }
    if (crtOverlay) {
        if (crtEnabled) {
            crtOverlay.classList.add('active');
        } else {
            crtOverlay.classList.remove('active');
        }
    }
    // Sync checkbox state
    const checkbox = document.getElementById('crtEffect');
    if (checkbox) checkbox.checked = crtEnabled;
}

// Keyboard controls
document.addEventListener('keydown', (e) => {
    // Escape key to close help
    if (e.key === 'Escape' && document.getElementById('helpModal').style.display === 'flex') {
        document.getElementById('helpModal').style.display = 'none';
    }
    
    // Shift+C to toggle CRT effect
    if (e.shiftKey && e.code === 'KeyC') {
        e.preventDefault();
        toggleCRT();
    }
});

// Animation loop
let lastTime = performance.now();
let frameCount = 0;
let fpsTime = 0;
let trailUpdateCounter = 0;

function animate() {
    requestAnimationFrame(animate);
    
    const currentTime = performance.now();
    const deltaTime = (currentTime - lastTime) / 1000;
    lastTime = currentTime;
    
    // FPS calculation
    frameCount++;
    fpsTime += deltaTime;
    if (fpsTime >= 1) {
        document.getElementById('fps').textContent = Math.round(frameCount / fpsTime);
        frameCount = 0;
        fpsTime = 0;
    }
    
    if (!isPaused) {
        t += deltaTime * animationSpeed;
        
        // Calculate position using standard math coordinates
        const x = xFunction(t);
        const y = yFunction(t);
        const z = zFunction(t);
        
        // Right-handed Y-up coordinate system (standard 3D graphics)
        // X = X (horizontal right)
        // Y = Y (vertical up)
        // Z = Z (horizontal forward/back)
        sphere.position.set(x, y, z);
        
        // Update trail with the same coordinate mapping
        const newPoint = new THREE.Vector3(x, y, z);
        trail.push(newPoint);
        
        // Limit trail length
        if (trail.length > maxTrailLength) {
            trail.shift();
        }
        
        // Update trail visualization (reduce frequency for performance)
        trailUpdateCounter++;
        // Only update trail visual every few frames for heavy styles
        const style = document.getElementById('trailStyle').value;
        const updateInterval = style === 'tube' ? 5 : (style === 'dots' ? 3 : 1);
        
        if (trailUpdateCounter >= updateInterval || updateTrailNextFrame) {
            if (trail.length > 1) {
                createTrail();
            }
            trailUpdateCounter = 0;
            updateTrailNextFrame = false;
        }
        
        // Update info display with actual coordinates
        document.getElementById('tValue').textContent = t.toFixed(2);
        document.getElementById('posX').textContent = x.toFixed(2);
        document.getElementById('posY').textContent = y.toFixed(2);
        document.getElementById('posZ').textContent = z.toFixed(2);
        document.getElementById('camX').textContent = camera.position.x.toFixed(2);
        document.getElementById('camY').textContent = camera.position.y.toFixed(2);
        document.getElementById('camZ').textContent = camera.position.z.toFixed(2);
        document.getElementById('trailPoints').textContent = trail.length;
        
        // Update ghost path to follow current time
        if (document.getElementById('showGhost').checked) {
            updateGhostPath();
        }
    }
    
    // Auto-rotate camera with ease-out on start
    if (autoRotate) {
        const elapsed = (currentTime - autoRotateStartTime) / 1000;
        const easeOutDuration = 2.0;
        const targetSpeed = 0.002;
        
        if (elapsed < easeOutDuration) {
            const t = elapsed / easeOutDuration;
            autoRotateSpeed = targetSpeed * (1 - Math.pow(1 - t, 3));
        } else {
            autoRotateSpeed = targetSpeed;
        }
        
        cameraSpherical.theta += autoRotateSpeed;
        updateCameraPosition();
    }
    
    renderer.render(scene, camera);
}

// Handle window resize
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// Initialize camera position
updateCameraPosition();

// Initialize ghost path
updateGhostPath();

// Start animation
animate();