
// Convert a user document or plain user object
// into the public UserProfile structure.
export function toUserProfile(user) {
    if (!user || typeof user !== "object") {
        throw new TypeError("A valid user object is required");
    }

    const userId = user._id ?? user.id;

    if (userId === undefined || userId === null) {
        throw new TypeError("User ID is required");
    }

    return {
        id: userId.toString(),
        username: user.username,
        email: user.email,
        characterName: user.characterName,
        tutorialCompleted: user.tutorialCompleted
    };
}
