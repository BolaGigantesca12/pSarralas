let spawnPermanentAntiTankMachineGun = (loc, gameManager) => {
    let o = new Entity(loc);
    o.define("antiTankMachineGun");
    o.define({
        BODY: { FOV: 6.5 },
        AI: {
             FULL_VIEW: false,
             SKYNET: true,
             BLIND: true,
            },
        FACING_TYPE: "spinWhenIdle",
        LEVEL: 0,
        ACCEPTS_SCORE: false,
        SKILL_CAP: Array(10).fill(15),
        SKILL: Array(10).fill(15)
    });
    const controller = new ioTypes.nearestDifferentMaster(o, {}, gameManager);
    const targetMemoryDuration = 4000;
    let rememberedTarget,
        occludedAt = null;
    const isValidTarget = target => target &&
        target.health?.amount > 0 &&
        !target.isGhost &&
        targetableEntities.get(target.id) === target;
    const clearMemory = () => {
        rememberedTarget = undefined;
        occludedAt = null;
    };
    const wouldHitWall = controller.wouldHitWall.bind(controller);
    controller.wouldHitWall = target => {
        if (target !== rememberedTarget) return wouldHitWall(target);
        if (!isValidTarget(target)) {
            if (controller.targetLock === target) controller.targetLock = undefined;
            clearMemory();
            return true;
        }
        if (!wouldHitWall(target)) {
            occludedAt = null;
            return false;
        }
        const now = Date.now();
        if (occludedAt === null) occludedAt = now;
        if (now - occludedAt >= targetMemoryDuration) {
            controller.targetLock = undefined;
            clearMemory();
            return true;
        }
        return false;
    };
    const buildList = controller.buildList.bind(controller);
    controller.buildList = range => {
        if (rememberedTarget && occludedAt !== null && Date.now() - occludedAt < targetMemoryDuration && isValidTarget(rememberedTarget)) {
            return [rememberedTarget];
        }
        return buildList(range);
    };
    const think = controller.think.bind(controller);
    controller.think = input => {
        if (rememberedTarget && (
            !isValidTarget(rememberedTarget) ||
            (occludedAt !== null && Date.now() - occludedAt >= targetMemoryDuration)
        )) {
            if (controller.targetLock === rememberedTarget) {
                controller.targetLock = undefined;
                controller.tick = 100;
            }
            clearMemory();
        }
        const result = think(input);
        if (!controller.targetLock || (rememberedTarget && controller.targetLock !== rememberedTarget)) {
            clearMemory();
        }
        if (controller.targetLock && !rememberedTarget && isValidTarget(controller.targetLock)) {
            rememberedTarget = controller.targetLock;
        }
        return result;
    };
    o.controllers = [controller];
    o.team = TEAM_ENEMIES;
    o.LEVEL = 0;
    o.color.base = getTeamColor(TEAM_RED);
    o.on("dead", () => spawnPermanentAntiTankMachineGun(loc, gameManager));
};

tileClass.normal = new Tile({
    COLOR: "white",
    NAME: "Default Tile",
    INIT: (tile, room) => room.spawnableDefault.push(tile)
});
tileClass.nest = new Tile({
    COLOR: "nest",
    NAME: "Nest Tile",
    INIT: (tile, room) => {
        if (!room.spawnable[TEAM_ENEMIES]) room.spawnable[TEAM_ENEMIES] = [];
        room.spawnable[TEAM_ENEMIES].push(tile);
    }
});
tileClass.wall = new Tile({
    COLOR: "white",
    NAME: "Wall Tile",
    INIT: (tile, room) => {
        let o = new Entity(tile.loc);
        o.define("wall");
        o.team = TEAM_ROOM;
        o.SIZE = room.tileWidth / 2 / lazyRealSizes[4] * Math.SQRT2 - 2;
        o.protect();
        o.life();
        makeHitbox(o);
        walls.push(o);
        o.on("dead", () => {
            util.remove(walls, walls.indexOf(o));
        });
        if ((Config.seasonal_events && new Date().getMonth() === 9) || Config.force_spooky_theme) {
            let eyeSize = 12 * (Math.random() + 0.75);
            let spookyEye = new Entity({ x: o.x + (o.size - eyeSize * 2) * Math.random() - o.size / 2, y: o.y + (o.size - eyeSize * 2) * Math.random() - o.size / 2 });
            spookyEye.define("hwEye");
            spookyEye.define({FACING_TYPE: ["manual", {angle: ran.randomAngle()}]});
            spookyEye.SIZE = eyeSize;
            spookyEye.minimapColor = 18;
        }
    }
});
tileClass.atmg = new Tile({
    COLOR: "white",
    NAME: "ATMG Tile",
    INIT: (tile, room, gameManager) => spawnPermanentAntiTankMachineGun(tile.loc, gameManager)
});