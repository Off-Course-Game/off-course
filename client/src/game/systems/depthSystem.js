
export function createDepthSystem() {

    const dynamicObjects = new Map();

    function getDefaultDepth(object) {
        return object.body?.bottom ?? object.y;
    }

    function registerStatic(object, depth = getDefaultDepth(object)) {
        dynamicObjects.delete(object);
        object.setDepth(depth);
    }

    function registerDynamic(object, getDepth = getDefaultDepth) {
        dynamicObjects.set(object, getDepth);
        object.setDepth(getDepth(object));
    }

    function unregister(object) {
        dynamicObjects.delete(object);
    }

    function update() {
        for (const [object, getDepth] of dynamicObjects) {
            object.setDepth(getDepth(object));
        }
    }

    function destroy() {
        dynamicObjects.clear();
    }

    return {
        registerStatic,
        registerDynamic,
        unregister,
        update,
        destroy
    };
}
