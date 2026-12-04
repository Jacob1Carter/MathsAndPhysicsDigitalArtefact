const canvas = document.getElementById('gameCanvas');

if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error("Canvas element not found")
}

/** @type {WebGL2RenderingContext} */
const gl = initWebGL(canvas);

let previousTimestamp = 0;

// --- SHADER SETUP ---
const vertexShaderSource = `#version 300 es
    precision mediump float;

    in vec3 aPosition;

    uniform float uRotation;
    uniform vec2 uPosition;

    void main() {
        float c = cos(uRotation);
        float s = sin(uRotation);

        vec2 rotated = vec2(
            c * aPosition.x - s * aPosition.y,
            s * aPosition.x + c * aPosition.y
        );

        gl_Position = vec4(rotated + uPosition, aPosition.z, 1.0);
    }
`;

const fragmentShaderSource = `#version 300 es
    precision mediump float;
    uniform vec4 uColour;
    out vec4 fragColour;

    void main() {
        fragColour = uColour;
    }
`;


const shaderProgram = createProgram(gl, vertexShaderSource, fragmentShaderSource);
gl.useProgram(shaderProgram);

// getUniformLocation from GPU variables
const positionAttribute = gl.getAttribLocation(shaderProgram, 'aPosition');
const colourLocation = gl.getUniformLocation(shaderProgram, "uColour");
const mouseLocation = gl.getUniformLocation(shaderProgram, "mouse");
const rotationLocation = gl.getUniformLocation(shaderProgram, "uRotation");
const positionLocation =  gl.getUniformLocation(shaderProgram, "uPosition");

// --- INPUTS ---

const mouse = { x:0, y:0 };
const keys = {
    "w": false,
    "a": false,
    "s": false,
    "d": false
}

// --- GEOMETRY INITIALISATION ---
// set geometry here

class Obj {
    constructor(x, y, z) {
        this.position = {x: x, y: y, z: z};
        this.rotation = 0;
    }

    getFacingVector() {
        return {x: -Math.sin(this.rotation), y: Math.cos(this.rotation)}
    }

    // finds the dot product of two objects
    getDotProduct(otherObj) {
        const thisFacingV = this.getFacingVector();
        const otherFacingV = otherObj.getFacingVector();
        return (thisFacingV.x * otherFacingV.x) + (thisFacingV.y * otherFacingV.y);
    }

    // finds the dot product of this object, and this object's relation to a target object
    getTargetDotProduct(targetObj) {
        const targetDirV = {
            x : targetObj.position.x - this.position.x,
            y : targetObj.position.y - this.position.y
        }
        const targetDirVLength = Math.sqrt(targetDirV.x * targetDirV.x + targetDirV.y * targetDirV.y);
        const unitTargetV = {
            x : targetDirV.x / targetDirVLength,
            y : targetDirV.y / targetDirVLength
        }

        const thisFacingV = this.getFacingVector();

        return (thisFacingV.x * unitTargetV.x) + (thisFacingV.y * unitTargetV.y);
    }
}

class Health {
    constructor(maxHealth) {
        this.maxHealth = maxHealth;
        this.value = this.maxHealth;
    }
}

class Entity extends Obj {
    constructor(x, y, z, maxHealth, radius, moveSpeed) {
        super(x, y, z);
        this.health = new Health(maxHealth);
        this.radius = radius;
        this.moveSpeed = moveSpeed
    }
}

class PointerGeom {
    constructor(ownerObj, segments, colour, arrowLength) {
        this.ownerObj = ownerObj;
        this.colour = colour;
        this.mesh = this.createPointerMesh(segments, arrowLength);
    }

    createPointerMesh(segments, arrowLength) {
        const radius = this.ownerObj.radius
        const verticies = [0, 0, 0];
        const indicies = [];

        // generate cirlce
        for (let i=0; i<=segments; i++) {
            const angle = (i/segments) * Math.PI * 2;
            verticies.push(Math.cos(angle) * radius, Math.sin(angle) * radius, 0.0)
        }

        for (let i=1; i<=segments; i++) {
            indicies.push(0, i, i+1);
        }

        // generate arrow
        const facingVector = this.ownerObj.getFacingVector();

        const tipDistance = radius + arrowLength;

        // find tangents for smooth arrow
        const alongFacing = radius * radius / tipDistance;
        const alongSide = radius * Math.sqrt(tipDistance * tipDistance - radius * radius) / tipDistance;

        const sideX = -facingVector.y;
        const sideY = facingVector.x;

        const point1X = alongFacing * facingVector.x + alongSide * sideX;
        const point1Y = alongFacing * facingVector.y + alongSide * sideY;
        const point2X = alongFacing * facingVector.x - alongSide * sideX;
        const point2Y = alongFacing * facingVector.y - alongSide * sideY;

        const arrowStart = verticies.length / 3;

        verticies.push(
            facingVector.x * tipDistance, facingVector.y * tipDistance, 0.0, // Arrow tip
            point1X, point1Y, 0.0,
            point2X, point2Y, 0.0
        )

        indicies.push(arrowStart, arrowStart+1, arrowStart+2);

        return createMesh(gl, verticies, indicies, positionAttribute);
    }
}

