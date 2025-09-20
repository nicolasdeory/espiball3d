var express = require("express");
var app = express();
var http = require('http').Server(app);
var io = require('socket.io').listen(http, { 'pingTimeout': 4000, 'pingInterval': 2000 });
var CANNON = require('cannon');
app.use(express.static(__dirname + '/assets'));
app.use(express.static(__dirname + '/public'));
app.get('/', function (req, res)
{
    res.sendFile(__dirname + '/index.html');
});

const port = process.env.PORT || 3000;
http.listen(port, function ()
{
    console.log(`Server started on port ${port}. Version 1.2`);
});

var socketids = [];
var players = [];
var playercolliders = [];
initCannon();

io.on('connection', function (socket)
{
    socketids.push(socket.id);
    var playerIndex = socketids.indexOf(socket.id);
    var pos = getSpawnPoint();
    player = {
        position: pos,
        id: socket.id,
        armrot: null,
        rotation: null
    }
    players.push(player);
    io.sockets.emit('players_update', players);
    socket.emit('spawn', player.position);
    var nx = 50, ny = 8, nz = 50, sx = 0.5, sy = 0.5, sz = 0.5;
    var mass = 0, radius = 1.3;
    playerColliderShape = new CANNON.Sphere(radius);
    playerCollider = new CANNON.Body({ mass: 5, material: ballMaterial, type: CANNON.Body.KINEMATIC });
    playerCollider.addShape(playerColliderShape);
    //playerCollider.position.set(nx*sx*0.5,ny*sy+radius*2,nz*sz*0.5);
    playerCollider.position.set(player.position.x, player.position.y, player.position.z);
    //playerCollider.linearDamping = 0.9;
    playercolliders.push(playerCollider);
    world.add(playerCollider);
    console.log("Spawned player (id " + socket.id + ") in " + players[playerIndex].position.x + " " + players[playerIndex].position.y + " " + players[playerIndex].position.z);
    data = {
        index: playerIndex,
        position: player.position,
        armrot: null,
        rotation: null
    }
    io.sockets.emit('players_positionupdate', data);
    socket.on('positionupdate', function (plydata)
    {
        playerIndex = socketids.indexOf(socket.id);
        players[playerIndex].position.x = plydata.position.x;
        players[playerIndex].position.y = plydata.position.y;
        players[playerIndex].position.z = plydata.position.z;
        players[playerIndex].rotation = plydata.rotation;
        players[playerIndex].armrot = plydata.armrot;
        /*playercolliders[playerIndex].position.x = plydata.position.x;
        playercolliders[playerIndex].position.y = plydata.position.y;
        playercolliders[playerIndex].position.z = plydata.position.z;    */
        playercolliders[playerIndex].position.copy(plydata.position);
        data = {
            index: playerIndex,
            position: plydata.position,
            rotation: plydata.rotation,
            armrot: plydata.armrot
        }
        io.sockets.emit('players_positionupdate', data)
    });

    impulse = 200;
    socket.on('shot', function (data)
    {
        if (data != null && !ballCoolingDown)
        {
            cannonImpulse = new CANNON.Vec3(data.x * impulse, data.y * impulse, data.z * impulse);
            ball.applyImpulse(cannonImpulse, ball.position);
        } else
        {
            playerIndex = socketids.indexOf(socket.id);
            var sound = {
                pos: players[playerIndex].position,
                id: socket.id
            }
            io.sockets.emit('player_shot', sound)
        }

    });

    socket.on('disconnect', function ()
    {
        console.log("Player disconnected with ID " + socket.id);
        var i = socketids.indexOf(socket.id);
        players.splice(i, 1);
        socketids.splice(i, 1);
        world.removeBody(playercolliders[i]);
        playercolliders.splice(i, 1);
        io.sockets.emit('players_update', players);
    });



});

function getSpawnPoint()
{
    spawn = {
        x: getRandomInt(-3, 12),
        y: 1,
        z: getRandomInt(-5, 5)
    }
    return spawn;
}

