
// Scene setup
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap; // default THREE.PCFShadowMap
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0xcccccc);
document.body.appendChild(renderer.domElement);

// Lighting
const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
scene.add(ambientLight);
const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
directionalLight.position.set(10, 20, 25);
directionalLight.castShadow = true;

directionalLight.shadow.mapSize.width = 1024; // default
directionalLight.shadow.mapSize.height = 1024; // default
directionalLight.shadow.camera.near = 0.5; // default
directionalLight.shadow.camera.far = 500; // default

scene.add(directionalLight);

const spotLight = new THREE.SpotLight( 0xffffff, 1.2 );
spotLight.position.set( 0, 40, -30 );
spotLight.target.position.set( 0, 0, -22 );
spotLight.castShadow = true;
spotLight.angle = Math.PI / 8;
spotLight.penumbra = 0.1;
decay = 2;

spotLight.shadow.mapSize.width = 1024;
spotLight.shadow.mapSize.height = 1024;

spotLight.shadow.camera.near = 500;
spotLight.shadow.camera.far = 4000;
spotLight.shadow.camera.fov = 30;

scene.add( spotLight );
scene.add( spotLight.target );

// Physics world
const world = new CANNON.World();
world.gravity.set(0, -9.82, 0); // m/s²

// Materials for physics
const groundMaterial = new CANNON.Material("groundMaterial");
const pinMaterial = new CANNON.Material("pinMaterial");
const ballMaterial = new CANNON.Material("ballMaterial");

const pinGroundContactMaterial = new CANNON.ContactMaterial(groundMaterial, pinMaterial, {
    friction: 0.2,
    restitution: 0.5,
});
world.addContactMaterial(pinGroundContactMaterial);

const ballGroundContactMaterial = new CANNON.ContactMaterial(groundMaterial, ballMaterial, {
    friction: 0.1,
    restitution: 0.7,
});
world.addContactMaterial(ballGroundContactMaterial);

const ballPinContactMaterial = new CANNON.ContactMaterial(ballMaterial, pinMaterial, {
    friction: 0.05,
    restitution: 0.8,
});
world.addContactMaterial(ballPinContactMaterial);


// Bowling Alley (Ground)
const alleyShape = new CANNON.Plane();
const alleyBody = new CANNON.Body({ mass: 0, material: groundMaterial });
alleyBody.addShape(alleyShape);
alleyBody.quaternion.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), -Math.PI / 2);
world.addBody(alleyBody);

const alleyGeometry = new THREE.PlaneGeometry(20, 60);
const alleyMaterial = new THREE.MeshStandardMaterial({ color: 0x8B4513, side: THREE.DoubleSide, roughness: 0.8, metalness: 0.2 });
const alley = new THREE.Mesh(alleyGeometry, alleyMaterial);
alley.rotation.x = -Math.PI / 2;
alley.receiveShadow = true;
scene.add(alley);

// Back Wall
const wallShape = new CANNON.Box(new CANNON.Vec3(20, 10, 2)); // half-width=20, half-height=10, half-depth=2
const wallBody = new CANNON.Body({
    mass: 0, // static
    position: new CANNON.Vec3(0, 10, -31), // Centered at y=10, and moved slightly further back
});
wallBody.addShape(wallShape);
wallBody.name = "wall"; // Assign a name for collision detection
world.addBody(wallBody);

const wallGeometry = new THREE.BoxGeometry(40, 20, 4); // width=40, height=20, depth=4
const wallMaterial = new THREE.MeshStandardMaterial({ color: 0x444444 });
const wallMesh = new THREE.Mesh(wallGeometry, wallMaterial);
wallMesh.position.set(0, 10, -31);
wallMesh.receiveShadow = true;
scene.add(wallMesh);


// Pins
const pins = [];
const pinBodies = [];
const pinStartPositions = [
    { x: 0, z: -18 },
    { x: -1.2, z: -20 }, { x: 1.2, z: -20 },
    { x: -2.4, z: -22 }, { x: 0, z: -22 }, { x: 2.4, z: -22 },
    { x: -3.6, z: -24 }, { x: -1.2, z: -24 }, { x: 1.2, z: -24 }, { x: 3.6, z: -24 }
];

const pinShape = new CANNON.Cylinder(0.3, 0.3, 2.5, 12);
const pinGeometry = new THREE.CylinderGeometry(0.3, 0.3, 2.5, 12);
const pinMeshMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff });

function createPin(x, y, z) {
    // Three.js mesh
    const pinMesh = new THREE.Mesh(pinGeometry, pinMeshMaterial);
    pinMesh.position.set(x, y, z);
    pinMesh.castShadow = true;
    pins.push(pinMesh);
    scene.add(pinMesh);

    // Cannon.js body
    const pinBody = new CANNON.Body({
        mass: 1.5, // kg
        position: new CANNON.Vec3(x, y, z),
        shape: pinShape,
        material: pinMaterial
    });
    pinBodies.push(pinBody);
    world.addBody(pinBody);
}

function setupPins() {
    pins.forEach(p => scene.remove(p));
    pins.length = 0;
    pinBodies.forEach(b => world.removeBody(b));
    pinBodies.length = 0;

    pinStartPositions.forEach(pos => {
        createPin(pos.x, 1.25, pos.z);
    });
}


// Ball
const ballRadius = 0.5;
const ballShape = new CANNON.Sphere(ballRadius);
const ballBody = new CANNON.Body({
    mass: 7, // kg
    position: new CANNON.Vec3(0, ballRadius, 15),
    shape: ballShape,
    material: ballMaterial
});
world.addBody(ballBody);

