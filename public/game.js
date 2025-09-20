var sphereShape, sphereBody, world, physicsMaterial, walls = [], balls = [], ballMeshes = [], boxes = [], boxMeshes = [], groundBody;
var lights = [];
var camera, scene, renderer;
var geometry, material, mesh;
var controls;
var clock = new THREE.Clock();
var time = Date.now();
var manager = new THREE.LoadingManager();
var textureLoader = new THREE.TextureLoader(manager);
var loader = new THREE.OBJLoader(manager);
var blocker = document.getElementById('blocker');
var instructions = document.getElementById('instructions');

var havePointerLock = 'pointerLockElement' in document || 'mozPointerLockElement' in document || 'webkitPointerLockElement' in document;


function loadAssets()
{
    createjs.Sound.addEventListener("fileload", function (evt)
    {
        console.log(evt.src + " loaded!");
    })
    createjs.Sound.registerSound("shot.mp3", "shot")
    createjs.Sound.registerSound("suuu.mp3", "suuu");
    var goalTracks = 15;
    for (let i = 1; i <= goalTracks; i++)
    {
        createjs.Sound.registerSound("goal" + i + ".mp3", "goal" + i);
    }

}
loadAssets();

if (havePointerLock)
{
    var element = document.body;
    var pointerlockchange = function (event)
    {
        if (document.pointerLockElement === element || document.mozPointerLockElement === element || document.webkitPointerLockElement === element)
        {
            controls.enabled = true;
            blocker.style.display = 'none';
        } else
        {
            controls.enabled = false;
            blocker.style.display = '-webkit-box';
            blocker.style.display = '-moz-box';
            blocker.style.display = 'box';
            instructions.style.display = '';
        }
    }
    var pointerlockerror = function (event)
    {
        instructions.style.display = '';
    }
    // Hook pointer lock state change events
    document.addEventListener('pointerlockchange', pointerlockchange, false);
    document.addEventListener('mozpointerlockchange', pointerlockchange, false);
    document.addEventListener('webkitpointerlockchange', pointerlockchange, false);

    document.addEventListener('pointerlockerror', pointerlockerror, false);
    document.addEventListener('mozpointerlockerror', pointerlockerror, false);
    document.addEventListener('webkitpointerlockerror', pointerlockerror, false);

    instructions.addEventListener('click', function (event)
    {
        instructions.style.display = 'none';
        // Ask the browser to lock the pointer
        element.requestPointerLock = element.requestPointerLock || element.mozRequestPointerLock || element.webkitRequestPointerLock;
        if (/Firefox/i.test(navigator.userAgent))
        {
            var fullscreenchange = function (event)
            {
                if (document.fullscreenElement === element || document.mozFullscreenElement === element || document.mozFullScreenElement === element)
                {
                    document.removeEventListener('fullscreenchange', fullscreenchange);
                    document.removeEventListener('mozfullscreenchange', fullscreenchange);
                    element.requestPointerLock();
                }
            }
            document.addEventListener('fullscreenchange', fullscreenchange, false);
            document.addEventListener('mozfullscreenchange', fullscreenchange, false);
            element.requestFullscreen = element.requestFullscreen || element.mozRequestFullscreen || element.mozRequestFullScreen || element.webkitRequestFullscreen;
            element.requestFullscreen();
        } else
        {
            element.requestPointerLock();
        }
    }, false);
} else
{
    instructions.innerHTML = 'Your browser doesn\'t seem to support Pointer Lock API';
}


initCannon();
init();