function getRandomInt(min, max)
{
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

var ball;

function initCannon()
{
    world = new CANNON.World();
    world.quatNormalizeSkip = 0;
    world.quatNormalizeFast = false;

    var solver = new CANNON.GSSolver();

    world.defaultContactMaterial.contactEquationStiffness = 1e9;
    world.defaultContactMaterial.contactEquationRelaxation = 4;

    solver.iterations = 7;
    solver.tolerance = 0.1;
    var split = false; // USE SPLIT SOLVER OR NOT
    if (split)
        world.solver = new CANNON.SplitSolver(solver);
    else
        world.solver = solver;

    world.gravity.set(0, -50, 0);
    world.broadphase = new CANNON.NaiveBroadphase();
    world.broadphase.useBoundingBoxes = true;

    physicsMaterial = new CANNON.Material("slipperyMaterial");
    physicsMaterial.friction = 2.4;
    /*var physicsContactMaterial = new CANNON.ContactMaterial(physicsMaterial,
        physicsMaterial);
    world.addContactMaterial(physicsContactMaterial);*/

    ballMaterial = new CANNON.Material("ballMaterial");
    //ballMaterial = new CANNON.Material("ballMaterial");
    var physicsContactMaterial = new CANNON.ContactMaterial(ballMaterial,
        physicsMaterial, { restitution: 0.65, friction: 9.9 });
    // We must add the contact materials to the world
    world.addContactMaterial(physicsContactMaterial);

    createBoundaries();
    CreateGoals();
    var mass = 5, radius = 1;
    ballShapex = new CANNON.Sphere(radius);
    ball = new CANNON.Body({ mass: mass, shape: ballShapex, material: ballMaterial });
    ball.position.set(0, 1, 0);
    world.add(ball);
    //impulse = 2200;

}

function createBoundaries()
{
    // Create a plane
    var groundShape = new CANNON.Plane();
    groundBody = new CANNON.Body({ mass: 0, material: physicsMaterial });
    groundBody.addShape(groundShape);
    groundBody.quaternion.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), -Math.PI / 2);
    groundBody.position.set(0, 0, 0);
    world.add(groundBody);
    for (let i = 0; i < 7; i++)
    {
        if (i > 4)
        {
            ph_wallShape = new CANNON.Box(new CANNON.Vec3(30, 10, 1));
        } else
        {
            ph_wallShape = new CANNON.Box(new CANNON.Vec3(35, 35, 1));
        }

        ph_wall = new CANNON.Body({ mass: 0, material: physicsMaterial });
        ph_wall.addShape(ph_wallShape);

        switch (i)
        {
            case 0:
                ph_wall.position.set(0, 7, -15);
                break;
            case 1:
                ph_wall.position.set(15, 7, 0);
                ph_wall.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), Math.PI / 2);
                break;
            case 2:
                ph_wall.position.set(0, 7, 15);
                break;
            case 3:
                ph_wall.position.set(-15, 7, 0);
                ph_wall.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), Math.PI / 2);
                break;
            case 4:
                ph_wall.position.set(0, 15, 0);
                ph_wall.quaternion.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), Math.PI / 2);
                break;
            case 5:
                ph_wall.quaternion.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), -Math.PI / 3);
                ph_wall.position.set(0, 0, -11);
                break;
            case 6:
                ph_wall.position.set(0, 0, 11);
                ph_wall.quaternion.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), Math.PI / 3);
                break;
        }
        world.add(ph_wall);
    }
}

var removeBall;
var ballCoolingDown = false;
var goalTracks = 15; // Goal track count

function CreateGoals()
{
    var goalArray = [];
    for (let i = 0; i < 2; i++)
    {
        var goalShape = new CANNON.Box(new CANNON.Vec3(1, 4, 6));
        //var ph_goalShape = new CANNON.Box(new CANNON.Vec3(30,10,1));
        ph_goal = new CANNON.Body({ mass: 0 });
        ph_goal.addShape(goalShape);

        //ph_wall = new CANNON.Body({ mass: 0, material: physicsMaterial });
        //ph_wall.addShape(ph_wallShape);

        switch (i)
        {
            case 0:
                ph_goal.position.set(14, 3, 0);
                break;
            case 1:
                ph_goal.position.set(-14, 3, 0);
                //ph_wall.quaternion.setFromAxisAngle(new CANNON.Vec3(0,1,0),Math.PI/2);
                break;
        }

        ph_goal.addEventListener("collide", function (e)
        {
            //if (!alreadyGoaled) {
            //if (e.body.mass == ball.mass) {
            for (let i = 0; i < goalss.length; i++)
            {
                if (ball.position.distanceTo(goalss[i].position) < 5)
                {
                    if (!ballCoolingDown)
                    {
                        console.log("Goal!");
                        //setTimeout(reenableBall, 1000);
                        //ballenabled = false;
                        //alreadyGoaled = true;
                        removeBall = true;
                        ballCoolingDown = true;
                        ball = null;
                        var mass = 5, radius = 1;
                        ballShapex = new CANNON.Sphere(radius);
                        ball = new CANNON.Body({ mass: mass, shape: ballShapex, material: ballMaterial });
                        ball.position.set(0, 9, 10);
                        ball.velocity.set(0, 0, getRandomInt(-30, -0));
                        io.sockets.emit('goal', getRandomInt(1, goalTracks));
                        setTimeout(recreateBall, 9000);
                    }
                }
            }
        });

        goalArray.push(ph_goal);
        world.add(ph_goal);
    }
    this.goalss = goalArray;
}

function recreateBall()
{
    ballCoolingDown = false;
    world.add(ball);
}
tickspeed = 1 / 120;
setInterval(tick, 1000 * tickspeed);
/*setInterval(function() {
    cannonImpulse = new CANNON.Vec3(1110, 200, 740);
    ball.applyImpulse(cannonImpulse, ball.position);
},3000);*/
var balldata;
function tick()
{
    world.step(tickspeed);
    if (removeBall)
    {
        world.removeBody(ball);
        removeBall = false;
    }
    balldata = {
        position: ball.position,
        rotation: ball.quaternion
    }
    io.sockets.emit('ball_update', balldata);
    /*if(!ballenabled) {
        ball.velocity.set(0,0,0);
    }*/

    // TODO: Merge players_update and players_positionupdate?
}
