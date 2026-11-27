const canvas = document.getElementById('gameCanvas');

/** @type {WebGL2RenderingContext} */
const gl = initWebGL(canvas);


// --- SHADER SETUP ---
const vertexShaderSource = `#version 300 es
    precision mediump float;

    in vec3 aPosition;

    void main() {
        gl_Position = vec4(aPosition, 1.0);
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


// --- GEOMETRY INITIALISATION ---
// set geometry here

class Obj {
    constructor(x, y, z) {
        this.position = {x: x, y: y, z: z};
        this.rotation = 0;
    }
}

class Health {
    constructor(maxHealth) {
        this.maxHealth = maxHealth;
        this.value = this.maxHealth;
    }
}

class Entity extends Obj {
    constructor(x, y, z, maxHealth) {
        super(x, y, z);
        this.health = new Health(maxHealth);
    }
}

class GeomPointer {
    constructor(ownerObj, segments, colour) {
        this.ownerObj = ownerObj;
        this.mesh = this.createPointerGeometery(segments)
        this.colour = colour;
    }

    createPointerGeometery(segments) {
        const verticies = [0, 0, 0];
        const indicies = [];

        for (let i=0; i<=segments; i++) {
            const angle = (i/segments) * Math.PI * 2;
            verticies.push(Math.cos(angle) * this.ownerObj.radius, Math.sin(angle) * this.ownerObj.radius, 0)
        }

        for (let i=1; i<=segments; i++) {
            indicies.push(0, i, i+1);
        }

        return createMesh(gl, verticies, indicies, positionAttribute);
    }
}

// ent (circle with arrow)
class Player extends Entity {
    constructor(startx, starty) {
        super(startx, starty, 0, 100);
        this.radius = 0.1
        this.geo = new GeomPointer(this, 10, [0.0, 1.0, 0.0, 1.0])
    }
}

const player = new Player(0.0, 0.0)

// --- RENDER HELPERS ---
// set uniforms here
function setUniforms(colour) {
}

//  --- DRAW FUNCTIONS ---
function drawMesh(mesh, colour) {
    gl.uniform4fv(colourLocation, colour);

    gl.bindVertexArray(mesh.vao);
    gl.drawElements(gl.TRIANGLES, mesh.indexCount, gl.UNSIGNED_SHORT, 0);
    gl.bindVertexArray(null);
}


// --- CORE LOOP FUNCTIONS ---
function processInput(timestamp) 
{

}

function update(timestamp)
{

}

function render() 
{
    gl.clearColor(0.9, 0.9, 0.9, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    drawMesh(player.geo.mesh, player.geo.colour);
}

// --- MAIN LOOP ---
function gameLoop(timestamp) {
    processInput(timestamp);
    update(timestamp);
    render();
    requestAnimationFrame(gameLoop);
}


// --- EXECUTION ---
requestAnimationFrame(gameLoop);