var ball;
var ballShapex;
var ballMaterial;
function initCannon()
{
    // Setup our world
    world = new CANNON.World();
    world.quatNormalizeSkip = 0;
    world.quatNormalizeFast = false;

    var solver = new CANNON.GSSolver();

    world.defaultContactMaterial.contactEquationStiffness = 1e9;
    world.defaultContactMaterial.contactEquationRelaxation = 4;

    solver.iterations = 7;
    solver.tolerance = 0.1;
    var split = true;
    if (split)
        world.solver = new CANNON.SplitSolver(solver);
    else
        world.solver = solver;

    world.gravity.set(0, -50, 0);
    world.broadphase = new CANNON.NaiveBroadphase();
    world.broadphase.useBoundingBoxes = true;

    // Create a slippery material (friction coefficient = 0.0)
    physicsMaterial = new CANNON.Material("slipperyMaterial");
    var physicsContactMaterial = new CANNON.ContactMaterial(physicsMaterial,
        physicsMaterial);
    world.addContactMaterial(physicsContactMaterial);

    ballMaterial = new CANNON.Material("ballMaterial");
    //ballMaterial = new CANNON.Material("ballMaterial");
    var physicsContactMaterial = new CANNON.ContactMaterial(ballMaterial,
        physicsMaterial, { restitution: 0.5, friction: 0.1 });
    // We must add the contact materials to the world
    world.addContactMaterial(physicsContactMaterial);

    var nx = 50,
        ny = 8,
        nz = 50,
        sx = 0.5,
        sy = 0.5,
        sz = 0.5;

    // Player collider
    var mass = 5, radius = 1.3;
    sphereShape = new CANNON.Sphere(radius);
    sphereBody = new CANNON.Body({ mass: mass, material: ballMaterial });
    sphereBody.addShape(sphereShape);
    sphereBody.position.set(nx * sx * 0.5, ny * sy + radius * 2, nz * sz * 0.5);
    sphereBody.linearDamping = 0.9;
    world.add(sphereBody);

    // Create a plane
    var groundShape = new CANNON.Plane();
    groundBody = new CANNON.Body({ mass: 0, material: physicsMaterial });
    groundBody.addShape(groundShape);
    groundBody.quaternion.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), -Math.PI / 2);
    groundBody.position.set(0, 0, 0);
    world.add(groundBody);

    var radius = 1;
    ballShapex = new CANNON.Sphere(radius);
    ball = new CANNON.Body({
        mass: 2,
        shape: ballShapex,
        type: CANNON.Body.KINEMATIC
    });
    ball.position.set(0, 1, 0);
    world.add(ball);

}

var sphere;
var pistolobj;
var weapon;
var explosionSprite;
function init()
{

    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0099ff)
    scene.fog = new THREE.Fog(0x000000, 0, 500);

    var ambient = new THREE.AmbientLight(0x404040);
    scene.add(ambient);

    CreateLights();
    CreateParticleSystem();

    controls = new PointerLockControls(camera, sphereBody);
    // controls.velocityFactor = 0.1;
    scene.add(controls.getObject());

    // floor
    geometry = new THREE.PlaneGeometry(300, 300, 50, 50);
    geometry.applyMatrix(new THREE.Matrix4().makeRotationX(- Math.PI / 2));

    material = new THREE.MeshPhongMaterial({ color: 0xdddddd });

    mesh = new THREE.Mesh(geometry, material);
    mesh.name = "Plane";
    mesh.position.copy(groundBody.position);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);


    // sphere
    var geometry = new THREE.SphereGeometry(1, 32, 32);
    var material = new THREE.MeshPhongMaterial({ color: 0xffffff });
    sphere = new THREE.Mesh(geometry, material);
    sphere.castShadow = true;
    sphere.position.set(0, 0, 0);
    sphere.name = "Ball";
    scene.add(sphere);

    renderer = new THREE.WebGLRenderer();
    renderer.shadowMapEnabled = true;
    renderer.shadowMapSoft = true;
    renderer.setSize(window.innerWidth, window.innerHeight);
    // create walls
    CreateWalls();
    // create goals
    CreateGoals();
    // pistol
    LoadTextures();

    loader.load(
        'pistol.obj',
        function (object)
        {
            pistolobj = object.children[0];
            pistolobj.material.map = pistolTexture;
            pistolobj.scale.set(0.05, 0.05, 0.05);
            weapon = new THREE.Object3D();
            pistolobj.position.x = -0.4;
            pistolobj.position.z = -1.5;
            pistolobj.position.y = -0.5;
            pistolobj.setRotationFromEuler(new THREE.Euler(0, Math.PI / 2, 0));
            weapon.add(pistolobj);
            controls.getObject().add(weapon);

            var explosionMat = new THREE.SpriteMaterial({ map: explosionTexture, color: 0xffffff });
            explosionSprite = new THREE.Sprite(explosionMat);
            explosionSprite.scale.set(0.7, 0.7, 0.7);
            explosionSprite.position.set(0.53, -0.08, -1.1);
            explosionSprite.visible = false;
            weapon.add(explosionSprite);
        }
    );

    var pistol;


    LoadPlayerModel();

    sphere.material.map = ballTexture;


    document.body.appendChild(renderer.domElement);

    window.addEventListener('resize', onWindowResize, false);
    window.addEventListener('click', Shoot);
}