const ballGeometry = new THREE.SphereGeometry(ballRadius, 32, 32);
const ballMaterial3D = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.1, metalness: 0.9 });
const ball = new THREE.Mesh(ballGeometry, ballMaterial3D);
ball.castShadow = true;
scene.add(ball);


// Game State & UI
let score = 0;
let frame = 1;
let ballInPlay = false;
let pinWasHit = false;
let lastThrowTime = 0;
let isAiming = false;
let accuracyBarPosition = 0;
let accuracyBarSpeed = 5;

const scoreDisplay = document.getElementById('score');
const frameDisplay = document.getElementById('frame');
const throwButton = document.getElementById('throw-button');
const clock = new THREE.Clock();
const accuracyMeter = document.getElementById('accuracy-meter');
const accuracyBar = document.getElementById('accuracy-bar');

// Collision detection
ballBody.addEventListener('collide', (event) => {
    // If the ball hits the back wall, reset the round immediately
    if (event.body.name === "wall") {
        if (ballInPlay) {
            resetRound();
        }
        return; // Stop further checks
    }

    // Check if the body we collided with is one of the pins
    const isPin = pinBodies.some(pinBody => pinBody.id === event.body.id);
    if (isPin) {
        pinWasHit = true;
    }
});

function updateUI() {
    scoreDisplay.textContent = `Score: ${score}`;
    frameDisplay.textContent = `Frame: ${frame}`;
}

function launchBall(angle) {
    ballInPlay = true;
    throwButton.disabled = true;
    lastThrowTime = clock.getElapsedTime();
    
    const force = 350;
    ballBody.applyImpulse(
        new CANNON.Vec3(Math.sin(angle) * force, 0, -force),
        ballBody.position
    );
}

function handleThrowClick() {
    if (!ballInPlay && !isAiming) { // First click: Start aiming
        isAiming = true;
        accuracyMeter.classList.remove('hidden');
        throwButton.textContent = "Set Angle";
    } else if (isAiming) { // Second click: Launch the ball
        isAiming = false;
        
        const meterWidth = accuracyMeter.offsetWidth;
        const perfectSpotWidth = 20; // The green zone
        const goodSpotWidth = 80;    // The new orange zone
        const sweetSpotCenter = meterWidth / 2;
        const barCenter = accuracyBarPosition + (5 / 2);
        const missDistance = Math.abs(barCenter - sweetSpotCenter);
        let throwAngle = 0;

        if (missDistance <= perfectSpotWidth / 2) {
            throwAngle = 0;
        } else if (missDistance <= goodSpotWidth / 2) {
            throwAngle = (Math.random() - 0.5) * 0.1;
        } else {
            throwAngle = (accuracyBarPosition < sweetSpotCenter) ? -0.4 : 0.4;
        }

        accuracyMeter.classList.add('hidden');
        launchBall(throwAngle);
    }
}
throwButton.addEventListener('click', handleThrowClick);


// Camera
camera.position.set(0, 12, 22);
camera.lookAt(0, 0, 0);

function resetRound() {
    ballInPlay = false;
    pinWasHit = false;
    isAiming = false;
    throwButton.disabled = false;
    throwButton.textContent = "Throw";
    accuracyMeter.classList.add('hidden');

    ballBody.position.set(0, ballRadius, 15);
    ballBody.velocity.set(0, 0, 0);
    ballBody.angularVelocity.set(0, 0, 0);

    let fallenPins = 0;
    const fallenThreshold = Math.cos(Math.PI / 3);
    pinBodies.forEach(pinBody => {
        const up = new CANNON.Vec3(0, 1, 0);
        const pinUp = pinBody.quaternion.vmult(up);
        if (pinUp.dot(up) < fallenThreshold) {
            fallenPins++;
        }
    });
    score += fallenPins;

    if (frame >= 10) {
        console.log("Game Over! Final Score:", score);
        frame = 1;
        score = 0;
        roundsPlayed = 0;
    } else {
        frame++;
    }

    setupPins();
    updateUI();
}

// Animation Loop
function animate() {
    requestAnimationFrame(animate);

    const deltaTime = clock.getDelta();
    world.step(1 / 60, deltaTime, 3);

    if (isAiming) {
        accuracyBarPosition += accuracyBarSpeed;
        const meterWidth = accuracyMeter.offsetWidth;
        if (accuracyBarPosition > meterWidth || accuracyBarPosition < 0) {
            accuracyBarSpeed *= -1;
        }
        accuracyBar.style.left = accuracyBarPosition + 'px';
    }

    ball.position.copy(ballBody.position);
    ball.quaternion.copy(ballBody.quaternion);

    for (let i = 0; i < pins.length; i++) {
        pins[i].position.copy(pinBodies[i].position);
        pins[i].quaternion.copy(pinBodies[i].quaternion);
    }

    if (ballInPlay) {
        const time = clock.getElapsedTime();
        const timeSinceThrow = time - lastThrowTime;
        let shouldCheckForReset = false;

        if (pinWasHit && timeSinceThrow > 2) {
            shouldCheckForReset = true;
        }
        
        if (!pinWasHit && timeSinceThrow > 4) {
            shouldCheckForReset = true;
        }

        if (shouldCheckForReset && ballBody.velocity.lengthSquared() < 0.5) {
            resetRound();
        }
    }
    
    if (ballBody.position.y < -10) {
        if (ballInPlay) resetRound();
    }

    renderer.render(scene, camera);
}

// Initial setup
setupPins();
updateUI();
animate();

// Handle window resizing
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});