class BulletGeom { // ? UNFINISHED
    constructor(length, width, arrowLength, colour) {
        this.colour = colour;
        this.mesh = this.createBulletMesh(length, width, arrowLength);
    }

    createBulletMesh(length, width, arrowLength) {
        const verticies = [0, 0, 0];
        const indicies = [];

        // generate rectangle

        // generate arrow

        return createMesh(gl, verticies, indicies, positionAttribute);
    }
}

class Bullet extends Entity {
    constructor(startx, starty) {
        super(startx, starty, 0, 1, 0.02, 0.027);
        this.geo = new BulletGeom(this, 10, [1.0, 0.0, 0.0, 1.0], 0.025);
    }
}

class SentryEnemy extends Entity {
    constructor(startx, starty) {
        super(startx, starty, 0, 20, 0.04, 0.007);
        this.geo = new PointerGeom(this, 10, [1.0, 0.0, 0.0, 1.0], 0.025);

        this.turnAngle = 90;
        this.viewDP = 45;
        this.maxViewDist = 0.4;
        this.maxAlertTime = 1.4;
        this.alertLevel = 0.0;
    }
}

class Player extends Entity {
    constructor(startx, starty) {
        super(startx, starty, 0, 100, 0.03, 0.01);
        this.geo = new PointerGeom(this, 10, [0.0, 1.0, 0.0, 1.0], 0.025);
    }
}

const player = new Player(0.0, 0.0);
const sentryEnemy = new SentryEnemy(0.2, 0.2);

// --- RENDER HELPERS ---
// set uniforms here
function setUniforms(colour) {
}

//  --- DRAW FUNCTIONS ---
function drawEntity(entity) {
    gl.uniform4fv(colourLocation, entity.geo.colour);
    gl.uniform1f(rotationLocation, entity.rotation);
    gl.uniform2f(positionLocation, entity.position.x, entity.position.y);

    gl.bindVertexArray(entity.geo.mesh.vao);
    gl.drawElements(gl.TRIANGLES, entity.geo.mesh.indexCount, gl.UNSIGNED_SHORT, 0);
    gl.bindVertexArray(null);
}


// --- CORE LOOP FUNCTIONS ---
function processInput(deltaTime) {
    const timeScale = deltaTime / 16.666;

    // turn player to face cursor
    const targetVector = {x : mouse.x - player.position.x, y : mouse.y - player.position.y, z: 0.0};
    player.rotation = Math.atan2(-targetVector.x, targetVector.y);

    // move the player
    if (keys.ArrowUp || keys.w) player.position.y += player.moveSpeed * timeScale;
    if (keys.ArrowDown || keys.s) player.position.y -= player.moveSpeed * timeScale;
    if (keys.ArrowLeft || keys.a) player.position.x -= player.moveSpeed * timeScale;
    if (keys.ArrowRight || keys.d) player.position.x += player.moveSpeed * timeScale;
}

function update(currentTimestamp, deltaTime) {

}

function render() {
    gl.clearColor(0.1, 0.1, 0.1, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    drawEntity(sentryEnemy);
    drawEntity(player);
}

// --- MAIN LOOP ---
function gameLoop(currentTimestamp) {
    if (!previousTimestamp) previousTimestamp = currentTimestamp;
    const deltaTime = currentTimestamp - previousTimestamp;
    previousTimestamp = currentTimestamp;

    processInput(deltaTime);
    update(currentTimestamp, deltaTime);
    render();
    requestAnimationFrame(gameLoop);
}

canvas.addEventListener("pointermove", (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    
    mouse.x = x * 2 - 1;
    mouse.y = 1 - y * 2;
});

window.addEventListener("keydown", (e) => {
    if (keys.hasOwnProperty(e.key)) keys[e.key] = true;
});

window.addEventListener("keyup", (e) => {
    if (keys.hasOwnProperty(e.key)) keys[e.key] = false;
});


// --- EXECUTION ---
requestAnimationFrame(gameLoop);