function CreateParticleSystem()
{
    // create the particle variables
    var particleCount = 1800,
        particles = new THREE.Geometry(),
        pMaterial = new THREE.ParticleBasicMaterial({
            color: 0xFFFFFF,
            size: 2
        });

    // now create the individual particles
    for (var p = 0; p < particleCount; p++)
    {

        // create a particle with random
        // position values, -250 -> 250
        var pX = Math.random() * 10,
            pY = Math.random() * 1 + 3,
            pZ = Math.random() * 10,
            particle = new THREE.Vector3(pX, pY, pZ);

        // add it to the geometry
        particles.vertices.push(particle);
    }

    // create the particle system
    var particleSystem = new THREE.ParticleSystem(
        particles,
        pMaterial);

    // add it to the scene
    scene.add(particleSystem);
}

function CreateLights()
{

    var light1 = new THREE.PointLight(0xd3a81b, 1, 25, 2);
    light1.castShadow = true;
    light1.position.set(10, 3, 10);
    lights.push(light1);
    scene.add(light1);

    var light2 = new THREE.PointLight(0xd3a81b, 1, 25, 2);
    light2.castShadow = true;
    light2.position.set(-10, 3, -10);
    lights.push(light2);
    scene.add(light2);

    var light3 = new THREE.PointLight(0x1ac9d2, 1, 25, 2);
    light3.castShadow = true;
    light3.position.set(10, 3, -10);
    lights.push(light3);
    scene.add(light3);

    var light4 = new THREE.PointLight(0x1ac9d2, 1, 25, 2);
    light4.castShadow = true;
    light4.position.set(-10, 3, 10);
    lights.push(light4);
    scene.add(light4);

    var spotlight = new THREE.SpotLight(0xffffff);
    spotlight.decay = 2;
    spotlight.angle = 0.2;
    spotlight.penumbra = 0.6;
    spotlight.intensity = 0.5;
    spotlight.position.set(0, 15, 0);
    spotlight.castShadow = true;
    lights.push(spotlight);
    scene.add(spotlight);


}
var pistolTexture;
var explosionTexture;
var playerTexture;
var ballTexture;
function LoadTextures()
{
    ballTexture = textureLoader.load('ballTex.png');
    pistolTexture = textureLoader.load('pistol.png');
    explosionTexture = textureLoader.load('explosion.png');
    playerTexture = textureLoader.load('player.png');
}

var playermodel;
function LoadPlayerModel()
{
    loader.load('player.obj', function (object)
    { // TODO: Dont load every time
        playermodel = object.children[0];
        playermodel.material.map = playerTexture;
        playermodel.castShadow = true;
        playermodel.scale.set(0.05, 0.05, 0.05);
        loader.load('player_arm.obj', function (obj)
        {
            arm = obj.children[0];
            arm.material.map = playerTexture;
            obj.position.set(0, -20, 8);
            arm.castShadow = true;
            obj.setRotationFromEuler(new THREE.Euler(-Math.PI / 2.2, 0, Math.PI / 15));
            loader.load('pistol.obj', function (ps)
            {
                pistl = ps.children[0];
                pistl.material = new THREE.MeshPhysicalMaterial();
                pistl.material.reflectivity = 0.8;
                pistl.material.smoothness = 0;
                pistl.material.map = pistolTexture;
                pistl.castShadow = true;
                ps.position.set(0.5, -17.7, 13.5);
                ps.setRotationFromEuler(new THREE.Euler(Math.PI / 2, -Math.PI / 2, 0));
                ps.name = "Pistol";
                console.log(pistl);
                obj.add(ps);

            });
            obj.name = "Arm";
            armPivot = new THREE.Object3D();
            armPivot.add(obj);
            armPivot.name = "ArmPivot";
            armPivot.position.set(11, 27, -3);
            playermodel.add(armPivot);
        });
    });

}

function CreateWalls()
{
    var wallArr = [];
    for (let i = 0; i < 7; i++)
    {
        if (i > 4)
        {
            wallGeo = new THREE.BoxGeometry(30, 10, 1);
            ph_wallShape = new CANNON.Box(new CANNON.Vec3(30, 10, 1));
        } else
        {
            wallGeo = new THREE.BoxGeometry(35, 35, 1);
            ph_wallShape = new CANNON.Box(new CANNON.Vec3(35, 35, 1));
        }
        var wallMat = new THREE.MeshPhongMaterial({ color: 0xffffff });
        var wall = new THREE.Mesh(wallGeo, wallMat);
        wall.name = "Wall";
        wall.receiveShadow = true;

        var ph_wall = new CANNON.Body({ mass: 0, material: physicsMaterial });
        ph_wall.addShape(ph_wallShape);

        switch (i)
        {
            case 0:
                wall.position.set(0, 7, -15);
                break;
            case 1:
                wall.setRotationFromEuler(new THREE.Euler(0, Math.PI / 2, 0));
                wall.position.set(15, 7, 0);
                ph_wall.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), Math.PI / 2);
                break;
            case 2:
                wall.position.set(0, 7, 15);
                break;
            case 3:
                wall.setRotationFromEuler(new THREE.Euler(0, Math.PI / 2, 0));
                wall.position.set(-15, 7, 0);
                ph_wall.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), Math.PI / 2);
                break;
            case 4:
                wall.position.set(0, 15, 0);
                wall.setRotationFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
                ph_wall.quaternion.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), Math.PI / 2);
                break;
            case 5:
                wall.position.set(0, 0, -11);
                wall.setRotationFromEuler(new THREE.Euler(-Math.PI / 3, 0, 0));
                ph_wall.quaternion.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), -Math.PI / 3);
                break;
            case 6:
                wall.position.set(0, 0, 11);
                wall.setRotationFromEuler(new THREE.Euler(Math.PI / 3, 0, 0));
                ph_wall.quaternion.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), Math.PI / 3);
                break;
        }
        ph_wall.position.set(wall.position.x, wall.position.y, wall.position.z)

        world.add(ph_wall);
        scene.add(wall);
        wallArr.push(wall);

    }
    this.wallz = wallArr;
}

function CreateGoals()
{
    var goalArr = [];
    for (let i = 0; i < 2; i++)
    {
        var goalGeo = new THREE.BoxGeometry(1, 4, 6);
        var goalMat = new THREE.MeshPhongMaterial({ color: 0xbb2266 });
        goalMat.reflectivity = 0.8;
        var goal = new THREE.Mesh(goalGeo, goalMat);
        goal.name = "Goal";
        goal.receiveShadow = true;

        switch (i)
        {
            case 0:
                goal.position.set(14, 3, 0);
                break;
            case 1:
                goal.position.set(-14, 3, 0);
                break;
        }
        goalArr.push(goal);
        scene.add(goal);
    }
    this.goalMeshes = goalArr;
}

var raycaster = new THREE.Raycaster();

var shotTimer;
var shootTimer = 0;
var ballscale = 1;
var ballstage = 0;
var impulse = 600;
function Shoot()
{
    if (shootTimer <= 0)
    {
        var dirNormal = null;
        var alreadyShot = false;
        if (controls.enabled)
        {
            raycaster.set(camera.getWorldPosition(), camera.getWorldDirection());
            var intersects = raycaster.intersectObjects(scene.children);
            if (intersects.length > 0)
            {

                if (intersects[0].object.name == "Ball")
                {
                    ballstage += 1;
                    // ballscale -= 1/(ballstage*7); // TODO: Check if zero

                    dirNormal = camera.getWorldDirection().normalize();
                    socket.emit('shot', dirNormal);
                    alreadyShot = true;


                }
            }
            if (!alreadyShot)
            {
                socket.emit('shot', dirNormal);
            }
            shootTimer = 100;
            if (options.enableSound) { createjs.Sound.play("shot", { volume: 0.9 }); }


            document.getElementById("score").textContent = "Score: " + ballstage;
            explosionSprite.visible = true;
            shotTimer = 50;
        }
    }
}


function onWindowResize()
{
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}


/*
// Input Initialization
InputManager = {
    w: false,
    a: false,
    s: false,
    d: false
}
$(window).keydown(function(e){
    switch (e.keyCode) {
        case 87:
            InputManager.w = true;
            break;
        case 83:
            InputManager.s = true;
            break;
        case 65:
            InputManager.a = true;
            break;
        case 68:
            InputManager.d = true;
            break;    
    }
}).keyup(function(e) {
    switch (e.keyCode) {
        case 87:
            InputManager.w = false;
            break;
        case 83:
            InputManager.s = false;
            break;
        case 65:
            InputManager.a = false;
            break;
        case 68:
            InputManager.d = false;
            break;    
    }
});
*/

// --- SOCKET STUFF --- //
var socket = io();
var players = [];
var playermodels = [];
socket.on('players_update', function (data)
{

    playermodels.forEach(model =>
    {
        scene.remove(model);
    });
    playermodels = [];
    players = data;

    players.forEach(player =>
    {
        plym = playermodel.clone();
        plym.position.set(player.position.x, player.position.y, player.position.z);
        /*if(player.id == socket.id) {
            plym.visible = false;
        } else {
            plym.visible = true;
        }*/
        playermodels.push(plym);
        scene.add(plym);
    });
});

socket.on('players_positionupdate', function (data)
{
    /*players = data;
    for (let k = 0; k < players.length; k++) {
        if (players[k].id != socket.id) {
            pos = players[k].position;
            playermodels[k].position.set(pos.x, pos.y, pos.z);

        }
    }*/
    //if (players[data.index].id != socket.id) {
    /*console.log(data.index);
    console.log(data.position);*/
    //playermodels[data.index].visible = true;
    players[data.index].position = data.position;
    players[data.index].position.y = data.position.y - 1.29;
    players[data.index].rotation = data.rotation;
    players[data.index].armrot = data.armrot;
    //}
});

socket.on('spawn', function (ply)
{
    console.log("Spawned.");
    sphereBody.position.set(ply.x, ply.y, ply.z);
});

socket.on('player_shot', function (snd)
{
    if (snd.id != socket.id)
    {
        dist = controls.getObject()
            .position.distanceTo(new THREE.Vector3(snd.pos.x, snd.pos.y, snd.pos.z));
        vol = 1 / dist;
        if (vol >= 0.9) { vol = 0.9; }
        if (options.enableSound)
        {
            createjs.Sound.play("shot", { volume: vol });
        }
    }
});

socket.on('ball_update', function (balldata)
{
    ball.position.copy(balldata.position);
    ball.quaternion.copy(balldata.rotation)
})
var lookHereSpot = new THREE.Vector3(0, 0, 0);
var lookObj = new THREE.Object3D({ position: lookHereSpot });
scene.add(lookObj);
createjs.Ticker.framerate = 120;
/*var tweenLight = new createjs.Tween(lookHereSpot,{loop:true})
.to({x:-20,y:0,z:10},500)
.to({x:15,y:3,z:-5},500).addEventListener('change',function() {
    lookObj.position.copy(lookHereSpot);
});*/


lights[4].target = lookObj;
//.easing(createjs.Ease.linear);
var lightcol = { h: 0, s: 1, l: 0.6, dist: 25 }
socket.on('goal', function (songnum)
{ // TODO: Whose goal?
    if (options.enableSound)
    {
        createjs.Sound.play("suuu", { volume: 0.9 });
        createjs.Sound.play("goal" + songnum, { volume: 0.8 });
    }

    var tweenLight = new createjs.Tween(lightcol, { loop: 9 })
        .to({ h: 0.4, dist: 25 }, 500)
        .to({ h: 1, dist: 25 }, 500);
    tweenLight.addEventListener('complete', function ()
    {
        var valsToNormal1 = { h: 0, s: 1, l: 0.6, dist: 25 }; // TODO: Think of a better name
        var tweenTransToNormal1 = new createjs.Tween(valsToNormal1)
            .to({ h: 0.1277, s: 0.77, l: 0.47, dist: 25 }, 750)
        tweenTransToNormal1.addEventListener('change', function ()
        {
            lights[0].color.setHSL(valsToNormal1.h, valsToNormal1.s, valsToNormal1.l);
            lights[1].color.setHSL(valsToNormal1.h, valsToNormal1.s, valsToNormal1.l);
            lights[0].distance = valsToNormal1.dist;
            lights[1].distance = valsToNormal1.dist;
        });
        var valsToNormal2 = { h: 0, s: 1, l: 0.6, dist: 25 };
        var tweenTransToNormal2 = new createjs.Tween(valsToNormal2)
            .to({ h: 0.508, s: 0.78, l: 0.46, dist: 25 }, 750)
        tweenTransToNormal2.addEventListener('change', function ()
        {
            lights[2].color.setHSL(valsToNormal2.h, valsToNormal2.s, valsToNormal2.l);
            lights[3].color.setHSL(valsToNormal2.h, valsToNormal2.s, valsToNormal2.l);
            lights[2].distance = valsToNormal2.dist;
            lights[3].distance = valsToNormal2.dist;
        });
        /*lights[0].color.setHex(0xd3a81b);
        lights[1].color.setHex(0xd3a81b);
        lights[2].color.setHex(0x1ac9d2);
        lights[3].color.setHex(0x1ac9d2);
        lights[0].distance = lightcol.dist;
        lights[1].distance = lightcol.dist;
        lights[2].distance = lightcol.dist;
        lights[3].distance = lightcol.dist;*/
    });
    tweenLight.addEventListener('change', function ()
    {
        lights[0].color.setHSL(lightcol.h, 1, lightcol.l);
        lights[1].color.setHSL(lightcol.h, 1, lightcol.l);
        lights[2].color.setHSL(lightcol.h, 1, lightcol.l);
        lights[3].color.setHSL(lightcol.h, 1, lightcol.l);
        lights[0].distance = lightcol.dist;
        lights[1].distance = lightcol.dist;
        lights[2].distance = lightcol.dist;
        lights[3].distance = lightcol.dist;
    });



});

function getRandomInt(min, max)
{
    return Math.floor(Math.random() * (max - min + 1)) + min;
}



// -- FPS MONITOR -- //
var stats = new Stats();
stats.showPanel(0); // 0: fps, 1: ms, 2: mb
document.body.appendChild(stats.dom);

// -- MAIN LOOP -- //

var simSpeed = 1 / 120;
function render()
{

    stats.begin();

    var deltaTime = Date.now() - time;
    //deltaTime = clock.getDelta()
    world.step(simSpeed);
    //if(controls.enabled){

    // Update ball positions
    for (var i = 0; i < balls.length; i++)
    {
        ballMeshes[i].position.copy(balls[i].position);
        ballMeshes[i].quaternion.copy(balls[i].quaternion);
    }

    sphere.position.copy(ball.position);
    sphere.quaternion.copy(ball.quaternion);

    /*for (let i = 0; i < bullets.length; i++) {

        wo = bullets[i];
        po = ph_bullets[i];
        wo.position.copy(po.position);
        wo.quaternion.copy(po.quaternion);

    }*/
    if (weapon != undefined)
    {
        weapon.quaternion.copy(controls.getObject().children[0].quaternion);
    }


    if (explosionSprite != undefined && explosionSprite.visible)
    {
        shotTimer -= deltaTime;
        if (shotTimer <= 0)
        {
            shotTimer = 0;
            explosionSprite.visible = false;
        }
    }

    shootTimer -= deltaTime;
    // Send position to the server  
    playerEulerYaw = new THREE.Euler().setFromQuaternion(controls.getObject().quaternion);
    playerEulerPitch = new THREE.Euler().setFromQuaternion(controls.getPitchObject().quaternion);
    var posData = {
        position: controls.getObject().position,
        rotation: playerEulerYaw.clone(),
        armrot: playerEulerPitch.clone()
    }

    socket.emit('positionupdate', posData);

    for (let k = 0; k < players.length; k++)
    {
        pl = players[k];
        if (pl.id === socket.id)
        {
            if (playermodels[k].visible)
            {
                playermodels[k].visible = false;
            }
        } else
        {
            playermodels[k].visible = true;
        }
        playermodels[k].position.set(pl.position.x, pl.position.y, pl.position.z);
        if (pl.rotation != null && pl.armrot != null && playermodels[k].children[0] != null)
        {
            playermodels[k].setRotationFromEuler(new THREE.Euler(pl.rotation._x, pl.rotation._y + Math.PI, pl.rotation._z));
            //playermodels[k].children[0].children[0].position.set(params.x,params.y,params.z);
            playermodels[k].children[0].setRotationFromAxisAngle(axis.normalize(), pl.armrot._x);
            //playermodels[k].children[0].setRotationFromEuler(new THREE.Euler(pl.armrot._x,pl.armrot._y,pl.armrot._z));
        }

    }
    lights[4].target = sphere;
    controls.update(deltaTime);
    requestAnimationFrame(render);
    renderer.render(scene, camera);
    time = Date.now();
    stats.end();
}

// -- dat.GUI -- //
var options = { enableSound: true, ultraGraphics: true }
var updateGraphicsOption = function ()
{
    console.log(window.wallz);
    var mat;
    var goalMat;
    if (options.ultraGraphics)
    {
        mat = new THREE.MeshPhongMaterial({ color: 0xffffff });
        goalMat = new THREE.MeshPhongMaterial({ color: 0xbb2266 });
    } else
    {
        mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
        goalMat = new THREE.MeshLambertMaterial({ color: 0xbb2266 });
    }
    window.wallz.forEach(w =>
    {
        w.material = mat;
        w.material.needsUpdate = true;
    });

    window.goalMeshes.forEach(g =>
    {
        g.material = goalMat;
        g.material.needsUpdate = true;
    });
};
var axis = new THREE.Vector3(-1, 0, 0);
var gui = new dat.GUI({ height: 5 * 32 - 1 }) // DAT GUI
gui.add(options, 'enableSound')
gui.add(options, 'ultraGraphics').onFinishChange(updateGraphicsOption);

render();

